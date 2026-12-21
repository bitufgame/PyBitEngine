import ast, base64, colorsys, ctypes, glob, json, math, os, random, struct, sys, time, types, zlib

# ---------------------------------------------------------------------------
# Pure-stdlib PNG encoder (RGBA bytes -> compact base64 data URL)
# ---------------------------------------------------------------------------
def rgba_to_png_data_url(rgba_bytes: bytes, w: int, h: int, max_w: int = 448) -> str:
    raw = bytes(rgba_bytes)
    if len(raw) < w * h * 4:
        raw = raw + b'\x00' * (w * h * 4 - len(raw))
    if w > max_w:
        scale = w / max_w
        nw = max_w
        nh = max(1, int(round(h / scale)))
        out = bytearray(nw * nh * 4)
        for y in range(nh):
            sy = min(h - 1, int(y * scale))
            row_off = sy * w * 4
            dst_off = y * nw * 4
            for x in range(nw):
                sx = min(w - 1, int(x * scale))
                s = row_off + sx * 4
                d = dst_off + x * 4
                out[d:d + 4] = raw[s:s + 4]
        raw, w, h = bytes(out), nw, nh

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    scanlines = bytearray()
    stride = w * 4
    for y in range(h):
        scanlines.append(0)
        scanlines.extend(raw[y * stride:(y + 1) * stride])
    png = (
        b'\x89PNG\r\n\x1a\n'
        + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
        + chunk(b'IDAT', zlib.compress(bytes(scanlines), 9))
        + chunk(b'IEND', b'')
    )
    return 'data:image/png;base64,' + base64.b64encode(png).decode('ascii')


# ---------------------------------------------------------------------------
# Load ALL real numeric constants from public/assets/aistudio/PBE_*.py
# ---------------------------------------------------------------------------
def load_real_constants():
    consts = {}
    for p in sorted(glob.glob('public/assets/aistudio/PBE_*.py')):
        src = open(p, encoding='utf-8').read()
        tree = ast.parse(src, filename=p)
        for node in tree.body:
            if isinstance(node, ast.Assign) and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name):
                name = node.targets[0].id
                if name.isupper() or name.startswith(('PBE_', 'KEY_', 'MOUSE_', 'EVENT_', 'RECT_', 'TEXT_', 'SPRITE_', 'LINE_', 'WORLD_', 'AUDIO_', 'DX12_', 'WINDOW_')):
                    try:
                        val = eval(compile(ast.Expression(node.value), p, 'eval'), {"__builtins__": {}}, consts)
                        if isinstance(val, (int, float, str, bool, tuple)):
                            consts[name] = val
                    except Exception:
                        pass
    return consts


REAL_CONSTS = load_real_constants()
print(f"Loaded {len(REAL_CONSTS)} real PyBitEngine constants.")


# ---------------------------------------------------------------------------
# Helpers for unpacking batch sequences / colors / points
# ---------------------------------------------------------------------------
def _unpack_seq(val):
    if isinstance(val, (list, tuple)):
        return list(val)
    try:
        return list(val)
    except Exception:
        return [val]


