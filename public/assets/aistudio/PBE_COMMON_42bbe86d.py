# Costanti e helper condivisi dai moduli scene, pack e batch.
# Le scene native restano indipendenti; questo modulo raccoglie helper Python condivisi.
import ctypes as _c
import math as _math
import operator as _operator
import sys as _sys
import threading as _threading

_f = _c.c_float
_i = _c.c_int32
_u = _c.c_uint32

# Codici restituiti dalla DLL: i wrapper li inoltrano senza interpretarli.
PBE_OK = 0
PBE_ERR_NOT_INITIALIZED = -1
PBE_ERR_DUPLICATE_ID = -2
PBE_ERR_NOT_FOUND = -3
PBE_ERR_OUT_OF_MEMORY = -4
PBE_ERR_INVALID_ARG = -5
PBE_ERR_TIMER = -6

# Record dati (RectDataBatch*, TextDataBatch*): gruppi da applicare + flag.
# POSITION: x,y   SIZE: Rect w,h / Text dimensione font   COLOR: r,g,b,a
# TRUSTED: il chiamante garantisce valori validi; la DLL salta validazione e
# confronti (una sola funzione, nessuna variante "Fast" duplicata).
PBE_DATA_POSITION = 0x01
PBE_DATA_SIZE = 0x02
PBE_DATA_COLOR = 0x04
PBE_DATA_ALL = PBE_DATA_POSITION | PBE_DATA_SIZE | PBE_DATA_COLOR
PBE_DATA_TRUSTED = 0x80000000


# NORMAL helper. Pack RGBA colors for the native color sequence.
def PackColors(colors):
    flat = []
    for c in colors:
        if isinstance(c, _c.Array):
            c = list(c)
        if len(c) == 3:
            flat.extend((c[0], c[1], c[2], 1.0))
        elif len(c) == 4:
            flat.extend(c)
        else:
            raise ValueError("ogni colore deve essere RGB (3 valori) o RGBA (4 valori)")
    return (_f * len(flat))(*flat)

PBE_BATCH_STAGGER = 0x01   # Coloring batch: ogni elemento parte da un colore diverso


# INTERNAL. Vista senza copia su un buffer contiguo (ctypes.Array, NumPy,
# array.array, memoryview) del tipo C richiesto; None se non applicabile.
# Un buffer di sola lettura viene copiato una volta (memcpy), mai elemento per elemento.
def _buffer_view(values, ctype):
    if isinstance(values, _c.Array):
        return values if values._type_ is ctype else None
    try:
        mv = memoryview(values)
    except TypeError:
        return None
    fmt = mv.format.lstrip("@<=")
    if mv.itemsize != _c.sizeof(ctype) or not mv.c_contiguous:
        return None
    if ctype is _f and fmt != "f":
        return None
    if ctype is _i and fmt not in ("i", "l"):
        return None
    if ctype is _u and fmt not in ("I", "L"):
        return None
    n = mv.nbytes // mv.itemsize
    if mv.readonly:
        return (ctype * n).from_buffer_copy(mv)
    return (ctype * n).from_buffer(values)


def _check_i32(value):
    if type(value) is int:
        if -0x80000000 <= value <= 0x7FFFFFFF:
            return value
        raise ValueError("id fuori intervallo int32")
    if isinstance(value, bool):
        raise ValueError("bool non ammesso come int32")
    iv = _operator.index(value)
    if -0x80000000 <= iv <= 0x7FFFFFFF:
        return iv
    raise ValueError("id fuori intervallo int32")


# NORMAL helper. Convert IDs to a contiguous int32 buffer. Accetta senza copia
# ctypes.Array int32 e array NumPy/array.array int32 contigui.
def PackIds(ids):
    view = _buffer_view(ids, _i)
    if view is not None:
        return view
    checked = [_check_i32(v) for v in ids]
    return (_i * len(checked))(*checked)


# NORMAL helper. Convert numeric data to a contiguous float32 buffer.
def PackFloats(values):
    view = _buffer_view(values, _f)
    if view is not None:
        return view
    flat = []
    for v in values:
        if isinstance(v, (tuple, list)):
            flat.extend(v)
        else:
            flat.append(v)
    return (_f * len(flat))(*flat)


