#!/usr/bin/env python3
"""
Enrich src/data/pbeCatalog.json with 100% C-verified prototypes, validation rules,
native runtime behaviors, limits, error codes, and module architecture notes
extracted directly from the attached v2 C/H source files.
"""

import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOG_PATH = os.path.join(ROOT, "src", "data", "pbeCatalog.json")

V2_C_FILES = [
    "public/assets/aistudio/pbe_audio_8fe4a7e8.c",
    "public/assets/aistudio/pbe_audio_343385aa.h",
    "public/assets/aistudio/pbe_dx12_a912a128.c",
    "public/assets/aistudio/pbe_event_8165ce31.c",
    "public/assets/aistudio/pbe_line_04eaa393.c",
    "public/assets/aistudio/pbe_media_acdc5bdb.c",
    "public/assets/aistudio/pbe_media_ead8dd92.h",
    "public/assets/aistudio/pbe_pack_11845fb0.c",
    "public/assets/aistudio/pbe_particle_005a247f.c",
    "public/assets/aistudio/pbe_particle_eb825fad.h",
    "public/assets/aistudio/pbe_rect_a69ced17.c",
    "public/assets/aistudio/pbe_scene_4a8e08c4.h",
    "public/assets/aistudio/pbe_sprite_1463af53.c",
    "public/assets/aistudio/pbe_text_db9120c7.c",
    "public/assets/aistudio/pbe_window_8cd9e28e.c",
    "public/assets/aistudio/pbe_world_289548b3.c",
    "public/assets/aistudio/pbe_world_b4587462.h",
]


def strip_comments_and_pp(txt: str) -> str:
    clean = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group(0).count("\n"), txt, flags=re.S)
    clean = re.sub(r"//.*", "", clean)
    out = []
    in_pp = False
    for line in clean.splitlines():
        s = line.strip()
        if in_pp:
            in_pp = s.endswith("\\")
            out.append("")
            continue
        if s.startswith("#"):
            in_pp = s.endswith("\\")
            out.append("")
            continue
        out.append(line)
    return "\n".join(out)


def parse_c_prototypes(paths):
    """Extract top-level non-static C function definitions and header prototypes."""
    defs = {}
    decls = {}

    for rel in paths:
        full = os.path.join(ROOT, rel)
        txt = open(full, encoding="utf-8", errors="replace").read()
        src = strip_comments_and_pp(txt)

        depth = 0
        buf = []
        in_str = False
        str_ch = ""
        i = 0
        n = len(src)
        while i < n:
            ch = src[i]
            if in_str:
                if ch == "\\" and i + 1 < n:
                    i += 2
                    continue
                if ch == str_ch:
                    in_str = False
                i += 1
                continue
            if ch in ('"', "'"):
                in_str = True
                str_ch = ch
                if depth == 0:
                    buf.append(ch)
                i += 1
                continue
            if ch == "{":
                if depth == 0:
                    header = " ".join("".join(buf).split())
                    if "(" in header and header.endswith(")"):
                        sig_pair = parse_header_sig(header)
                        if sig_pair:
                            fname, sig = sig_pair
                            defs[fname] = sig
                    buf = []
                depth += 1
            elif ch == "}":
                depth = max(0, depth - 1)
                if depth == 0:
                    buf = []
            elif ch == ";" and depth == 0:
                stmt = " ".join("".join(buf).split())
                if rel.endswith(".h") and "(" in stmt and stmt.endswith(")"):
                    sig_pair = parse_header_sig(stmt)
                    if sig_pair:
                        fname, sig = sig_pair
                        decls[fname] = sig
                buf = []
            else:
                if depth == 0:
                    buf.append(ch)
            i += 1

    # Merge: definitions take precedence over header declarations
    merged = dict(decls)
    merged.update(defs)
    return merged


def parse_header_sig(header: str):
    if re.match(r"^(static|typedef|struct|enum|union|extern\s+\"C\"|_Static_assert)\b", header):
        return None
    h2 = re.sub(r"__declspec\s*\([^)]*\)\s*", "", header)
    h2 = re.sub(r"\bPBE_[A-Z0-9_]+_API\s+", "", h2)
    h2 = re.sub(r"\bextern\s+", "", h2)
    h2 = re.sub(r"\bWINAPI\s+", "", h2)
    h2 = re.sub(r"\bCALLBACK\s+", "", h2)
    h2 = h2.strip()
    m = re.match(r"^(.+?)\s*(\*?)\s*([A-Za-z_][A-Za-z0-9_]*)\s*\((.*)\)$", h2)
    if not m:
        return None
    ret = m.group(1).strip()
    star = m.group(2)
    fname = m.group(3)
    params = " ".join(m.group(4).split())
    if fname in ("if", "for", "while", "switch", "sizeof", "return", "else"):
        return None
    if any(tok in ret.split() for tok in ("return", "else", "case", "goto", "static", "typedef")):
        return None
    if star:
        sig = f"{ret} *{fname}({params})"
    elif ret.endswith("*"):
        sig = f"{ret[:-1].strip()} *{fname}({params})"
    else:
        sig = f"{ret} {fname}({params})"
    return fname, sig