def _unpack_xy(xy, count):
    seq = _unpack_seq(xy)
    if not seq:
        return [(0.0, 0.0)] * count
    if isinstance(seq[0], (list, tuple)):
        return [(float(seq[i % len(seq)][0]), float(seq[i % len(seq)][1])) for i in range(count)]
    n_pairs = max(1, len(seq) // 2)
    return [(float(seq[(i % n_pairs) * 2]), float(seq[(i % n_pairs) * 2 + 1])) for i in range(count)]


def _unpack_colors(colors, count):
    seq = _unpack_seq(colors)
    if not seq:
        return [[1.0, 1.0, 1.0, 1.0]] * count
    if isinstance(seq[0], (list, tuple)):
        out = []
        for i in range(count):
            c = seq[i % len(seq)]
            out.append([float(c[0]), float(c[1]), float(c[2]), float(c[3]) if len(c) > 3 else 1.0])
        return out
    if len(seq) in (3, 4) and count > 1 and all(isinstance(x, (int, float)) for x in seq):
        c = [float(seq[0]), float(seq[1]), float(seq[2]), float(seq[3]) if len(seq) > 3 else 1.0]
        return [list(c) for _ in range(count)]
    n_cols = max(1, len(seq) // 4)
    return [[float(seq[(i % n_cols) * 4 + k]) for k in range(4)] for i in range(count)]


# ---------------------------------------------------------------------------
# PyBitEngine Faithful Recording Runtime
# ---------------------------------------------------------------------------
class LoopReached(Exception):
    pass


class Recorder:
    def __init__(self, on_loop=None):
        self.on_loop = on_loop
        self.win = {'w': 900, 'h': 600, 'title': 'PyBitEngine'}
        self.clear_color = [0.06, 0.07, 0.10, 1.0]
        self.rects = {}
        self.texts = {}
        self.sprites = {}
        self.textures = {}
        self.lines = {}
        self.point_lights = {}
        self.spot_lights = {}
        self.shadow_blockers = {}
        self.planar_reflections = {}
        self.global_reflection = None
        self.orbits = {}
        self.chains = {}
        self.colliders = []   # (id1, id2, callback, color)
        self.key_events = []  # (event, key, callback)
        self.widget_clicks = []
        self.transparent_rects = []
        self.lighting = {'enabled': 0, 'r': 1.0, 'g': 1.0, 'b': 1.0, 'ambient': 1.0}
        self.shadows = {'enabled': 0, 'softness': 8.0}
        self.vignette = {'enabled': 0, 'intensity': 0.0, 'radius': 0.55, 'softness': 0.65, 'r': 0.0, 'g': 0.0, 'b': 0.0}
        self.bloom = {'enabled': 0, 'threshold': 0.85, 'intensity': 0.65, 'radius': 1.0, 'softKnee': 0.5}
        self.tonemap = {'mode': 0, 'exposure': 1.0}
        self.camera = {'x': 0.0, 'y': 0.0, 'zoom': 1.0, 'rot': 0.0, 'follow': None, 'bounds': None, 'shake': None, 'parallax': []}
        self.y_sort = False
        self.next_tex_id = 1
        self.next_evt_id = 1
        self.order_counter = 0

    def next_order(self):
        self.order_counter += 1
        return self.order_counter

    def press_key(self, key_name, times=1):
        code = REAL_CONSTS.get(key_name, key_name)
        for _ in range(times):
            for _ev, k, cb in list(self.key_events):
                if k == code and callable(cb):
                    cb()

    def trigger_collider(self, id1=None, id2=None):
        for c_id1, c_id2, cb, _col in list(self.colliders):
            if (id1 is None or c_id1 == id1) and (id2 is None or c_id2 == id2):
                if callable(cb):
                    cb()
                    return True
        return False

    def snapshot(self, max_rects=1050):
        def r1(v):
            return round(float(v), 1) if isinstance(v, (int, float)) else v
        def r2(v):
            return round(float(v), 2) if isinstance(v, (int, float)) else v
        def r3(v):
            return round(float(v), 3) if isinstance(v, (int, float)) else v
        def rc(col):
            return [r3(x) for x in col]

        # Compact rect encoding: [id, x, y, w, h, r, g, b, a, z, o, extras?]
        # Wait: dict is easier to read & debug, let's keep keys ultra-short AND subsample cleanly only when > max_rects!
        visible_rects = [r for r in self.rects.values() if not r.get('hidden')]
        # For huge homogeneous batches (> max_rects, like 4096 in Presentazione Cap 2), keep all non-batch rects + evenly subsampled batch rects!
        rects_out = []
        if len(visible_rects) > max_rects:
            # Separate UI/non-grid rects (small count or z != 0 or large size) from tiny grid tiles
            special = [r for r in visible_rects if r['w'] > 24 or r['h'] > 24 or r['z'] != 0 or r.get('border') or r.get('extrude')]
            tiles = [r for r in visible_rects if r not in special]
            budget = max(200, max_rects - len(special))
            step = max(1, math.ceil(len(tiles) / budget))
            chosen = special + tiles[::step]
            # Scale tile w/h slightly if subsampled so grid density stays lush and faithful
            scale_tile = math.sqrt(step) if step > 1 else 1.0
            for r in chosen:
                is_tile = r not in special
                w = r['w'] * (scale_tile if is_tile else 1.0)
                h = r['h'] * (scale_tile if is_tile else 1.0)
                rects_out.append(self._pack_rect(r, w, h, r1, r2, rc))
        else:
            for r in visible_rects:
                rects_out.append(self._pack_rect(r, r['w'], r['h'], r1, r2, rc))

        texts_out = []
        for t in self.texts.values():
            if t.get('hidden'):
                continue
            item = {
                'id': t['id'], 'x': r1(t['x']), 'y': r1(t['y']),
                't': t['text'], 'f': t['font'], 'sz': r1(t['size']),
                'c': rc(t['c']), 'z': t['z'], 'o': t['o'],
            }
            if t.get('space'): item['sp'] = t['space']
            if t.get('mat'): item['mat'] = t['mat']
            if t.get('extrude'): item['ex'] = [r1(v) for v in t['extrude']]
            if t.get('anim'): item['an'] = t['anim']
            texts_out.append(item)

        sprites_out = []
        used_tex = set()
        for s in self.sprites.values():
            if s.get('hidden'):
                continue
            used_tex.add(s['tex'])
            item = {
                'id': s['id'], 'x': r1(s['x']), 'y': r1(s['y']), 'w': r1(s['w']), 'h': r1(s['h']),
                'tex': s['tex'], 'c': rc(s['c']), 'z': s['z'], 'o': s['o'],
            }
            if s.get('rot'): item['rot'] = r1(s['rot'])
            if s.get('space'): item['sp'] = s['space']
            if s.get('mat'): item['mat'] = s['mat']
            sprites_out.append(item)

        lines_out = []
        for ln in self.lines.values():
            if ln.get('hidden'):
                continue
            item = {
                'id': ln['id'], 'w': r1(ln['w']), 'c': rc(ln['c']), 'z': ln['z'], 'o': ln['o'],
                'cap': ln['cap'], 'join': ln['join'], 'cl': ln['closed'],
            }
            if ln.get('pts') is not None: item['pts'] = [[r1(p[0]), r1(p[1])] for p in ln['pts']]
            if ln.get('cmds') is not None:
                item['cmds'] = [[c[0]] + [r1(v) for v in c[1:]] for c in ln['cmds']]
            if ln.get('dash'): item['dash'] = [r1(v) for v in ln['dash']]
            if ln.get('grad'): item['grad'] = [[r3(v) for v in g] for g in ln['grad']]
            if ln.get('rot'): item['rot'] = r1(ln['rot'])
            if ln.get('sx', 1.0) != 1.0 or ln.get('sy', 1.0) != 1.0:
                item['sx'] = r2(ln.get('sx', 1.0))
                item['sy'] = r2(ln.get('sy', 1.0))
            if ln.get('mat'): item['mat'] = ln['mat']
            if ln.get('space'): item['sp'] = ln['space']
            lines_out.append(item)

        # Compact lights/shadows/reflections/orbits/chains
        pl_out = []
        for l in self.point_lights.values():
            d = {'id': l['id'], 'x': r1(l['x']), 'y': r1(l['y']), 'r': r1(l['r']), 'f': r2(l['f']), 'c': rc(l['c']), 'i': r2(l['i'])}
            if 'att' in l: d['att'] = l['att']
            pl_out.append(d)
        sl_out = []
        for l in self.spot_lights.values():
            sl_out.append({'id': l['id'], 'x': r1(l['x']), 'y': r1(l['y']), 'r': r1(l['r']), 'f': r2(l['f']), 'c': rc(l['c']), 'i': r2(l['i']), 'ang': r1(l['ang']), 'in': r1(l['in']), 'out': r1(l['out'])})

        return {
            'win': dict(self.win),
            'bg': rc(self.clear_color),
            'rects': rects_out,
            'texts': texts_out,
            'sprites': sprites_out,
            'lines': lines_out,
            'pl': pl_out,
            'sl': sl_out,
            'shd': {'cfg': dict(self.shadows), 'blockers': list(self.shadow_blockers.values())},
            'ref': {'global': self.global_reflection, 'panels': list(self.planar_reflections.values())},
            'lt': dict(self.lighting),
            'vig': dict(self.vignette),
            'blm': dict(self.bloom),
            'tm': dict(self.tonemap),
            'cam': dict(self.camera),
            'orbits': list(self.orbits.values()),
            'chains': list(self.chains.values()),
            'trects': [[r1(v) for v in tr] for tr in self.transparent_rects],
            'ysort': self.y_sort,
            'usedTex': sorted(used_tex),
        }

    def _pack_rect(self, r, w, h, r1, r2, rc):
        # Compact lossless tuple: [id, x, y, w, h, r, g, b, a, z, o] + optional extras dict
        col = rc(r['c'])
        extra = {}
        if r.get('rad'): extra['rad'] = r1(r['rad'])
        if r.get('rot'): extra['rot'] = r1(r['rot'])
        if r.get('space'): extra['sp'] = r['space']
        if r.get('mat'): extra['mat'] = r['mat']
        if r.get('border'):
            bd = r['border']
            extra['bd'] = {'w': r1(bd['w']), 'c': rc(bd['c']), 'f': bd['f']}
        if r.get('extrude'): extra['ex'] = [r2(v) for v in r['extrude']]
        if r.get('anim'): extra['an'] = r['anim']
        base = [r['id'], r1(r['x']), r1(r['y']), r1(w), r1(h), col[0], col[1], col[2], col[3], r['z'], r['o']]
        if extra:
            base.append(extra)
        return base


def build_shim(rec: Recorder):
    mod = types.ModuleType('PyBitEngine.src')
    for k, v in REAL_CONSTS.items():
        setattr(mod, k, v)
    PBE_OK = REAL_CONSTS.get('PBE_OK', 0)

    # Window
    def FWindow(parent=None, title='PyBitEngine', x=0, y=0, w=800, h=600, flags=0):
        rec.win = {'w': int(w), 'h': int(h), 'title': str(title)}
        return 1001
    def FWindowClose(win=None): return PBE_OK
    def FWindowSetTransparentRects(win, rects):
        rec.transparent_rects = [list(r) for r in rects]
        return PBE_OK
    def FWindowClearTransparentRects(win):
        rec.transparent_rects = []
        return PBE_OK

    # DX12
    def FDx12Init(window, r=0.0, g=0.0, b=0.0, a=1.0):
        rec.clear_color = [float(r), float(g), float(b), float(a)]
        return 2001
    def FDx12SetFps(dx, fps): return 1
    def FDx12Free(dx): return None
    def FDx12Draw(dx): return None
    def FDx12WaitIdle(dx): return 1
    def FDx12Screenshot(dx): return (b'\x00' * (rec.win['w'] * rec.win['h'] * 4), rec.win['w'], rec.win['h'])
    def Dx12LastError(): return 0
    def FDx12Loop(dx):
        if rec.on_loop:
            rec.on_loop(rec)
        raise LoopReached()
    def FDx12SetYSort(dx, enabled=True):
        rec.y_sort = bool(enabled)
        return 1
    def FDx12SetLighting(dx, enabled=1, r=1.0, g=1.0, b=1.0, ambient=0.25):
        rec.lighting = {'enabled': int(bool(enabled)), 'r': float(r), 'g': float(g), 'b': float(b), 'ambient': float(ambient)}
        return 1
    def FDx12SetShadows(dx, enabled=1, softness=8.0):
        rec.shadows = {'enabled': int(bool(enabled)), 'softness': float(softness)}
        return 1
    def FDx12SetVignette(dx, enabled=1, intensity=0.6, radius=0.55, softness=0.65, r=0.0, g=0.0, b=0.0):
        rec.vignette = {'enabled': int(bool(enabled)), 'intensity': float(intensity), 'radius': float(radius), 'softness': float(softness), 'r': float(r), 'g': float(g), 'b': float(b)}
        return 1
    def FDx12SetBloom(dx, enabled=1, threshold=0.85, intensity=0.65, radius=1.0, soft_knee=0.5):
        rec.bloom = {'enabled': int(bool(enabled)), 'threshold': float(threshold), 'intensity': float(intensity), 'radius': float(radius), 'softKnee': float(soft_knee)}
        return 1
    def FDx12SetToneMapping(dx, mode=1, exposure=1.0):
        rec.tonemap = {'mode': int(mode), 'exposure': float(exposure)}
        return 1
    def FDx12SetPlanarReflection(dx, enabled=1, plane_y=400.0, opacity=0.42, fade_distance=240.0, blur=2.0, tint=(0.82, 0.9, 1.0)):
        rec.global_reflection = {'enabled': int(bool(enabled)), 'planeY': float(plane_y), 'opacity': float(opacity), 'fade': float(fade_distance), 'tint': list(tint)}
        return 1
    def FDx12PlanarReflectionRect(dx, id, x, y, width, height, opacity=0.42, fade_distance=240.0, blur=2.0, tint=(0.82, 0.9, 1.0)):
        rec.planar_reflections[int(id)] = {'id': int(id), 'type': 'rect', 'x': float(x), 'y': float(y), 'w': float(width), 'h': float(height), 'op': float(opacity), 'fade': float(fade_distance), 'tint': list(tint)}
        return 1
    def FDx12PlanarReflectionAttach(dx, id, kind, target_id, opacity=0.42, fade_distance=240.0, blur=2.0, tint=(0.82, 0.9, 1.0)):
        rec.planar_reflections[int(id)] = {'id': int(id), 'type': 'attach', 'kind': int(kind), 'target': int(target_id), 'op': float(opacity), 'fade': float(fade_distance), 'tint': list(tint)}
        return 1
    def FDx12PlanarReflectionPanelAttach(dx, id, kind, target_id, p0, p1, depth, opacity=0.42, fade_distance=240.0, blur=2.0, tint=(0.82, 0.9, 1.0)):
        rec.planar_reflections[int(id)] = {'id': int(id), 'type': 'panel', 'kind': int(kind), 'target': int(target_id), 'p0': [float(p0[0]), float(p0[1])], 'p1': [float(p1[0]), float(p1[1])], 'depth': float(depth), 'op': float(opacity), 'fade': float(fade_distance), 'tint': list(tint)}
        return 1
    def FDx12PlanarReflectionRemove(dx, id):
        rec.planar_reflections.pop(int(id), None)
        return PBE_OK

    # Lights
    def FDx12PointLight(dx, id, x, y, radius=160.0, falloff=2.0, r=1.0, g=1.0, b=1.0, intensity=1.0):
        rec.point_lights[int(id)] = {'id': int(id), 'x': float(x), 'y': float(y), 'r': float(radius), 'f': float(falloff), 'c': [float(r), float(g), float(b)], 'i': float(intensity)}
        return PBE_OK
    def FDx12PointLightBatch(dx, ids, records):
        ids_l = _unpack_seq(ids)
        for idx, lid in enumerate(ids_l):
            FDx12PointLight(dx, lid, *records[idx])
        return len(ids_l)
    def FDx12PointLightAttach(dx, id, kind, target_id, offset_x=0.0, offset_y=0.0):
        if int(id) in rec.point_lights:
            rec.point_lights[int(id)]['att'] = {'k': int(kind), 'id': int(target_id), 'ox': float(offset_x), 'oy': float(offset_y)}
        return PBE_OK
    def FDx12PointLightIntensity(dx, id, intensity):
        if int(id) in rec.point_lights: rec.point_lights[int(id)]['i'] = float(intensity)
        return PBE_OK
    def FDx12PointLightMove(dx, id, x, y):
        if int(id) in rec.point_lights:
            rec.point_lights[int(id)]['x'] = float(x)
            rec.point_lights[int(id)]['y'] = float(y)
        return PBE_OK
    def FDx12PointLightRemove(dx, id):
        rec.point_lights.pop(int(id), None)
        return PBE_OK
    def FDx12PointLightRemoveBatch(dx, ids):
        for lid in _unpack_seq(ids): rec.point_lights.pop(int(lid), None)
        return PBE_OK
    def FDx12PointLightCount(dx): return len(rec.point_lights)

    def FDx12SpotLight(dx, id, x, y, radius=240.0, falloff=2.0, r=1.0, g=1.0, b=1.0, intensity=1.5, angle_deg=0.0, inner_deg=25.0, outer_deg=45.0):
        rec.spot_lights[int(id)] = {'id': int(id), 'x': float(x), 'y': float(y), 'r': float(radius), 'f': float(falloff), 'c': [float(r), float(g), float(b)], 'i': float(intensity), 'ang': float(angle_deg), 'in': float(inner_deg), 'out': float(outer_deg)}
        return PBE_OK
    def FDx12SpotLightBatch(dx, ids, records):
        ids_l = _unpack_seq(ids)
        for idx, lid in enumerate(ids_l):
            FDx12SpotLight(dx, lid, *records[idx])
        return len(ids_l)
    def FDx12SpotLightDirection(dx, id, angle_deg):
        if int(id) in rec.spot_lights: rec.spot_lights[int(id)]['ang'] = float(angle_deg)
        return PBE_OK
    def FDx12SpotLightCone(dx, id, inner_deg, outer_deg):
        if int(id) in rec.spot_lights:
            rec.spot_lights[int(id)]['in'] = float(inner_deg)
            rec.spot_lights[int(id)]['out'] = float(outer_deg)
        return PBE_OK
    def FDx12SpotLightRemove(dx, id):
        rec.spot_lights.pop(int(id), None)
        return PBE_OK

    # Shadows
    def FDx12ShadowBlockerAttach(dx, id, kind, target_id):
        rec.shadow_blockers[int(id)] = {'id': int(id), 'type': 'attach', 'k': int(kind), 't': int(target_id)}
        return PBE_OK
    def FDx12ShadowBlockerAlphaAttach(dx, id, target_id, threshold=128):
        rec.shadow_blockers[int(id)] = {'id': int(id), 'type': 'alpha', 't': int(target_id)}
        return PBE_OK
    def FDx12ShadowBlockerPolygonAttach(dx, id, kind, target_id, vertices):
        rec.shadow_blockers[int(id)] = {'id': int(id), 'type': 'poly', 'k': int(kind), 't': int(target_id), 'v': [[float(p[0]), float(p[1])] for p in vertices]}
        return PBE_OK
    def FDx12ShadowBlockerRemove(dx, id):
        rec.shadow_blockers.pop(int(id), None)
        return PBE_OK
    def FDx12LineShadowAttach(dx, line_id, blocker_id=None, threshold=128):
        bid = int(blocker_id if blocker_id is not None else line_id)
        rec.shadow_blockers[bid] = {'id': bid, 'type': 'line', 't': int(line_id)}
        return PBE_OK
    def FDx12LineLightAttach(dx, light_id, line_id, offset=(0.0, 0.0)):
        if int(light_id) in rec.point_lights:
            rec.point_lights[int(light_id)]['att'] = {'k': 99, 'id': int(line_id), 'ox': float(offset[0]), 'oy': float(offset[1])}
        return PBE_OK

    # Camera
    def FDx12CameraLookAt(dx, x, y):
        rec.camera['x'] = float(x); rec.camera['y'] = float(y); return 1
    def FDx12CameraMove(dx, dx_px, dy_px):
        rec.camera['x'] += float(dx_px); rec.camera['y'] += float(dy_px); return 1
    def FDx12CameraZoom(dx, zoom):
        rec.camera['zoom'] = float(zoom); return 1
    def FDx12CameraRotation(dx, deg):
        rec.camera['rot'] = float(deg); return 1
    def FDx12CameraReset(dx):
        rec.camera.update({'x': 0.0, 'y': 0.0, 'zoom': 1.0, 'rot': 0.0, 'shake': None}); return 1
    def FDx12CameraBounds(dx, enabled, min_x=0.0, min_y=0.0, max_x=0.0, max_y=0.0):
        rec.camera['bounds'] = [float(min_x), float(min_y), float(max_x), float(max_y)] if enabled else None; return 1
    def FDx12CameraFollow(dx, kind, target_id, smooth=0.0, offset_x=0.0, offset_y=0.0):
        rec.camera['follow'] = {'k': int(kind), 'id': int(target_id), 'sm': float(smooth), 'ox': float(offset_x), 'oy': float(offset_y)}; return 1
    def FDx12CameraFollowStop(dx):
        rec.camera['follow'] = None; return 1
    def FDx12CameraShake(dx, amplitude, duration, frequency=24.0):
        rec.camera['shake'] = {'amp': float(amplitude), 'dur': float(duration), 'freq': float(frequency)}; return 1
    def FDx12CameraShakeStop(dx):
        rec.camera['shake'] = None; return 1
    def FDx12CameraGet(dx):
        return (rec.camera['x'], rec.camera['y'], rec.camera['zoom'], rec.camera['rot'])
    def FDx12CameraParallax(dx, z_min, z_max, fx, fy=None):
        rec.camera['parallax'].append([int(z_min), int(z_max), float(fx), float(fx if fy is None else fy)]); return 1
    def FDx12CameraParallaxClear(dx):
        rec.camera['parallax'] = []; return 1

    # Pack helpers
    def FPackIdRange(first, count, step=1): return [int(first + i * step) for i in range(int(count))]
    def FPackGrid(count, x0, y0, dx, dy, cols):
        return [(float(x0 + (i % cols) * dx), float(y0 + (i // cols) * dy)) for i in range(int(count))]
    def FPackCircle(count, cx, cy, rx, ry=None, start=0.0, span=1.0):
        ry = rx if ry is None else ry
        out = []
        for i in range(int(count)):
            a = (start + (i / max(1, count)) * span) * math.tau
            out.append((float(cx + math.cos(a) * rx), float(cy + math.sin(a) * ry)))
        return out
    def FPackRainbow(count, sat=1.0, val=1.0, alpha=1.0, hue0=0.0, hue_span=1.0):
        out = []
        for i in range(int(count)):
            h = (hue0 + (i / max(1, count)) * hue_span) % 1.0
            r, g, b = colorsys.hsv_to_rgb(h, sat, val)
            out.append((float(r), float(g), float(b), float(alpha)))
        return out
    def FPackRandomColors(count, lo=(0.0, 0.0, 0.0, 1.0), hi=(1.0, 1.0, 1.0, 1.0), seed=0):
        rng = random.Random(seed or 42)
        return [(rng.uniform(lo[0], hi[0]), rng.uniform(lo[1], hi[1]), rng.uniform(lo[2], hi[2]), rng.uniform(lo[3], hi[3])) for _ in range(int(count))]
    def PackIds(ids): return [int(x) for x in ids]
    def PackFloats(vals):
        out = []
        for v in vals:
            if isinstance(v, (list, tuple)): out.extend(float(x) for x in v)
            else: out.append(float(v))
        return out
    def PackColors(cols):
        out = []
        for c in cols:
            if isinstance(c, (list, tuple)):
                out.extend([float(c[0]), float(c[1]), float(c[2]), float(c[3]) if len(c) > 3 else 1.0])
            else: out.append(float(c))
        return out
    def NewFloats(n): return [0.0] * int(n)
    def NewColors(n): return [0.0] * (int(n) * 4)
    def PackGridXY(out_x, out_y, count, x0, y0, dx, dy, cols):
        for i in range(int(count)):
            out_x[i] = float(x0 + (i % cols) * dx)
            out_y[i] = float(y0 + (i // cols) * dy)
        return PBE_OK
    def PackRainbow(out, count, hue0=0.0, hue_span=1.0, sat=1.0, val=1.0, alpha=1.0):
        for i in range(int(count)):
            r, g, b = colorsys.hsv_to_rgb((hue0 + (i / max(1, count)) * hue_span) % 1.0, sat, val)
            out[i * 4:i * 4 + 4] = [r, g, b, alpha]
        return PBE_OK

    # Rects
    def FRect(id, x, y, w, h, r, g, b, a=1.0):
        rec.rects[int(id)] = {'id': int(id), 'x': float(x), 'y': float(y), 'w': float(w), 'h': float(h), 'c': [float(r), float(g), float(b), float(a)], 'z': 0, 'o': rec.next_order()}
        return PBE_OK
    def FRectRounded(id, x, y, w, h, radius, r, g, b, a=1.0):
        FRect(id, x, y, w, h, r, g, b, a)
        rec.rects[int(id)]['rad'] = float(radius)
        return PBE_OK
    def FRectBatch(ids, xy, wh, colors):
        ids_l = _unpack_seq(ids); n = len(ids_l)
        xys = _unpack_xy(xy, n); whs = _unpack_xy(wh, n); cols = _unpack_colors(colors, n)
        for i, rid in enumerate(ids_l):
            FRect(rid, xys[i][0], xys[i][1], whs[i][0], whs[i][1], *cols[i])
        return n
    def FRectBatchRange(first_id, count, xy, wh, colors):
        return FRectBatch(list(range(int(first_id), int(first_id) + int(count))), xy, wh, colors)
    def RectBatchRangeXYFast(first_id, count, x_arr, y_arr, w, h, colors, n_colors):
        for i in range(int(count)):
            ci = (i % max(1, int(n_colors))) * 4
            FRect(int(first_id) + i, x_arr[i], y_arr[i], w, h, colors[ci], colors[ci + 1], colors[ci + 2], colors[ci + 3])
        return int(count)
    def FRectRoundedBatch(ids, xy, wh, radii, colors):
        ids_l = _unpack_seq(ids); n = len(ids_l)
        xys = _unpack_xy(xy, n); whs = _unpack_xy(wh, n); rads = _unpack_seq(radii); cols = _unpack_colors(colors, n)
        for i, rid in enumerate(ids_l):
            FRectRounded(rid, xys[i][0], xys[i][1], whs[i][0], whs[i][1], float(rads[i % len(rads)]), *cols[i])
        return n
    def FRectMove(id, x=None, y=None):
        r = rec.rects.get(int(id))
        if r:
            if x is not None: r['x'] = float(x)
            if y is not None: r['y'] = float(y)
        return PBE_OK
    def FRectMoveBatch(ids, xy, mask=3):
        ids_l = _unpack_seq(ids); xys = _unpack_xy(xy, len(ids_l))
        for i, rid in enumerate(ids_l):
            r = rec.rects.get(int(rid))
            if r:
                if mask & 1: r['x'] = xys[i][0]
                if mask & 2: r['y'] = xys[i][1]
        return len(ids_l)
    def FRectSize(id, w=None, h=None):
        r = rec.rects.get(int(id))
        if r:
            if w is not None: r['w'] = float(w)
            if h is not None: r['h'] = float(h)
        return PBE_OK
    def FRectBounds(id):
        r = rec.rects.get(int(id))
        return (r['x'], r['y'], r['w'], r['h']) if r else (0.0, 0.0, 0.0, 0.0)
    def FRectColor(id, r=None, g=None, b=None, a=None):
        rt = rec.rects.get(int(id))
        if rt:
            for idx, val in enumerate((r, g, b, a)):
                if val is not None: rt['c'][idx] = float(val)
        return PBE_OK
    def FRectColorBatch(ids, colors, mask=15):
        ids_l = _unpack_seq(ids); cols = _unpack_colors(colors, len(ids_l))
        for i, rid in enumerate(ids_l):
            rt = rec.rects.get(int(rid))
            if rt:
                for k in range(4):
                    if mask & (1 << k): rt['c'][k] = cols[i][k]
        return len(ids_l)
    def FRectTransparency(id, alpha): return FRectColor(id, a=alpha)
    def FRectTransparencyBatch(ids, alphas):
        ids_l = _unpack_seq(ids); als = _unpack_seq(alphas)
        for i, rid in enumerate(ids_l): FRectColor(rid, a=float(als[i % len(als)]))
        return len(ids_l)
    def FRectRotation(id, deg):
        if int(id) in rec.rects: rec.rects[int(id)]['rot'] = float(deg)
        return PBE_OK
    def FRectRotationBatch(ids, degs):
        ids_l = _unpack_seq(ids); dl = _unpack_seq(degs)
        for i, rid in enumerate(ids_l):
            if int(rid) in rec.rects: rec.rects[int(rid)]['rot'] = float(dl[i % len(dl)])
        return len(ids_l)
    def FRectBorder(id, width, color=(0, 0, 0, 1), filled=True):
        if int(id) in rec.rects:
            c = [float(color[0]), float(color[1]), float(color[2]), float(color[3]) if len(color) > 3 else 1.0]
            rec.rects[int(id)]['border'] = {'w': float(width), 'c': c, 'f': bool(filled)}
        return PBE_OK
    def FRectBorderBatch(ids, widths, colors, filled=True):
        ids_l = _unpack_seq(ids); wl = _unpack_seq(widths); cl = _unpack_colors(colors, len(ids_l))
        fl = _unpack_seq(filled) if isinstance(filled, (list, tuple)) else [filled]
        for i, rid in enumerate(ids_l):
            FRectBorder(rid, float(wl[i % len(wl)]), cl[i], bool(fl[i % len(fl)]))
        return len(ids_l)
    def FRectExtrude(id, height, lean_x=0.0, shade_front=0.62, shade_side=0.45, bevel=0.35):
        if int(id) in rec.rects:
            rec.rects[int(id)]['extrude'] = [float(height), float(lean_x), float(shade_front), float(shade_side)]
        return PBE_OK
    def FRectExtrudeBatch(ids, extrudes):
        ids_l = _unpack_seq(ids)
        for i, rid in enumerate(ids_l):
            FRectExtrude(rid, *extrudes[i % len(extrudes)])
        return len(ids_l)
    def FRectZ(id, z):
        if int(id) in rec.rects: rec.rects[int(id)]['z'] = int(z)
        return PBE_OK
    def FRectZBatch(ids, zs):
        ids_l = _unpack_seq(ids); zl = _unpack_seq(zs)
        for i, rid in enumerate(ids_l):
            if int(rid) in rec.rects: rec.rects[int(rid)]['z'] = int(zl[i % len(zl)])
        return len(ids_l)
    def FRectSpace(id, val):
        if int(id) in rec.rects: rec.rects[int(id)]['space'] = int(val)
        return PBE_OK
    def FRectMaterial(id, val):
        if int(id) in rec.rects: rec.rects[int(id)]['mat'] = int(val)
        return PBE_OK
    def FRectMaterialBatch(ids, vals):
        ids_l = _unpack_seq(ids); vl = _unpack_seq(vals)
        for i, rid in enumerate(ids_l):
            if int(rid) in rec.rects: rec.rects[int(rid)]['mat'] = int(vl[i % len(vl)])
        return len(ids_l)
    def FRectHide(id):
        if int(id) in rec.rects: rec.rects[int(id)]['hidden'] = True
        return PBE_OK
    def FRectHideBatch(ids):
        for rid in _unpack_seq(ids): FRectHide(rid)
        return PBE_OK
    def FRectShow(id):
        if int(id) in rec.rects: rec.rects[int(id)]['hidden'] = False
        return PBE_OK
    def FRectShowBatch(ids):
        for rid in _unpack_seq(ids): FRectShow(rid)
        return PBE_OK
    def FRectRemove(id):
        rec.rects.pop(int(id), None); return PBE_OK
    def FRectRemoveBatch(ids):
        for rid in _unpack_seq(ids): rec.rects.pop(int(rid), None)
        return PBE_OK

    # Rect animations
    def _set_rect_anim(id, key, val):
        if int(id) in rec.rects:
            rec.rects[int(id)].setdefault('anim', {})[key] = val
    def FRectMoving(id, mask, speed): _set_rect_anim(id, 'mov', [int(mask), float(speed)]); return PBE_OK
    def FRectMovingBatch(ids, mask, speeds):
        ids_l = _unpack_seq(ids); sl = _unpack_seq(speeds)
        for i, rid in enumerate(ids_l): FRectMoving(rid, mask, float(sl[i % len(sl)]))
        return len(ids_l)
    def FRectStop(id, mask=3):
        if int(id) in rec.rects and 'anim' in rec.rects[int(id)]: rec.rects[int(id)]['anim'].pop('mov', None)
        return PBE_OK
    def FRectStopBatch(ids, mask=3):
        for rid in _unpack_seq(ids): FRectStop(rid, mask)
        return PBE_OK
    def FRectGoTo(id1, id2, mask, speed):
        t = rec.rects.get(int(id2))
        tx, ty = (t['x'], t['y']) if t else (0.0, 0.0)
        _set_rect_anim(id1, 'goto', [float(tx), float(ty), float(speed)])
        return PBE_OK
    def FRectFollow(id1, id2, mask, speed): _set_rect_anim(id1, 'fol', [int(id2), float(speed)]); return PBE_OK
    def FRectRandomMove(id, mask, speed): _set_rect_anim(id, 'rnd', [int(mask), float(speed)]); return PBE_OK
    def FRectRandomMoveBatch(ids, mask, speeds):
        ids_l = _unpack_seq(ids); sl = _unpack_seq(speeds)
        for i, rid in enumerate(ids_l): FRectRandomMove(rid, mask, float(sl[i % len(sl)]))
        return len(ids_l)
    def FRectPathStop(id):
        if int(id) in rec.rects and 'anim' in rec.rects[int(id)]:
            for k in ('goto', 'fol', 'rnd'): rec.rects[int(id)]['anim'].pop(k, None)
        return PBE_OK
    def FRectPathStopBatch(ids):
        for rid in _unpack_seq(ids): FRectPathStop(rid)
        return PBE_OK
    def FRectColoringBatch(ids, interval, colors, stagger=False):
        ids_l = _unpack_seq(ids)
        for i, rid in enumerate(ids_l):
            _set_rect_anim(rid, 'col', [float(interval), bool(stagger), i])
        return len(ids_l)
    def FRectColoringStopBatch(ids):
        for rid in _unpack_seq(ids):
            if int(rid) in rec.rects and 'anim' in rec.rects[int(rid)]:
                rec.rects[int(rid)]['anim'].pop('col', None)
        return PBE_OK
    def FRectTransparencyTo(id, max_alpha, speed): _set_rect_anim(id, 'fade', [float(max_alpha), float(speed)]); return PBE_OK
    def FRectTransparencyToBatch(ids, pairs):
        ids_l = _unpack_seq(ids)
        pl = pairs if isinstance(pairs[0], (list, tuple)) else [pairs]
        for i, rid in enumerate(ids_l):
            p = pl[i % len(pl)]
            FRectTransparencyTo(rid, p[0], p[1])
        return len(ids_l)
    def FRectCollider(id1, id2, cb, color=None): rec.colliders.append((int(id1), int(id2), cb, color)); return PBE_OK
    def FRectColliderStatic(id1, id2, cb, color=None): rec.colliders.append((int(id1), int(id2), cb, color)); return PBE_OK
    def FRectColliderStop(id1, id2): return PBE_OK
    def FRectColliderStopBatch(ids, cids): return PBE_OK

    # Texts
    def FText(id, x, y, text, font, size, r, g, b, a=1.0):
        rec.texts[int(id)] = {'id': int(id), 'x': float(x), 'y': float(y), 'text': str(text), 'font': str(font), 'size': float(size), 'c': [float(r), float(g), float(b), float(a)], 'z': 0, 'o': rec.next_order()}
        return PBE_OK
    def FTextBatch(ids, xy, texts, font, size, colors):
        ids_l = _unpack_seq(ids); n = len(ids_l)
        xys = _unpack_xy(xy, n); tl = [texts] if isinstance(texts, str) else list(texts); cols = _unpack_colors(colors, n)
        for i, tid in enumerate(ids_l):
            FText(tid, xys[i][0], xys[i][1], tl[i % len(tl)], font, size, *cols[i])
        return n
    def FTextContent(id, text):
        if int(id) in rec.texts: rec.texts[int(id)]['text'] = str(text)
        return PBE_OK
    def FTextMove(id, x=None, y=None):
        t = rec.texts.get(int(id))
        if t:
            if x is not None: t['x'] = float(x)
            if y is not None: t['y'] = float(y)
        return PBE_OK
    def FTextColor(id, r=None, g=None, b=None, a=None):
        t = rec.texts.get(int(id))
        if t:
            for idx, val in enumerate((r, g, b, a)):
                if val is not None: t['c'][idx] = float(val)
        return PBE_OK
    def FTextSize(id, size):
        if int(id) in rec.texts: rec.texts[int(id)]['size'] = float(size)
        return PBE_OK
    def FTextZ(id, z):
        if int(id) in rec.texts: rec.texts[int(id)]['z'] = int(z)
        return PBE_OK
    def FTextSpace(id, val):
        if int(id) in rec.texts: rec.texts[int(id)]['space'] = int(val)
        return PBE_OK
    def FTextMaterial(id, val):
        if int(id) in rec.texts: rec.texts[int(id)]['mat'] = int(val)
        return PBE_OK
    def FTextMaterialBatch(ids, vals):
        ids_l = _unpack_seq(ids); vl = _unpack_seq(vals)
        for i, tid in enumerate(ids_l):
            if int(tid) in rec.texts: rec.texts[int(tid)]['mat'] = int(vl[i % len(vl)])
        return len(ids_l)
    def FTextExtrude(id, height, lean_x=0.0, shade_front=0.62, shade_side=0.45, bevel=0.35):
        if int(id) in rec.texts: rec.texts[int(id)]['extrude'] = [float(height), float(lean_x)]
        return PBE_OK
    def FTextHide(id):
        if int(id) in rec.texts: rec.texts[int(id)]['hidden'] = True
        return PBE_OK
    def FTextHideBatch(ids):
        for tid in _unpack_seq(ids): FTextHide(tid)
        return PBE_OK
    def FTextShow(id):
        if int(id) in rec.texts: rec.texts[int(id)]['hidden'] = False
        return PBE_OK
    def FTextShowBatch(ids):
        for tid in _unpack_seq(ids): FTextShow(tid)
        return PBE_OK
    def FTextRemove(id): rec.texts.pop(int(id), None); return PBE_OK
    def FTextRemoveBatch(ids):
        for tid in _unpack_seq(ids): rec.texts.pop(int(tid), None)
        return PBE_OK
    def FTextCounter(id, fmt, val=0):
        t = rec.texts.get(int(id))
        if t:
            t['counter'] = [str(fmt), int(val)]
            t['text'] = str(fmt).replace('{}', str(int(val)))
        return PBE_OK
    def FTextCounterAdd(id, amount=1):
        t = rec.texts.get(int(id))
        if t and 'counter' in t:
            t['counter'][1] += int(amount)
            t['text'] = t['counter'][0].replace('{}', str(t['counter'][1]))
        return PBE_OK
    def _set_text_anim(id, key, val):
        if int(id) in rec.texts: rec.texts[int(id)].setdefault('anim', {})[key] = val
    def FTextMoving(id, mask, speed): _set_text_anim(id, 'mov', [int(mask), float(speed)]); return PBE_OK
    def FTextFollow(id1, id2, mask, speed): _set_text_anim(id1, 'fol', [int(id2), float(speed)]); return PBE_OK
    def FTextGoTo(id1, id2, mask, speed):
        t = rec.texts.get(int(id2))
        _set_text_anim(id1, 'goto', [float(t['x']) if t else 0.0, float(t['y']) if t else 0.0, float(speed)])
        return PBE_OK
    def FTextRandomMove(id, mask, speed): _set_text_anim(id, 'rnd', [int(mask), float(speed)]); return PBE_OK
    def FTextRandomMoveBatch(ids, mask, speeds):
        ids_l = _unpack_seq(ids); sl = _unpack_seq(speeds)
        for i, tid in enumerate(ids_l): FTextRandomMove(tid, mask, float(sl[i % len(sl)]))
        return len(ids_l)
    def FTextColoring(id, interval, colors): _set_text_anim(id, 'col', [float(interval), False, 0]); return PBE_OK
    def FTextColoringBatch(ids, interval, colors, stagger=False):
        ids_l = _unpack_seq(ids)
        for i, tid in enumerate(ids_l): _set_text_anim(tid, 'col', [float(interval), bool(stagger), i])
        return len(ids_l)
    def FTextSizing(id, speed): _set_text_anim(id, 'siz', float(speed)); return PBE_OK
    def FTextSizingStop(id):
        if int(id) in rec.texts and 'anim' in rec.texts[int(id)]: rec.texts[int(id)]['anim'].pop('siz', None)
        return PBE_OK
    def FTextTransparencyTo(id, max_a, speed): _set_text_anim(id, 'fade', [float(max_a), float(speed)]); return PBE_OK

    # Sprites & GIF
    def FSpriteLoadRGBA(rgba, width, height, stride=0):
        tid = rec.next_tex_id; rec.next_tex_id += 1
        rec.textures[tid] = {'w': int(width), 'h': int(height), 'url': rgba_to_png_data_url(bytes(rgba), int(width), int(height))}
        return tid
    def FMediaGifLoad(path):
        tid = rec.next_tex_id; rec.next_tex_id += 1
        rec.textures[tid] = {'w': 1, 'h': 1, 'isGif': True, 'gifColors': ['#ef4444', '#3b82f6']}
        return tid
    def FSpriteTex(id, x, y, tex_id, w=-1.0, h=-1.0, color=(1.0, 1.0, 1.0, 1.0)):
        tinfo = rec.textures.get(int(tex_id), {'w': 32, 'h': 32})
        rw = float(tinfo['w']) if w < 0 else float(w)
        rh = float(tinfo['h']) if h < 0 else float(h)
        rec.sprites[int(id)] = {'id': int(id), 'x': float(x), 'y': float(y), 'w': rw, 'h': rh, 'tex': int(tex_id), 'c': [float(color[0]), float(color[1]), float(color[2]), float(color[3]) if len(color) > 3 else 1.0], 'z': 0, 'o': rec.next_order()}
        return PBE_OK
    def FMediaGifSprite(sprite_id, asset_id, x, y, w=-1.0, h=-1.0, color=(1.0, 1.0, 1.0, 1.0), speed=1.0, loop_limit=0):
        return FSpriteTex(sprite_id, x, y, asset_id, w, h, color)
    def FSpriteMove(id, x=None, y=None):
        s = rec.sprites.get(int(id))
        if s:
            if x is not None: s['x'] = float(x)
            if y is not None: s['y'] = float(y)
        return PBE_OK
    def FSpriteRotation(id, deg):
        if int(id) in rec.sprites: rec.sprites[int(id)]['rot'] = float(deg)
        return PBE_OK
    def FSpriteZ(id, z):
        if int(id) in rec.sprites: rec.sprites[int(id)]['z'] = int(z)
        return PBE_OK
    def FSpriteMaterial(id, val):
        if int(id) in rec.sprites: rec.sprites[int(id)]['mat'] = int(val)
        return PBE_OK
    def FSpriteMaterialBatch(ids, vals):
        ids_l = _unpack_seq(ids); vl = _unpack_seq(vals)
        for i, sid in enumerate(ids_l):
            if int(sid) in rec.sprites: rec.sprites[int(sid)]['mat'] = int(vl[i % len(vl)])
        return len(ids_l)
    def FSpriteHide(id):
        if int(id) in rec.sprites: rec.sprites[int(id)]['hidden'] = True
        return PBE_OK
    def FSpriteHideBatch(ids):
        for sid in _unpack_seq(ids): FSpriteHide(sid)
        return PBE_OK
    def FSpriteShow(id):
        if int(id) in rec.sprites: rec.sprites[int(id)]['hidden'] = False
        return PBE_OK
    def FSpriteShowBatch(ids):
        for sid in _unpack_seq(ids): FSpriteShow(sid)
        return PBE_OK
    def FSpriteRemove(id): rec.sprites.pop(int(id), None); return PBE_OK
    def FSpriteRemoveBatch(ids):
        for sid in _unpack_seq(ids): rec.sprites.pop(int(sid), None)
        return PBE_OK

    # Lines (handles BOTH point pairs AND SVG path commands!)
    def _is_path_cmds(seq):
        return bool(seq) and isinstance(seq[0], (list, tuple)) and len(seq[0]) > 0 and isinstance(seq[0][0], str)

    def FLine(id, points, width=4.0, color=(1, 1, 1, 1), z=0, *, cap=1, join=1, miter_limit=4.0, tolerance=0.5, closed=False):
        c = [float(color[0]), float(color[1]), float(color[2]), float(color[3]) if len(color) > 3 else 1.0]
        if _is_path_cmds(points):
            cmds = [[item[0]] + [float(v) for v in item[1:]] for item in points]
            rec.lines[int(id)] = {'id': int(id), 'pts': None, 'cmds': cmds, 'w': float(width), 'c': c, 'z': int(z), 'cap': int(cap), 'join': int(join), 'closed': bool(closed), 'o': rec.next_order()}
        else:
            rec.lines[int(id)] = {'id': int(id), 'pts': [[float(p[0]), float(p[1])] for p in points], 'cmds': None, 'w': float(width), 'c': c, 'z': int(z), 'cap': int(cap), 'join': int(join), 'closed': bool(closed), 'o': rec.next_order()}
        return PBE_OK
    def FLinePath(id, commands, width=4.0, color=(1, 1, 1, 1), *, cap=1, join=1, miter_limit=4.0, tolerance=0.5, closed=False, z=0):
        return FLine(id, commands, width=width, color=color, z=z, cap=cap, join=join, miter_limit=miter_limit, tolerance=tolerance, closed=closed)
    def FLineSetPoints(id, points, closed=False):
        if int(id) in rec.lines:
            if _is_path_cmds(points):
                rec.lines[int(id)]['cmds'] = [[item[0]] + [float(v) for v in item[1:]] for item in points]
                rec.lines[int(id)]['pts'] = None
            else:
                rec.lines[int(id)]['pts'] = [[float(p[0]), float(p[1])] for p in points]
                rec.lines[int(id)]['cmds'] = None
            rec.lines[int(id)]['closed'] = bool(closed)
        return PBE_OK
    def FLineSetPath(id, commands, closed=False):
        return FLineSetPoints(id, commands, closed=closed)
    def FLineColor(id, r=None, g=None, b=None, a=None):
        ln = rec.lines.get(int(id))
        if ln:
            ln.pop('grad', None)
            if isinstance(r, (list, tuple)):
                vals = list(r) + [1.0] * (4 - len(r))
                ln['c'] = [float(vals[0]), float(vals[1]), float(vals[2]), float(vals[3])]
            else:
                for idx, val in enumerate((r, g, b, a)):
                    if val is not None: ln['c'][idx] = float(val)
        return PBE_OK
    def FLineGradient(id, stops):
        if int(id) in rec.lines:
            parsed = []
            for s in stops:
                if len(s) == 2 and isinstance(s[1], (list, tuple)):
                    col = s[1]
                    parsed.append([float(s[0]), float(col[0]), float(col[1]), float(col[2]), float(col[3]) if len(col) > 3 else 1.0])
                else:
                    parsed.append([float(s[0]), float(s[1]), float(s[2]), float(s[3]), float(s[4]) if len(s) > 4 else 1.0])
            rec.lines[int(id)]['grad'] = parsed
        return PBE_OK
    def FLineDash(id, pattern, offset=0.0):
        if int(id) in rec.lines: rec.lines[int(id)]['dash'] = [float(v) for v in pattern]
        return PBE_OK
    def FLineDashClear(id):
        if int(id) in rec.lines: rec.lines[int(id)].pop('dash', None)
        return PBE_OK
    def FLineWidth(id, w):
        if int(id) in rec.lines: rec.lines[int(id)]['w'] = float(w)
        return PBE_OK
    def FLineStyle(id, cap=1, join=1, miter_limit=4.0):
        if int(id) in rec.lines:
            rec.lines[int(id)]['cap'] = int(cap); rec.lines[int(id)]['join'] = int(join)
        return PBE_OK
    def FLineRotation(id, deg):
        if int(id) in rec.lines: rec.lines[int(id)]['rot'] = float(deg)
        return PBE_OK
    def FLineScale(id, sx=None, sy=None):
        if int(id) in rec.lines:
            if sx is not None: rec.lines[int(id)]['sx'] = float(sx)
            if sy is not None: rec.lines[int(id)]['sy'] = float(sy)
        return PBE_OK
    def FLineMaterial(id, val):
        if int(id) in rec.lines: rec.lines[int(id)]['mat'] = int(val)
        return PBE_OK
    def FLineHide(id):
        if int(id) in rec.lines: rec.lines[int(id)]['hidden'] = True
        return PBE_OK
    def FLineHideBatch(ids):
        for lid in _unpack_seq(ids): FLineHide(lid)
        return PBE_OK
    def FLineShow(id):
        if int(id) in rec.lines: rec.lines[int(id)]['hidden'] = False
        return PBE_OK
    def FLineShowBatch(ids):
        for lid in _unpack_seq(ids): FLineShow(lid)
        return PBE_OK
    def FLineRemove(id): rec.lines.pop(int(id), None); return PBE_OK
    def FLineRemoveBatch(ids):
        for lid in _unpack_seq(ids): rec.lines.pop(int(lid), None)
        return PBE_OK
    def FLineIntersectsWidget(id, kind, target_id, threshold=128):
        ln = rec.lines.get(int(id))
        if not ln or not ln.get('pts'): return False
        pts = ln['pts']
        mx = sum(p[0] for p in pts) / len(pts)
        my = sum(p[1] for p in pts) / len(pts)
        if kind == REAL_CONSTS.get('PBE_WORLD_SPRITE', 2):
            sp = rec.sprites.get(int(target_id))
            if sp:
                cx, cy = sp['x'] + sp['w'] / 2, sp['y'] + sp['h'] / 2
                d = math.hypot(mx - cx, my - cy)
                return 31 <= d <= 58
        if kind == REAL_CONSTS.get('PBE_WORLD_TEXT', 1):
            tx = rec.texts.get(int(target_id))
            if tx:
                cx, cy = tx['x'] + 45, tx['y'] + 70
                d = math.hypot(mx - cx, my - cy)
                return 24 <= d <= 60
        return False
    def FLineWidgetCollider(lid, kind, tid, cb, threshold=128): return PBE_OK

    # World
    def FWorldOrbit(obj_type, obj_id, target_type, target_id, radius, speed, phase=0.0):
        rec.orbits[(int(obj_type), int(obj_id))] = {'ot': int(obj_type), 'oid': int(obj_id), 'tt': int(target_type), 'tid': int(target_id), 'r': float(radius), 'sp': float(speed), 'ph': float(phase)}
        return 1
    def FWorldOrbitStop(obj_type, obj_id):
        rec.orbits.pop((int(obj_type), int(obj_id)), None)
        return 1
    def FWorldChainCreate(cid, obj_type, head_id, seg_ids, spacing):
        rec.chains[int(cid)] = {'id': int(cid), 'ot': int(obj_type), 'head': int(head_id), 'segs': [int(x) for x in seg_ids], 'sp': float(spacing)}
        return PBE_OK
    def FWorldChainAppend(cid, seg_id):
        if int(cid) in rec.chains: rec.chains[int(cid)]['segs'].append(int(seg_id))
        return PBE_OK
    def FWorldChainRemove(cid):
        rec.chains.pop(int(cid), None)
        return 1

    # Events
    def FNewKeyEvent(event, key, window=None, callback=None):
        rec.key_events.append((event, key, callback))
        eid = rec.next_evt_id; rec.next_evt_id += 1; return eid
    def FNewMouseWheelEvent(cb, window=None):
        eid = rec.next_evt_id; rec.next_evt_id += 1; return eid
    def FNewWidgetMouseEvent(obj_type, obj_id, event, button=0, callback=None):
        rec.widget_clicks.append((obj_type, obj_id, callback))
        eid = rec.next_evt_id; rec.next_evt_id += 1; return eid
    def FNewWidgetMouseEnterEvent(obj_type, obj_id, cb):
        eid = rec.next_evt_id; rec.next_evt_id += 1; return eid
    def FNewWidgetMouseLeaveEvent(obj_type, obj_id, cb):
        eid = rec.next_evt_id; rec.next_evt_id += 1; return eid
    def FRemoveEvent(eid): return PBE_OK
    def FRemoveWindowEvents(w=None): return PBE_OK

    for name, fn in list(locals().items()):
        if callable(fn) and name.startswith(('F', 'Dx', 'Pack', 'New', 'Rect')):
            setattr(mod, name, fn)
    return mod


# ---------------------------------------------------------------------------
# Interactive Mode Capture Recipes (100% REAL script key/collider execution!)
# ---------------------------------------------------------------------------
def capture_modes_for(ex_id: str, rec: Recorder) -> dict:
    modes = {}
    if ex_id == 'nuove-funzioni-rect':
        modes['default'] = rec.snapshot()
        rec.press_key('KEY_RIGHT', 6)
        rec.press_key('KEY_DOWN', 4)
        modes['moved'] = rec.snapshot()

    elif ex_id == 'text-showcase':
        modes['default'] = rec.snapshot()
        rec.press_key('KEY_8', 1)
        rec.press_key('KEY_7', 3)
        modes['batch_color'] = rec.snapshot()
        rec.press_key('KEY_9', 1)
        rec.press_key('KEY_6', 1)
        modes['batch_shake'] = rec.snapshot()

    elif ex_id == 'batch-rect':
        modes['grid'] = rec.snapshot()
        rec.press_key('KEY_1', 1)
        modes['coloring'] = rec.snapshot()
        rec.press_key('KEY_2', 1)
        modes['shake'] = rec.snapshot()
        rec.press_key('KEY_6', 1)
        rec.press_key('KEY_5', 1)
        modes['circle'] = rec.snapshot()

    elif ex_id in ('con-pack', 'senza-pack'):
        modes['grid'] = rec.snapshot()
        rec.press_key('KEY_1', 1)
        modes['coloring'] = rec.snapshot()
        rec.press_key('KEY_4', 1)
        rec.press_key('KEY_2', 1)
        modes['circle'] = rec.snapshot()
        rec.press_key('KEY_4', 1)
        rec.press_key('KEY_3', 1)
        modes['shake'] = rec.snapshot()

    elif ex_id == 'vignette-gpu':
        modes['preset1'] = rec.snapshot()
        rec.press_key('KEY_2', 1)
        modes['preset2'] = rec.snapshot()
        rec.press_key('KEY_3', 1)
        modes['preset3'] = rec.snapshot()
        rec.press_key('KEY_0', 1)
        modes['off'] = rec.snapshot()

    elif ex_id == 'point-light':
        modes['default'] = rec.snapshot()
        rec.press_key('KEY_1', 1)
        modes['dark'] = rec.snapshot()
        rec.press_key('KEY_3', 1)
        modes['day'] = rec.snapshot()
        rec.press_key('KEY_SPACE', 1)
        modes['off'] = rec.snapshot()

    elif ex_id == 'materiali-lit-unlit':
        modes['lit'] = rec.snapshot()
        rec.press_key('KEY_1', 1)
        modes['dark'] = rec.snapshot()
        rec.press_key('KEY_2', 1)
        rec.press_key('KEY_M', 1)
        modes['all_lit'] = rec.snapshot()
        rec.press_key('KEY_SPACE', 1)
        modes['off'] = rec.snapshot()

    elif ex_id == 'hdr-bloom-spot':
        modes['aces'] = rec.snapshot()
        rec.press_key('KEY_T', 1)
        modes['reinhard'] = rec.snapshot()
        rec.press_key('KEY_T', 1)
        modes['raw'] = rec.snapshot()
        rec.press_key('KEY_T', 1)  # back to ACES
        rec.press_key('KEY_B', 1)
        modes['nobloom'] = rec.snapshot()

    elif ex_id == 'ombre-riflessi':
        modes['all'] = rec.snapshot()
        rec.press_key('KEY_O', 1)
        modes['noshadow'] = rec.snapshot()
        rec.press_key('KEY_O', 1)
        rec.press_key('KEY_R', 1)
        modes['noreflect'] = rec.snapshot()
        rec.press_key('KEY_R', 1)
        rec.press_key('KEY_M', 1)
        rec.press_key('KEY_N', 1)
        modes['moved'] = rec.snapshot()

    elif ex_id == 'camera-2d':
        modes['follow'] = rec.snapshot()
        rec.press_key('KEY_E', 3)
        modes['zoom_in'] = rec.snapshot()
        rec.press_key('KEY_R', 1)
        rec.press_key('KEY_X', 2)
        modes['rotated'] = rec.snapshot()
        rec.press_key('KEY_R', 1)
        rec.press_key('KEY_SPACE', 1)
        modes['shake'] = rec.snapshot()

    elif ex_id == 'linee-dx12':
        modes['hero_a'] = rec.snapshot()
        rec.press_key('KEY_P', 1)
        rec.press_key('KEY_D', 1)
        modes['hero_b'] = rec.snapshot()
        rec.press_key('KEY_P', 1)
        rec.press_key('KEY_D', 1)
        rec.press_key('KEY_H', 1)
        modes['probe_hit'] = rec.snapshot()
        rec.press_key('KEY_SPACE', 1)
        rec.press_key('KEY_S', 1)
        modes['rotated'] = rec.snapshot()

    elif ex_id == 'snake-2-5d':
        modes['play'] = rec.snapshot()
        rec.press_key('KEY_SPACE', 1)
        modes['shake'] = rec.snapshot()
        # Trigger real wall collision callback -> authentic Game Over overlay!
        for c_id1, c_id2, cb, _col in list(rec.colliders):
            # Wall colliders are registered right after pickup collider
            if c_id1 != 200 and callable(cb):
                try:
                    cb()
                    break
                except Exception:
                    pass
        modes['gameover'] = rec.snapshot()

    elif ex_id == 'presentazione-pbe':
        # Pause autoplay immediately so background thread never races with our chapter stepping!
        rec.press_key('KEY_SPACE', 1)
        modes['cap1'] = rec.snapshot()
        rec.press_key('KEY_RIGHT', 1)
        modes['cap2'] = rec.snapshot(max_rects=520)
        rec.press_key('KEY_RIGHT', 1)
        modes['cap3'] = rec.snapshot()
        rec.press_key('KEY_RIGHT', 1)
        modes['cap4'] = rec.snapshot()
        rec.press_key('KEY_RIGHT', 1)
        modes['cap5'] = rec.snapshot()

    elif ex_id == 'esplosione-desktop':
        modes['incoming'] = rec.snapshot()
        # Move projectile to exact impact center (CENTER = 820, 400 -> top-left 795, 391)
        # so LIGHT_IMPACT (attached to PROJECTILE 800) illuminates the crater center!
        if 800 in rec.rects:
            rec.rects[800]['x'] = 820.0 - 25.0
            rec.rects[800]['y'] = 400.0 - 9.0
        # Trigger the real impact collider -> spawns _animate_breach (40 steps * 0.025s = 1.0s)
        rec.trigger_collider()
        time.sleep(1.25)
        modes['breach'] = rec.snapshot()
        # KEY_2 switches to AMBIENTS[2] = magma ((1.00, 0.55, 0.35), 0.34)
        rec.press_key('KEY_2', 1)
        modes['dark'] = rec.snapshot()

    return modes


# ---------------------------------------------------------------------------
# Execute ALL 15 Real Python Scripts & Serialize Captured Scenes
# ---------------------------------------------------------------------------
MAP = [
    ('nuove-funzioni-rect', 'esempio_nuove_funzioni_rect_*.py'),
    ('text-showcase', 'esempio_text_*.py'),
    ('batch-rect', 'esempio_batch_rect_*.py'),
    ('con-pack', 'esempio_con_pack_*.py'),
    ('senza-pack', 'esempio_senza_pack_*.py'),
    ('vignette-gpu', 'esempio_vignette_*.py'),
    ('point-light', 'esempio_point_light_*.py'),
    ('materiali-lit-unlit', 'esempio_materiali_*.py'),
    ('hdr-bloom-spot', 'esempio_hdr_bloom_spot_*.py'),
    ('ombre-riflessi', 'esempio_ombre_riflessi_*.py'),
    ('camera-2d', 'esempio_camera_*.py'),
    ('linee-dx12', 'esempio_linee_*.py'),
    ('snake-2-5d', 'esempio_snake_2_5d_*.py'),
    ('presentazione-pbe', 'presentazione_pybitengine_*.py'),
    ('esplosione-desktop', 'demo_esplosione_desktop_*.py'),
]

# Shim ctypes.WinDLL cleanly on Linux for presentazione_pybitengine.py
orig_windll = getattr(ctypes, 'WinDLL', None)
ctypes.WinDLL = lambda *a, **kw: types.SimpleNamespace(PostMessageW=lambda *a2, **kw2: 1)

all_captured = {}
failures = []

for ex_id, pattern in MAP:
    path = glob.glob('public/assets/aistudio/' + pattern)[0]
    src = open(path, encoding='utf-8').read()
    captured_modes = {}

    def _on_loop(r_inst, eid=ex_id):
        captured_modes.update(capture_modes_for(eid, r_inst))

    rec = Recorder(on_loop=_on_loop)
    shim = build_shim(rec)
    pkg = types.ModuleType('PyBitEngine')
    pkg.__path__ = []
    pkg.src = shim
    for k in dir(shim):
        if not k.startswith('__'):
            setattr(pkg, k, getattr(shim, k))
    sys.modules['PyBitEngine'] = pkg
    sys.modules['PyBitEngine.src'] = shim

    g = {'__name__': '__main__', '__file__': path}
    old_argv = sys.argv
    sys.argv = [path]
    status = 'OK'
    try:
        exec(compile(src, path, 'exec'), g)
    except LoopReached:
        status = 'LOOP_OK'
    except SystemExit as e:
        status = f'SYSEXIT({e.code})'
    except Exception as e:
        status = f'ERR: {type(e).__name__}: {e}'
        failures.append((ex_id, status))
    finally:
        sys.argv = old_argv

    if not captured_modes:
        captured_modes['default'] = rec.snapshot()

    # Collect ONLY textures referenced by captured modes
    used_tex_ids = set()
    for m_snap in captured_modes.values():
        used_tex_ids.update(m_snap.get('usedTex', []))
    textures_out = {str(tid): rec.textures[tid] for tid in sorted(used_tex_ids) if tid in rec.textures}

    all_captured[ex_id] = {
        'modes': captured_modes,
        'textures': textures_out,
    }

    first_mode = next(iter(captured_modes.values()))
    print(
        f"{ex_id:22s} | {status:10s} | modes={list(captured_modes.keys())} | "
        f"{first_mode['win']['w']}x{first_mode['win']['h']} bg={first_mode['bg']} "
        f"rects={len(first_mode['rects'])} texts={len(first_mode['texts'])} "
        f"sprites={len(first_mode['sprites'])} lines={len(first_mode['lines'])} "
        f"pl={len(first_mode['pl'])} sl={len(first_mode['sl'])} tex={len(textures_out)}"
    )

if orig_windll is not None:
    ctypes.WinDLL = orig_windll

os.makedirs('src/data', exist_ok=True)
out_path = 'src/data/capturedOfficialScenes.json'
with open(out_path, 'w', encoding='utf-8') as f:
    json.dump(all_captured, f, separators=(',', ':'))

size_kb = os.path.getsize(out_path) / 1024.0
print(f"\nWrote {out_path} ({size_kb:.1f} KB). Failures: {len(failures)}")
if failures:
    for f_id, err in failures:
        print("  FAIL:", f_id, err)
    sys.exit(1)