# NORMAL helper. Convert numeric data to a contiguous int32 buffer.
def PackInts(values):
    view = _buffer_view(values, _i)
    if view is not None:
        return view
    flat = []
    for v in values:
        if isinstance(v, (tuple, list)):
            for item in v:
                flat.append(_check_i32(item))
        else:
            flat.append(_check_i32(v))
    return (_i * len(flat))(*flat)


# INTERNAL. Pack repeated numeric groups for a convenience batch.
def _groups(values, width):
    if width <= 0:
        raise ValueError("width deve essere positivo")
    view = _buffer_view(values, _f)
    if view is not None:
        if len(view) % width:
            raise ValueError(f"la lunghezza deve essere un multiplo di {width}")
        return view, len(view) // width
    if len(values) and not any(isinstance(v, (tuple, list)) for v in values):
        if len(values) % width:
            raise ValueError(f"la lunghezza deve essere un multiplo di {width}")
    arr = PackFloats(values)
    if len(arr) % width:
        raise ValueError(f"la lunghezza deve essere un multiplo di {width}")
    return arr, len(arr) // width


# INTERNAL. Pack repeated RGBA groups for a convenience batch.
def _colors_groups(colors):
    view = _buffer_view(colors, _f)
    if view is not None:
        n = len(view)
        is_rgb_2d = False
        if not isinstance(colors, _c.Array):
            mv = memoryview(colors)
            is_rgb_2d = (mv.ndim == 2 and mv.shape[1] == 3)
        if n % 4 == 0 and not is_rgb_2d:
            return view, n // 4
        if n % 3 == 0:
            count = n // 3
            out = (_f * (count * 4))()
            out[0::4] = view[0::3]
            out[1::4] = view[1::3]
            out[2::4] = view[2::3]
            out[3::4] = [1.0] * count
            return out, count
        raise ValueError("ogni colore deve essere RGB (3 valori) o RGBA (4 valori)")
    if len(colors) and not hasattr(colors[0], "__len__"):
        if len(colors) in (3, 4):
            colors = [colors]
        elif len(colors) % 4 == 0:
            colors = [tuple(colors[i:i + 4]) for i in range(0, len(colors), 4)]
        elif len(colors) % 3 == 0:
            colors = [tuple(colors[i:i + 3]) for i in range(0, len(colors), 3)]
        else:
            raise ValueError("ogni colore deve essere RGB (3 valori) o RGBA (4 valori)")
    arr = PackColors(colors)
    return arr, len(arr) // 4


# INTERNAL. Pack scalar values for a convenience batch.
def _scalars(values):
    view = _buffer_view(values, _f)
    if view is not None:
        return view, len(view)
    if not isinstance(values, (tuple, list)):
        values = [values]
    return (_f * len(values))(*values), len(values)


# INTERNAL. Normalize and check a consecutive-ID range (Rect e Text).
def _range_values(first_id, count):
    if isinstance(first_id, bool) or isinstance(count, bool):
        return None
    try:
        first_id = _operator.index(first_id)
        count = _operator.index(count)
    except (TypeError, ValueError, OverflowError):
        return None
    if (count < 0 or count > 0xFFFFFFFF or
            first_id < -0x80000000 or first_id > 0x7FFFFFFF or
            (count and first_id + count - 1 > 0x7FFFFFFF)):
        return None
    return first_id, count


# =============================================================================
# Collisioni: stessa API per Rect, Text e Sprite (le GIF sono Sprite).
# Rect ha la sua implementazione storica in PBE_RECT.py; Text e Sprite usano
# questa, con gli stessi nomi, gli stessi argomenti e lo stesso contratto.
# Il controllo geometrico resta in C (pbe_collide.inc): Python conserva solo
# le callback scelte dall'utente, richiamate da un unico trampoline nativo.
# =============================================================================
PBE_EDGE_LEFT = 0x01
PBE_EDGE_RIGHT = 0x02
PBE_EDGE_TOP = 0x04
PBE_EDGE_BOTTOM = 0x08

PBE_COLLISION_CALLBACK = _c.CFUNCTYPE(None, _c.c_int32, _c.c_int32)
PBE_WINDOW_CALLBACK = _c.CFUNCTYPE(None, _c.c_int32, _c.c_uint32)


def _debug_color(color):
    if color is None:
        return 0, (0.0, 0.0, 0.0, 0.0)
    values = tuple(color)
    if len(values) == 3:
        values = (*values, 0.25)
    if len(values) != 4:
        raise ValueError("color")
    rgba = []
    for value in values:
        if isinstance(value, bool):
            raise ValueError("color")
        channel = float(value)
        if not _math.isfinite(channel):
            raise ValueError("color")
        rgba.append(channel)
    return 1, tuple(rgba)