# Exact C-verified enrichment rules keyed by C export symbol name (or Python fn stem)
C_EXACT_ENRICHMENTS = {
    # ---------------- PBE_PARTICLE ----------------
    "ParticleEmitterCreate": {
        "nativeBehavior": "Alloca un nuovo `Emitter` (128 byte, capacità iniziale 16 con raddoppio) in `pbe_particle.dll` sotto `CRITICAL_SECTION`. Default nativi C: `cone_angle = -90°` (verso l'alto), `cone_spread = 360°`, `speed = [40, 120] px/s`, `size = 6.0 -> 2.0 px`, `color = (1.0, 0.8, 0.3, 1.0) -> (1.0, 0.2, 0.0, 0.0)`, `life = [0.4, 1.0] s`, `rate = 60/s`, `material = PBE_MATERIAL_UNLIT`, `emitting = 0` (fermo finché non chiami `Start` o `Burst`), RNG deterministico `XorShift64` seedato da `id`. Se `max_particles == 0`, applica default `1024`.",
        "validationRules": [
            "`x` e `y` devono essere float finiti (`isfinite`), altrimenti `PBE_ERR_INVALID_ARG (-5)`.",
            "Richiede motore DX12 agganciato (`g_attached != 0`), altrimenti `PBE_ERR_NOT_INITIALIZED (-1)`.",
            "`id` già presente ritorna `PBE_ERR_DUPLICATE_ID (-2)`; superamento di `PBE_PARTICLE_LIMIT_EMITTERS` ritorna `PBE_ERR_OUT_OF_MEMORY (-4)`.",
        ],
        "limits": [
            "Ogni particella vive in un blocco SoA contiguo da 76 byte/slot (allineamento 16 byte per array, capacità iniziale 256 con raddoppio, `VirtualAlloc` sopra 256 KiB).",
            "`max_particles == 0` imposta automaticamente il tetto dell'emitter a `1024` particelle vive contemporanee.",
        ],
    },
    "ParticleEmitterConfig": {
        "nativeBehavior": "Converte `cone_angle_deg` e `cone_spread_deg` in radianti (`DEG2RAD`), aggiorna velocità, vita e frequenza di emissione dell'emitter e ricalcola il flag atomico `g_has_motion` (`SyncMotionLocked`) così il timer DX12 resta attivo solo quando ci sono particelle vive o emitter accesi con `rate > 0`.",
        "validationRules": [
            "Tutti i float devono essere finiti; `speed_min >= 0`, `speed_max >= speed_min`, `life_min > 0`, `life_max >= life_min`, `rate >= 0`, altrimenti `PBE_ERR_INVALID_ARG (-5)`.",
            "In fase di spawn la durata minima di una particella viene clampata internamente a `0.01 s` per evitare divisioni per zero.",
        ],
        "limits": [
            "Nel passo di simulazione (`PbeParticleMotionStepDt`), `dt` viene clampato a `0.25 s` e ogni emitter può generare al massimo `4096` nuove particelle per singolo frame.",
        ],
    },
    "ParticleEmitterBurst": {
        "nativeBehavior": "Invoca `SpawnOneLocked` per `count` iterazioni sotto lock, notifica internamente il renderer (flag interni di movimento e risveglio frame) se è stata spawnata almeno una particella e restituisce il conteggio reale di particelle create (`int >= 0`).",
        "validationRules": [
            "Rispetta sia `max_particles` dell'emitter sia il tetto globale `PBE_PARTICLE_LIMIT_PARTICLES`: se il tetto è raggiunto, il burst si ferma in sicurezza e ritorna il numero parziale effettivamente spawnato.",
            "Ritorna `PBE_ERR_NOT_FOUND (-3)` se l'emitter non esiste o `PBE_ERR_NOT_INITIALIZED (-1)` se DX12 non è agganciato.",
        ],
    },
    "ParticleEmitterBlend": {
        "nativeBehavior": "Imposta la modalità di blending (`PBE_BLEND_ALPHA=0`, `PBE_BLEND_ADDITIVE=1`, `PBE_BLEND_MULTIPLY=2`) sull'emitter. Le nuove particelle copiano questo valore nello stream SoA al momento dello spawn; le particelle già vive mantengono il blend che avevano alla nascita.",
        "validationRules": ["`blend_mode` deve essere `< PBE_BLEND_MODE_COUNT (3)`, altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    "ParticleEmitterClip": {
        "nativeBehavior": "Assegna uno slot di clipping hardware (`0` = nessun clip, `1..255` = scissor registrato con `FDx12ClipRect`) alle nuove particelle emesse dall'emitter.",
        "validationRules": ["`clip_id` deve essere `< PBE_CLIP_RECT_MAX (256)`, altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    "ParticleEmitterMaterial": {
        "nativeBehavior": "Imposta `PBE_MATERIAL_LIT (0)` o `PBE_MATERIAL_UNLIT (1)` per le nuove particelle (di default gli emitter nascono `UNLIT` per brillare indipendentemente dalle luci 2D).",
        "validationRules": ["`material` deve essere `0` o `1` (`<= PBE_MATERIAL_UNLIT`), altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    "ParticleEmitterSpace": {
        "nativeBehavior": "Imposta lo spazio di coordinate (`PBE_SPACE_WORLD=0` o `PBE_SPACE_HUD=1`) copiato nei flag GPU delle nuove particelle (`PBE_RECT_GPU_HUD`).",
        "validationRules": ["`space` deve essere `0` o `1` (`<= PBE_SPACE_HUD`), altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    "ParticleEmitterRemove": {
        "nativeBehavior": "Rimuove l'emitter in O(1) tramite swap-remove e rimuove immediatamente tutte le particelle ancora vive appartenenti a quell'emitter, aggiornando `emitter_idx` delle particelle dell'emitter spostato e risvegliando il renderer.",
        "validationRules": ["Ritorna `PBE_ERR_NOT_FOUND (-3)` se `id` non esiste."],
    },
    "ParticleClearAll": {
        "nativeBehavior": "Azzera `g_emitter_count = 0`, `g_p_count = 0` e `g_has_motion = 0` in O(1) mantenendo i buffer SoA allocati per riutilizzo zero-alloc; chiama `FParticleMemoryTrim()` se vuoi liberare la memoria.",
        "limits": ["Non libera RAM/VM fino a `FParticleMemoryTrim()` o chiusura DX12 (`PbeParticleClose`)."],
    },
    "ParticleFreeTag": {
        "nativeBehavior": "Scorre gli emitter in ordine inverso ed elimina tutti quelli creati con `tag`, distruggendo contestualmente anche le rispettive particelle vive. Ritorna il numero di emitter eliminati.",
        "validationRules": ["`tag == 0` viene ignorato intenzionalmente e ritorna `0` (il tag 0 è riservato agli oggetti permanenti non taggati)."],
    },
    "ParticleMemoryStats": {
        "nativeBehavior": "Popola 8 `uint64_t` sotto lock: `[bytes_totali, vm_bytes, particle_cap, particle_count, emitter_cap, emitter_count, limit_particles, flags]` dove `flags` bit 0 = `is_vm` (VirtualAlloc) e bit 1 = `attached`.",
    },
    # ---------------- PBE_AUDIO ----------------
    "AudioBusVolume": {
        "nativeBehavior": "Imposta il guadagno del submix voice XAudio2 del bus specificato (`0=MASTER`, `1=MUSIC`, `2=SFX`, `3=UI`). Su `MASTER` agisce direttamente sul MasteringVoice, sugli altri sui rispettivi SubmixVoice.",
        "validationRules": [
            "`bus` deve essere `< PBE_AUDIO_BUS_COUNT (4)` e `volume` compreso in `[0.0, 4.0]` (fino a +400% gain), altrimenti `PBE_ERR_INVALID_ARG (-5)`.",
        ],
    },
    "AudioSetPitch": {
        "nativeBehavior": "Imposta il frequency ratio XAudio2 sulla traccia/voce (e sulle future riproduzioni della traccia) tramite `IXAudio2SourceVoice_SetFrequencyRatio`.",
        "validationRules": [
            "`ratio` deve essere rigorosamente in `[AUDIO_MIN_PITCH (0.0625), AUDIO_MAX_PITCH (4.0)]` (da -4 a +2 ottave), altrimenti `PBE_ERR_INVALID_ARG (-5)`.",
        ],
    },
    "AudioStreamOpen": {
        "nativeBehavior": "Delega a `AudioStreamOpenBus(id, path, loop, PBE_AUDIO_BUS_MUSIC)`. Alloca un ring-buffer triplo da `3 × 64 KiB` (`192 KiB` totali), avvia un thread worker dedicato (`AudioStreamThreadProc`) che decodifica PCM 16-bit via Media Foundation `IMFSourceReader` e alimenta una `IXAudio2SourceVoice` senza mai caricare l'intero file in RAM. Esegue auto-recovery se il device audio era perso.",
        "validationRules": [
            "`path` non vuoto; se `id` è già aperto ritorna errore; in caso di fallimento Media Foundation restituisce `PBE_AUDIO_ERR_DECODE`.",
        ],
        "limits": [
            "Ring buffer fisso per stream: `AUDIO_STREAM_BUFFERS = 3` chunk da `AUDIO_STREAM_CHUNK_BYTES = 65536` byte (192 KiB per stream attivo).",
        ],
    },
    "AudioStreamOpenBus": {
        "nativeBehavior": "Apre uno stream audio su thread worker dedicato con ring buffer `3 × 64 KiB` (Media Foundation `IMFSourceReader` -> PCM 16-bit -> `IXAudio2SourceVoice` con `MaxFrequencyRatio = 4.0`) indirizzato al bus specificato (`MASTER/MUSIC/SFX/UI`).",
        "validationRules": [
            "`bus < 4` e `path` valido, altrimenti `PBE_ERR_INVALID_ARG (-5)`.",
        ],
    },
    "AudioStreamStop": {
        "nativeBehavior": "Alias diretto di `AudioStreamClose(id)` in C: segnala `stop_req`, svuota e distrugge la SourceVoice, esegue `WaitForSingleObject` sul thread worker e libera i 3 chunk da 64 KiB.",
    },
    "AudioSetSpatial": {
        "nativeBehavior": "Calcola attenuazione quadratica 2D `norm = hypot(dx, dy) / max_dist`, `vol = (norm >= 1) ? 0 : (1 - norm)^2` e pan stereo `clamp((src_x - listener_x) / max_dist, -1.0, 1.0)`. Funziona in modo trasparente sia su `AudioStream` che su tracce/voci standard.",
        "validationRules": ["`max_dist` deve essere `> 0.0`, altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    "AudioFadeTo": {
        "nativeBehavior": "Accoda una rampa lineare di volume basata su `QueryPerformanceCounter` gestita dal thread background `AudioFadeThreadProc` (che si auto-termina quando non restano fade attivi).",
        "validationRules": ["`target_vol` in `[0.0, 4.0]` e `duration_s >= 0.0` (`duration_s == 0` applica immediatamente il volume target)."],
    },
    "AudioStreamFadeTo": {
        "nativeBehavior": "Accoda una rampa lineare di volume su uno stream attivo nel thread `AudioFadeThreadProc` usando QPC ad alta risoluzione.",
        "validationRules": ["`target_vol` in `[0.0, 4.0]` e `duration_s >= 0.0`."],
    },
    "AudioIsLost": {
        "nativeBehavior": "Legge atomicamente il flag di errore critico XAudio2 impostato dalla callback `OnCriticalError` (es. disconnessione cuffie USB/Bluetooth o reset del driver audio Windows).",
    },
    "AudioRecover": {
        "nativeBehavior": "Ferma e joina il thread dei fade e gli stream attivi, ricrea `IXAudio2`, il MasteringVoice e i 3 SubmixVoice (`MUSIC/SFX/UI`) preservando i PCM caricati in RAM e i volumi dei bus.",
    },
    # ---------------- PBE_DX12 ----------------
    "Dx12ClipRect": {
        "nativeBehavior": "Registra uno scissor rect hardware `D3D12_RECT` in coordinate pixel viewport (`floorf(x), floorf(y), ceilf(x+w), ceilf(y+h)`) nello slot `clip_id` (1..255) e forza un nuovo frame (`RequestRender`).",
        "validationRules": [
            "`clip_id` deve essere compreso tra `1` e `255` (`clip_id == 0 || clip_id >= PBE_CLIP_RECT_MAX (256)` ritorna `PBE_ERR_INVALID_ARG (-5)` perché lo slot 0 è riservato a 'nessun clip').",
            "`x, y, w, h` finiti e `w >= 0`, `h >= 0`.",
        ],
        "limits": ["Massimo `255` clip rect simultanei (`PBE_CLIP_RECT_MAX = 256`, slot `0` = disabilitato)."],
    },
    "Dx12ClipRectClear": {
        "nativeBehavior": "Disattiva e azzera lo slot scissor `clip_id` (`1..255`) e pianifica un ridisegno.",
        "validationRules": ["`clip_id` deve essere in `1..255`, altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    "Dx12SetTimeScale": {
        "nativeBehavior": "Imposta il moltiplicatore temporale globale `d->time_scale` applicato al `dt` di tutte le animazioni native (Rect, Text, Sprite, Line, World, Media, Particle). `0.0` congela le animazioni senza fermare il rendering.",
        "validationRules": ["`scale` deve essere finito e `>= 0.0` (nessun cap superiore in C; valori negativi o NaN ritornano `PBE_ERR_INVALID_ARG (-5)`)."],
    },
    "Dx12SetColorSpace": {
        "nativeBehavior": "Seleziona `PBE_COLORSPACE_SRGB (0)` o `PBE_COLORSPACE_LINEAR (1)`. Quando si passa a `LINEAR` e la pipeline luci/HDR non è ancora inizializzata, chiama automaticamente `CreateLightPipelines(d)`.",
        "validationRules": ["`mode` deve essere `0` o `1` (`<= PBE_COLORSPACE_LINEAR`), altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    "Dx12IsDeviceLost": {
        "nativeBehavior": "Legge atomicamente `d->device_lost` (`InterlockedCompareExchange`), impostato quando `Present` o `ExecuteCommandLists` restituiscono `DXGI_ERROR_DEVICE_REMOVED` / `DXGI_ERROR_DEVICE_RESET`.",
    },
    "Dx12Recover": {
        "nativeBehavior": "Ricostruisce il device D3D12, la swapchain e tutti i PSO preservando lo stato CPU (luci, ombre, riflessi, bloom, color space, time scale, formato rect e scene CPU), rilasciando pulitamente le risorse COM GPU e marcando tutte le texture e scene dirty per il re-upload automatico.",
        "validationRules": [
            "DEVE essere chiamata dallo stesso thread proprietario della finestra (`GetCurrentThreadId() == d->window_thread`), altrimenti ritorna `PBE_ERR_INVALID_ARG (-5)`.",
        ],
    },
    # ---------------- PBE_WORLD ----------------
    "WorldAttach": {
        "nativeBehavior": "Registra un legame gerarchico figlio->padre in `pbe_world.dll` con offset locali `(off_x, off_y, off_rot)`. Se `flags == 0`, applica automaticamente `PBE_ATTACH_ALL (3 = POS|ROT)`. Ogni step propaga le trasformazioni nello spazio mondo.",
        "validationRules": [
            "Rifiuta auto-parenting (`child_type == parent_type && child_id == parent_id` -> `PBE_ERR_INVALID_ARG (-5)`), tipi non validi o offset non finiti.",
        ],
    },
    "WorldRaycast": {
        "nativeBehavior": "Normalizza `(dx, dy)` in precisione `double`, scansiona le famiglie selezionate da `type_mask` (`PBE_QUERY_RECT|TEXT|SPRITE|LINE`) ed esegue intersezione esatta raggio-OBB (Oriented Bounding Box con rotazione) ritornando il primo hit più vicino entro `max_dist`.",
        "validationRules": [
            "`max_dist >= 0` e lunghezza direzione `hypot(dx, dy) > 1e-12`, altrimenti `PBE_ERR_INVALID_ARG (-5)`.",
            "Salta automaticamente gli oggetti nascosti a meno che `type_mask` includa `PBE_QUERY_INCLUDE_HIDDEN (0x100)`.",
        ],
    },
    "WorldRaycastAll": {
        "nativeBehavior": "Esegue intersezione raggio-OBB (con rotazione) su tutti gli oggetti corrispondenti a `type_mask` entro `max_dist`, ordina gli hit per distanza crescente e li copia nei buffer di output fino a `max_results`.",
        "validationRules": [
            "`max_dist >= 0` e `hypot(dx, dy) > 1e-12`, altrimenti `PBE_ERR_INVALID_ARG (-5)`.",
            "Include oggetti nascosti solo se è impostato il bit `PBE_QUERY_INCLUDE_HIDDEN (0x100)`.",
        ],
    },
    "WorldQueryRect": {
        "nativeBehavior": "Normalizza automaticamente `w < 0` o `h < 0` (traslando `x/y`) ed esegue test di intersezione `WorldRoundedObbIntersect` contro gli OBB ruotati delle entità filtrate da `type_mask`.",
        "validationRules": [
            "Coordinate finite; entità nascoste escluse di default salvo bit `PBE_QUERY_INCLUDE_HIDDEN (0x100)`.",
        ],
    },
    "WorldQueryCircle": {
        "nativeBehavior": "Calcola la distanza quadratica minima dal centro `(cx, cy)` all'OBB ruotato di ciascun oggetto filtrato da `type_mask` e raccoglie tutti quelli con `d^2 <= radius^2`.",
        "validationRules": [
            "`radius >= 0.0` e coordinate finite, altrimenti `PBE_ERR_INVALID_ARG (-5)`. Salta oggetti nascosti senza `PBE_QUERY_INCLUDE_HIDDEN (0x100)`.",
        ],
    },
    # ---------------- PBE_TEXT ----------------
    "TextLoadFont": {
        "nativeBehavior": "Carica un file `.ttf`/`.otf` direttamente dal disco tramite DirectWrite (`IDWriteFactory_CreateFontFileReference` + `IDWriteFontFile_Analyze` + `IDWriteFactory_CreateFontFace`) senza installarlo in Windows e lo registra sotto `alias` nella cache glifi SDF.",
        "validationRules": [
            "`path` e `alias` non vuoti (`PBE_ERR_INVALID_ARG`); file inesistente o non supportato ritorna `PBE_ERR_NOT_FOUND (-3)`.",
        ],
    },
    "TextOutline": {
        "nativeBehavior": "Alloca lazy l'array `PbeTextEffect` (32 byte/slot, costo zero finché non usato) e scrive `outline_width` e `outline_rgba` nello StructuredBuffer GPU letto dallo shader SDF per tracciare il contorno senza duplicare i glifi.",
        "validationRules": [
            "`width` DEVE essere in `[0.0, 0.45]` (unità di soglia SDF, NON pixel! Valori `> 0.45` o `< 0` ritornano `PBE_ERR_INVALID_ARG (-5)`).",
        ],
        "minimalExampleF": "from PyBitEngine import FTextOutline\nres = FTextOutline(1, 0.16)",
        "fullExampleF": "from PyBitEngine import FTextOutline\nres = FTextOutline(\n    1,\n    0.16,\n    r=0.04,\n    g=0.06,\n    b=0.12,\n    a=1.0,\n)",
        "minimalExampleC": "from PyBitEngine import TextOutline\nres = TextOutline(1, 0.16, 0.04, 0.06, 0.12, 1.0)",
        "fullExampleC": "from PyBitEngine import TextOutline\nres = TextOutline(\n    1,\n    0.16,\n    0.04,\n    0.06,\n    0.12,\n    1.0,\n)",
    },
    "TextShadow": {
        "nativeBehavior": "Configura drop-shadow SDF in `PbeTextEffect` (32 byte lazy): offset `(dx, dy)`, colore `RGBA8` e morbidezza `softness` campionati nel pixel shader SDF. Si attiva solo se `a > 0` e almeno uno tra `dx, dy, softness` è non nullo.",
        "validationRules": [
            "`softness` DEVE essere in `[0.0, 0.45]` (unità SDF), altrimenti `PBE_ERR_INVALID_ARG (-5)`.",
        ],
        "minimalExampleC": "from PyBitEngine import TextShadow\nres = TextShadow(1, 2.0, 3.0, 0.0, 0.0, 0.0, 0.7, 0.12)",
        "fullExampleC": "from PyBitEngine import TextShadow\nres = TextShadow(\n    1,\n    2.0,\n    3.0,\n    0.0,\n    0.0,\n    0.0,\n    0.7,\n    0.12,\n)",
    },
    "TextSetMaxWidth": {
        "nativeBehavior": "Imposta la larghezza massima in pixel per il word-wrap automatico del testo (`0.0` disabilita il wrapping), rilancia il layout dei glifi (`LayoutAndCommit`) e marca lo slot dirty.",
        "validationRules": ["`max_width_px` deve essere finito e `>= 0.0`, altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    "TextSetAlign": {
        "nativeBehavior": "Imposta l'allineamento orizzontale (`PBE_TEXT_ALIGN_LEFT=0`, `CENTER=1`, `RIGHT=2`) all'interno della casella `max_width` e ricalcola il layout dei glifi.",
        "validationRules": ["`align` deve essere `<= PBE_TEXT_ALIGN_RIGHT (2)`, altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    "TextSetLineSpacing": {
        "nativeBehavior": "Applica un moltiplicatore all'interlinea metrica del font (`line_h * mult`) e rilancia `LayoutAndCommit`.",
        "validationRules": ["`mult` deve essere finito e `> 0.0`, altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    "TextMeasure": {
        "nativeBehavior": "Calcola in C su CPU larghezza, altezza e numero di righe usando le metriche reali del font DirectWrite (e kerning/advance della cache glifi + eventuale `max_width` word-wrap) senza creare alcun oggetto Text nella scena.",
    },
    # ---------------- PBE_SPRITE ----------------
    "TilemapCreate": {
        "nativeBehavior": "Crea una griglia `cols × rows` di `int32_t` (`-1` = cella vuota, `>= 0` = indice tile nell'atlas `atlas_cols × atlas_rows`) in `pbe_sprite.dll`. Al draw `PbeSpriteBuildVisibleTilemaps` esegue frustum culling rispetto alla viewport emettendo quad `PbeSpriteGpu` solo per le celle visibili.",
        "validationRules": [
            "`tile_w > 0`, `tile_h > 0`, `cols > 0`, `rows > 0`, `atlas_cols > 0`, `atlas_rows > 0` e `tex_id` esistente; overflow `cols * rows > UINT32_MAX / 4` ritorna `PBE_ERR_OUT_OF_MEMORY (-4)`.",
        ],
    },
    "SpritePreloadAsync": {
        "nativeBehavior": "Accoda i percorsi in una coda FIFO protetta da `CRITICAL_SECTION` elaborata da un worker thread in background (decodifica WIC + mipmap premoltiplicate RGBA8) senza bloccare il render loop.",
    },
    "SpriteReload": {
        "nativeBehavior": "Canonicalizza il percorso su disco, trova la texture corrispondente (albedo o normal map) tramite hash del path canonico e la ricarica in-place (`SpriteReloadId`) marcando `gpu_dirty = 1` per hot-reload trasparente.",
    },
    # ---------------- PBE_MEDIA ----------------
    "MediaAnimLoad": {
        "nativeBehavior": "Delega direttamente a `MediaGifLoad(path)` usando il decoder multi-frame WIC di Windows (supporta GIF e, se i codec WIC sono presenti nel sistema, WebP animati e APNG) rispettando i limiti `MEDIA_MAX_DIM (16384)`, `MEDIA_MAX_FRAMES (65536)` e `MEDIA_MAX_CANVAS_BYTES (1 GiB)`.",
    },
    "MediaVideoOpen": {
        "nativeBehavior": "Carica dinamicamente `mfplat.dll` e `mfreadwrite.dll` (zero dipendenze statiche MF), apre il video (MP4/H.264) con `IMFSourceReader`, decodifica i frame in un buffer CPU RGBA e crea una texture Sprite dinamica aggiornata frame-by-frame via `PbeSpriteUpdateTextureRGBA`.",
    },
    "MediaVideoSeek": {
        "nativeBehavior": "Converte `seconds` in tick Media Foundation da 100 ns (`seconds * 1e7`), clampa oltre `duration_sec`, chiama `IMFSourceReader_SetCurrentPosition` e decodifica/carica subito il frame di destinazione nella texture Sprite.",
        "validationRules": ["`seconds` deve essere finito e `>= 0.0`, altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    # ---------------- PBE_WINDOW ----------------
    "WindowSetOpacity": {
        "nativeBehavior": "Aggiunge automaticamente lo stile `WS_EX_LAYERED` alla finestra se assente (`SetWindowLongPtrW`) e applica la trasparenza globale tramite `SetLayeredWindowAttributes(hwnd, 0, round(opacity * 255), LWA_ALPHA)`.",
        "validationRules": ["`opacity` deve essere in `[0.0, 1.0]`, altrimenti ritorna `-5` (`PBE_ERR_INVALID_ARG`)."],
    },
    "WindowFlash": {
        "nativeBehavior": "Chiama `FlashWindowEx`: `count == 0` invia `FLASHW_STOP` per fermare il lampeggio; `count > 0` lampeggia `count` volte con `FLASHW_ALL | FLASHW_TIMERNOFG`; `count < 0` usa il default `3` lampeggi.",
    },
    "WindowSetIcon": {
        "nativeBehavior": "Carica con `LoadImageW(..., IMAGE_ICON, LR_LOADFROMFILE)` sia l'icona grande (`SM_CXICON`) sia quella piccola (`SM_CXSMICON`), le applica via `WM_SETICON` e distrugge gli `HICON` precedenti. Passando stringa vuota `\"\"` ripristina l'icona predefinita di Windows.",
    },
    "WindowSetMinMaxSize": {
        "nativeBehavior": "Salva i vincoli `(min_w, min_h, max_w, max_h)` in `PBE_WindowData` applicati automaticamente su `WM_GETMINMAXINFO`. Valori `<= 0` rimuovono il vincolo sul singolo asse.",
    },
    "WindowLockCursor": {
        "nativeBehavior": "Imposta `data->cursor_locked` e confina/libera il puntatore del mouse nell'area client della finestra tramite `ClipCursor` (mantenendo il confine coerente al resize/focus).",
    },
    "WindowGetMonitors": {
        "nativeBehavior": "Carica dinamicamente `shcore.dll` (`GetDpiForMonitor`) ed enumera tutti i display attivi tramite `EnumDisplayMonitors`, scrivendo rettangolo, area di lavoro, DPI e flag primario.",
    },
    "WindowSetClipboard": {
        "nativeBehavior": "Apre gli appunti Win32 (`OpenClipboard`), alloca `GMEM_MOVEABLE` in UTF-16 (`CF_UNICODETEXT`) e pubblica il testo copiato.",
    },
    "WindowGetClipboard": {
        "nativeBehavior": "Legge `CF_UNICODETEXT` dagli appunti Win32 copiando fino a `buf_chars - 1` `wchar_t` (sempre null-terminated) e scrivendo la lunghezza reale in `out_len`.",
    },
    # ---------------- PBE_EVENT ----------------
    "EventWindowCloseAdd": {
        "nativeBehavior": "Registra una callback intercettata su `WM_CLOSE` (`PBE_EventWindowClose`, fino a 32 handler invocati fuori dall'SRWLOCK). Se QUALSIASI callback ritorna `0` (`False`), la chiusura della finestra viene annullata; ritornare `1` (`True`) consente la chiusura.",
        "validationRules": ["Callback nulla imposta `PBE_EV_INVALID_ARG` e ritorna `0`."],
    },
    "EventRawMouseAdd": {
        "nativeBehavior": "Registra `RAWINPUTDEVICE` (`HID_USAGE_PAGE_GENERIC = 0x01`, `HID_USAGE_GENERIC_MOUSE = 0x02`) via `RegisterRawInputDevices` sull'`HWND` target per ricevere delta mouse grezzi `(dx, dy)` esenti da accelerazione Windows (`WM_INPUT`, fino a 32 callback).",
    },
    "EventDropFileAdd": {
        "nativeBehavior": "Carica dinamicamente `shell32.dll` (`DragAcceptFiles`) e abilita automaticamente `DragAcceptFiles(window, TRUE)` per ricevere ogni percorso trascinato sulla finestra via `WM_DROPFILES`.",
    },
    "EventCharAdd": {
        "nativeBehavior": "Intercetta `WM_CHAR` e invoca fino a 32 callback registrate passando il codepoint Unicode (`uint32_t`) digitato (gestendo il layout tastiera e le lettere accentate).",
    },
    "EventGamepadButtonAdd": {
        "nativeBehavior": "Registra una callback per transizioni premuto/rilasciato dei pulsanti XInput sul controller `pad` (`0..3`), con caricamento dinamico della DLL XInput e polling su `EventPollGamepads()`.",
        "validationRules": ["`pad` deve essere in `0..3` e `button_mask != 0`, altrimenti ritorna `0` (`PBE_EV_INVALID_ARG`)."],
    },
    "EventGamepadAxisAdd": {
        "nativeBehavior": "Registra una callback per variazioni di asse XInput sul controller `pad` (`0..3`): `0=LX, 1=LY, 2=RX, 3=RY` normalizzati in `[-1.0, 1.0]`, `4=LT, 5=RT` in `[0.0, 1.0]`.",
        "validationRules": ["`pad` in `0..3` e `axis` in `0..5` (`axis < 6`), altrimenti ritorna `0` (`PBE_EV_INVALID_ARG`)."],
    },
    "GamepadRumble": {
        "nativeBehavior": "Clampa `low` e `high` in `[0.0, 1.0]`, li converte in `WORD` `[0..65535]` e chiama dinamicamente `XInputSetState` sui motori sinistro (bassa frequenza) e destro (alta frequenza).",
        "validationRules": ["`pad` deve essere in `0..3`; ritorna `0` su successo o `-3` se il gamepad non è connesso."],
    },
    "GamepadGetState": {
        "nativeBehavior": "Chiama dinamicamente `XInputGetState(pad)` e scrive 8 float `[LX, LY, RX, RY, LT, RT, buttons_bitmask, connected(1.0)]`. Ritorna `1` se connesso, `0` se disconnesso, `PBE_EV_INVALID_ARG` se `pad` fuori da `0..3`.",
    },
    # ---------------- PBE_PACK ----------------
    "PackAlignedAlloc": {
        "nativeBehavior": "Alloca memoria allineata protetta da `SRWLOCK`. Sotto `PBE_PACK_VM_THRESHOLD (256 KiB)` usa allocatore allineato standard; a partire da `256 KiB` usa `VirtualAlloc` (`is_vm = 1`) così `PackAlignedFree` restituisce immediatamente le pagine al sistema operativo.",
        "limits": ["Rispetta il tetto opzionale `PBE_PACK_LIMIT_ALIGNED_BYTES` configurabile con `FPackSetLimit`."],
    },
    # ---------------- PBE_RECT / PBE_LINE / PBE_SPRITE / PBE_TEXT v2 common ----------------
    "RectGetState": {
        "nativeBehavior": "Legge in un'unica acquisizione del lock 12 float di stato del Rect (posizione, dimensioni, RGBA, rotazione quantizzata a 12 bit `360°/4096 ≈ 0.0879°`, z-index e bitmask flag `bit0=visible, bit1=unlit, bit2=hud, bits4..5=blend, bit6=PBE_FLAG_HIDDEN`).",
    },
    "RectSetEase": {
        "nativeBehavior": "Imposta la curva di easing nativa (`PBE_EASE_LINEAR=0 .. PBE_EASE_SMOOTHSTEP=7`) applicata in C durante l'avanzamento di `GoTo`, `SizeTo` e `AlphaTo`.",
        "validationRules": ["`ease_mode` deve essere `< PBE_EASE_COUNT (8)`, altrimenti `PBE_ERR_INVALID_ARG (-5)`."],
    },
    "RectCollisionMask": {
        "nativeBehavior": "Imposta `layer` e `mask` a 32 bit per il filtraggio collisioni nativo: due oggetti collidono solo se `(layerA & maskB) != 0 && (layerB & maskA) != 0` (default `0xFFFFFFFF` = collide con tutto).",
    },
}

MODULE_ARCH_ENRICHMENTS = {
    "PBE_PARTICLE": [
        "Layout C verificato (`pbe_particle.c`): ogni particella occupa esattamente `76 byte` in un blocco SoA contiguo allineato a 16 byte (16 `float`, 2 `int32_t`, 1 `uint16_t`, 2 `uint8_t`, capacità iniziale 256 con raddoppio e passaggio automatico a `VirtualAlloc` sopra 256 KiB); ogni `Emitter` occupa `128 byte` (capacità iniziale 16).",
        "Default nativi di `ParticleEmitterCreate`: cono a `-90°` (verso l'alto), spread `360°`, velocità `40..120 px/s`, dimensione `6 -> 2 px`, vita `0.4..1.0 s`, `rate = 60/s`, `max_particles = 1024` (se passi `0`), materiale `PBE_MATERIAL_UNLIT`, `emitting = 0` e RNG deterministico `XorShift64` seedato sull'ID.",
        "Stabilità simulazione: `PbeParticleMotionStepDt` clampa `dt` a `0.25 s`, limita gli spawn a max `4096` particelle/frame per emitter e clampa la vita minima a `0.01 s`; rimuovere un emitter (`Remove`/`FreeTag`) distrugge in O(1) swap-remove anche tutte le sue particelle vive (`tag == 0` viene ignorato da `FreeTag`).",
    ],
    "PBE_AUDIO": [
        "Architettura mixer C verificata (`pbe_audio.c`): 4 bus nativi (`MASTER=0`, `MUSIC=1`, `SFX=2`, `UI=3`) su submix voice XAudio2 con volume accettato in `[0.0, 4.0]` (fino a 400% gain) e pitch rigorosamente validato in `[0.0625, 4.0]` (da -4 a +2 ottave).",
        "Streaming su disco (`FAudioStreamOpen*`): alloca un ring-buffer triplo da `3 × 64 KiB` (`192 KiB` per stream) decodificato in PCM 16-bit da un worker thread dedicato tramite Media Foundation `IMFSourceReader`, default su bus `PBE_AUDIO_BUS_MUSIC`, senza mai caricare l'intero brano in RAM.",
        "Spazializzazione 2D e Fade nativi: `FAudioSetSpatial` usa attenuazione quadratica `(1 - dist/max_dist)^2` e pan lineare `clamp(dx/max_dist, -1, 1)` sia su tracce che su stream; `FadeTo` gira su un thread QPC auto-terminante e `AudioIsLost`/`AudioRecover` ricostruiscono XAudio2 preservando i PCM caricati.",
    ],
    "PBE_DX12": [
        "Scissor & Blend v2 (`pbe_dx12.c`): fino a `255` clip rect hardware (`PBE_CLIP_RECT_MAX = 256`, slot `0` = nessun clip, slot `1..255` registrati con `FDx12ClipRect` in pixel viewport) e 3 modalità blend (`ALPHA`, `ADDITIVE`, `MULTIPLY`) con PSO dedicati per Rect, Sprite, Text, Line e Particle.",
        "TimeScale, ColorSpace e Recovery (`pbe_dx12.c`): `FDx12SetTimeScale` accetta qualsiasi float finito `>= 0.0` (`0.0` mette in pausa tutte le animazioni C); `FDx12SetColorSpace` supporta `sRGB (0)` e `LINEAR (1)` creando automaticamente le light pipeline; `FDx12Recover` (da chiamare sul thread della finestra) ricostruisce il device D3D12 dopo `DXGI_ERROR_DEVICE_REMOVED` preservando tutta la scena CPU.",
    ],
    "PBE_WORLD": [
        "Query spaziali e Raycast C (`pbe_world.c`): `WorldRaycast`, `WorldRaycastAll`, `WorldQueryRect` e `WorldQueryCircle` eseguono test esatti contro gli OBB ruotati (Oriented Bounding Box) di Rect, Text, Sprite e Line, escludendo di default gli oggetti nascosti salvo il flag `PBE_QUERY_INCLUDE_HIDDEN (0x100)`.",
        "Gerarchie Padre-Figlio (`FWorldAttach`): supporta propagazione posizione (`PBE_ATTACH_POS=1`), rotazione (`PBE_ATTACH_ROT=2`) o entrambe (`PBE_ATTACH_ALL=3`, usato di default se passi `flags=0`) con controllo anti-auto-parenting in C.",
    ],
    "PBE_TEXT": [
        "Font custom & Effetti SDF (`pbe_text.c`): `FTextLoadFont` carica file `.ttf`/`.otf` direttamente tramite DirectWrite (`IDWriteFactory_CreateFontFileReference`) senza installarli in Windows; `FTextOutline` e `FTextShadow` allocano lazy record `PbeTextEffect` da `32 byte` con `width` e `softness` validati in `[0.0, 0.45]` (unità di soglia SDF).",
        "Layout multi-riga nativo: `FTextSetMaxWidth` (`>= 0`, `0` disattiva), `FTextSetAlign` (`LEFT/CENTER/RIGHT`), `FTextSetLineSpacing` (`> 0`) e `FTextMeasure` calcolano il word-wrap in C sulle metriche reali DirectWrite senza dover istanziare nodi temporanei.",
    ],
    "PBE_SPRITE": [
        "Tilemap C con Frustum Culling (`pbe_sprite.c`): griglia piatta `int32_t` (`-1` = vuoto, `>= 0` = indice atlas) con emissione di quad `PbeSpriteGpu` (40 byte) limitata alle sole celle che intersecano la viewport corrente (`PbeSpriteBuildVisibleTilemaps`).",
        "Hot-Reload & Preload Async: `FSpritePreloadAsync` decodifica WIC + mipmap premoltiplicate su worker thread in coda FIFO; `FSpriteReload` individua la texture per path canonico e la sostituisce in-place marcando `gpu_dirty = 1`; `PBE_SPRITE_WRAP` abilita campionamento UV ripetuto lato GPU.",
    ],
    "PBE_MEDIA": [
        "Decoder Video Media Foundation dinamico (`pbe_media.c`): carica `mfplat.dll` e `mfreadwrite.dll` a runtime (zero dipendenze statiche), decodifica MP4/H.264 in RGBA via `IMFSourceReader` e aggiorna la texture Sprite tramite `PbeSpriteUpdateTextureRGBA` (`MediaVideoSeek` converte secondi in tick da 100 ns e carica subito il frame).",
        "Limiti di sicurezza media: `MEDIA_MAX_DIM = 16384 px`, `MEDIA_MAX_FRAMES = 65536`, `MEDIA_MAX_CANVAS_BYTES = 1 GiB` configurabili via `FMediaSetLimit`; `FMediaAnimLoad` delega al decoder WIC multi-frame.",
    ],
    "PBE_WINDOW": [
        "Controlli finestra Win32 v2 (`pbe_window.c`): `WindowSetOpacity` applica automaticamente `WS_EX_LAYERED` + `SetLayeredWindowAttributes` (`[0.0, 1.0]`); `WindowLockCursor` usa `ClipCursor`; `WindowGetMonitors` carica dinamicamente `shcore.dll` (`GetDpiForMonitor`) + `EnumDisplayMonitors`; `WindowSetMinMaxSize` vincola `WM_GETMINMAXINFO` (`<= 0` = libero); `WindowFlash(count=0)` ferma il lampeggio (`FLASHW_STOP`).",
    ],
    "PBE_EVENT": [
        "Input avanzato & Close Interception (`pbe_event.c`): `EventWindowCloseAdd` intercetta `WM_CLOSE` (fino a 32 handler fuori dal lock: se uno qualsiasi ritorna `0`/`False`, la chiusura viene annullata); `EventRawMouseAdd` registra `RAWINPUTDEVICE` (HID Generic Mouse); `EventDropFileAdd` abilita automaticamente `DragAcceptFiles` via `shell32.dll`.",
        "Gamepad XInput nativo: caricamento dinamico della DLL XInput per 4 controller (`pad` `0..3`), 6 assi (`0..3` stick in `[-1, 1]`, `4..5` trigger in `[0, 1]`), rumble `[0.0, 1.0]` scalato su `WORD` `0..65535` e polling frame-by-frame via `EventPollGamepads`.",
    ],
    "PBE_PACK": [
        "Buffer allineati & VirtualAlloc (`pbe_pack.c`): `PackAlignedAlloc` usa `SRWLOCK` e passa automaticamente a `VirtualAlloc` a partire da `PBE_PACK_VM_THRESHOLD = 256 KiB` così `PackAlignedFree` restituisce subito le pagine fisiche al sistema operativo, rispettando `PBE_PACK_LIMIT_ALIGNED_BYTES`.",
    ],
    "PBE_RECT": [
        "Estensioni v2 in `pbe_rect.c`: visibilità persistente (`PBE_FLAG_HIDDEN`), blending per-istanza (`ALPHA/ADDITIVE/MULTIPLY`), scissor `clip_id` (`0..255`), bitmask collisioni `layer & mask` a 32 bit, 8 curve di easing native (`PBE_EASE_*`), callback `OnAnimDone` (`GOTO=1, ALPHA=2, SIZE=3`), `RectGetState` (12 float, rotazione quantizzata a 12 bit `360°/4096`) e tag di scena (`SetActiveTag`/`FreeTag`).",
    ],
    "PBE_LINE": [
        "Limiti e geometria C (`pbe_scene.h` / `pbe_line.c`): ogni vertice GPU `PbeLineGpuVertex` occupa `24 byte` (`x, y, cov, rgba, flags, pad`), tolleranza tessellazione default `0.25 px`, tetto massimo `PBE_LINE_MAX_VERTICES = 4.194.304` e `PBE_LINE_MAX_POLY_POINTS = 1.048.576`, con supporto completo v2 per `Visible`, `Blend`, `Clip`, `CollisionMask`, `SetEase`, `OnAnimDone`, `GetState` e `Tag`.",
    ],
    "PBE_COMMON": [
        "Gestione scena e memoria centralizzata (`PBE_COMMON.py` + `pbe_scene.h`): `FSceneBeginTag`/`EndTag`/`FreeTag` coordinano atomicamente i tag `uint16` su Rect, Sprite, Text, Line, Particle e Audio; `FSceneClear` svuota tutte le scene attive; `FEngineMemoryReport` e `FEngineMemoryTrim` aggregano statistiche e compattazione di tutte le DLL C.",
    ],
}


def clean_ctypes_fallback(csig: str) -> str:
    """Convert any remaining ctypes pseudo-signature (rare edge case) into clean C types."""
    repls = [
        (r"\bPOINTER\s*\(\s*c_uint64\s*\)", "uint64_t *"),
        (r"\bPOINTER\s*\(\s*c_int64\s*\)", "int64_t *"),
        (r"\bPOINTER\s*\(\s*c_uint32\s*\)", "uint32_t *"),
        (r"\bPOINTER\s*\(\s*c_int32\s*\)", "int32_t *"),
        (r"\bPOINTER\s*\(\s*c_uint16\s*\)", "uint16_t *"),
        (r"\bPOINTER\s*\(\s*c_uint8\s*\)", "uint8_t *"),
        (r"\bPOINTER\s*\(\s*c_float\s*\)", "float *"),
        (r"\bPOINTER\s*\(\s*c_double\s*\)", "double *"),
        (r"\bPOINTER\s*\(\s*c_void_p\s*\)", "void **"),
        (r"\bPOINTER\s*\(\s*c_wchar_p\s*\)", "const wchar_t *const *"),
        (r"\bc_uint64\b", "uint64_t"),
        (r"\bc_int64\b", "int64_t"),
        (r"\bc_uint32\b", "uint32_t"),
        (r"\bc_int32\b", "int32_t"),
        (r"\bc_uint16\b", "uint16_t"),
        (r"\bc_int16\b", "int16_t"),
        (r"\bc_uint8\b", "uint8_t"),
        (r"\bc_int8\b", "int8_t"),
        (r"\bc_float\b", "float"),
        (r"\bc_double\b", "double"),
        (r"\bc_wchar_p\b", "const wchar_t *"),
        (r"\bc_char_p\b", "const char *"),
        (r"\bc_void_p\b", "void *"),
        (r"\bc_size_t\b", "size_t"),
        (r"\bc_int\b", "int"),
    ]
    s = csig
    for pat, rep in repls:
        s = re.sub(pat, rep, s)
    s = re.sub(r"\(\s*\)", "(void)", s)
    s = re.sub(r"\s+\*", " *", s)
    return s


def main():
    c_protos = parse_c_prototypes(V2_C_FILES)
    print(f"Parsed {len(c_protos)} native C prototypes from {len(V2_C_FILES)} v2 C/H files.")

    with open(CATALOG_PATH, encoding="utf-8") as f:
        catalog = json.load(f)

    updated_sigs = 0
    cleaned_fallback = 0
    enriched_behaviors = 0

    for fn in catalog["functions"]:
        old_sig = (fn.get("cSignature") or "").strip()
        c_export = (fn.get("cExport") or "").strip()

        # Candidate C symbol names in priority order
        candidates = []
        if c_export and c_export in c_protos:
            candidates.append(c_export)
        m = re.search(r"([A-Za-z_][A-Za-z0-9_]*)\s*\(", old_sig)
        if m and m.group(1) in c_protos:
            candidates.append(m.group(1))
        stem = fn["name"][1:] if fn["name"].startswith("F") and len(fn["name"]) > 1 else fn["name"]
        if stem in c_protos:
            candidates.append(stem)
        if fn["name"] in c_protos:
            candidates.append(fn["name"])

        matched_sym = candidates[0] if candidates else None
        if matched_sym:
            new_sig = c_protos[matched_sym]
            if new_sig != old_sig:
                fn["cSignature"] = new_sig
                updated_sigs += 1
            if not c_export:
                fn["cExport"] = matched_sym
        elif old_sig and re.search(r"\b(c_int|c_uint|c_float|c_double|c_void_p|c_wchar_p|POINTER\()", old_sig):
            fn["cSignature"] = clean_ctypes_fallback(old_sig)
            cleaned_fallback += 1

        # Apply exact C-verified behavior/validation/limit enrichments
        enrich_key = matched_sym or c_export or stem
        if enrich_key in C_EXACT_ENRICHMENTS:
            spec = C_EXACT_ENRICHMENTS[enrich_key]
            if "nativeBehavior" in spec:
                fn["nativeBehavior"] = spec["nativeBehavior"]
            if "validationRules" in spec:
                fn["validationRules"] = list(spec["validationRules"])
            if "limits" in spec:
                fn["limits"] = list(spec["limits"])
            is_f = fn["name"].startswith("F")
            if is_f and "minimalExampleF" in spec:
                fn["minimalExample"] = spec["minimalExampleF"]
            elif not is_f and "minimalExampleC" in spec:
                fn["minimalExample"] = spec["minimalExampleC"]
            if is_f and "fullExampleF" in spec:
                fn["fullExample"] = spec["fullExampleF"]
            elif not is_f and "fullExampleC" in spec:
                fn["fullExample"] = spec["fullExampleC"]
            enriched_behaviors += 1

    # Enrich module architecture notes (append non-duplicate C-verified notes)
    mod_updated = 0
    for mod in catalog["modules"]:
        mid = mod["id"]
        if mid in MODULE_ARCH_ENRICHMENTS:
            notes = list(mod.get("architectureNotes") or [])
            for note in MODULE_ARCH_ENRICHMENTS[mid]:
                prefix = note[:35]
                if not any(n.startswith(prefix) for n in notes):
                    notes.append(note)
                    mod_updated += 1
            mod["architectureNotes"] = notes

    # Sync Python casing aliases (e.g. SpriteUVBatch = SpriteUvBatch, MediaGifUV = MediaGifUv)
    by_name = {fn["name"]: fn for fn in catalog["functions"]}
    uv_aliases = {
        "SpriteUVBatch": "SpriteUvBatch",
        "FSpriteUVBatch": "FSpriteUvBatch",
        "MediaGifUV": "MediaGifUv",
        "FMediaGifUV": "FMediaGifUv",
        "MediaGifUVBatch": "MediaGifUvBatch",
        "FMediaGifUVBatch": "FMediaGifUvBatch",
    }
    aliases_synced = 0
    for alias_name, target_name in uv_aliases.items():
        fa = by_name.get(alias_name)
        ft = by_name.get(target_name)
        if not fa or not ft:
            continue
        if len(fa.get("params") or []) == 0 and len(ft.get("params") or []) > 0:
            fa["params"] = list(ft["params"])
            fa["signature"] = ft["signature"].replace(target_name, alias_name, 1)
            fa["minimalExample"] = ft["minimalExample"].replace(target_name, alias_name)
            fa["fullExample"] = ft["fullExample"].replace(target_name, alias_name)
            aliases_synced += 1
        if ft.get("cSignature") and fa.get("cSignature") != ft["cSignature"]:
            fa["cSignature"] = ft["cSignature"]
            aliases_synced += 1
        if ft.get("cExport"):
            fa["cExport"] = ft["cExport"]

    # Map RectVisible / FRectVisible C prototype from PbeRectVisible (avoids Win32 GDI wingdi.h collision)
    if "PbeRectVisible" in c_protos:
        for nm in ("RectVisible", "FRectVisible"):
            f = by_name.get(nm)
            if f:
                f["cSignature"] = f"{c_protos['PbeRectVisible']}  /* esportata nella DLL come RectVisible */"

    # Check if any ctypes pseudo-signatures remain
    rem_ctypes = [
        fn["name"]
        for fn in catalog["functions"]
        if re.search(r"\b(c_int32|c_uint32|c_void_p|c_float|c_double|c_wchar_p|POINTER\()", fn.get("cSignature") or "")
    ]

    with open(CATALOG_PATH, "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(f"Updated native C signatures: {updated_sigs}")
    print(f"Cleaned ctypes fallback signatures: {cleaned_fallback}")
    print(f"Enriched exact C behaviors/rules: {enriched_behaviors}")
    print(f"Added C-verified module architecture notes: {mod_updated}")
    print(f"Synced UV alias entries: {aliases_synced}")
    print(f"Remaining ctypes pseudo-signatures: {len(rem_ctypes)}")
    if rem_ctypes:
        print("  Samples:", rem_ctypes[:10])


if __name__ == "__main__":
    main()