def install_collider_api(dll, prefix, namespace):
    """Registra in ``namespace`` le funzioni collisione MAX (puntatori DLL) e
    NORMAL (F*) per il modulo ``prefix`` (``"Rect"``, ``"Text"`` o ``"Sprite"``;
    le GIF sono Sprite).

    Python conserva soltanto le callback scelte dall'utente. Il nativo ammette
    UNA sola voce per sorgente (coppia con una hitbox oppure collider di
    finestra) e restituisce la maschera degli ID realmente applicati: il
    dizionario Python viene aggiornato solo per quelli, quindi non puo' mai
    divergere dallo stato nativo (callback perse o fantasma). Tutte le
    operazioni sono O(1) per elemento grazie agli indici sorgente/hitbox."""
    i32, u32, f32, vp = _c.c_int32, _c.c_uint32, _c.c_float, _c.c_void_p
    u8p = _c.POINTER(_c.c_uint8)
    pi = _c.POINTER(i32)
    abi = {
        "Collider": (i32, i32, u32, f32, f32, f32, f32, vp),
        "ColliderStatic": (i32, i32, u32, f32, f32, f32, f32, vp),
        "ColliderStop": (i32, i32),
        "WindowCollider": (i32, vp, vp),
        "WindowColliderStop": (i32,),
        "WindowEdgeContact": (i32,),
        "WindowOutOfBounds": (i32,),
        "ColliderBatch": (pi, pi, u32, u32, f32, f32, f32, f32, vp, u8p),
        "ColliderStaticBatch": (pi, pi, u32, u32, f32, f32, f32, f32, vp, u8p),
        "ColliderStopBatch": (pi, pi, u32),
        "WindowColliderBatch": (pi, u32, vp, vp, u8p),
        "WindowColliderStopBatch": (pi, u32),
        "WindowEdgeContactBatch": (pi, u32, pi),
        "WindowOutOfBoundsBatch": (pi, u32, pi),
    }
    fn = {}
    for name, args in abi.items():
        full = prefix + name
        native = getattr(dll, full)
        native.restype = i32
        native.argtypes = args
        fn[name] = native
        namespace[full] = native            # MAX: puntatore diretto

    _WINDOW = object()  # valore di _src per un collider di finestra
    lock = _threading.RLock()
    active_mutations = []
    pairs = {}      # (id, collider_id) -> callback()
    windows = {}    # id -> callback(sides)
    src = {}        # id -> collider_id oppure _WINDOW (una voce per sorgente)
    by_target = {}  # collider_id -> {id, ...}  (per liberare alla rimozione)
    namespace["_collider_callbacks"] = pairs
    namespace["_window_collider_callbacks"] = windows

    def _mark_mutated(a):
        for s in active_mutations:
            s.add(a)

    def _pair_dispatch(a, b):
        with lock:
            cb = pairs.get((int(a), int(b)))
        if cb is not None:
            cb()

    def _window_dispatch(a, sides):
        with lock:
            cb = windows.get(int(a))
        if cb is not None:
            cb(int(sides))

    pair_cb = PBE_COLLISION_CALLBACK(_pair_dispatch)
    window_cb = PBE_WINDOW_CALLBACK(_window_dispatch)
    namespace["_ColliderDispatch"] = pair_cb
    namespace["_WindowColliderDispatch"] = window_cb
    pair_ptr = _c.cast(pair_cb, vp)
    window_ptr = _c.cast(window_cb, vp)

    def _discard_target(b, a):
        s = by_target.get(b)
        if s is not None:
            s.discard(a)
            if not s:
                del by_target[b]

    def _drop_source(a):
        """Cancella la voce (coppia o finestra) della sorgente ``a``."""
        t = src.pop(a, None)
        if t is None:
            return
        if t is _WINDOW:
            windows.pop(a, None)
            return
        pairs.pop((a, t), None)
        _discard_target(t, a)

    def _forget_objects(ids):
        # Una rimozione libera la callback sia quando l'oggetto e' la
        # sorgente sia quando e' la hitbox di altre entita'.
        with lock:
            for value in ids:
                object_id = int(value)
                if object_id in src:
                    _drop_source(object_id)
                _mark_mutated(object_id)
                for a in tuple(by_target.get(object_id, ())):
                    _drop_source(a)
                    _mark_mutated(a)

    def _reset():
        with lock:
            pairs.clear(); windows.clear(); src.clear(); by_target.clear()
            _mark_mutated("*")

    namespace["_forget_collision_objects"] = _forget_objects
    namespace["_collider_reset"] = _reset

    def _prepare_and_commit_pairs(keys, callback, invoke_native):
        norm_keys = [(int(a), int(b)) for a, b in keys]
        unique_keys = set(norm_keys)
        with lock:
            saved_src = {}
            saved_cb = {}
            tentative_target = {}
            for a, b in norm_keys:
                if a not in saved_src:
                    old_t = src.get(a)
                    saved_src[a] = old_t
                    if old_t is _WINDOW:
                        saved_cb[a] = windows.get(a)
                    elif old_t is not None:
                        saved_cb[a] = pairs.get((a, old_t))
                    else:
                        saved_cb[a] = None
                if a != b:
                    pairs[(a, b)] = callback
                    by_target.setdefault(b, set()).add(a)
                    tentative_target[a] = b
            for a, b in tentative_target.items():
                src[a] = b
            mutated = set()
            active_mutations.append(mutated)
        try:
            rc, applied = invoke_native()
        finally:
            with lock:
                active_mutations.pop()
                if "*" not in mutated:
                    final = {}
                    for (a, b), ok in zip(norm_keys, applied):
                        if ok:
                            final[a] = b
                    cand_by_a = {}
                    for a, b in unique_keys:
                        if a != b:
                            cand_by_a.setdefault(a, set()).add(b)
                    for a, old_t in saved_src.items():
                        if a in mutated:
                            cur_t = src.get(a)
                            for cand_b in cand_by_a.get(a, ()):
                                if cur_t != cand_b:
                                    pairs.pop((a, cand_b), None)
                                    _discard_target(cand_b, a)
                            if old_t is _WINDOW and cur_t is not _WINDOW:
                                windows.pop(a, None)
                            elif old_t is not None and old_t is not _WINDOW and cur_t != old_t:
                                pairs.pop((a, old_t), None)
                                _discard_target(old_t, a)
                        else:
                            for cand_b in cand_by_a.get(a, ()):
                                pairs.pop((a, cand_b), None)
                                _discard_target(cand_b, a)
                            if old_t is _WINDOW:
                                windows.pop(a, None)
                            elif old_t is not None:
                                pairs.pop((a, old_t), None)
                                _discard_target(old_t, a)
                            src.pop(a, None)
                            if a in final:
                                b = final[a]
                                src[a] = b
                                pairs[(a, b)] = callback
                                by_target.setdefault(b, set()).add(a)
                                _mark_mutated(a)
                            elif old_t is _WINDOW:
                                src[a] = _WINDOW
                                windows[a] = saved_cb[a]
                            elif old_t is not None:
                                src[a] = old_t
                                pairs[(a, old_t)] = saved_cb[a]
                                by_target.setdefault(old_t, set()).add(a)
        return rc

    def _check_color(color):
        try:
            return _debug_color(color)
        except (TypeError, ValueError, OverflowError):
            return None

    def _register_pairs(native, ids, colliders, callback, color):
        if not callable(callback):
            return PBE_ERR_INVALID_ARG
        dbg = _check_color(color)
        if dbg is None:
            return PBE_ERR_INVALID_ARG
        debug, rgba = dbg
        try:
            ids = PackIds(ids)
            colliders = PackIds(colliders)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        n = len(ids)
        if n != len(colliders):
            return PBE_ERR_INVALID_ARG
        keys = list(zip(ids, colliders))
        mask = (_c.c_uint8 * n)()

        def _invoke():
            rc = native(ids, colliders, n, debug, *rgba, pair_ptr, mask)
            return rc, mask

        return _prepare_and_commit_pairs(keys, callback, _invoke)

    def _register_pair_single(native, id, collider_id, callback, color):
        if not callable(callback):
            return PBE_ERR_INVALID_ARG
        dbg = _check_color(color)
        if dbg is None:
            return PBE_ERR_INVALID_ARG
        debug, rgba = dbg
        try:
            key = (_check_i32(id), _check_i32(collider_id))
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG

        def _invoke():
            rc = native(key[0], key[1], debug, *rgba, pair_ptr)
            return rc, (1 if rc == PBE_OK else 0,)

        return _prepare_and_commit_pairs([key], callback, _invoke)

    def _stop_keys(keys):
        with lock:
            for a, b in keys:
                a, b = int(a), int(b)
                if src.get(a) == b and b is not _WINDOW:
                    _drop_source(a)
                    _mark_mutated(a)
                elif (a, b) in pairs:
                    pairs.pop((a, b), None)
                    _discard_target(b, a)
                    _mark_mutated(a)

    def FCollider(id, collider_id, callback, color=None):
        return _register_pair_single(fn["Collider"], id, collider_id, callback, color)

    def FColliderStatic(id, collider_id, callback, color=None):
        return _register_pair_single(fn["ColliderStatic"], id, collider_id, callback, color)

    def FColliderBatch(ids, collider_ids, callback, color=None):
        return _register_pairs(fn["ColliderBatch"], ids, collider_ids, callback, color)

    def FColliderStaticBatch(ids, collider_ids, callback, color=None):
        return _register_pairs(fn["ColliderStaticBatch"], ids, collider_ids, callback, color)

    def FColliderStopBatch(ids, collider_ids):
        try:
            ids = PackIds(ids)
            collider_ids = PackIds(collider_ids)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        if len(ids) != len(collider_ids):
            return PBE_ERR_INVALID_ARG
        rc = fn["ColliderStopBatch"](ids, collider_ids, len(ids))
        if rc >= 0:
            _stop_keys(zip(ids, collider_ids))
        return rc

    def FColliderStop(id, collider_id):
        try:
            a, b = _check_i32(id), _check_i32(collider_id)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        rc = fn["ColliderStop"](a, b)
        if rc == PBE_OK:
            _stop_keys(((a, b),))
        return rc

    def _hwnd(window):
        hwnd = getattr(window, "value", window)
        if hwnd is None:
            return None
        if isinstance(hwnd, bool):
            raise ValueError("bool non ammesso come hwnd")
        value = _operator.index(hwnd)
        max_value = (1 << (_c.sizeof(_c.c_void_p) * 8)) - 1
        if not 0 <= value <= max_value:
            raise ValueError("hwnd fuori intervallo uintptr")
        return _c.c_void_p(value)

    def _prepare_and_commit_windows(keys, callback, invoke_native):
        norm_keys = [int(a) for a in keys]
        with lock:
            saved_src = {}
            saved_cb = {}
            for a in norm_keys:
                if a not in saved_src:
                    old_t = src.get(a)
                    saved_src[a] = old_t
                    if old_t is _WINDOW:
                        saved_cb[a] = windows.get(a)
                    elif old_t is not None:
                        saved_cb[a] = pairs.get((a, old_t))
                    else:
                        saved_cb[a] = None
                windows[a] = callback
                src[a] = _WINDOW
            mutated = set()
            active_mutations.append(mutated)
        try:
            rc, applied = invoke_native()
        finally:
            with lock:
                active_mutations.pop()
                if "*" not in mutated:
                    done = {a for a, ok in zip(norm_keys, applied) if ok}
                    for a, old_t in saved_src.items():
                        if a in mutated:
                            cur_t = src.get(a)
                            if cur_t is not _WINDOW:
                                windows.pop(a, None)
                            if old_t is not None and old_t is not _WINDOW and cur_t != old_t:
                                pairs.pop((a, old_t), None)
                                _discard_target(old_t, a)
                        else:
                            windows.pop(a, None)
                            if old_t is not None and old_t is not _WINDOW:
                                pairs.pop((a, old_t), None)
                                _discard_target(old_t, a)
                            src.pop(a, None)
                            if a in done:
                                src[a] = _WINDOW
                                windows[a] = callback
                                _mark_mutated(a)
                            elif old_t is _WINDOW:
                                src[a] = _WINDOW
                                windows[a] = saved_cb[a]
                            elif old_t is not None:
                                src[a] = old_t
                                pairs[(a, old_t)] = saved_cb[a]
                                by_target.setdefault(old_t, set()).add(a)
        return rc

    def FWindowColliderBatch(ids, window, callback):
        if not callable(callback):
            return PBE_ERR_INVALID_ARG
        try:
            hwnd = _hwnd(window)
            if hwnd is None:
                return PBE_ERR_INVALID_ARG
            ids = PackIds(ids)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        n = len(ids)
        keys = list(ids)
        mask = (_c.c_uint8 * n)()

        def _invoke():
            rc = fn["WindowColliderBatch"](ids, n, hwnd, window_ptr, mask)
            return rc, mask

        return _prepare_and_commit_windows(keys, callback, _invoke)

    def FWindowCollider(id, window, callback):
        if not callable(callback):
            return PBE_ERR_INVALID_ARG
        try:
            hwnd = _hwnd(window)
            if hwnd is None:
                return PBE_ERR_INVALID_ARG
            key = _check_i32(id)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG

        def _invoke():
            rc = fn["WindowCollider"](key, hwnd, window_ptr)
            return rc, (1 if rc == PBE_OK else 0,)

        return _prepare_and_commit_windows([key], callback, _invoke)

    def FWindowColliderStopBatch(ids):
        try:
            ids = PackIds(ids)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        rc = fn["WindowColliderStopBatch"](ids, len(ids))
        if rc >= 0:
            with lock:
                for i in ids:
                    a = int(i)
                    if src.get(a) is _WINDOW:
                        _drop_source(a)
                        _mark_mutated(a)
        return rc

    def FWindowColliderStop(id):
        try:
            key = _check_i32(id)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        rc = fn["WindowColliderStop"](key)
        if rc == PBE_OK:
            with lock:
                if src.get(key) is _WINDOW:
                    _drop_source(key)
                else:
                    windows.pop(key, None)
                _mark_mutated(key)
        return rc

    def FWindowEdgeContact(id):
        try:
            key = _check_i32(id)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        return fn["WindowEdgeContact"](key)

    def FWindowOutOfBounds(id):
        try:
            key = _check_i32(id)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        return fn["WindowOutOfBounds"](key)

    def _bounds_batch(native, ids):
        try:
            ids = PackIds(ids)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        out = (_c.c_int32 * len(ids))()
        rc = native(ids, len(ids), out)
        return list(out) if rc >= 0 else rc

    def FWindowEdgeContactBatch(ids):
        return _bounds_batch(namespace[prefix + "WindowEdgeContactBatch"], ids)

    def FWindowOutOfBoundsBatch(ids):
        return _bounds_batch(namespace[prefix + "WindowOutOfBoundsBatch"], ids)

    for name, f in list(locals().items()):
        if name.startswith("F") and callable(f) and name[1:] in abi:
            full = "F" + prefix + name[1:]
            f.__name__ = f.__qualname__ = full
            f.__doc__ = "NORMAL. %s%s: stesso contratto per Rect, Text, Sprite e GIF." % (prefix, name[1:])
            namespace[full] = f


def _make_visibility_wrapper(native, full):
    def wrapper(ids):
        try:
            ids = PackIds(ids)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        return native(ids, len(ids))

    wrapper.__name__ = wrapper.__qualname__ = "F" + full
    wrapper.__doc__ = "NORMAL. %s di un gruppo di oggetti in una sola chiamata nativa." % full
    return wrapper


def install_visibility_api(dll, prefix, namespace):
    """Hide/Show di gruppo per Rect, Text e Sprite (le GIF sono Sprite):
    puntatori MAX ``<prefix>HideBatch/ShowBatch`` e NORMAL ``F<prefix>...``.
    Ritornano quanti ID esistono (gli altri sono saltati), come ogni batch."""
    pi = _c.POINTER(_c.c_int32)
    for suffix in ("HideBatch", "ShowBatch"):
        full = prefix + suffix
        native = getattr(dll, full)
        native.restype = _c.c_int32
        native.argtypes = (pi, _c.c_uint32)
        namespace[full] = native
        namespace["F" + full] = _make_visibility_wrapper(native, full)


# Material enum is shared by all scenes. New objects retain historical lighting.
PBE_MATERIAL_LIT = 0
PBE_MATERIAL_UNLIT = 1
PBE_SPACE_WORLD = 0
PBE_SPACE_HUD = 1


def _install_enum_flag_api(dll, prefix, namespace, max_val, suffix, plural_name):
    """Install optional native enum/flag setters (Material or Space)."""
    i32, u32 = _c.c_int32, _c.c_uint32
    abi = {
        suffix: (i32, u32),
        suffix + "Batch": (_c.POINTER(i32), u32, _c.POINTER(u32), u32),
        suffix + "Range": (i32, u32, _c.POINTER(u32), u32),
    }
    fn = {}
    for key, args in abi.items():
        full = prefix + key
        native = getattr(dll, full, None)
        if native is None:
            def _make_missing(name):
                def missing(*_args):
                    raise RuntimeError(name + ": ricompilare insieme tutte le DLL PyBitEngine")
                return missing
            native = _make_missing(full)
        else:
            native.restype, native.argtypes = i32, args
        fn[key] = native
        namespace[full] = native

    def checked_val(value):
        if isinstance(value, bool):
            raise ValueError(suffix.lower())
        v = _operator.index(value)
        if not (0 <= v <= max_val):
            raise ValueError(suffix.lower())
        return v

    def pack_vals(values):
        view = _buffer_view(values, u32)
        if view is not None:
            return view
        if isinstance(values, _c.Array):
            raise ValueError(plural_name + " richiede uint32")
        try:
            scalar = checked_val(values)
            return (u32 * 1)(scalar)
        except TypeError:
            pass
        checked = [checked_val(v) for v in values]
        return (u32 * len(checked))(*checked)

    def FSingle(id, value):
        try:
            id, value = _check_i32(id), checked_val(value)
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        return fn[suffix](id, value)

    def FBatch(ids, values):
        try:
            buf = _buffer_view(ids, i32)
            if buf is None:
                if isinstance(ids, _c.Array):
                    return PBE_ERR_INVALID_ARG
                buf = PackIds(ids)
            if len(buf) > 0x7fffffff:
                return PBE_ERR_INVALID_ARG
            vals = pack_vals(values)
            if len(buf) and not len(vals):
                return PBE_ERR_INVALID_ARG
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        return fn[suffix + "Batch"](buf, len(buf), vals, len(vals))

    def FRange(first_id, count, values):
        try:
            first_id = _check_i32(first_id)
            if isinstance(count, bool):
                return PBE_ERR_INVALID_ARG
            count = _operator.index(count)
            if not 0 <= count <= 0x7fffffff or (count and first_id + count - 1 > 0x7fffffff):
                return PBE_ERR_INVALID_ARG
            vals = pack_vals(values)
            if count and not len(vals):
                return PBE_ERR_INVALID_ARG
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        return fn[suffix + "Range"](first_id, count, vals, len(vals))

    for key, wrapper in ((suffix, FSingle), (suffix + "Batch", FBatch), (suffix + "Range", FRange)):
        full = "F" + prefix + key
        wrapper.__name__ = wrapper.__qualname__ = full
        namespace[full] = wrapper


def install_material_api(dll, prefix, namespace):
    """Install optional native material exports; legacy DLL imports still work."""
    _install_enum_flag_api(dll, prefix, namespace, PBE_MATERIAL_UNLIT, "Material", "materials")


def install_space_api(dll, prefix, namespace):
    """Install optional native WORLD/HUD coordinate space exports."""
    _install_enum_flag_api(dll, prefix, namespace, PBE_SPACE_HUD, "Space", "spaces")


PBE_EXTRUDE_RECORD = 5


def _no_bool_float(value) -> float:
    if isinstance(value, bool):
        raise ValueError("bool non ammesso come float")
    return float(value)


def _extrude_groups(extrudes):
    if isinstance(extrudes, bool):
        raise ValueError("extrudes non puo' essere bool")
    if isinstance(extrudes, (int, float)):
        return (_f * 5)(float(extrudes), 0.0, 0.62, 0.45, 0.35), 1
    if isinstance(extrudes, (tuple, list)) and len(extrudes) > 0 and isinstance(extrudes[0], (tuple, list)):
        flat = []
        for item in extrudes:
            if not isinstance(item, (tuple, list)) or not (1 <= len(item) <= 5):
                raise ValueError("ogni elemento extrude deve avere da 1 a 5 valori float")
            h = _no_bool_float(item[0])
            lx = _no_bool_float(item[1]) if len(item) > 1 else 0.0
            sf = _no_bool_float(item[2]) if len(item) > 2 else 0.62
            ss = _no_bool_float(item[3]) if len(item) > 3 else 0.45
            bv = _no_bool_float(item[4]) if len(item) > 4 else 0.35
            flat.extend((h, lx, sf, ss, bv))
        return (_f * len(flat))(*flat), len(extrudes)
    if isinstance(extrudes, (tuple, list)) and any(isinstance(v, bool) for v in extrudes):
        raise ValueError("extrudes non puo' contenere bool")
    return _groups(extrudes, PBE_EXTRUDE_RECORD)


def install_extrude_api(dll, prefix, namespace):
    """Install native 2.5D Extrude / ExtrudeBatch / ExtrudeRange MAX & NORMAL wrappers."""
    i32, u32, f32 = _c.c_int32, _c.c_uint32, _c.c_float
    abi = {
        "Extrude": (i32, f32, f32, f32, f32, f32),
        "ExtrudeBatch": (_c.POINTER(i32), u32, _c.POINTER(f32), u32),
        "ExtrudeRange": (i32, u32, _c.POINTER(f32), u32),
    }
    fn = {}
    for key, args in abi.items():
        full = prefix + key
        native = getattr(dll, full, None)
        if native is None:
            def _make_missing(name):
                def missing(*_args):
                    raise RuntimeError(name + ": ricompilare insieme tutte le DLL PyBitEngine")
                return missing
            native = _make_missing(full)
        else:
            native.restype, native.argtypes = i32, args
        fn[key] = native
        namespace[full] = native

    def FSingle(id: int, height: float, lean_x: float = 0.0,
                shade_front: float = 0.62, shade_side: float = 0.45,
                bevel: float = 0.35) -> int:
        try:
            id_v = _check_i32(id)
            return fn["Extrude"](
                id_v,
                _no_bool_float(height),
                _no_bool_float(lean_x),
                _no_bool_float(shade_front),
                _no_bool_float(shade_side),
                _no_bool_float(bevel),
            )
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG

    def FBatch(ids, extrudes) -> int:
        try:
            if isinstance(ids, _c.Array) and ids._type_ is not i32:
                return PBE_ERR_INVALID_ARG
            buf = PackIds(ids)
            if len(buf) > 0x3FFFFFFF:
                return PBE_ERR_INVALID_ARG
            params, nparams = _extrude_groups(extrudes)
            if len(buf) and not nparams:
                return PBE_ERR_INVALID_ARG
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        return fn["ExtrudeBatch"](buf, len(buf), params, nparams)

    def FRange(first_id: int, count: int, extrudes) -> int:
        if isinstance(first_id, bool) or isinstance(count, bool):
            return PBE_ERR_INVALID_ARG
        valid = _range_values(first_id, count)
        if valid is None:
            return PBE_ERR_INVALID_ARG
        first_v, count_v = valid
        if count_v > 0x3FFFFFFF:
            return PBE_ERR_INVALID_ARG
        if count_v == 0:
            return 0
        try:
            params, nparams = _extrude_groups(extrudes)
            if not nparams:
                return PBE_ERR_INVALID_ARG
        except (TypeError, ValueError, OverflowError):
            return PBE_ERR_INVALID_ARG
        return fn["ExtrudeRange"](first_v, count_v, params, nparams)

    for key, wrapper in (("Extrude", FSingle), ("ExtrudeBatch", FBatch), ("ExtrudeRange", FRange)):
        full = "F" + prefix + key
        wrapper.__name__ = wrapper.__qualname__ = full
        namespace[full] = wrapper


def _has_line_widget_callbacks() -> bool:
    line_mod = _sys.modules.get((__package__ or "PyBitEngine.src") + ".PBE_LINE")
    return bool(getattr(line_mod, "_widget_collider_callbacks", None)) if line_mod is not None else False


def _forget_line_widget_targets(kind: int, ids) -> None:
    line_mod = _sys.modules.get((__package__ or "PyBitEngine.src") + ".PBE_LINE")
    if line_mod is None or not getattr(line_mod, "_widget_collider_callbacks", None):
        return
    forget = getattr(line_mod, "_forget_widget_target", None)
    if forget is not None:
        for object_id in ids:
            forget(kind, object_id)


def _memory_stats_dict(arr) -> dict:
    flags = int(arr[7])
    return {
        "bytes_allocated": int(arr[0]),
        "vm_bytes": int(arr[1]),
        "capacity_primary": int(arr[2]),
        "used_primary": int(arr[3]),
        "capacity_secondary": int(arr[4]),
        "used_secondary": int(arr[5]),
        "limit_primary": int(arr[6]),
        "vm_active": bool(flags & 1),
        "initialized": bool(flags & 2),
    }


def _checked_u64(value):
    if isinstance(value, bool):
        return None
    try:
        iv = _operator.index(value)
    except (TypeError, ValueError, OverflowError):
        return None
    if iv < 0 or iv > 0xFFFFFFFFFFFFFFFF:
        return None
    return iv
