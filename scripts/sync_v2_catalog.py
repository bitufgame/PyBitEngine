#!/usr/bin/env python3
"""
Synchronize src/data/pbeCatalog.json with the 15 latest PyBitEngine Python sources
in public/assets/aistudio/ (13 modules including PBE_PARTICLE, 1,891 functions, 596 constants).

Preserves all 1,420 existing C-verified entries and 539 constants while:
  1. Updating changed existing signatures (FRectColor, FTextColor, FWorldOrbit)
  2. Adding the new PBE_PARTICLE module (54 functions + 2 constants)
  3. Adding all 417 new functions/classes across the 12 existing modules + 55 new constants
  4. Enriching module summaries & architecture notes
  5. Recomputing exact per-module & global statistics and auditing 100% AST + export parity
"""

from __future__ import annotations

import ast
import json
import re
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public" / "assets" / "aistudio"
CATALOG_PATH = ROOT / "src" / "data" / "pbeCatalog.json"

LATEST_EXPORTS_FILE = "_api_exports_a4c525ae.py"
LATEST_PY_FILES: dict[str, str] = {
    "PBE_WINDOW": "PBE_WINDOW_bf19fee3.py",
    "PBE_DX12": "PBE_DX12_da4b232e.py",
    "PBE_RECT": "PBE_RECT_9f53d710.py",
    "PBE_TEXT": "PBE_TEXT_200e6e8b.py",
    "PBE_SPRITE": "PBE_SPRITE_efa8f423.py",
    "PBE_LINE": "PBE_LINE_42552a56.py",
    "PBE_MEDIA": "PBE_MEDIA_773c82a2.py",
    "PBE_PARTICLE": "PBE_PARTICLE_091a706d.py",
    "PBE_AUDIO": "PBE_AUDIO_3d95f417.py",
    "PBE_EVENT": "PBE_EVENT_20889827.py",
    "PBE_WORLD": "PBE_WORLD_e8a5fe74.py",
    "PBE_PACK": "PBE_PACK_96cc9f42.py",
    "PBE_COMMON": "PBE_COMMON_79c733e7.py",
}

MODULE_DLL: dict[str, str] = {
    "PBE_WINDOW": "pbe_window.dll",
    "PBE_DX12": "pbe_dx12.dll",
    "PBE_RECT": "pbe_rect.dll",
    "PBE_TEXT": "pbe_text.dll",
    "PBE_SPRITE": "pbe_sprite.dll",
    "PBE_LINE": "pbe_line.dll",
    "PBE_MEDIA": "pbe_media.dll",
    "PBE_PARTICLE": "pbe_particle.dll",
    "PBE_AUDIO": "pbe_audio.dll",
    "PBE_EVENT": "pbe_window.dll",
    "PBE_WORLD": "pbe_world.dll",
    "PBE_PACK": "pbe_pack.dll",
    "PBE_COMMON": "Python (modulo condiviso)",
}

MAX_WARNING = (
    "Sei nella corsia MAX (puntatore diretto alla DLL C): qui NON esistono valori di default "
    "né controlli automatici Python. Devi passare tutti i parametri nell'ordine esatto "
    "(es. puntatori ctypes dove richiesto). Se stai imparando, usa la versione NORMAL con la `F` davanti!"
)

CTYPE_RESOLVE: dict[str, str] = {
    "_i": "c_int32",
    "_i32": "c_int32",
    "_u": "c_uint32",
    "_u32": "c_uint32",
    "_u16": "c_uint16",
    "_u8": "c_uint8",
    "_u64": "c_uint64",
    "_i64": "c_int64",
    "_f": "c_float",
    "_w": "c_wchar_p",
    "_p": "c_void_p",
    "_vp": "c_void_p",
    "_pi": "POINTER(c_int32)",
    "_pu": "POINTER(c_uint32)",
    "_pf": "POINTER(c_float)",
    "_pw": "POINTER(c_wchar_p)",
    "_c.c_int": "c_int",
    "_c.c_int32": "c_int32",
    "_c.c_int64": "c_int64",
    "_c.c_uint": "c_uint",
    "_c.c_uint16": "c_uint16",
    "_c.c_uint32": "c_uint32",
    "_c.c_uint64": "c_uint64",
    "_c.c_uint8": "c_uint8",
    "_c.c_float": "c_float",
    "_c.c_double": "c_double",
    "_c.c_void_p": "c_void_p",
    "_c.c_wchar_p": "c_wchar_p",
    "_c.c_char_p": "c_char_p",
    "i32": "c_int32",
    "u32": "c_uint32",
    "u16": "c_uint16",
    "u64": "c_uint64",
    "f32": "c_float",
    "pi": "POINTER(c_int32)",
    "pu": "POINTER(c_uint32)",
    "pf": "POINTER(c_float)",
    "None": "None (void)",
}


def resolve_ctype(expr: str) -> str:
    s = expr.strip()
    if s in CTYPE_RESOLVE:
        return CTYPE_RESOLVE[s]
    m = re.match(r"^_c\.POINTER\((.+)\)$", s)
    if m:
        return f"POINTER({resolve_ctype(m.group(1))})"
    return s.replace("_c.", "")


# =============================================================================
# 1. NEW CONSTANTS METADATA (all 57 constants across PBE_COMMON & PBE_PARTICLE)
# =============================================================================
NEW_CONSTANTS: dict[str, list[dict[str, str]]] = {
    "PBE_COMMON": [
        {"name": "PBE_FLAG_HIDDEN", "value": "0x40", "group": "Visibilità, Blend & Clip", "description": "Bit flag di stato (0x40) che indica che l'oggetto è nascosto tramite *Visible(..., False) senza essere rimosso dalla scena."},
        {"name": "PBE_BLEND_ALPHA", "value": "0", "group": "Visibilità, Blend & Clip", "description": "Modalità di fusione Alpha standard (src_alpha, 1 - src_alpha): predefinita per tutti gli oggetti 2D/2.5D."},
        {"name": "PBE_BLEND_ADDITIVE", "value": "1", "group": "Visibilità, Blend & Clip", "description": "Modalità di fusione Additiva (src_alpha, 1): somma la luce del pixel allo sfondo; ideale per fuoco, scintille, laser e particelle luminose."},
        {"name": "PBE_BLEND_MULTIPLY", "value": "2", "group": "Visibilità, Blend & Clip", "description": "Modalità di fusione Moltiplicativa (dst_color, 1 - src_alpha): scurisce e tinge lo sfondo; ideale per ombre, fumo scuro e filtri colore."},
        {"name": "PBE_BLEND_MODE_COUNT", "value": "3", "group": "Visibilità, Blend & Clip", "description": "Numero totale di modalità di blend supportate dal renderer DirectX 12 (0..2)."},
        {"name": "PBE_CLIP_RECT_MAX", "value": "256", "group": "Visibilità, Blend & Clip", "description": "Numero massimo di slot Clip Rect (scissor) registrabili in DX12: slot 0 disattiva il ritaglio, slot 1..255 definiscono aree rettangolari."},
        {"name": "PBE_AUDIO_BUS_MASTER", "value": "0", "group": "Mixer Audio Bus", "description": "Bus audio Master (0): moltiplica il volume finale di tutti gli altri bus (Musica, SFX, UI)."},
        {"name": "PBE_AUDIO_BUS_MUSIC", "value": "1", "group": "Mixer Audio Bus", "description": "Bus audio Musica (1): canale dedicato a colonne sonore e stream audio in background."},
        {"name": "PBE_AUDIO_BUS_SFX", "value": "2", "group": "Mixer Audio Bus", "description": "Bus audio Effetti Sonori SFX (2): canale predefinito per one-shot, esplosioni e suoni di gioco."},
        {"name": "PBE_AUDIO_BUS_UI", "value": "3", "group": "Mixer Audio Bus", "description": "Bus audio Interfaccia UI (3): canale dedicato a clic, notifiche e feedback di menu."},
        {"name": "PBE_QUERY_RECT", "value": "0x01", "group": "Query Spaziali World", "description": "Bitmask per includere i rettangoli (PBE_RECT) in FWorldQueryRect, FWorldQueryCircle e FWorldRaycast."},
        {"name": "PBE_QUERY_TEXT", "value": "0x02", "group": "Query Spaziali World", "description": "Bitmask per includere i testi (PBE_TEXT) nelle query spaziali e nei raycast di PBE_WORLD."},
        {"name": "PBE_QUERY_SPRITE", "value": "0x04", "group": "Query Spaziali World", "description": "Bitmask per includere Sprite e GIF (PBE_SPRITE/PBE_MEDIA) nelle query spaziali e nei raycast."},
        {"name": "PBE_QUERY_LINE", "value": "0x08", "group": "Query Spaziali World", "description": "Bitmask per includere le linee vettoriali (PBE_LINE) nelle query spaziali e nei raycast."},
        {"name": "PBE_QUERY_ALL", "value": "0x0F", "group": "Query Spaziali World", "description": "Bitmask combinata (RECT | TEXT | SPRITE | LINE = 0x0F) per interrogare tutti i tipi di entità della scena."},
        {"name": "PBE_GAMEPAD_DPAD_UP", "value": "0x0001", "group": "Gamepad XInput", "description": "Maschera pulsante croce direzionale Su del controller XInput."},
        {"name": "PBE_GAMEPAD_DPAD_DOWN", "value": "0x0002", "group": "Gamepad XInput", "description": "Maschera pulsante croce direzionale Giù del controller XInput."},
        {"name": "PBE_GAMEPAD_DPAD_LEFT", "value": "0x0004", "group": "Gamepad XInput", "description": "Maschera pulsante croce direzionale Sinistra del controller XInput."},
        {"name": "PBE_GAMEPAD_DPAD_RIGHT", "value": "0x0008", "group": "Gamepad XInput", "description": "Maschera pulsante croce direzionale Destra del controller XInput."},
        {"name": "PBE_GAMEPAD_START", "value": "0x0010", "group": "Gamepad XInput", "description": "Maschera pulsante Start / Menu del controller XInput."},
        {"name": "PBE_GAMEPAD_BACK", "value": "0x0020", "group": "Gamepad XInput", "description": "Maschera pulsante Back / View del controller XInput."},
        {"name": "PBE_GAMEPAD_LEFT_THUMB", "value": "0x0040", "group": "Gamepad XInput", "description": "Maschera clic dello stick analogico sinistro (L3)."},
        {"name": "PBE_GAMEPAD_RIGHT_THUMB", "value": "0x0080", "group": "Gamepad XInput", "description": "Maschera clic dello stick analogico destro (R3)."},
        {"name": "PBE_GAMEPAD_LEFT_SHOULDER", "value": "0x0100", "group": "Gamepad XInput", "description": "Maschera dorsale sinistro (LB)."},
        {"name": "PBE_GAMEPAD_RIGHT_SHOULDER", "value": "0x0200", "group": "Gamepad XInput", "description": "Maschera dorsale destro (RB)."},
        {"name": "PBE_GAMEPAD_A", "value": "0x1000", "group": "Gamepad XInput", "description": "Maschera pulsante frontale A del controller XInput."},
        {"name": "PBE_GAMEPAD_B", "value": "0x2000", "group": "Gamepad XInput", "description": "Maschera pulsante frontale B del controller XInput."},
        {"name": "PBE_GAMEPAD_X", "value": "0x4000", "group": "Gamepad XInput", "description": "Maschera pulsante frontale X del controller XInput."},
        {"name": "PBE_GAMEPAD_Y", "value": "0x8000", "group": "Gamepad XInput", "description": "Maschera pulsante frontale Y del controller XInput."},
        {"name": "PBE_GAMEPAD_AXIS_LX", "value": "0", "group": "Gamepad XInput", "description": "Indice asse orizzontale dello stick sinistro (-1.0 sinistra .. +1.0 destra)."},
        {"name": "PBE_GAMEPAD_AXIS_LY", "value": "1", "group": "Gamepad XInput", "description": "Indice asse verticale dello stick sinistro (-1.0 giù .. +1.0 su)."},
        {"name": "PBE_GAMEPAD_AXIS_RX", "value": "2", "group": "Gamepad XInput", "description": "Indice asse orizzontale dello stick destro (-1.0 .. +1.0)."},
        {"name": "PBE_GAMEPAD_AXIS_RY", "value": "3", "group": "Gamepad XInput", "description": "Indice asse verticale dello stick destro (-1.0 .. +1.0)."},
        {"name": "PBE_GAMEPAD_AXIS_LT", "value": "4", "group": "Gamepad XInput", "description": "Indice grilletto analogico sinistro LT (0.0 rilasciato .. 1.0 premuto)."},
        {"name": "PBE_GAMEPAD_AXIS_RT", "value": "5", "group": "Gamepad XInput", "description": "Indice grilletto analogico destro RT (0.0 rilasciato .. 1.0 premuto)."},
        {"name": "PBE_SPRITE_WRAP", "value": "0x20", "group": "Sprite, Colore & Layout", "description": "Flag texture per FSpriteFlags (0x20): attiva il campionamento UV ripetuto (WRAP/tiling) per sfondi scorrevoli e pattern infiniti."},
        {"name": "PBE_COLORSPACE_SRGB", "value": "0", "group": "Sprite, Colore & Layout", "description": "Spazio colore sRGB classico (0, predefinito) per FDx12SetColorSpace."},
        {"name": "PBE_COLORSPACE_LINEAR", "value": "1", "group": "Sprite, Colore & Layout", "description": "Spazio colore Lineare HDR (1) per FDx12SetColorSpace: calcola luci, bloom e blend in spazio fisicamente lineare prima del gamma encode finale."},
        {"name": "PBE_EASE_LINEAR", "value": "0", "group": "Easing & Callback Animazioni", "description": "Curva di interpolazione lineare costante (0, predefinita) per *SetEase."},
        {"name": "PBE_EASE_IN_QUAD", "value": "1", "group": "Easing & Callback Animazioni", "description": "Curva quadratica in ingresso (t^2): partenza lenta con accelerazione progressiva."},
        {"name": "PBE_EASE_OUT_QUAD", "value": "2", "group": "Easing & Callback Animazioni", "description": "Curva quadratica in uscita: partenza rapida con decelerazione morbida verso la meta."},
        {"name": "PBE_EASE_IN_OUT_QUAD", "value": "3", "group": "Easing & Callback Animazioni", "description": "Curva quadratica a S: accelera nella prima metà e decelera dolcemente nella seconda."},
        {"name": "PBE_EASE_OUT_CUBIC", "value": "4", "group": "Easing & Callback Animazioni", "description": "Curva cubica in uscita (1-(1-t)^3): arrivo molto fluido e reattivo, ideale per UI e menu."},
        {"name": "PBE_EASE_OUT_BACK", "value": "5", "group": "Easing & Callback Animazioni", "description": "Curva con leggero rimbalzo oltre il bersaglio (overshoot) prima di assestarsi: perfetta per popup e pulsanti elastici."},
        {"name": "PBE_EASE_OUT_BOUNCE", "value": "6", "group": "Easing & Callback Animazioni", "description": "Curva con rimbalzi multipli decrescenti sul punto d'arrivo: ideale per oggetti che cadono o notifiche giocose."},
        {"name": "PBE_EASE_SMOOTHSTEP", "value": "7", "group": "Easing & Callback Animazioni", "description": "Curva Hermite smoothstep (3t^2 - 2t^3): transizione organica senza strappi alle estremità."},
        {"name": "PBE_ANIM_DONE_GOTO", "value": "1", "group": "Easing & Callback Animazioni", "description": "Codice kind=1 passato alla callback di *OnAnimDone / *SetAnimCallback al completamento di un'animazione *GoTo."},
        {"name": "PBE_ANIM_DONE_ALPHA", "value": "2", "group": "Easing & Callback Animazioni", "description": "Codice kind=2 passato alla callback di *OnAnimDone / *SetAnimCallback al completamento di un fade *Alpha."},
        {"name": "PBE_ANIM_DONE_SIZE", "value": "3", "group": "Easing & Callback Animazioni", "description": "Codice kind=3 passato alla callback di *OnAnimDone / *SetAnimCallback al completamento di un ridimensionamento *Sizing."},
        {"name": "PBE_TEXT_ALIGN_LEFT", "value": "0", "group": "Sprite, Colore & Layout", "description": "Allineamento testo multiriga a sinistra (0, predefinito) per FTextSetAlign."},
        {"name": "PBE_TEXT_ALIGN_CENTER", "value": "1", "group": "Sprite, Colore & Layout", "description": "Allineamento testo multiriga centrato (1) rispetto a max_width per FTextSetAlign."},
        {"name": "PBE_TEXT_ALIGN_RIGHT", "value": "2", "group": "Sprite, Colore & Layout", "description": "Allineamento testo multiriga a destra (2) rispetto a max_width per FTextSetAlign."},
        {"name": "PBE_ATTACH_POS", "value": "1", "group": "Gerarchia Parent-Child", "description": "Flag di FWorldAttach (1): il figlio eredita solo la posizione del genitore (+ offset locale)."},
        {"name": "PBE_ATTACH_ROT", "value": "2", "group": "Gerarchia Parent-Child", "description": "Flag di FWorldAttach (2): il figlio eredita solo la rotazione del genitore (+ off_rot)."},
        {"name": "PBE_ATTACH_ALL", "value": "3", "group": "Gerarchia Parent-Child", "description": "Flag predefinito di FWorldAttach (PBE_ATTACH_POS | PBE_ATTACH_ROT = 3): eredita posizione ruotata e rotazione del genitore."},
    ],
    "PBE_PARTICLE": [
        {"name": "PBE_PARTICLE_LIMIT_EMITTERS", "value": "0", "group": "Limiti e Memoria", "description": "Chiave kind=0 per FParticleSetLimit / FParticleGetLimit: imposta o legge il tetto massimo di emettitori attivi."},
        {"name": "PBE_PARTICLE_LIMIT_PARTICLES", "value": "1", "group": "Limiti e Memoria", "description": "Chiave kind=1 per FParticleSetLimit / FParticleGetLimit: imposta o legge il tetto globale di particelle vive contemporaneamente."},
    ],
}

# =============================================================================
# 2. MODULE METADATA UPDATES + NEW PBE_PARTICLE MODULE
# =============================================================================
PBE_PARTICLE_MODULE: dict[str, Any] = {
    "id": "PBE_PARTICLE",
    "title": "Particelle Native (SoA)",
    "shortTitle": "Particelle",
    "dll": "pbe_particle.dll",
    "summary": "Emettitori di particelle nativi in C con layout SoA ad alte prestazioni: cono di emissione, gradiente colore/dimensione, gravità, burst istantanei, blend additivo/moltiplicativo, clip rect, spazio WORLD/HUD, materiali LIT/UNLIT e gestione tag di scena.",
    "architectureNotes": [
        "Tutte le particelle vivono in array Structure-of-Arrays (SoA) dentro `pbe_particle.dll` e vengono simulate ogni frame in C seguendo il `TimeScale` globale di DX12.",
        "Supporta sia emissione continua (`FParticleEmitterStart`/`Stop` con `rate` particelle/sec) sia esplosioni istantanee (`FParticleEmitterBurst`) con fusione `PBE_BLEND_ADDITIVE` o `PBE_BLEND_MULTIPLY`.",
        "Ogni emettitore si integra con Z-order (`FParticleEmitterZ`), materiali `LIT`/`UNLIT`, spazio `WORLD`/`HUD`, Clip Rect (`FParticleEmitterClip`) e Tag di scena (`FParticleSetActiveTag`/`FParticleFreeTag`).",
    ],
    "counts": {},
    "groups": [],
    "constants": [],
}

MODULE_SUMMARY_UPDATES: dict[str, str] = {
    "PBE_WINDOW": "Creazione e gestione di finestre Win32 native, preset di stile (windowed, fixed, borderless, fullscreen, overlay), cursori di sistema/custom, appunti clipboard, icone, vincoli min/max, opacità, lock cursore FPS, multi-monitor e ritagli trasparenti.",
    "PBE_DX12": "Inizializzazione GPU DirectX 12, loop nativo, TimeScale globale, spazio colore sRGB/Linear HDR, device-loss recovery, Clip Rect (scissor), camera 2D con parallasse e shake, luci puntiformi/spot, ombre morbide, riflessi planari, bloom, tone mapping, Y-Sort e profiler.",
    "PBE_RECT": "Primitive rettangolari GPU, angoli arrotondati, bordi, estrusione 2.5D, visibilità/blend/clip, maschere collisione layer/mask, curve di easing + callback OnAnimDone, lettura stato GetState, tag di scena e corsie batch ad alta densità.",
    "PBE_TEXT": "Rendering nativo di testi multiriga Unicode con word-wrap (MaxWidth), allineamento, interlinea, contorno (Outline), ombra (Shadow), font TTF/OTF personalizzati (LoadFont), misurazione esatta (Measure), contatori nativi, easing, blend/clip e batch.",
    "PBE_SPRITE": "Caricamento immagini PNG/JPEG/RGBA e normal map, Tilemap nativi con frustum culling, preload asincrono, hot-reload texture, wrapping UV (PBE_SPRITE_WRAP), crop/flip, estrusione 2.5D, blend/clip, collision mask, easing e corsie batch GPU.",
    "PBE_LINE": "Segmenti, curve di Bézier quadratiche/cubiche, polilinee e path SVG-like nativi DX12 con cap/join, tratteggio, gradienti, blend/clip, collision mask, easing + callback OnAnimDone, tag di scena e helper luce/ombra/riflesso.",
    "PBE_MEDIA": "Decodifica nativa di GIF, APNG/WebP animati (`FMediaAnimLoad`) e riproduzione Video nativa Media Foundation (`FMediaVideo*` su Sprite GPU con play/pausa/seek/loop), più ereditarietà Sprite, tag di scena e gestione memoria.",
    "PBE_AUDIO": "Motore audio nativo Media Foundation + XAudio2 per WAV/MP3 con mixer a 4 bus (Master/Music/SFX/UI), pitch, streaming musicale da disco, audio spaziale 2D, dissolvenze fluide (`FadeTo`), device recovery e tag di scena.",
    "PBE_EVENT": "Eventi nativi per tastiera, mouse, testo Unicode (`WM_CHAR`), drag & drop file, Gamepad XInput con rumble e assi analogici, Raw Mouse FPS, chiusura finestra annullabile e hit-test Z-parallasse sui widget.",
    "PBE_WORLD": "Relazioni cinematiche e query spaziali cross-tipo in C: gerarchie parent-child (`FWorldAttach`/`Detach`), query rettangolo/cerchio e Raycast su tutta la scena, orbite in radianti o gradi (`FWorldOrbitDeg`), catene e intersezioni universali.",
    "PBE_PACK": "Allocatori MAX di buffer ctypes riutilizzabili (`New*`), wrapper RAII `AlignedBuffer` (`FPackAlignedBuffer`) e generatori SIMD nativi (`Pack*`/`FPack*`) per griglie, cerchi, linee, rampe, palette arcobaleno, gradienti e record batch.",
    "PBE_COMMON": "Orchestratori globali di scena/memoria (`FSceneClear`, `FEngineMemoryTrim`, `FEngineMemoryReport`, `FSceneBeginTag`/`FreeTag`), helper zero-copy `Pack*` e costanti condivise (errori, blend, clip, bus audio, gamepad, easing, layout, attach).",
}

# =============================================================================
# 3. RICH DESCRIPTIONS & METADATA FOR NEW FUNCTIONS
# =============================================================================
# Paired symbol overrides where NORMAL != "F" + MAX
SPECIAL_PAIRS: dict[str, str] = {
    "FNewCharEvent": "EventCharAdd",
    "EventCharAdd": "FNewCharEvent",
    "FNewDropFileEvent": "EventDropFileAdd",
    "EventDropFileAdd": "FNewDropFileEvent",
    "FNewGamepadButtonEvent": "EventGamepadButtonAdd",
    "EventGamepadButtonAdd": "FNewGamepadButtonEvent",
    "FNewGamepadAxisEvent": "EventGamepadAxisAdd",
    "EventGamepadAxisAdd": "FNewGamepadAxisEvent",
    "FNewWindowCloseEvent": "EventWindowCloseAdd",
    "EventWindowCloseAdd": "FNewWindowCloseEvent",
    "FNewRawMouseEvent": "EventRawMouseAdd",
    "EventRawMouseAdd": "FNewRawMouseEvent",
    "FPackAlignedBuffer": "AlignedBuffer",
    "AlignedBuffer": "FPackAlignedBuffer",
}
for _pfx in ("Rect", "Sprite", "Text", "Line"):
    SPECIAL_PAIRS[f"F{_pfx}OnAnimDone"] = f"{_pfx}SetAnimCallback"
    SPECIAL_PAIRS[f"{_pfx}SetAnimCallback"] = f"F{_pfx}OnAnimDone"

# Exact MAX parameter names for all new C DLL pointers
NEW_MAX_PARAMS: dict[str, list[str]] = {
    # PBE_AUDIO
    "AudioSetPitch": ["track_id", "ratio"],
    "AudioSetBus": ["track_id", "bus"],
    "AudioBusVolume": ["bus", "volume"],
    "AudioGetBusVolume": ["bus", "out_volume"],
    "AudioPlayOneShotEx": ["track_id", "volume", "pan", "pitch", "bus"],
    "AudioStreamOpen": ["stream_id", "path", "loop"],
    "AudioStreamOpenBus": ["stream_id", "path", "loop", "bus"],
    "AudioStreamPause": ["stream_id"],
    "AudioStreamResume": ["stream_id"],
    "AudioStreamStop": ["stream_id"],
    "AudioStreamClose": ["stream_id"],
    "AudioStreamSetVolume": ["stream_id", "volume"],
    "AudioStreamSetPan": ["stream_id", "pan"],
    "AudioStreamSetPitch": ["stream_id", "ratio"],
    "AudioStreamSetBus": ["stream_id", "bus"],
    "AudioStreamIsPlaying": ["stream_id"],
    "AudioMemoryTrim": [],
    "AudioMemoryPeakBytes": [],
    "AudioClearAll": [],
    "AudioSetActiveTag": ["tag"],
    "AudioGetActiveTag": [],
    "AudioFreeTag": ["tag"],
    "AudioIsLost": [],
    "AudioRecover": [],
    "AudioSetSpatial": ["track_id", "src_x", "src_y", "listener_x", "listener_y", "max_dist"],
    "AudioFadeTo": ["track_id", "target_vol", "duration_s"],
    "AudioStreamFadeTo": ["stream_id", "target_vol", "duration_s"],
    # PBE_DX12
    "Dx12LightsClear": ["dx"],
    "Dx12ShadowsClear": ["dx"],
    "Dx12ReflectionsClear": ["dx"],
    "Dx12ClipRect": ["dx", "clip_id", "x", "y", "w", "h"],
    "Dx12ClipRectClear": ["dx", "clip_id"],
    "Dx12ClipRectsClear": ["dx"],
    "Dx12IsDeviceLost": ["dx"],
    "Dx12Recover": ["dx"],
    "Dx12SetColorSpace": ["dx", "mode"],
    "Dx12GetColorSpace": ["dx"],
    "Dx12SetTimeScale": ["dx", "scale"],
    "Dx12GetTimeScale": ["dx"],
    # PBE_EVENT
    "EventMemoryTrim": [],
    "EventMemoryPeakBytes": [],
    "EventClearAll": [],
    "EventCharAdd": ["hwnd", "cb_ptr"],
    "EventDropFileAdd": ["hwnd", "cb_ptr"],
    "EventGamepadButtonAdd": ["pad", "button_mask", "cb_ptr"],
    "EventGamepadAxisAdd": ["pad", "axis", "cb_ptr"],
    "GamepadRumble": ["pad", "low", "high"],
    "GamepadGetState": ["pad", "out_state"],
    "EventPollGamepads": [],
    "EventWindowCloseAdd": ["hwnd", "cb_ptr"],
    "EventRawMouseAdd": ["hwnd", "cb_ptr"],
    # PBE_MEDIA
    "MediaMemoryTrim": [],
    "MediaMemoryPeakBytes": [],
    "MediaClearAll": [],
    "MediaSetActiveTag": ["tag"],
    "MediaGetActiveTag": [],
    "MediaFreeTag": ["tag"],
    "MediaGifUV": ["sprite_id", "u0", "v0", "u1", "v1"],
    "MediaGifUVBatch": ["ids", "count", "uvs", "n_uvs"],
    "MediaAnimLoad": ["path"],
    "MediaVideoLoad": ["path"],
    "MediaVideoSprite": ["sprite_id", "video_id", "x", "y", "w", "h"],
    "MediaVideoPlay": ["video_id"],
    "MediaVideoPause": ["video_id"],
    "MediaVideoStop": ["video_id"],
    "MediaVideoSeek": ["video_id", "seconds"],
    "MediaVideoSetLoop": ["video_id", "loop"],
    "MediaVideoUnload": ["video_id"],
    "MediaVideoDuration": ["video_id", "out_seconds"],
    "MediaVideoTime": ["video_id", "out_seconds"],
    "MediaVideoSize": ["video_id", "out_w", "out_h"],
    # PBE_PACK
    "PackMemoryPeakBytes": [],
    # PBE_PARTICLE
    "ParticleEmitterCreate": ["emitter_id", "x", "y", "max_particles"],
    "ParticleEmitterConfig": ["emitter_id", "cone_angle_deg", "cone_spread_deg", "speed_min", "speed_max", "life_min", "life_max", "rate"],
    "ParticleEmitterColor": ["emitter_id", "r0", "g0", "b0", "a0", "r1", "g1", "b1", "a1"],
    "ParticleEmitterSize": ["emitter_id", "size0", "size1"],
    "ParticleEmitterGravity": ["emitter_id", "gx", "gy"],
    "ParticleEmitterMove": ["emitter_id", "x", "y"],
    "ParticleEmitterStart": ["emitter_id"],
    "ParticleEmitterStop": ["emitter_id"],
    "ParticleEmitterBurst": ["emitter_id", "count"],
    "ParticleEmitterBlend": ["emitter_id", "blend_mode"],
    "ParticleEmitterClip": ["emitter_id", "clip_id"],
    "ParticleEmitterZ": ["emitter_id", "z"],
    "ParticleEmitterMaterial": ["emitter_id", "material"],
    "ParticleEmitterSpace": ["emitter_id", "space"],
    "ParticleEmitterRemove": ["emitter_id"],
    "ParticleCount": [],
    "ParticleEmitterCount": [],
    "ParticleClearAll": [],
    "ParticleMemoryTrim": [],
    "ParticleReserve": ["emitters", "particles"],
    "ParticleSetLimit": ["kind", "value"],
    "ParticleGetLimit": ["kind", "out_value"],
    "ParticleMemoryStats": ["out_stats"],
    "ParticleMemoryPeakBytes": [],
    "ParticleSetActiveTag": ["tag"],
    "ParticleGetActiveTag": [],
    "ParticleFreeTag": ["tag"],
    # PBE_SPRITE
    "SpriteUVBatch": ["ids", "count", "uvs", "n_uvs"],
    "TilemapCreate": ["tilemap_id", "tex_id", "origin_x", "origin_y", "tile_w", "tile_h", "cols", "rows", "atlas_cols", "atlas_rows"],
    "TilemapSetTile": ["tilemap_id", "col", "row", "tile_idx"],
    "TilemapSetRegion": ["tilemap_id", "col0", "row0", "w", "h", "tiles"],
    "TilemapGetTile": ["tilemap_id", "col", "row", "out_tile"],
    "TilemapMove": ["tilemap_id", "origin_x", "origin_y"],
    "TilemapVisible": ["tilemap_id", "visible"],
    "TilemapZ": ["tilemap_id", "z"],
    "TilemapBlend": ["tilemap_id", "blend_mode"],
    "TilemapClip": ["tilemap_id", "clip_id"],
    "TilemapRemove": ["tilemap_id"],
    "TilemapClearAll": [],
    "SpritePreloadAsync": ["paths", "count"],
    "SpritePreloadPending": [],
    "SpriteReload": ["path"],
    "SpriteReloadId": ["tex_id"],
    # PBE_TEXT
    "TextAtlasPurge": [],
    "TextLoadFont": ["path", "alias"],
    "TextMeasure": ["text", "font", "size", "max_width", "out_wh"],
    "TextOutline": ["id", "width", "r", "g", "b", "a"],
    "TextShadow": ["id", "dx", "dy", "r", "g", "b", "a", "softness"],
    "TextSetMaxWidth": ["id", "max_width_px"],
    "TextSetAlign": ["id", "align"],
    "TextSetLineSpacing": ["id", "mult"],
    # PBE_WINDOW
    "WindowMemoryPeakBytes": [],
    "WindowSetClipboard": ["hwnd", "text"],
    "WindowGetClipboard": ["hwnd", "out_buf", "cap_chars", "out_len"],
    "WindowSetIcon": ["hwnd", "path"],
    "WindowSetMinMaxSize": ["hwnd", "min_w", "min_h", "max_w", "max_h"],
    "WindowMinimize": ["hwnd"],
    "WindowMaximize": ["hwnd"],
    "WindowRestore": ["hwnd"],
    "WindowFocus": ["hwnd"],
    "WindowSetOpacity": ["hwnd", "opacity"],
    "WindowFlash": ["hwnd", "count"],
    "WindowLockCursor": ["hwnd", "locked"],
    "WindowGetMonitors": ["out_buf", "max_monitors", "out_count"],
    # PBE_WORLD
    "WorldOrbitDeg": ["object_type", "object_id", "target_type", "target_id", "radius", "speed_deg", "phase_deg"],
    "WorldQueryRect": ["x", "y", "w", "h", "type_mask", "out_ids", "out_types", "max_results", "out_count"],
    "WorldQueryCircle": ["cx", "cy", "radius", "type_mask", "out_ids", "out_types", "max_results", "out_count"],
    "WorldRaycast": ["ox", "oy", "dx", "dy", "max_dist", "type_mask", "out_id", "out_type", "out_xy", "out_dist"],
    "WorldRaycastAll": ["ox", "oy", "dx", "dy", "max_dist", "type_mask", "out_ids", "out_types", "out_dists", "max_results", "out_count"],
    "WorldMemoryTrim": [],
    "WorldMemoryPeakBytes": [],
    "WorldClearAll": [],
    "WorldSetActiveTag": ["tag"],
    "WorldGetActiveTag": [],
    "WorldFreeTag": ["tag"],
    "WorldAttach": ["child_type", "child_id", "parent_type", "parent_id", "off_x", "off_y", "off_rot", "flags"],
    "WorldDetach": ["child_type", "child_id"],
    "WorldAttachBatch": ["count", "child_type", "child_ids", "parent_type", "parent_id", "offsets", "flags"],
    "WorldDetachBatch": ["count", "child_type", "child_ids"],
}

# Scene extras MAX param names (installed on Rect, Sprite, Text, Line)
SCENE_EXTRAS_MAX_SPECS: dict[str, tuple[list[str], list[str], str]] = {
    "MemoryTrim": ([], [], "c_int32"),
    "MemoryPeakBytes": ([], [], "c_uint64"),
    "ClearAll": ([], [], "c_int32"),
    "SetActiveTag": (["tag"], ["c_uint16"], "c_int32"),
    "GetActiveTag": ([], [], "c_uint16"),
    "FreeTag": (["tag"], ["c_uint16"], "c_int32"),
    "GetState": (["id", "out_state"], ["c_int32", "POINTER(c_float)"], "c_int32"),
    "Visible": (["id", "visible"], ["c_int32", "c_int"], "c_int32"),
    "IsVisible": (["id"], ["c_int32"], "c_int"),
    "VisibleBatch": (["ids", "count", "visible"], ["POINTER(c_int32)", "c_uint32", "c_int"], "c_int32"),
    "Blend": (["id", "mode"], ["c_int32", "c_uint32"], "c_int32"),
    "BlendBatch": (["ids", "count", "modes", "n_modes"], ["POINTER(c_int32)", "c_uint32", "POINTER(c_uint32)", "c_uint32"], "c_int32"),
    "Clip": (["id", "clip_id"], ["c_int32", "c_uint32"], "c_int32"),
    "ClipBatch": (["ids", "count", "clip_ids", "n_clips"], ["POINTER(c_int32)", "c_uint32", "POINTER(c_uint32)", "c_uint32"], "c_int32"),
    "CollisionMask": (["id", "layer", "mask"], ["c_int32", "c_uint32", "c_uint32"], "c_int32"),
    "CollisionMaskBatch": (["ids", "count", "layers", "masks"], ["POINTER(c_int32)", "c_uint32", "POINTER(c_uint32)", "POINTER(c_uint32)"], "c_int32"),
    "GetCollisionMask": (["id", "out_layer", "out_mask"], ["c_int32", "POINTER(c_uint32)", "POINTER(c_uint32)"], "c_int32"),
    "SetEase": (["id", "mode"], ["c_int32", "c_uint32"], "c_int32"),
    "GetEase": (["id"], ["c_int32"], "c_uint32"),
    "SetAnimCallback": (["id", "cb_ptr"], ["c_int32", "c_void_p"], "c_int32"),
}

SCENE_EXTRAS_NORMAL_SPECS: dict[str, tuple[list[tuple[str, str, bool, str | None]], str]] = {
    "MemoryTrim": ([], "int"),
    "MemoryPeakBytes": ([], "int"),
    "ClearAll": ([], "int"),
    "SetActiveTag": ([("tag", "int", True, None)], "int"),
    "GetActiveTag": ([], "int"),
    "FreeTag": ([("tag", "int", True, None)], "int"),
    "GetState": ([("id", "int", True, None)], "dict | None"),
    "Visible": ([("id", "int", True, None), ("visible", "bool", False, "True")], "int"),
    "IsVisible": ([("id", "int", True, None)], "bool"),
    "VisibleBatch": ([("ids", "Sequence[int]", True, None), ("visible", "bool", False, "True")], "int"),
    "Blend": ([("id", "int", True, None), ("mode", "int", False, "PBE_BLEND_ALPHA")], "int"),
    "BlendBatch": ([("ids", "Sequence[int]", True, None), ("modes", "int | Sequence[int]", True, None)], "int"),
    "Clip": ([("id", "int", True, None), ("clip_id", "int", False, "0")], "int"),
    "ClipBatch": ([("ids", "Sequence[int]", True, None), ("clip_ids", "int | Sequence[int]", True, None)], "int"),
    "CollisionMask": ([("id", "int", True, None), ("layer", "int", False, "0xFFFFFFFF"), ("mask", "int", False, "0xFFFFFFFF")], "int"),
    "CollisionMaskBatch": ([("ids", "Sequence[int]", True, None), ("layers", "int | Sequence[int]", True, None), ("masks", "int | Sequence[int]", True, None)], "int"),
    "GetCollisionMask": ([("id", "int", True, None)], "tuple[int, int] | None"),
    "SetEase": ([("id", "int", True, None), ("mode", "int", True, None)], "int"),
    "GetEase": ([("id", "int", True, None)], "int"),
    "OnAnimDone": ([("id", "int", True, None), ("cb", "Callable[[int, int], None] | None", True, None)], "int"),
}

EXTRA_PARAM_DESC: dict[str, str] = {
    "tag": "Tag numerico di scena uint16 (`0..65535`; `0` = nessun tag / scena globale) usato per raggruppare e liberare in blocco le risorse di un livello.",
    "visible": "Se `True` (1) mostra l'elemento; se `False` (0) lo nasconde temporaneamente (`PBE_FLAG_HIDDEN`) mantenendolo in memoria.",
    "mode": "Modalità operativa (es. `PBE_BLEND_ALPHA/ADDITIVE/MULTIPLY`, `PBE_EASE_*` o `PBE_COLORSPACE_SRGB/LINEAR`).",
    "modes": "Singola modalità `PBE_BLEND_*` oppure sequenza/buffer `uint32` (riciclata ciclicamente se più corta di `ids`).",
    "blend_mode": "Modalità di fusione GPU: `PBE_BLEND_ALPHA` (0), `PBE_BLEND_ADDITIVE` (1) o `PBE_BLEND_MULTIPLY` (2).",
    "clip_id": "Slot Clip Rect registrato con `FDx12ClipRect` (`1..255`), oppure `0` per disattivare il ritaglio.",
    "clip_ids": "Singolo slot Clip Rect (`0..255`) oppure sequenza/buffer `uint32` di slot per ciascun elemento del batch.",
    "layer": "Bitmask uint32 a 32 bit dei layer fisici a cui appartiene l'entità (es. `0x01` giocatore, `0x02` nemici, `0x04` proiettili).",
    "layers": "Singola bitmask layer uint32 oppure sequenza di layer (lunghezza uguale a `ids`).",
    "mask": "Bitmask uint32 dei layer con cui questa entità può collidere (due oggetti collidono solo se `(layerA & maskB) != 0` e `(layerB & maskA) != 0`).",
    "masks": "Singola bitmask collisione uint32 oppure sequenza di maschere (lunghezza uguale a `ids`).",
    "cb": "Funzione Python `cb(obj_id: int, kind: int)` invocata al termine di GoTo/Alpha/Sizing (`PBE_ANIM_DONE_*`), oppure `None` per rimuoverla.",
    "cb_ptr": "Puntatore C `c_void_p` alla callback nativa (`CFUNCTYPE`), oppure `None` per scollegare.",
    "emitter_id": "ID numerico univoco (`int32`) dell'emettitore di particelle in `PBE_PARTICLE`.",
    "max_particles": "Capacità massima di particelle vive simultaneamente per questo emettitore (es. 256, 1024).",
    "cone_angle_deg": "Direzione centrale del cono di emissione in gradi (`-90.0` = verso l'alto, `0.0` = destra, `90.0` = giù).",
    "cone_spread_deg": "Ampiezza totale del cono di emissione in gradi (`360.0` = omnidirezionale, `30.0` = getto stretto).",
    "speed_min": "Velocità iniziale minima delle particelle in pixel/secondo.",
    "speed_max": "Velocità iniziale massima delle particelle in pixel/secondo.",
    "life_min": "Durata di vita minima di una particella in secondi.",
    "life_max": "Durata di vita massima di una particella in secondi.",
    "rate": "Frequenza di emissione continua in particelle al secondo (`0.0` per emettere solo tramite `Burst`).",
    "start_color": "Colore RGBA iniziale `(r, g, b, a)` delle particelle alla nascita (valori `0.0..1.0`).",
    "end_color": "Colore RGBA finale `(r, g, b, a)` verso cui sfumano le particelle al termine della vita.",
    "size0": "Dimensione iniziale in pixel della particella appena emessa.",
    "size1": "Dimensione finale in pixel della particella al termine della sua vita (`0.0` = si rimpicciolisce fino a sparire).",
    "gx": "Accelerazione di gravità/vento orizzontale in pixel/s².",
    "gy": "Accelerazione di gravità verticale in pixel/s² (positiva verso il basso, negativa verso l'alto per fumo/fiamme).",
    "material": "Materiale GPU: `PBE_MATERIAL_LIT` (0, reagisce alle luci 2D) oppure `PBE_MATERIAL_UNLIT` (1, luminoso/emissivo).",
    "space": "Spazio coordinate: `PBE_SPACE_WORLD` (0, segue camera 2D) oppure `PBE_SPACE_HUD` (1, fisso sullo schermo).",
    "emitters": "Numero di slot emettitori da pre-allocare in anticipo (`0` = invariato).",
    "particles": "Numero globale di slot particelle da pre-allocare in anticipo (`0` = invariato).",
    "kind": "Chiave limite: `PBE_PARTICLE_LIMIT_EMITTERS` (0) o `PBE_PARTICLE_LIMIT_PARTICLES` (1).",
    "tilemap_id": "ID numerico univoco (`int32`) della Tilemap in `PBE_SPRITE`.",
    "origin_x": "Coordinata X mondo/schermo dell'angolo superiore sinistro della Tilemap.",
    "origin_y": "Coordinata Y mondo/schermo dell'angolo superiore sinistro della Tilemap.",
    "tile_w": "Larghezza in pixel di ogni singola tessera (tile).",
    "tile_h": "Altezza in pixel di ogni singola tessera (tile).",
    "cols": "Numero di colonne della griglia Tilemap.",
    "rows": "Numero di righe della griglia Tilemap.",
    "atlas_cols": "Numero di colonne di tessere contenute nella texture atlas sorgente.",
    "atlas_rows": "Numero di righe di tessere contenute nella texture atlas sorgente.",
    "col": "Indice colonna 0-based della tessera nella griglia (`0 .. cols-1`).",
    "row": "Indice riga 0-based della tessera nella griglia (`0 .. rows-1`).",
    "col0": "Colonna iniziale 0-based della regione rettangolare da aggiornare.",
    "row0": "Riga iniziale 0-based della regione rettangolare da aggiornare.",
    "tile_idx": "Indice 0-based della tessera nell'atlas (`-1` = cella vuota trasparente).",
    "tiles": "Sequenza o buffer `int32` piatto di `w * h` indici tessera (`-1` = cella vuota).",
    "ratio": "Moltiplicatore di intonazione/velocità audio (`1.0` = normale, `0.5` = un'ottava sotto, `2.0` = un'ottava sopra).",
    "pitch": "Moltiplicatore di pitch/velocità audio (`1.0` = normale).",
    "bus": "Canale mixer audio: `PBE_AUDIO_BUS_MASTER` (0), `PBE_AUDIO_BUS_MUSIC` (1), `PBE_AUDIO_BUS_SFX` (2) o `PBE_AUDIO_BUS_UI` (3).",
    "stream_id": "ID numerico univoco (`int32`) dello stream audio da disco.",
    "src_x": "Coordinata X della sorgente sonora nello spazio 2D.",
    "src_y": "Coordinata Y della sorgente sonora nello spazio 2D.",
    "listener_x": "Coordinata X dell'ascoltatore (tipicamente il giocatore o la camera 2D).",
    "listener_y": "Coordinata Y dell'ascoltatore (tipicamente il giocatore o la camera 2D).",
    "max_dist": "Distanza massima in pixel oltre la quale il suono si attenua fino a volume `0.0`.",
    "target_vol": "Volume finale di destinazione (`0.0..1.0`) da raggiungere al termine della dissolvenza.",
    "duration_s": "Durata della dissolvenza audio in secondi (`0.0` = immediata).",
    "pad": "Indice del controller XInput (`0..3`, dove `0` è il Giocatore 1).",
    "button_mask": "Bitmask pulsanti `PBE_GAMEPAD_*` (es. `PBE_GAMEPAD_A`, `PBE_GAMEPAD_START`).",
    "axis": "Indice asse analogico `PBE_GAMEPAD_AXIS_*` (`LX`, `LY`, `RX`, `RY`, `LT`, `RT`).",
    "low": "Intensità del motore vibrazione a bassa frequenza (sinistro) tra `0.0` e `1.0`.",
    "high": "Intensità del motore vibrazione ad alta frequenza (destro) tra `0.0` e `1.0`.",
    "video_id": "ID intero del video caricato con `FMediaVideoLoad`.",
    "seconds": "Posizione temporale del video in secondi verso cui effettuare il seek.",
    "alias": "Nome famiglia font personalizzato opzionale (se `None` usa il nome famiglia interno del file `.ttf`/`.otf`).",
    "max_width": "Larghezza massima in pixel per il ritorno a capo automatico (`0.0` = nessun word-wrap).",
    "max_width_px": "Larghezza massima della casella di testo in pixel per il word-wrap automatico (`0.0` = disattivato).",
    "align": "Allineamento orizzontale del testo multiriga: `PBE_TEXT_ALIGN_LEFT` (0), `PBE_TEXT_ALIGN_CENTER` (1), `PBE_TEXT_ALIGN_RIGHT` (2).",
    "mult": "Moltiplicatore di interlinea tra le righe di testo (`1.0` = standard, `1.3` = più arioso).",
    "min_w": "Larghezza minima consentita alla finestra in pixel (`0` = nessun limite).",
    "min_h": "Altezza minima consentita alla finestra in pixel (`0` = nessun limite).",
    "max_w": "Larghezza massima consentita alla finestra in pixel (`0` = nessun limite).",
    "max_h": "Altezza massima consentita alla finestra in pixel (`0` = nessun limite).",
    "locked": "Se `True` (1) confina e blocca il cursore dentro la finestra (ideale per giochi FPS con Raw Mouse); se `False` (0) lo libera.",
    "type_mask": "Bitmask dei tipi di entità da includere (`PBE_QUERY_RECT`, `TEXT`, `SPRITE`, `LINE` o `PBE_QUERY_ALL`).",
    "max_results": "Numero massimo di risultati restituiti dalla query spaziale (default `256`).",
    "max_dist": "Lunghezza massima del raggio `Raycast` in pixel/unità mondo.",
    "speed_deg": "Velocità angolare dell'orbita in GRADI/secondo (es. `90.0` = un quarto di giro al secondo).",
    "phase_deg": "Angolo di partenza dell'orbita in GRADI (`0.0..360.0`, default `0.0`).",
    "child_type": "Tipo dell'entità figlia (`PBE_WORLD_RECT`, `TEXT`, `SPRITE`, `LINE`).",
    "child_id": "ID `int32` dell'entità figlia da agganciare o sganciare.",
    "child_ids": "Sequenza o buffer `int32` degli ID figli da agganciare/sganciare in batch.",
    "parent_type": "Tipo dell'entità genitore (`PBE_WORLD_RECT`, `TEXT`, `SPRITE`, `LINE`).",
    "parent_id": "ID `int32` dell'entità genitore di riferimento.",
    "off_x": "Offset locale orizzontale del figlio rispetto al genitore.",
    "off_y": "Offset locale verticale del figlio rispetto al genitore.",
    "off_rot": "Offset angolare in gradi del figlio rispetto alla rotazione del genitore.",
    "offsets": "Sequenza opzionale di tuple `(off_x, off_y[, off_rot])` per ciascun figlio del batch (`None` = offset zero).",
    "trim": "Se `True` chiama anche `FEngineMemoryTrim(dx)` dopo aver svuotato tutte le scene per rilasciare la memoria non usata.",
    "nbytes": "Dimensione in byte del buffer allineato da allocare (`> 0`).",
    "align": "Allineamento in byte (potenza di 2, predefinito `64` per linee di cache SIMD AVX-512).",
    "scale": "Moltiplicatore globale del tempo (`0.0` = pausa animazioni/particelle, `0.5` = slow-motion, `1.0` = normale, `2.0` = veloce).",
    "dx": "Handle del renderer DirectX 12 (`FDx12Init`), oppure componente X della direzione/offset a seconda del contesto.",
    "dy": "Componente Y della direzione del raggio (`Raycast`) o offset verticale dell'ombra testo (`FTextShadow`).",
    "ox": "Coordinata X di origine del raggio `Raycast`.",
    "oy": "Coordinata Y di origine del raggio `Raycast`.",
    "softness": "Morbidezza/sfocatura del bordo dell'ombra del testo SDF (default `0.08`).",
    "opacity": "Opacità complessiva della finestra Win32 tra `0.0` (invisibile) e `1.0` (completamente opaca).",
}


def sample_val(name: str, ptype: str, fn_name: str, is_max: bool) -> str:
    if is_max:
        if ptype.startswith("POINTER("):
            if "c_float" in ptype:
                return "ctypes.byref(ctypes.c_float(0.0))"
            if "c_uint64" in ptype:
                return "ctypes.byref(ctypes.c_uint64(0))"
            if "c_uint32" in ptype:
                return "ctypes.byref(ctypes.c_uint32(0))"
            if "c_int32" in ptype:
                return "ctypes.byref(ctypes.c_int32(0))"
            if "c_wchar_p" in ptype:
                return "(ctypes.c_wchar_p * 1)(\"hero.png\")"
            return "None"
        if name in ("dx",):
            return "dx"
        if name in ("hwnd", "window"):
            return "win"
        if name in ("cb_ptr",):
            return "None"
        if name in ("out_buf",):
            return "ctypes.create_unicode_buffer(256)" if "Clipboard" in fn_name else "(ctypes.c_int32 * 48)()"
        if ptype == "c_wchar_p":
            if "Font" in fn_name:
                return "\"assets/font.ttf\""
            if "Video" in fn_name:
                return "\"assets/intro.mp4\""
            if "Icon" in fn_name:
                return "\"assets/app.ico\""
            if "Audio" in fn_name or "Stream" in fn_name:
                return "\"assets/theme.mp3\""
            if "Text" in fn_name:
                return "\"Ciao PyBitEngine\""
            return "\"assets/sprite.png\""
        if ptype == "c_float":
            if name in ("scale", "ratio", "pitch", "mult", "opacity", "volume", "target_vol", "a", "a0", "r0", "g0", "b0"):
                return "1.0"
            if name in ("max_dist",):
                return "500.0"
            if name in ("radius",):
                return "120.0"
            return "10.0"
        if ptype in ("c_int", "c_int32", "c_uint32", "c_uint16", "c_uint64"):
            if name in ("visible", "loop", "locked"):
                return "1"
            if name in ("count", "max_results", "max_monitors", "cap_chars"):
                return "16"
            if name in ("max_particles",):
                return "512"
            if name in ("tag", "clip_id", "bus", "pad", "axis"):
                return "1"
            return "1"
        return "0"

    # NORMAL Python sample values
    if name == "dx":
        return "1.0" if "Raycast" in fn_name or "Shadow" in fn_name else "dx"
    if name == "dy":
        return "0.0" if "Raycast" in fn_name else "2.0"
    if name in ("window", "hwnd"):
        return "win"
    if name in ("id", "emitter_id", "tilemap_id", "track_id", "stream_id", "video_id", "sprite_id", "tex_id", "object_id", "target_id", "child_id", "parent_id"):
        return "1"
    if name in ("ids", "child_ids"):
        return "[1, 2, 3]"
    if name == "paths":
        return "[\"assets/hero.png\", \"assets/enemy.png\"]"
    if name == "path":
        if "Font" in fn_name:
            return "\"assets/pixel.ttf\""
        if "Video" in fn_name:
            return "\"assets/cutscene.mp4\""
        if "Anim" in fn_name:
            return "\"assets/flame.webp\""
        if "Icon" in fn_name:
            return "\"assets/icon.ico\""
        if "Stream" in fn_name:
            return "\"assets/music.mp3\""
        return "\"assets/hero.png\""
    if name == "text":
        return "\"Punteggio: 1200\""
    if name == "font":
        return "\"Segoe UI\""
    if name == "alias":
        return "\"PixelFont\""
    if name == "cb" or name == "callback":
        if "Char" in fn_name:
            return "lambda ch: print(chr(ch))"
        if "DropFile" in fn_name:
            return "lambda path: print(path)"
        if "GamepadButton" in fn_name:
            return "lambda pad, btn, pressed: None"
        if "GamepadAxis" in fn_name:
            return "lambda pad, ax, val: None"
        if "WindowClose" in fn_name:
            return "lambda: True"
        if "RawMouse" in fn_name:
            return "lambda dx, dy: None"
        return "lambda obj_id, kind: None"
    if name == "visible" or name == "loop" or name == "locked" or name == "trim":
        return "True"
    if name == "mode":
        if "ColorSpace" in fn_name:
            return "PBE_COLORSPACE_LINEAR"
        if "Ease" in fn_name:
            return "PBE_EASE_OUT_BACK"
        return "PBE_BLEND_ADDITIVE"
    if name == "modes":
        return "PBE_BLEND_ADDITIVE"
    if name == "blend_mode":
        return "PBE_BLEND_ADDITIVE"
    if name == "clip_id":
        return "1"
    if name == "clip_ids":
        return "1"
    if name == "tag":
        return "1"
    if name == "layer" or name == "layers":
        return "0x01"
    if name == "mask" or name == "masks":
        return "0x02"
    if name == "bus":
        return "PBE_AUDIO_BUS_SFX"
    if name == "align":
        return "PBE_TEXT_ALIGN_CENTER" if "Text" in fn_name else "64"
    if name == "flags":
        return "PBE_ATTACH_ALL"
    if name in ("object_type", "target_type", "child_type", "parent_type"):
        return "PBE_WORLD_RECT"
    if name == "type_mask":
        return "PBE_QUERY_ALL"
    if name == "button_mask":
        return "PBE_GAMEPAD_A"
    if name == "axis":
        return "PBE_GAMEPAD_AXIS_LX"
    if name == "kind":
        return "PBE_PARTICLE_LIMIT_PARTICLES"
    if name == "material":
        return "PBE_MATERIAL_UNLIT"
    if name == "space":
        return "PBE_SPACE_WORLD"
    if name == "start_color":
        return "(1.0, 0.8, 0.2, 1.0)"
    if name == "end_color":
        return "(1.0, 0.2, 0.0, 0.0)"
    if name == "tiles":
        return "[0, 1, 2, 3]"
    if name == "uvs":
        return "(0.0, 0.0, 0.5, 0.5)"
    if name == "offsets":
        return "[(20.0, 0.0, 0.0), (-20.0, 0.0, 0.0)]"
    if name in ("r", "g", "b", "a", "volume", "target_vol", "opacity", "low", "high"):
        return "0.8" if name != "r" else "1.0"
    if name in ("scale", "ratio", "pitch", "mult"):
        return "1.2"
    if name in ("x", "y", "origin_x", "origin_y", "ox", "oy", "cx", "cy", "src_x", "src_y", "listener_x", "listener_y"):
        return "100.0"
    if name in ("w", "h"):
        return "2" if "Region" in fn_name else "200.0"
    if name in ("tile_w", "tile_h"):
        return "32.0"
    if name in ("cols", "rows"):
        return "16"
    if name in ("atlas_cols", "atlas_rows"):
        return "4"
    if name in ("col", "row", "col0", "row0", "pad"):
        return "0"
    if name == "tile_idx":
        return "1"
    if name == "max_particles":
        return "512"
    if name == "nbytes":
        return "4096"
    if name in ("min_w", "min_h"):
        return "640"
    if name in ("max_w", "max_h"):
        return "1920"
    if name in ("count", "value", "emitters", "particles", "max_results"):
        return "64"
    if name == "z":
        return "5"
    if name in ("size", "size0", "size1", "width", "max_width", "max_width_px", "radius", "max_dist", "speed_deg", "phase_deg", "duration_s", "seconds", "gx", "gy", "off_x", "off_y", "off_rot", "cone_angle_deg", "cone_spread_deg", "speed_min", "speed_max", "life_min", "life_max", "rate", "softness"):
        if name in ("size1", "phase_deg", "gx", "off_y", "off_rot"):
            return "0.0"
        if name == "softness":
            return "0.08"
        if name == "duration_s":
            return "1.5"
        if name == "seconds":
            return "5.0"
        if name == "max_dist":
            return "500.0"
        if name == "width":
            return "2.0"
        if name == "max_width" or name == "max_width_px":
            return "320.0"
        if name == "speed_deg":
            return "90.0"
        return "24.0"
    if name == "pan":
        return "0.0"
    return "1"


def classify_group_and_dim(mod: str, name: str) -> tuple[str, str]:
    base = name[1:] if name.startswith("F") and len(name) > 1 and name[1].isupper() else name
    # Dimension
    dim = "2d"
    if mod in ("PBE_WINDOW", "PBE_AUDIO", "PBE_EVENT", "PBE_PACK", "PBE_COMMON"):
        dim = "core"
    elif mod == "PBE_DX12":
        if any(k in base for k in ("Lights", "Shadows", "Reflections", "ColorSpace")):
            dim = "2.5d"
        else:
            dim = "core"
    elif mod == "PBE_PARTICLE":
        dim = "2.5d" if any(k in base for k in ("Material", "Z")) else ("core" if any(k in base for k in ("Memory", "Limit", "Reserve", "Tag", "ClearAll")) else "2d")
    elif any(k in base for k in ("Memory", "Tag", "ClearAll", "Preload", "Reload", "AtlasPurge", "LoadFont")):
        dim = "core"
    elif any(k in base for k in ("Blend", "Z", "Material")):
        dim = "2.5d"

    # Group
    if mod == "PBE_PARTICLE":
        if any(k in base for k in ("Memory", "Limit", "Reserve", "Tag", "ClearAll")):
            return "Memoria, Limiti & Tag", dim
        if any(k in base for k in ("Blend", "Clip", "Z", "Material", "Space")):
            return "Rendering, Blend & Spazio", dim
        if any(k in base for k in ("Start", "Stop", "Burst", "Count")):
            return "Controllo Emissione", dim
        return "Emettitori & Configurazione", dim
    if mod == "PBE_COMMON":
        if "Tag" in base:
            return "Tag di Scena", dim
        return "Orchestratori Scena & Memoria", dim
    if mod == "PBE_PACK":
        return "Buffer Allineati & Memoria", dim
    if mod == "PBE_WINDOW":
        if "Clipboard" in base:
            return "Appunti (Clipboard)", dim
        if "Memory" in base:
            return "Memoria & Diagnostica", dim
        if "Monitor" in base:
            return "Multi-Monitor & DPI", dim
        return "Controllo Finestra & Focus", dim
    if mod == "PBE_DX12":
        if "ClipRect" in base:
            return "Clip Rect (Scissor)", dim
        if any(k in base for k in ("DeviceLost", "Recover")):
            return "Recovery GPU", dim
        if "ColorSpace" in base:
            return "Spazio Colore HDR", dim
        if "TimeScale" in base:
            return "Tempo & Slow-Motion", dim
        return "Pulizia Luci, Ombre & Riflessi", dim
    if mod == "PBE_AUDIO":
        if "Stream" in base:
            return "Streaming Audio da Disco", dim
        if any(k in base for k in ("Bus", "Pitch", "OneShotEx")):
            return "Mixer Bus & Pitch", dim
        if any(k in base for k in ("Spatial", "FadeTo", "Lost", "Recover")):
            return "Audio 2D, Dissolvenze & Recovery", dim
        return "Memoria, Reset & Tag", dim
    if mod == "PBE_EVENT":
        if "Gamepad" in base:
            return "Gamepad XInput", dim
        if any(k in base for k in ("Char", "DropFile", "WindowClose", "RawMouse")):
            return "Testo, Drag&Drop, RawMouse & Chiusura", dim
        return "Memoria & Reset Eventi", dim
    if mod == "PBE_MEDIA":
        if "Video" in base:
            return "Video Player (Media Foundation)", dim
        if "AnimLoad" in base:
            return "Animazioni APNG & WebP", dim
        if "UV" in base:
            return "UV & Ritaglio GIF", dim
        return "Memoria, Reset & Tag", dim
    if mod == "PBE_WORLD":
        if any(k in base for k in ("Query", "Raycast")):
            return "Query Spaziali & Raycast", dim
        if any(k in base for k in ("Attach", "Detach")):
            return "Gerarchia Parent-Child", dim
        if "Orbit" in base:
            return "Orbite", dim
        return "Memoria, Reset & Tag", dim
    if mod == "PBE_SPRITE":
        if "Tilemap" in base:
            return "Tilemap (Frustum Culled)", dim
        if any(k in base for k in ("Preload", "Reload")):
            return "Preload Asincrono & Hot-Reload", dim
        if "UV" in base:
            return "UV & Ritaglio", dim
    if mod == "PBE_TEXT":
        if any(k in base for k in ("Outline", "Shadow", "LoadFont", "Measure", "AtlasPurge")):
            return "Tipografia Pro (Font, Outline, Shadow)", dim
        if any(k in base for k in ("MaxWidth", "Align", "LineSpacing")):
            return "Layout Multiriga & Word-Wrap", dim

    # Shared Scene Extras (Rect, Sprite, Text, Line)
    if any(k in base for k in ("Memory", "ClearAll", "Tag")):
        return "Memoria, Reset & Tag", dim
    if any(k in base for k in ("Visible", "IsVisible", "GetState")):
        return "Visibilità & Lettura Stato", dim
    if any(k in base for k in ("Blend", "Clip")):
        return "Blend Mode & Clip Rect", dim
    if "CollisionMask" in base:
        return "Maschere Collisione (Layer/Mask)", dim
    if any(k in base for k in ("Ease", "AnimDone", "AnimCallback")):
        return "Easing & Callback Animazioni", dim
    return "Funzionalità Avanzate", dim


def describe_new_function(mod: str, name: str, is_max: bool) -> tuple[str, str, str, list[str], list[str], list[str], list[str]]:
    """Returns (description, nativeBehavior, returnDescription, validationRules, errorCodes, tips, warnings)."""
    base = name[1:] if name.startswith("F") and len(name) > 1 and name[1].isupper() else name
    dll = MODULE_DLL[mod]
    # Entity label for shared scene extras
    entity_map = {"PBE_RECT": "rettangolo", "PBE_SPRITE": "sprite", "PBE_TEXT": "testo", "PBE_LINE": "linea"}
    ent = entity_map.get(mod, "oggetto")
    ent_pl = {"PBE_RECT": "rettangoli", "PBE_SPRITE": "sprite", "PBE_TEXT": "testi", "PBE_LINE": "linee"}.get(mod, "oggetti")

    # Default PBE_OK return info
    pbe_ok_ret = "`0` (`PBE_OK`) se riuscito, oppure codice negativo `PBE_ERR_*` (`-3` non trovato, `-5` parametro non valido)."
    pbe_ok_errs = [
        "`0` (`PBE_OK`): operazione eseguita con successo.",
        "`-3` (`PBE_ERR_NOT_FOUND`): ID non presente nella scena.",
        "`-5` (`PBE_ERR_INVALID_ARG`): uno o più argomenti fuori intervallo o di tipo non valido.",
    ]
    batch_ret = "Numero di elementi applicati (>= 0) se riuscito, oppure codice negativo `PBE_ERR_*`."
    batch_errs = [
        "`>= 0`: numero di elementi aggiornati nel batch.",
        "`-5` (`PBE_ERR_INVALID_ARG`): lunghezza buffer incompatibile o argomenti non validi.",
    ]
    dx12_ret = "`1` se l'operazione DirectX 12 è riuscita, `0` in caso di errore (convenzione booleana Win32/DX12)."
    dx12_errs = [
        "`1` (1 = successo): operazione completata su `pbe_dx12.dll`.",
        "`0`: handle `dx` non valido o parametri fuori intervallo.",
    ]
    win32_ret = "Codice Win32: `0` (`ERROR_SUCCESS`) se riuscito, oppure codice positivo > 0 (`1400` finestra non valida, `87` parametro non valido)."
    win32_errs = [
        "`0` (`ERROR_SUCCESS`): operazione completata su `pbe_window.dll`.",
        "`1400` (`ERROR_INVALID_WINDOW_HANDLE`): handle finestra non valido o chiuso.",
        "`87` (`ERROR_INVALID_PARAMETER`): parametro non valido o fuori intervallo.",
    ]

    # --- Scene Extras shared across Rect / Sprite / Text / Line ---
    if base.endswith("MemoryTrim"):
        return (
            f"Compatta i buffer interni e rilascia la memoria CPU inutilizzata del sottosistema `{mod}`.",
            f"Riduce le capacità sovra-allocate in `{dll}` mantenendo intatti tutti gli elementi attivi.",
            pbe_ok_ret,
            ["Può essere chiamata dopo aver svuotato un livello o rimosso molti elementi."],
            pbe_ok_errs,
            ["Per compattare tutti i moduli insieme (inclusa VRAM DX12), usa `FEngineMemoryTrim(dx)`."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("MemoryPeakBytes"):
        return (
            f"Restituisce il picco massimo storico di memoria CPU allocata (in byte) dal sottosistema `{mod}`.",
            f"Legge il contatore atomico `peak_bytes` tracciato internamente da `{dll}`.",
            "Numero intero di byte (`uint64 >= 0`) rappresentante il picco massimo di memoria raggiunta.",
            ["Nessun parametro richiesto."],
            ["`>= 0`: picco in byte (0 se nessuna allocazione)."],
            ["Utile per profilare picchi temporanei durante i cambi di livello o con `FEngineMemoryReport(dx)`."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("ClearAll"):
        return (
            f"Rimuove in O(1) tutti gli elementi attivi del sottosistema `{mod}` (e azzera eventuali callback associate).",
            f"Resetta in blocco gli array interni di `{dll}` senza distruggere il contesto DX12.",
            pbe_ok_ret,
            ["Nessun parametro richiesto."],
            pbe_ok_errs,
            ["Per svuotare l'intera scena di gioco in un colpo solo, usa `FSceneClear(dx)`."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("SetActiveTag"):
        return (
            f"Imposta il tag di scena attivo (`0..65535`) applicato automaticamente a ogni nuovo elemento creato in `{mod}`.",
            f"Ogni futura creazione in `{dll}` memorizza il tag corrente così da poterla liberare in blocco con `*FreeTag(tag)`.",
            pbe_ok_ret,
            ["`tag` deve essere un intero `uint16` tra `0` e `65535` (`0` = nessun tag)."],
            pbe_ok_errs,
            ["Usa `FSceneBeginTag(tag)` / `FSceneEndTag()` per taggare simultaneamente tutti i moduli della scena."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("GetActiveTag"):
        return (
            f"Restituisce il tag di scena (`uint16`) attualmente attivo nel sottosistema `{mod}`.",
            f"Legge il valore corrente del tag attivo in `{dll}`.",
            "Intero `uint16` (`0..65535`) del tag attivo.",
            ["Nessun parametro richiesto."],
            ["`0..65535`: tag attivo corrente (`0` = globale)."],
            ["Utile per verificare se un blocco `FSceneBeginTag` è ancora aperto."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("FreeTag"):
        return (
            f"Rimuove in un'unica operazione tutti gli elementi di `{mod}` creati con lo specifico `tag` di scena.",
            f"Scansiona e libera in `{dll}` solo le entità contrassegnate con `tag`, lasciando intatti HUD e oggetti globali (`tag=0`).",
            pbe_ok_ret,
            ["`tag` deve essere un intero `uint16` valido (`1..65535` per liberare un gruppo specifico)."],
            pbe_ok_errs,
            ["Ideale per scaricare istantaneamente un livello, un menu o una schermata popup senza tracciare ogni singolo ID."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("GetState"):
        if is_max:
            return (
                f"Scrive in `out_state` (12 float) lo stato completo del {ent} (x, y, w, h, rot, z, r, g, b, a, flags, space).",
                f"Copia istantaneamente posizione, dimensioni, rotazione, Z, colore RGBA, flag e spazio dal record C di `{dll}`.",
                pbe_ok_ret,
                ["`out_state` deve puntare a un array di almeno 12 `c_float`."],
                pbe_ok_errs,
                ["In Python usa la versione NORMAL `F*GetState(id)` che restituisce un comodo dizionario con chiavi leggibili."],
                [MAX_WARNING],
            )
        return (
            f"Legge in un'unica chiamata lo stato completo del {ent}: posizione, dimensioni, rotazione, Z, colore RGBA, visibilità, spazio e blend.",
            f"Interroga la struttura nativa in `{dll}` e restituisce un dizionario Python (`x, y, w, h, rot, z, r, g, b, a, flags, space, visible, unlit, hud, blend`) oppure `None` se l'ID non esiste.",
            "Dizionario `dict` con tutte le proprietà correnti dell'elemento, oppure `None` se l'ID non è trovato.",
            ["`id` deve essere un `int32` valido (non `bool`)."],
            ["`dict`: lettura riuscita.", "`None`: ID inesistente o non valido."],
            ["Perfetto per leggere la posizione aggiornata di un oggetto mosso da animazioni native C (`*Moving`/`*GoTo`/`*Follow`)."],
            [],
        )
    if base.endswith("VisibleBatch"):
        return (
            f"Mostra o nasconde un intero gruppo di {ent_pl} in una singola chiamata nativa senza rimuoverli dalla scena.",
            f"Aggiorna il bit `PBE_FLAG_HIDDEN` su tutti gli ID presenti nel batch dentro `{dll}`.",
            batch_ret,
            ["`ids` deve essere una sequenza o buffer `int32` di ID validi."],
            batch_errs,
            ["Molto più veloce di creare e distruggere oggetti quando apri/chiudi pannelli di interfaccia o menu."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("IsVisible"):
        if is_max:
            return (
                f"Verifica in C se il {ent} è attualmente visibile (`1`) oppure nascosto/inesistente (`0`).",
                f"Controlla in `{dll}` che l'entità esista e non abbia il bit `PBE_FLAG_HIDDEN` attivo.",
                "Predicato C: `1` se visibile, `0` se nascosto o non trovato.",
                ["`id` deve essere un `int32` valido."],
                ["`1`: elemento visibile.", "`0`: elemento nascosto o inesistente."],
                ["Usa la versione NORMAL `F*IsVisible(id)` per ottenere un `bool` Python diretto."],
                [MAX_WARNING],
            )
        return (
            f"Restituisce `True` se il {ent} esiste ed è attualmente visibile, `False` se è nascosto o inesistente.",
            f"Interroga il flag di visibilità nativo in `{dll}`.",
            "`True` se l'elemento è visibile, `False` altrimenti.",
            ["`id` deve essere un `int32` valido."],
            ["`True`: visibile.", "`False`: nascosto o ID non trovato."],
            ["Utile per fare toggle rapido: `F...Visible(id, not F...IsVisible(id))`."],
            [],
        )
    if base.endswith("Visible"):
        return (
            f"Mostra (`visible=True`) o nasconde (`visible=False`) il {ent} mantenendo intatti ID, collider e stato.",
            f"Imposta o azzera il flag `PBE_FLAG_HIDDEN` (0x40) direttamente in `{dll}`.",
            pbe_ok_ret,
            ["`id` deve esistere nella scena."],
            pbe_ok_errs,
            ["Preferisci `*Visible(id, False)` rispetto a `*Remove(id)` per menu, tooltip o oggetti riutilizzabili."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("BlendBatch"):
        return (
            f"Imposta la modalità di fusione GPU (`PBE_BLEND_ALPHA`, `ADDITIVE`, `MULTIPLY`) su un batch di {ent_pl}.",
            f"Applica in `{dll}` la modalità blend ai singoli elementi (riciclando `modes` se più corto di `ids`).",
            batch_ret,
            ["Ogni modalità deve essere `0` (`ALPHA`), `1` (`ADDITIVE`) o `2` (`MULTIPLY`)."],
            batch_errs,
            ["Usa `PBE_BLEND_ADDITIVE` su scie, raggi laser e flash luminosi per farli sommare allo sfondo."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("Blend"):
        return (
            f"Imposta la modalità di fusione GPU del {ent}: `PBE_BLEND_ALPHA` (standard), `PBE_BLEND_ADDITIVE` (luce/fuoco) o `PBE_BLEND_MULTIPLY` (ombre/filtri).",
            f"Codifica il blend mode nei flag di rendering di `{dll}` per la selezione automatica del PSO DirectX 12.",
            pbe_ok_ret,
            ["`mode` deve essere `PBE_BLEND_ALPHA` (0), `PBE_BLEND_ADDITIVE` (1) o `PBE_BLEND_MULTIPLY` (2)."],
            pbe_ok_errs,
            ["Combina `PBE_BLEND_ADDITIVE` con `PBE_MATERIAL_UNLIT` e `FDx12SetBloom` per effetti neon spettacolari."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("ClipBatch"):
        return (
            f"Assegna un rettangolo di ritaglio GPU (`Clip Rect`, slot `1..255` o `0` = nessuno) a un batch di {ent_pl}.",
            f"Associa gli slot scissor definiti con `FDx12ClipRect` a tutti gli elementi del batch in `{dll}`.",
            batch_ret,
            ["Ogni `clip_id` deve essere compreso in `0..255` (`PBE_CLIP_RECT_MAX - 1`)."],
            batch_errs,
            ["Indispensabile per liste scrollabili, inventari, chat box e minimappe con contenuto ritagliato."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("Clip"):
        return (
            f"Vincola il disegno del {ent} dentro lo slot Clip Rect (`1..255`) registrato con `FDx12ClipRect` (`0` rimuove il ritaglio).",
            f"Attiva lo scissor rect hardware DirectX 12 corrispondente allo slot `clip_id` durante il draw di questo elemento.",
            pbe_ok_ret,
            ["`clip_id` deve essere compreso tra `0` e `255` (`0` disattiva il ritaglio)."],
            pbe_ok_errs,
            ["Ricorda di definire prima l'area di ritaglio chiamando `FDx12ClipRect(dx, clip_id, x, y, w, h)`."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("CollisionMaskBatch"):
        return (
            f"Imposta in batch le bitmask `layer` e `mask` a 32 bit per filtrare le collisioni di un gruppo di {ent_pl}.",
            f"Scrive `collision_layer` e `collision_mask` su tutti gli elementi del batch in `{dll}`.",
            batch_ret,
            ["`layers` e `masks` possono essere uno scalare uint32 o una sequenza della stessa lunghezza di `ids`."],
            batch_errs,
            ["Usa potenze di 2 per i layer (`1<<0` player, `1<<1` nemici, `1<<2` proiettili player, `1<<3` muri)."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("GetCollisionMask"):
        if is_max:
            return (
                f"Legge in `out_layer` e `out_mask` la coppia `(layer, mask)` di collisione del {ent}.",
                f"Scrive i due valori uint32 dai puntatori C di `{dll}`.",
                pbe_ok_ret,
                ["`out_layer` e `out_mask` devono essere puntatori `POINTER(c_uint32)` validi."],
                pbe_ok_errs,
                ["In Python usa `F*GetCollisionMask(id)` per ottenere direttamente `(layer, mask)`."],
                [MAX_WARNING],
            )
        return (
            f"Restituisce la tupla `(layer, mask)` delle bitmask di collisione assegnate al {ent}, oppure `None` se non esiste.",
            f"Interroga le maschere di filtro collisione memorizzate in `{dll}`.",
            "Tupla `(layer, mask)` di due interi uint32, oppure `None` se l'ID non esiste.",
            ["`id` deve essere un `int32` valido."],
            ["`(layer, mask)`: lettura riuscita.", "`None`: ID non trovato."],
            ["Per default ogni entità nasce con `(0xFFFFFFFF, 0xFFFFFFFF)` (collide con tutto)."],
            [],
        )
    if base.endswith("CollisionMask"):
        return (
            f"Configura il filtro collisioni a 32 bit `(layer, mask)` del {ent}: due oggetti collidono solo se `(layerA & maskB) != 0` e `(layerB & maskA) != 0`.",
            f"Aggiorna la maschera di filtro nativo in `{dll}` valutata in O(1) con operazioni bitwise prima del test geometrico.",
            pbe_ok_ret,
            ["`layer` e `mask` devono essere interi uint32 (`0..0xFFFFFFFF`)."],
            pbe_ok_errs,
            ["Impedisci ai proiettili del giocatore di colpire il giocatore stesso assegnando layer distinti!"],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("SetEase"):
        return (
            f"Imposta la curva di easing (`PBE_EASE_*`) usata dalle animazioni native (`*GoTo`, `*Alpha`, `*Sizing`) del {ent}.",
            f"Memorizza l'indice della curva di interpolazione (`0..7`) nell'oggetto nativo in `{dll}`.",
            pbe_ok_ret,
            ["`mode` deve essere una costante `PBE_EASE_*` tra `0` (`LINEAR`) e `7` (`SMOOTHSTEP`)."],
            pbe_ok_errs,
            ["Prova `PBE_EASE_OUT_BACK` per popup elastici o `PBE_EASE_OUT_BOUNCE` per oggetti che rimbalzano."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("GetEase"):
        return (
            f"Restituisce l'indice della curva di easing (`PBE_EASE_*`, `0..7`) attiva sul {ent}.",
            f"Legge il campo easing dell'oggetto in `{dll}` (`0` = `PBE_EASE_LINEAR` se non trovato).",
            "Intero `PBE_EASE_*` (`0..7`).",
            ["`id` deve essere un `int32` valido."],
            ["`0..7`: modalità easing attiva."],
            ["Utile per salvare/ripristinare la curva di animazione durante transizioni temporanee."],
            [MAX_WARNING] if is_max else [],
        )
    if base.endswith("OnAnimDone") or base.endswith("SetAnimCallback"):
        if is_max:
            return (
                f"Collega una callback C (`void (*)(int32_t obj_id, uint32_t kind)`) invocata al termine delle animazioni native del {ent}.",
                f"Registra il puntatore funzione in `{dll}`; `kind` vale `PBE_ANIM_DONE_GOTO` (1), `ALPHA` (2) o `SIZE` (3).",
                pbe_ok_ret,
                ["Mantieni vivo in Python l'oggetto `CFUNCTYPE` per tutta la durata della callback."],
                pbe_ok_errs,
                ["In Python standard preferisci `F*OnAnimDone(id, cb)` che gestisce automaticamente il trampoline ctypes."],
                [MAX_WARNING],
            )
        return (
            f"Registra una funzione Python `cb(obj_id, kind)` richiamata automaticamente quando termina un'animazione `*GoTo`, `*Alpha` o `*Sizing` del {ent}.",
            f"Installa un trampoline sicuro verso `{dll}`: `kind` indica quale animazione è terminata (`PBE_ANIM_DONE_GOTO=1`, `ALPHA=2`, `SIZE=3`). Passa `cb=None` per rimuoverla.",
            pbe_ok_ret,
            ["`cb` deve essere callable con 2 argomenti `(obj_id, kind)` oppure `None` per rimuovere la callback."],
            pbe_ok_errs,
            ["Perfetto per concatenare animazioni in sequenza (es. entra il pannello -> al termine avvia il fade del testo) senza timer manuali."],
            [],
        )

    # --- PBE_COMMON orchestrators ---
    if mod == "PBE_COMMON":
        common_map = {
            "FEngineMemoryTrim": (
                "Attende il completamento GPU (se `dx` è passato) e compatta in un solo colpo la memoria CPU/VRAM di tutti i sottosistemi PyBitEngine.",
                "Esegue `FDx12WaitIdle(dx)` seguito da `*MemoryTrim()` su Rect, Sprite, Text, Line, Media, World, Particle, Audio, Event e DX12.",
                "Dizionario `dict[str, int]` con il codice di ritorno di ciascun modulo compattato.",
                ["`dx` è opzionale: passalo per includere anche la compattazione VRAM di `PBE_DX12`."],
                ["`dict`: mappa modulo -> codice ritorno (`0` = `PBE_OK`)."],
                ["Chiamala dopo un cambio livello o dopo `FSceneFreeTag(tag)` per minimizzare l'impronta RAM/VRAM."],
                [],
            ),
            "FSceneClear": (
                "Svuota istantaneamente in O(1) l'intera scena di gioco: Rect, Sprite, Tilemap, Text, Line, Media, World, Particle e (se passi `dx`) anche luci, ombre, riflessi e clip rect.",
                "Chiama `FDx12WaitIdle(dx)` e resetta tutti i moduli scena in sequenza; se `trim=True` invoca anche `FEngineMemoryTrim(dx)`.",
                "Dizionario `dict` con i risultati di reset per ogni sottosistema.",
                ["Passa `dx` per pulire anche luci, ombre, riflessi e clip rect DirectX 12."],
                ["`dict`: riepilogo per sottosistema."],
                ["Ideale per pulsanti 'Ricomincia Partita' o transizioni complete tra Menu Principale e Livello 1."],
                [],
            ),
            "FEngineMemoryReport": (
                "Genera un report diagnostico unificato con memoria CPU corrente, picco storico (`peak_bytes`) di tutti gli 11 sottosistemi e utilizzo VRAM DirectX 12.",
                "Interroga `*MemoryStats()` e `*MemoryPeakBytes()` su ogni DLL attiva più `FDx12MemoryInfo(dx)` se fornito.",
                "Dizionario `dict` con chiavi `modules`, `dx12`, `total_cpu_bytes`, `total_vram_bytes`, `peak_bytes`.",
                ["`dx` opzionale: se passato aggiunge le statistiche VRAM DXGI."],
                ["`dict`: snapshot completo della memoria del motore."],
                ["Perfetto per debug HUD o test automatici anti-memory-leak durante i cambi di livello."],
                [],
            ),
            "FSceneBeginTag": (
                "Attiva un tag di scena globale (`1..65535`) su tutti gli 8 moduli di scena (Rect, Sprite, Text, Line, Media, World, Particle, Audio).",
                "Imposta simultaneamente il tag attivo in tutte le DLL così ogni entità creata da questo punto in poi apparterrà a questo gruppo logico.",
                pbe_ok_ret,
                ["`tag` deve essere un intero `uint16` tra `0` e `65535`."],
                pbe_ok_errs,
                ["Schema consigliato: `FSceneBeginTag(10)` -> crea tutti gli oggetti del Livello 1 -> `FSceneEndTag()` -> a fine livello chiama `FSceneFreeTag(10)`!"],
                [],
            ),
            "FSceneEndTag": (
                "Chiude il blocco tag corrente riportando il tag attivo globale a `0` (scena base/permanente).",
                "Equivale a `FSceneBeginTag(0)` su tutti i moduli di scena.",
                pbe_ok_ret,
                ["Nessun parametro richiesto."],
                pbe_ok_errs,
                ["Chiama sempre `FSceneEndTag()` al termine del caricamento di un livello così l'HUD o gli oggetti globali restano su tag `0`."],
                [],
            ),
            "FSceneGetActiveTag": (
                "Restituisce il tag di scena globale (`uint16`) attualmente attivo.",
                "Legge il tag attivo corrente dal sottosistema scena (`PBE_RECT`).",
                "Intero `uint16` (`0..65535`) del tag attivo.",
                ["Nessun parametro richiesto."],
                ["`0..65535`: tag attivo."],
                ["Utile per asserzioni o stack di tag annidati."],
                [],
            ),
            "FSceneFreeTag": (
                "Libera in un'unica operazione tutte le entità contrassegnate con `tag` in tutti gli 8 moduli scena (Rect, Sprite, Text, Line, Media, World, Particle, Audio).",
                "Invoca `*FreeTag(tag)` su ogni sottosistema restituendo un dizionario con i codici di ritorno.",
                "Dizionario `dict[str, int]` con l'esito per ogni modulo (o `{'error': PBE_ERR_INVALID_ARG}` se `tag` non valido).",
                ["`tag` deve essere un intero `uint16` (`0..65535`)."],
                ["`dict`: esito per ciascun modulo."],
                ["Rende i cambi livello e la chiusura di popup/menu puliti e impossibili da dimenticare."],
                [],
            ),
        }
        return common_map[name]

    # --- PBE_PACK ---
    if mod == "PBE_PACK":
        if name in ("AlignedBuffer", "FPackAlignedBuffer"):
            return (
                "Alloca un buffer di memoria nativo allineato (default 64 byte per SIMD) con gestione automatica RAII (`with FPackAlignedBuffer(...) as buf:`), accesso `.as_memoryview()`, `.as_ctypes(ctype)` e liberazione sicura `.free()`.",
                "Incapsula `PackAllocAligned` e `PackFreeAligned` di `pbe_pack.dll` rilasciando automaticamente la memoria all'uscita dal blocco `with` o al garbage collect.",
                "Istanza di `AlignedBuffer` con proprietà `.ptr`, `.nbytes`, `.align` e metodi `.as_memoryview()`, `.as_ctypes()`, `.free()`.",
                ["`nbytes` deve essere `> 0`; `align` deve essere una potenza di 2 (default `64`)."],
                ["`AlignedBuffer`: allocazione riuscita.", "`ValueError` / `MemoryError`: parametri non validi o memoria esaurita."],
                ["Usa sempre il context manager `with FPackAlignedBuffer(4096) as buf:` per garantire il rilascio immediato zero-leak."],
                [],
            )
        return (
            "Restituisce il picco massimo storico di memoria (in byte) allocata da `pbe_pack.dll`.",
            "Legge il contatore atomico `peak_bytes` interno a `pbe_pack.dll`.",
            "Intero `uint64 >= 0` in byte.",
            ["Nessun parametro richiesto."],
            ["`>= 0`: picco storico in byte."],
            ["Incluso automaticamente in `FEngineMemoryReport()`."],
            [MAX_WARNING] if is_max else [],
        )

    # --- PBE_DX12 ---
    if mod == "PBE_DX12":
        if "LightsClear" in base:
            return (
                "Rimuove istantaneamente tutte le luci puntiformi e spot attive nel renderer DirectX 12.",
                "Azzera la tabella luci di `pbe_dx12.dll` senza disattivare il sistema luci globale.",
                dx12_ret,
                ["`dx` deve essere un handle DirectX 12 valido."],
                dx12_errs,
                ["Chiamata automaticamente da `FSceneClear(dx)`."],
                [MAX_WARNING] if is_max else [],
            )
        if "ShadowsClear" in base:
            return (
                "Rimuove istantaneamente tutti gli occlusori d'ombra (`ShadowBlocker`) registrati nel renderer DirectX 12.",
                "Svuota la lista di blocker d'ombra in `pbe_dx12.dll`.",
                dx12_ret,
                ["`dx` deve essere un handle DirectX 12 valido."],
                dx12_errs,
                ["Utile nei cambi stanza/livello per ripulire gli ostacoli d'ombra precedenti."],
                [MAX_WARNING] if is_max else [],
            )
        if "ReflectionsClear" in base:
            return (
                "Rimuove istantaneamente tutti i pannelli e superfici riflettenti planari registrati nel renderer DirectX 12.",
                "Svuota la lista di riflessi in `pbe_dx12.dll`.",
                dx12_ret,
                ["`dx` deve essere un handle DirectX 12 valido."],
                dx12_errs,
                ["Chiamata automaticamente da `FSceneClear(dx)`."],
                [MAX_WARNING] if is_max else [],
            )
        if base == "Dx12ClipRect":
            return (
                "Definisce un rettangolo di ritaglio hardware (scissor `clip_id` tra `1` e `255`) in coordinate schermo client `(x, y, w, h)`.",
                "Registra l'area scissor in `pbe_dx12.dll`; tutti gli oggetti con `*Clip(id, clip_id)` verranno ritagliati esattamente dentro questo rettangolo.",
                dx12_ret,
                ["`clip_id` deve essere compreso tra `1` e `255` (`0` è riservato a 'nessun ritaglio'); `w` e `h` devono essere >= 0."],
                dx12_errs,
                ["Perfetto per pannelli UI scrollabili, dialoghi, minimappe e barre di progresso ritagliate in GPU."],
                [MAX_WARNING] if is_max else [],
            )
        if base == "Dx12ClipRectClear":
            return (
                "Disattiva e libera un singolo slot Clip Rect (`clip_id` 1..255) in DirectX 12.",
                "Resetta lo slot scissor specificato in `pbe_dx12.dll`.",
                dx12_ret,
                ["`clip_id` deve essere compreso tra `1` e `255`."],
                dx12_errs,
                ["Usa `FDx12ClipRectsClear(dx)` per azzerare tutti gli slot insieme."],
                [MAX_WARNING] if is_max else [],
            )
        if base == "Dx12ClipRectsClear":
            return (
                "Rimuove tutti i Clip Rect (scissor) attualmente definiti nel renderer DirectX 12.",
                "Azzera l'intera tabella scissor (`1..255`) in `pbe_dx12.dll`.",
                dx12_ret,
                ["`dx` deve essere un handle DirectX 12 valido."],
                dx12_errs,
                ["Chiamata automaticamente da `FSceneClear(dx)`."],
                [MAX_WARNING] if is_max else [],
            )
        if "IsDeviceLost" in base:
            if is_max:
                return (
                    "Verifica se il dispositivo GPU DirectX 12 è andato perso (`DXGI_ERROR_DEVICE_REMOVED` / `RESET`).",
                    "Interroga lo stato di salute del device D3D12 in `pbe_dx12.dll`.",
                    "Predicato C: `1` se il dispositivo GPU è perso, `0` se sano.",
                    ["`dx` deve essere un handle DirectX 12 valido."],
                    ["`1`: GPU persa (chiamare `Dx12Recover`).", "`0`: GPU operativa."],
                    ["In Python usa `FDx12IsDeviceLost(dx)` che restituisce un booleano `True`/`False`."],
                    [MAX_WARNING],
                )
            return (
                "Restituisce `True` se il dispositivo GPU DirectX 12 ha subito un reset/rimozione driver (TDR) e necessita ripristino con `FDx12Recover`.",
                "Controlla il flag di device loss gestito da `pbe_dx12.dll`.",
                "`True` se il device GPU è perso, `False` se operativo.",
                ["`dx` deve essere un handle DirectX 12 valido."],
                ["`True`: dispositivo perso.", "`False`: operativo."],
                ["In combinazione con `FDx12Recover(dx)` permette al gioco di sopravvivere ad aggiornamenti driver o standby del PC."],
                [],
            )
        if "Recover" in base:
            return (
                "Ricrea automaticamente device, swapchain, PSO e risorse GPU DirectX 12 dopo un evento di Device Lost.",
                "Ricostruisce la pipeline D3D12 in `pbe_dx12.dll` ri-caricando le risorse di scena senza dover riavviare l'applicazione.",
                dx12_ret,
                ["`dx` deve essere un handle DirectX 12 valido."],
                dx12_errs,
                ["Chiama `if FDx12IsDeviceLost(dx): FDx12Recover(dx)` nel tuo handler di errore o timer diagnostico."],
                [MAX_WARNING] if is_max else [],
            )
        if "SetColorSpace" in base:
            return (
                "Imposta lo spazio colore del renderer DirectX 12: `PBE_COLORSPACE_SRGB` (0, standard) o `PBE_COLORSPACE_LINEAR` (1, illuminazione fisicamente lineare).",
                "Commuta la conversione gamma nella pipeline HDR/post-processing di `pbe_dx12.dll`.",
                dx12_ret,
                ["`mode` deve essere `PBE_COLORSPACE_SRGB` (0) o `PBE_COLORSPACE_LINEAR` (1)."],
                dx12_errs,
                ["Lo spazio `PBE_COLORSPACE_LINEAR` rende più naturali gradienti luminosi, luci sovrapposte e Bloom HDR."],
                [MAX_WARNING] if is_max else [],
            )
        if "GetColorSpace" in base:
            return (
                "Restituisce lo spazio colore attualmente attivo sul renderer (`PBE_COLORSPACE_SRGB` = 0 oppure `PBE_COLORSPACE_LINEAR` = 1).",
                "Legge la configurazione dello spazio colore da `pbe_dx12.dll`.",
                "Intero: `0` (`PBE_COLORSPACE_SRGB`) o `1` (`PBE_COLORSPACE_LINEAR`).",
                ["`dx` deve essere un handle DirectX 12 valido."],
                ["`0`: sRGB.", "`1`: Linear."],
                ["Utile per salvare le impostazioni grafiche dell'utente."],
                [MAX_WARNING] if is_max else [],
            )
        if "SetTimeScale" in base:
            return (
                "Imposta il moltiplicatore globale del tempo `scale` per animazioni native, particelle, orbite e catene (`0.0` = pausa, `0.5` = slow-motion, `1.0` = normale, `2.0` = doppio).",
                "Scala il `dt` interno di `pbe_dx12.dll` propagato a tutti i sistemi simulati in C.",
                dx12_ret,
                ["`scale` deve essere un float finito `>= 0.0`."],
                dx12_errs,
                ["Crea un effetto 'Bullet Time' istantaneo con `FDx12SetTimeScale(dx, 0.25)` o una pausa pulita con `0.0`!"],
                [MAX_WARNING] if is_max else [],
            )
        if "GetTimeScale" in base:
            return (
                "Restituisce il fattore globale `TimeScale` attualmente attivo nel renderer DirectX 12.",
                "Legge il moltiplicatore `dt` corrente da `pbe_dx12.dll`.",
                "Valore `float` corrente del TimeScale (predefinito `1.0`).",
                ["`dx` deve essere un handle DirectX 12 valido."],
                ["`float >= 0.0`: TimeScale attivo."],
                ["Usalo per sapere se il gioco è in pausa (`FDx12GetTimeScale(dx) == 0.0`)."],
                [MAX_WARNING] if is_max else [],
            )

    # --- PBE_PARTICLE ---
    if mod == "PBE_PARTICLE":
        p_map = {
            "ParticleEmitterCreate": ("Crea un nuovo emettitore di particelle nativo SoA alla posizione `(x, y)` con capacità `max_particles`.", "Alloca un nuovo emettitore in `pbe_particle.dll` pronto per essere configurato e avviato.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterConfig": ("Configura cono di direzione (`cone_angle_deg`, `cone_spread_deg`), intervallo di velocità, durata di vita e frequenza (`rate` particelle/s) dell'emettitore.", "Aggiorna i parametri fisici di spawning dell'emettitore in `pbe_particle.dll`.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterColor": ("Imposta il gradiente colore RGBA delle particelle dalla nascita (`start_color`) alla morte (`end_color`).", "Interpola linearmente i 4 canali RGBA lungo il ciclo di vita di ogni particella in `pbe_particle.dll`.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterSize": ("Imposta la dimensione iniziale (`size0`) e finale (`size1`) in pixel delle particelle durante la loro vita.", "Interpola la scala di ogni quad particella da `size0` a `size1` in `pbe_particle.dll`.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterGravity": ("Imposta il vettore di accelerazione/gravità `(gx, gy)` in pixel/s² applicato ogni frame alle particelle dell'emettitore.", "Integra `vx += gx * dt`, `vy += gy * dt` in layout SoA dentro `pbe_particle.dll`.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterMove": ("Sposta la posizione di origine `(x, y)` dell'emettitore senza teletrasportare le particelle già emesse (effetto scia naturale).", "Aggiorna l'origine dello spawner in `pbe_particle.dll` lasciando libere le particelle vive.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterStart": ("Avvia l'emissione continua di particelle dell'emettitore al ritmo `rate` configurato.", "Attiva il flag `emitting` in `pbe_particle.dll`.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterStop": ("Ferma l'emissione di nuove particelle lasciando che quelle già vive completino naturalmente il loro ciclo di vita.", "Disattiva il flag `emitting` in `pbe_particle.dll` senza cancellare bruscamente la scia esistente.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterBurst": ("Emette istantaneamente `count` particelle in un singolo colpo (ideale per esplosioni, impatti, scintille o raccolta monete).", "Spawna fino a `count` particelle in un solo frame rispettando `max_particles` dell'emettitore.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterBlend": ("Imposta la modalità di fusione GPU delle particelle (`PBE_BLEND_ALPHA`, `PBE_BLEND_ADDITIVE` o `PBE_BLEND_MULTIPLY`).", "Seleziona il PSO di blending per questo emettitore nel pass particelle DX12.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterClip": ("Associa l'emettitore a uno slot Clip Rect (`1..255`, oppure `0` per nessun ritaglio).", "Applica lo scissor rect DX12 durante il rendering delle particelle dell'emettitore.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterZ": ("Imposta la profondità Z-order dell'emettitore rispetto agli altri elementi della scena.", "Ordina il draw dell'emettitore rispetto a Rect, Sprite, Text e Line.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterMaterial": ("Imposta il materiale dell'emettitore: `PBE_MATERIAL_LIT` (reagisce alle luci 2D) o `PBE_MATERIAL_UNLIT` (emissivo/brillante al buio).", "Controlla se le particelle vengono moltiplicate per la lightmap 2D o disegnate emissive.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterSpace": ("Imposta lo spazio coordinate dell'emettitore: `PBE_SPACE_WORLD` (segue la camera 2D) o `PBE_SPACE_HUD` (fisso sullo schermo).", "Sceglie la matrice di proiezione mondo o HUD per l'emettitore.", pbe_ok_ret, pbe_ok_errs),
            "ParticleEmitterRemove": ("Elimina l'emettitore e libera subito tutte le sue particelle attive.", "Rimuove lo slot emettitore da `pbe_particle.dll`.", pbe_ok_ret, pbe_ok_errs),
            "ParticleCount": ("Restituisce il numero totale di particelle vive in questo istante su tutti gli emettitori.", "Legge il contatore globale di particelle attive in `pbe_particle.dll`.", "Intero `>= 0` con il numero di particelle attualmente simulate.", ["`>= 0`: conteggio particelle vive."]),
            "ParticleEmitterCount": ("Restituisce il numero totale di emettitori attualmente registrati in `pbe_particle.dll`.", "Legge il conteggio degli emettitori attivi.", "Intero `>= 0` con il numero di emettitori attivi.", ["`>= 0`: conteggio emettitori."]),
            "ParticleReserve": ("Pre-alloca in anticipo la capacità per `emitters` emettitori e `particles` particelle per evitare riallocazioni durante il gameplay.", "Riserva i buffer SoA in `pbe_particle.dll`.", pbe_ok_ret, pbe_ok_errs),
            "ParticleSetLimit": ("Imposta un tetto di sicurezza (`PBE_PARTICLE_LIMIT_EMITTERS` o `PBE_PARTICLE_LIMIT_PARTICLES`) per contenere l'uso di memoria.", "Aggiorna il limite massimo in `pbe_particle.dll`.", pbe_ok_ret, pbe_ok_errs),
            "ParticleGetLimit": ("Legge il tetto massimo attualmente configurato per `PBE_PARTICLE_LIMIT_EMITTERS` o `PBE_PARTICLE_LIMIT_PARTICLES`.", "Interroga il limite attivo in `pbe_particle.dll`.", "Valore limite `int` (`>= 0`) in NORMAL, oppure `0` (`PBE_OK`) scrivendo `out_value` in MAX.", pbe_ok_errs),
            "ParticleMemoryStats": ("Restituisce le statistiche dettagliate di memoria e capacità del sottosistema particelle.", "Legge i 8 contatori nativi di `pbe_particle.dll` (`bytes_allocated`, `capacity_primary`, `used_primary`, ecc.).", "Dizionario `dict` con i contatori memoria in NORMAL, oppure `0` (`PBE_OK`) scrivendo `out_stats` in MAX.", pbe_ok_errs),
        }
        if base in p_map:
            desc, beh, ret_d, errs = p_map[base]
            tips = ["Combina `PBE_BLEND_ADDITIVE` + `PBE_MATERIAL_UNLIT` + `FDx12SetBloom` per esplosioni e fuoco incandescenti."]
            if base == "ParticleEmitterCreate":
                tips = ["Dopo la creazione configura cono/colore/dimensione e chiama `FParticleEmitterStart(id)` o `FParticleEmitterBurst(id, 40)`."]
            return (desc, beh, ret_d, ["`emitter_id` deve essere un `int32` valido."], errs, tips, [MAX_WARNING] if is_max else [])

    # --- PBE_SPRITE (Tilemap + Async Preload + Hot-Reload + UVBatch) ---
    if mod == "PBE_SPRITE":
        s_map = {
            "TilemapCreate": ("Crea una Tilemap GPU nativa con frustum culling automatico in C a partire da una texture atlas già caricata con `FSpriteLoad`.", "Crea una griglia `cols × rows` in `pbe_sprite.dll`: ad ogni frame DX12 disegna solo le tessere visibili dentro il viewport della Camera 2D.", pbe_ok_ret, pbe_ok_errs, "Puoi creare mappe gigantesche (es. 500×500 tile) a 100+ FPS grazie al frustum culling automatico in C."),
            "TilemapSetTile": ("Imposta l'indice tessera (`tile_idx`, oppure `-1` per cella vuota) alla coordinata griglia `(col, row)` della Tilemap.", "Scrive la cella in O(1) nel buffer griglia della Tilemap dentro `pbe_sprite.dll`.", pbe_ok_ret, pbe_ok_errs, "Usa `-1` per cancellare una tessera (es. blocchi distruttibili o porte aperte)."),
            "TilemapSetRegion": ("Scrive in una singola chiamata nativa un intero blocco rettangolare `w × h` di tessere a partire da `(col0, row0)`.", "Copia in blocco l'array `int32` di indici tessera in `pbe_sprite.dll`.", pbe_ok_ret, pbe_ok_errs, "Molto più veloce di chiamare `FTilemapSetTile` in un doppio ciclo Python quando carichi una mappa di livello."),
            "TilemapGetTile": ("Legge l'indice tessera presente in `(col, row)` (`-1` = cella vuota, `None` in NORMAL se fuori griglia o ID inesistente).", "Interroga in O(1) la griglia della Tilemap in `pbe_sprite.dll`.", "Intero `int` (`>= -1`) in NORMAL oppure `None`; in MAX `0` (`PBE_OK`) scrivendo `out_tile`.", pbe_ok_errs, "Perfetto per collisioni su griglia (es. controllare se il tile sotto i piedi del giocatore è solido)."),
            "TilemapMove": ("Sposta l'origine `(origin_x, origin_y)` dell'intera Tilemap nel mondo in una singola operazione.", "Aggiorna le coordinate di origine in `pbe_sprite.dll`.", pbe_ok_ret, pbe_ok_errs, "Utile per livelli scorrevoli o piattaforme multi-tile mobili."),
            "TilemapVisible": ("Mostra (`True`) o nasconde (`False`) l'intera Tilemap senza perdere le tessere.", "Aggiorna il flag di visibilità della Tilemap in `pbe_sprite.dll`.", pbe_ok_ret, pbe_ok_errs, "Ideale per layer opzionali come segreti, tetti o overlay tattici."),
            "TilemapZ": ("Imposta il livello di profondità Z-order della Tilemap.", "Ordina l'intero layer Tilemap rispetto agli altri oggetti della scena.", pbe_ok_ret, pbe_ok_errs, "Metti il terreno su `Z = -20` e le chiome degli alberi davanti al giocatore su `Z = +10`."),
            "TilemapBlend": ("Imposta la modalità di fusione GPU (`PBE_BLEND_ALPHA`, `ADDITIVE` o `MULTIPLY`) della Tilemap.", "Configura il blend mode della Tilemap in `pbe_sprite.dll`.", pbe_ok_ret, pbe_ok_errs, "Usa `PBE_BLEND_MULTIPLY` su un layer Tilemap secondario per creare fog-of-war o ombre disegnate a griglia."),
            "TilemapClip": ("Vincola il disegno della Tilemap a uno slot Clip Rect (`1..255`, `0` = nessuno).", "Applica lo scissor rect DX12 alla Tilemap.", pbe_ok_ret, pbe_ok_errs, "Utile per mostrare una Tilemap dentro una finestra minimappa ritagliata."),
            "TilemapRemove": ("Elimina la Tilemap specificata liberando la memoria della sua griglia.", "Rimuove lo slot Tilemap in `pbe_sprite.dll` (la texture atlas resta caricata).", pbe_ok_ret, pbe_ok_errs, "Chiamata automaticamente su tutte le Tilemap quando usi `FSceneClear(dx)`."),
            "TilemapClearAll": ("Rimuove istantaneamente tutte le Tilemap attive in `pbe_sprite.dll`.", "Svuota la tabella Tilemap in O(1).", pbe_ok_ret, pbe_ok_errs, "Inclusa automaticamente in `FSceneClear(dx)`."),
            "SpritePreloadAsync": ("Accoda un elenco di percorsi immagine per il pre-caricamento asincrono su thread worker C senza bloccare il frame rate.", "Decodifica le immagini in background su thread nativo in `pbe_sprite.dll` e le prepara nella cache texture.", pbe_ok_ret, pbe_ok_errs, "Interroga `FSpritePreloadPending()` per mostrare una barra di caricamento fluida mentre le texture si caricano."),
            "SpritePreloadPending": ("Restituisce il numero di immagini ancora in coda nel pre-caricatore asincrono (`0` = caricamento completato).", "Legge il contatore atomico della coda async in `pbe_sprite.dll`.", "Intero `>= 0` con il numero di texture ancora in elaborazione.", ["`>= 0`: lavori residui in coda."], "Quando restituisce `0` tutte le immagini accodate con `FSpritePreloadAsync` sono pronte."),
            "SpriteReload": ("Ricarica da disco (hot-reload) la texture associata a `path` aggiornando live tutti gli Sprite che la usano.", "Decodifica nuovamente il file e sostituisce la risorsa GPU in `pbe_sprite.dll` mantenendo invariato il `tex_id`.", pbe_ok_ret, pbe_ok_errs, "Fantastico durante lo sviluppo artistico: salva il PNG e premi un tasto debug per vederlo aggiornato in gioco senza riavviare!"),
            "SpriteReloadId": ("Ricarica da disco (hot-reload) la texture identificata da `tex_id` aggiornando in tempo reale tutti gli Sprite collegati.", "Rilegge il percorso originale del `tex_id` e aggiorna la texture GPU in `pbe_sprite.dll`.", pbe_ok_ret, pbe_ok_errs, "Usa `FSpriteReloadId(tex_id)` se preferisci indirizzare la texture per ID invece che per percorso."),
            "SpriteUVBatch": ("Aggiorna in blocco le coordinate UV normalizzate `(u0, v0, u1, v1)` di un gruppo di Sprite (alias canonico di `FSpriteTexBatch`).", "Scrive i rettangoli UV in `pbe_sprite.dll` in una singola chiamata nativa.", batch_ret, batch_errs, "Perfetto per animare decine di personaggi su spritesheet in una sola chiamata."),
        }
        if base in s_map:
            desc, beh, ret_d, errs, tip = s_map[base]
            return (desc, beh, ret_d, ["Verifica che gli ID e gli indici rientrino nei limiti della griglia/scena."], errs, [tip], [MAX_WARNING] if is_max else [])

    # --- PBE_AUDIO ---
    if mod == "PBE_AUDIO":
        a_map = {
            "AudioSetPitch": ("Imposta il rapporto di intonazione/velocità (`ratio`, es. `0.5`..`2.0`) di una traccia audio.", "Modifica il frequency ratio della voce XAudio2 in `pbe_audio.dll`.", pbe_ok_ret, pbe_ok_errs, "Piccole variazioni casuali di pitch (`0.92..1.08`) rendono passi e colpi molto meno ripetitivi."),
            "AudioSetBus": ("Assegna una traccia audio a uno dei 4 bus del mixer (`PBE_AUDIO_BUS_MASTER`, `MUSIC`, `SFX`, `UI`).", "Instrada la traccia verso la submix voice XAudio2 del bus scelto.", pbe_ok_ret, pbe_ok_errs, "Separa musica, SFX e UI su bus diversi per creare menu Opzioni Volume istantanei."),
            "AudioBusVolume": ("Imposta il volume globale (`0.0..1.0`) di un intero bus audio (`MASTER`, `MUSIC`, `SFX`, `UI`).", "Aggiorna il guadagno della submix voice del bus in `pbe_audio.dll` con effetto immediato su tutte le tracce e stream assegnati.", pbe_ok_ret, pbe_ok_errs, "Abbassare `PBE_AUDIO_BUS_MUSIC` durante un dialogo lascia intatti SFX e voci!"),
            "AudioGetBusVolume": ("Legge il volume attuale (`0.0..1.0`) del bus audio specificato.", "Interroga il guadagno corrente del bus in `pbe_audio.dll`.", "Float `0.0..1.0` (o `None`) in NORMAL; `0` (`PBE_OK`) scrivendo `out_volume` in MAX.", pbe_ok_errs, "Utile per sincronizzare gli slider del menu Impostazioni."),
            "AudioPlayOneShotEx": ("Riproduce un suono one-shot sovrapponibile specificando in un solo colpo `volume`, `pan` stereo, `pitch` e `bus` di destinazione.", "Alloca una voce transitoria XAudio2 configurata sul bus scelto in `pbe_audio.dll`.", pbe_ok_ret, pbe_ok_errs, "Usa `FAudioPlayOneShotEx(sfx, volume=0.9, pan=0.3, pitch=1.1, bus=PBE_AUDIO_BUS_SFX)` per effetti dinamici ricchissimi."),
            "AudioStreamOpen": ("Apre e avvia uno stream audio da disco (MP3/WAV) senza decodificare l'intero file in RAM: ideale per lunghe colonne sonore.", "Decodifica il file progressivamente a blocchi tramite Media Foundation verso XAudio2 sul bus scelto (default `PBE_AUDIO_BUS_MUSIC`).", pbe_ok_ret, pbe_ok_errs, "Usa sempre gli stream per brani musicali lunghi e `FAudioLoadWav` per piccoli effetti sonori istantanei."),
            "AudioStreamOpenBus": ("Apre e avvia uno stream audio da disco assegnandolo esplicitamente a un `bus` specifico.", "Variante con parametro `bus` obbligatorio dello streaming nativo in `pbe_audio.dll`.", pbe_ok_ret, pbe_ok_errs, "In NORMAL puoi usare direttamente `FAudioStreamOpen(id, path, loop=True, bus=PBE_AUDIO_BUS_MUSIC)`."),
            "AudioStreamPause": ("Mette in pausa uno stream audio attivo mantenendo la posizione di riproduzione.", "Sospende la voce di streaming XAudio2 in `pbe_audio.dll`.", pbe_ok_ret, pbe_ok_errs, "Riprendi dallo stesso punto con `FAudioStreamResume(stream_id)`."),
            "AudioStreamResume": ("Riprende la riproduzione di uno stream audio messo in pausa.", "Riavvia il consumo del ring buffer XAudio2 in `pbe_audio.dll`.", pbe_ok_ret, pbe_ok_errs, "Combinalo con `FAudioStreamFadeTo` per un rientro morbido dopo la pausa."),
            "AudioStreamStop": ("Ferma lo stream audio riavvolgendolo all'inizio senza chiudere l'handle.", "Arresta la voce e riporta il reader Media Foundation a 0.", pbe_ok_ret, pbe_ok_errs, "Chiama `FAudioStreamClose` quando non ti serve più quel brano."),
            "AudioStreamClose": ("Ferma e chiude definitivamente lo stream audio liberando il file handle e i buffer di decodifica.", "Distrugge lo stream e rilascia le risorse Media Foundation/XAudio2 in `pbe_audio.dll`.", pbe_ok_ret, pbe_ok_errs, "Ricorda di chiudere gli stream non più usati nei cambi di schermata o tramite tag (`FAudioFreeTag`)."),
            "AudioStreamSetVolume": ("Imposta il volume (`0.0..1.0`) dello stream audio.", "Aggiorna il volume della voce di streaming in `pbe_audio.dll`.", pbe_ok_ret, pbe_ok_errs, "Per transizioni graduali senza scatti usa `FAudioStreamFadeTo`."),
            "AudioStreamSetPan": ("Imposta il bilanciamento stereo (`-1.0` sinistra .. `+1.0` destra) dello stream audio.", "Aggiorna la matrice stereo dello stream in XAudio2.", pbe_ok_ret, pbe_ok_errs, "`0.0` mantiene lo stream centrato su entrambi i canali."),
            "AudioStreamSetPitch": ("Imposta il moltiplicatore di pitch/velocità (`ratio`) dello stream audio.", "Modifica il frequency ratio della voce di streaming in `pbe_audio.dll`.", pbe_ok_ret, pbe_ok_errs, "Abbassa leggermente il pitch (es. `0.85`) durante uno slow-motion per un effetto drammatico!"),
            "AudioStreamSetBus": ("Sposta dinamicamente lo stream audio su un altro bus del mixer (`PBE_AUDIO_BUS_*`).", "Re-instrada lo stream verso la submix voice XAudio2 del nuovo bus.", pbe_ok_ret, pbe_ok_errs, "Il volume del nuovo bus viene applicato immediatamente."),
            "AudioStreamIsPlaying": ("Verifica se lo stream audio specificato è attualmente in riproduzione.", "Interroga lo stato della voce di streaming in `pbe_audio.dll`.", "`True` se in riproduzione, `False` altrimenti (in MAX: `1` / `0`).", ["`True` / `1`: in riproduzione.", "`False` / `0`: fermo, in pausa o non trovato."], "Utile per rilevare la fine di un brano non in loop e passare alla traccia successiva."),
            "AudioIsLost": ("Verifica se il dispositivo audio Windows (cuffie/altoparlanti) è stato scollegato o ha subito un errore critico XAudio2.", "Controlla lo stato del critical-error callback di XAudio2 in `pbe_audio.dll`.", "`True` se il device audio è perso, `False` se operativo (in MAX: `1` / `0`).", ["`True` / `1`: device audio perso.", "`False` / `0`: operativo."], "Se restituisce `True`, invoca `FAudioRecover()` per ripristinare l'audio sul nuovo dispositivo predefinito."),
            "AudioRecover": ("Ricrea automaticamente l'istanza XAudio2 e ripristina bus e voci dopo la disconnessione/cambio del dispositivo audio.", "Reinizializza il motore audio in `pbe_audio.dll` sul dispositivo di output Windows corrente.", pbe_ok_ret, pbe_ok_errs, "Garantisce che il gioco continui a suonare se il giocatore collega o scollega le cuffie USB durante la partita."),
            "AudioSetSpatial": ("Calcola e applica automaticamente attenuazione per distanza e pan stereo 2D tra sorgente `(src_x, src_y)` e ascoltatore `(listener_x, listener_y)` entro `max_dist`.", "Calcola distanza euclidea, attenuation rolloff e panning sinistra/destra in C applicandoli direttamente alla traccia in `pbe_audio.dll`.", pbe_ok_ret, pbe_ok_errs, "Aggiornala ad ogni spostamento del giocatore per cascate, fuochi da campo o nemici posizionati nella mappa!"),
            "AudioFadeTo": ("Esegue una dissolvenza fluida del volume della traccia fino a `target_vol` nell'arco di `duration_s` secondi gestita dal motore C.", "Interpola il guadagno audio in background dentro `pbe_audio.dll` senza loop manuali in Python.", pbe_ok_ret, pbe_ok_errs, "Perfetta per sfumare un ambiente sonoro in ingresso o in uscita in modo cinematografico."),
            "AudioStreamFadeTo": ("Esegue una dissolvenza fluida del volume dello stream musicale fino a `target_vol` in `duration_s` secondi.", "Interpola progressivamente il volume dello stream in `pbe_audio.dll`.", pbe_ok_ret, pbe_ok_errs, "Usa `FAudioStreamFadeTo(bgm, 0.0, 1.5)` per fare fade-out elegante prima di cambiare brano."),
        }
        if base in a_map:
            desc, beh, ret_d, errs, tip = a_map[base]
            return (desc, beh, ret_d, ["Assicurati che `FAudioInit()` sia stato chiamato prima delle operazioni audio."], errs, [tip], [MAX_WARNING] if is_max else [])

    # --- PBE_EVENT ---
    if mod == "PBE_EVENT":
        ev_id_ret = "ID `uint64 > 0` dell'evento registrato (usalo con `FRemoveEvent`), oppure `0` in caso di errore (verifica `FEventLastError()`)."
        ev_id_errs = ["`> 0`: evento registrato con successo.", "`0`: registrazione fallita (controlla `FEventLastError()`)."]
        e_map = {
            "NewCharEvent": ("Registra una callback per l'input testuale Unicode (`WM_CHAR`), ricevendo il `codepoint: int` già tradotto secondo layout tastiera, Maiuscole e accenti.", "Intercetta `WM_CHAR` in `pbe_window.dll` e inoltra il carattere Unicode alla callback Python.", ev_id_ret, ev_id_errs, "Usa `chr(codepoint)` nella callback per costruire campi di testo, chat e schermate inserimento nome (molto meglio dei tasti VK!)."),
            "EventCharAdd": ("Registra una callback C per `WM_CHAR` (caratteri Unicode digitati) sulla finestra.", "Collega la callback nativa `WM_CHAR` in `pbe_window.dll`.", ev_id_ret, ev_id_errs, "In Python usa `FNewCharEvent(win, cb)`."),
            "NewDropFileEvent": ("Abilita il Drag & Drop di file da Esplora Risorse sulla finestra e chiama `callback(path: str)` per ogni file trascinato.", "Attiva `DragAcceptFiles` e intercetta `WM_DROPFILES` in `pbe_window.dll` passando il percorso UTF-16 del file.", ev_id_ret, ev_id_errs, "Fantastico per editor di livelli, visualizzatori di sprite/GIF o caricamento rapido di mappe trascinandole nella finestra!"),
            "EventDropFileAdd": ("Registra una callback C per `WM_DROPFILES` (trascinamento file sulla finestra).", "Attiva `WM_DROPFILES` e notifica il percorso UTF-16 alla callback nativa.", ev_id_ret, ev_id_errs, "In Python usa `FNewDropFileEvent(win, cb)`."),
            "NewGamepadButtonEvent": ("Registra una callback `cb(pad, button_mask, pressed)` scatenata alla pressione o rilascio dei pulsanti XInput indicati.", "Monitora il controller XInput `pad` (0..3) in `pbe_window.dll` e invoca la callback al cambio di stato dei pulsanti in `button_mask`.", ev_id_ret, ev_id_errs, "Chiama `FEventPollGamepads()` (o usa il loop nativo DX12 che aggiorna gli eventi) e testa pulsanti con `PBE_GAMEPAD_A/B/X/Y/DPAD_*`."),
            "EventGamepadButtonAdd": ("Registra una callback C per pulsanti Gamepad XInput sul controller `pad` (0..3).", "Associa la callback nativa ai bit `button_mask` in `pbe_window.dll`.", ev_id_ret, ev_id_errs, "In Python usa `FNewGamepadButtonEvent(pad, mask, cb)`."),
            "NewGamepadAxisEvent": ("Registra una callback `cb(pad, axis, value)` invocata quando uno stick analogico (`LX/LY/RX/RY`) o grilletto (`LT/RT`) XInput cambia valore.", "Applica deadzone nativa XInput e notifica i valori normalizzati (`-1.0..+1.0` per stick, `0.0..1.0` per grilletti).", ev_id_ret, ev_id_errs, "Ideale per movimento fluido a 360° e accelerazione analogica con `PBE_GAMEPAD_AXIS_LX/LY/RT`."),
            "EventGamepadAxisAdd": ("Registra una callback C per un asse analogico Gamepad XInput (`PBE_GAMEPAD_AXIS_*`).", "Inoltra il valore float normalizzato dell'asse alla callback nativa in `pbe_window.dll`.", ev_id_ret, ev_id_errs, "In Python usa `FNewGamepadAxisEvent(pad, axis, cb)`."),
            "GamepadRumble": ("Attiva la vibrazione (force feedback) del controller XInput `pad` (0..3) con motori bassa frequenza (`low`) e alta frequenza (`high`) tra `0.0` e `1.0`.", "Chiama `XInputSetState` in `pbe_window.dll` convertendo i float `0.0..1.0` in intensità 16-bit.", pbe_ok_ret, pbe_ok_errs, "Ricorda di fermare la vibrazione dopo l'impatto con `FGamepadRumble(0, 0.0, 0.0)`."),
            "GamepadGetState": ("Legge istantaneamente lo stato completo del controller XInput `pad` (0..3): connessione, tutti e 6 gli assi analogici e bitmask pulsanti.", "Interroga `XInputGetState` in `pbe_window.dll` applicando deadzone standard.", "Dizionario `dict` (`connected, lx, ly, rx, ry, lt, rt, buttons`) o `None` in NORMAL; `0` (`PBE_OK`) in MAX.", pbe_ok_errs, "Perfetto per controllare in polling se il pad 0 è collegato (`st and st['connected']`)."),
            "EventPollGamepads": ("Esegue un polling manuale immediato di tutti e 4 i controller XInput (0..3) generando eventuali eventi pulsante/asse.", "Aggiorna lo stato XInput e dispatcha le callback registrate in `pbe_window.dll`.", "Nessun valore di ritorno (`None` / `void`).", ["Nessun errore restituito."], "Utile se gestisci un ciclo custom al di fuori del loop nativo standard."),
            "NewWindowCloseEvent": ("Intercetta il tentativo di chiusura finestra (clic su `X` o `Alt+F4`): se `callback()` restituisce `False`, la chiusura viene ANNULLATA!", "Intercetta `WM_CLOSE` in `pbe_window.dll` prima di distruggere la finestra; restituendo `True` (o `None`) procede normalmente.", ev_id_ret, ev_id_errs, "Indispensabile per mostrare un dialogo 'Salvare prima di uscire?' impedendo perdite accidentali di progressi!"),
            "EventWindowCloseAdd": ("Registra una callback C annullabile su `WM_CLOSE` (ritorna `0` per bloccare la chiusura, `1` per consentirla).", "Aggancia il filtro `WM_CLOSE` in `pbe_window.dll`.", ev_id_ret, ev_id_errs, "In Python usa `FNewWindowCloseEvent(win, cb)`."),
            "NewRawMouseEvent": ("Registra una callback `cb(dx: int, dy: int)` che riceve gli spostamenti relativi grezzi del mouse (Raw Input `WM_INPUT`), immuni dai bordi schermo e dall'accelerazione Windows.", "Registra `RIDEV_INPUTSINK`/Raw Input mouse in `pbe_window.dll` fornendo delta precisi ad alta frequenza.", ev_id_ret, ev_id_errs, "Combinalo con `FWindowLockCursor(win, True)` per telecamere FPS / 3D / mira fluida illimitata!"),
            "EventRawMouseAdd": ("Registra una callback C per i delta relativi del Raw Mouse Input (`WM_INPUT`).", "Attiva Raw Input mouse sulla finestra in `pbe_window.dll`.", ev_id_ret, ev_id_errs, "In Python usa `FNewRawMouseEvent(win, cb)`."),
        }
        if base in e_map:
            desc, beh, ret_d, errs, tip = e_map[base]
            return (desc, beh, ret_d, ["Verifica che la finestra o l'indice pad (0..3) siano validi."], errs, [tip], [MAX_WARNING] if is_max else [])
        if name in ("EventCharAdd", "EventDropFileAdd", "EventGamepadButtonAdd", "EventGamepadAxisAdd", "EventWindowCloseAdd", "EventRawMouseAdd"):
            desc, beh, ret_d, errs, tip = e_map[name]
            return (desc, beh, ret_d, ["Passa un puntatore callback ctypes valido mantenendolo vivo in memoria."], errs, [tip], [MAX_WARNING])

    # --- PBE_MEDIA ---
    if mod == "PBE_MEDIA":
        m_map = {
            "MediaAnimLoad": ("Carica un'animazione multi-frame APNG, WebP animato o GIF da disco restituendo un `asset_id` utilizzabile come una GIF animata.", "Decodifica tutti i frame e le durate tramite WIC/codec nativi in `pbe_media.dll`.", "ID intero `>= 0` dell'asset animato, oppure codice negativo `PBE_ERR_*`.", pbe_ok_errs, "Supporta trasparenza alpha a 8 bit completa (molto più pulita del canale binario delle vecchie GIF!)."),
            "MediaVideoLoad": ("Carica un file video (MP4/H.264, WMV, ecc.) tramite Windows Media Foundation restituendo un `video_id` pronto per il rendering su Sprite GPU.", "Apre un `IMFSourceReader` hardware-accelerated in `pbe_media.dll` con decodifica RGBA diretta verso texture DX12.", "ID intero `>= 0` del video caricato, oppure codice negativo `PBE_ERR_*`.", pbe_ok_errs, "Dopo `FMediaVideoLoad` collegalo alla scena con `FMediaVideoSprite` e avvialo con `FMediaVideoPlay`."),
            "MediaVideoSprite": ("Collega un video caricato (`video_id`) a uno Sprite (`sprite_id`) nella scena alla posizione `(x, y)` con dimensioni `(w, h)`.", "Crea o aggiorna uno Sprite dinamico in `pbe_sprite.dll` alimentato ogni frame dai fotogrammi decodificati in `pbe_media.dll`.", pbe_ok_ret, pbe_ok_errs, "Lo Sprite video eredita TUTTE le trasformazioni Sprite: rotazione, tinta, Z-order, blend, clip e persino luci/riflessi!"),
            "MediaVideoPlay": ("Avvia o riprende la riproduzione del video `video_id`.", "Attiva l'avanzamento temporale dei fotogrammi video in `pbe_media.dll`.", pbe_ok_ret, pbe_ok_errs, "Usa `FMediaVideoSetLoop(vid, True)` se vuoi un video di sfondo in loop continuo."),
            "MediaVideoPause": ("Mette in pausa la riproduzione del video `video_id` congelando l'ultimo fotogramma visibile.", "Sospende l'avanzamento del reader Media Foundation in `pbe_media.dll`.", pbe_ok_ret, pbe_ok_errs, "Riprendi esattamente da quel punto con `FMediaVideoPlay(vid)`."),
            "MediaVideoStop": ("Ferma la riproduzione del video `video_id` riportandolo al fotogramma iniziale (`0.0 s`).", "Arresta il playback e riavvolge il reader a tempo 0 in `pbe_media.dll`.", pbe_ok_ret, pbe_ok_errs, "Per rilasciare del tutto la memoria del video usa `FMediaVideoUnload(vid)`."),
            "MediaVideoSeek": ("Sposta istantaneamente la riproduzione del video `video_id` al timestamp `seconds`.", "Esegue un seek Media Foundation al timestamp indicato in `pbe_media.dll`.", pbe_ok_ret, pbe_ok_errs, "Leggi la durata totale con `FMediaVideoDuration(vid)` per costruire una barra di avanzamento video."),
            "MediaVideoSetLoop": ("Attiva (`True`) o disattiva (`False`) la ripetizione automatica in loop del video `video_id`.", "Configura il riavvolgimento automatico a fine stream in `pbe_media.dll`.", pbe_ok_ret, pbe_ok_errs, "Perfetto per menu principali con sfondi video animati o schermi televisivi dentro il mondo di gioco."),
            "MediaVideoUnload": ("Chiude il decoder Media Foundation e libera tutte le risorse del video `video_id`.", "Distrugge il reader video e rilascia la texture di streaming in `pbe_media.dll`.", pbe_ok_ret, pbe_ok_errs, "Chiama `FMediaVideoUnload` al termine di una cutscene per liberare RAM e VRAM."),
            "MediaVideoDuration": ("Restituisce la durata totale in secondi del video `video_id` (o `None` in NORMAL se non valido).", "Legge i metadati `MF_PD_DURATION` del video in `pbe_media.dll`.", "Float in secondi (o `None`) in NORMAL; `0` (`PBE_OK`) scrivendo `out_seconds` in MAX.", pbe_ok_errs, "Usala insieme a `FMediaVideoTime(vid)` per calcolare la percentuale di riproduzione."),
            "MediaVideoTime": ("Restituisce il tempo corrente di riproduzione in secondi del video `video_id`.", "Legge il timestamp dell'ultimo fotogramma decodificato in `pbe_media.dll`.", "Float in secondi (o `None`) in NORMAL; `0` (`PBE_OK`) scrivendo `out_seconds` in MAX.", pbe_ok_errs, "Utile per sincronizzare sottotitoli o eventi di gioco con una cutscene video."),
            "MediaVideoSize": ("Restituisce le dimensioni native `(larghezza, altezza)` in pixel del video `video_id`.", "Interroga la risoluzione dello stream video Media Foundation in `pbe_media.dll`.", "Tupla `(w, h)` (o `None`) in NORMAL; `0` (`PBE_OK`) scrivendo `out_w, out_h` in MAX.", pbe_ok_errs, "Usala per preservare l'aspect ratio esatto quando crei `FMediaVideoSprite`."),
            "MediaGifUV": ("Imposta il rettangolo UV normalizzato `(u0, v0, u1, v1)` su uno Sprite GIF animato (alias canonico di `FMediaGifTex`).", "Delega a `FSpriteUV` / `SpriteUV` sull'ID condiviso in `pbe_sprite.dll`.", pbe_ok_ret, pbe_ok_errs, "Consente di ritagliare una porzione di una GIF animata."),
            "MediaGifUVBatch": ("Aggiorna in batch le coordinate UV normalizzate di più Sprite GIF animati.", "Delega a `FSpriteUVBatch` / `SpriteUVBatch` in una singola chiamata nativa.", batch_ret, batch_errs, "Utile per ritagli sincronizzati su più GIF."),
        }
        if base in m_map:
            desc, beh, ret_d, errs, tip = m_map[base]
            return (desc, beh, ret_d, ["Verifica che il percorso esista o che `video_id` sia caricato."], errs, [tip], [MAX_WARNING] if is_max else [])

    # --- PBE_TEXT ---
    if mod == "PBE_TEXT":
        t_map = {
            "TextAtlasPurge": ("Svuota e ricostruisce l'atlas GPU dei glifi di `pbe_text.dll` liberando i glifi di font/dimensioni non più usati.", "Pulisce la cache rasterizzazione SDF/glifi in `pbe_text.dll` rigenerando al volo solo i testi ancora attivi.", pbe_ok_ret, pbe_ok_errs, "Utile dopo schermate con molti font/dimensioni diverse per mantenere l'atlas glifi snello e veloce."),
            "TextLoadFont": ("Carica un font personalizzato da file `.ttf` o `.otf` su disco registrandolo per l'uso immediato in `FText(..., font=...)`.", "Registra il font privato nel processo (AddFontResourceExW / DirectWrite) associandolo opzionalmente ad `alias`.", pbe_ok_ret, pbe_ok_errs, "Puoi distribuire il tuo font pixel-art o fantasy nella cartella `assets/` senza obbligare l'utente a installarlo su Windows!"),
            "TextMeasure": ("Calcola le dimensioni reali `(larghezza, altezza)` in pixel che una stringa occuperebbe con il font, la dimensione e l'eventuale `max_width` indicati.", "Esegue il layout DirectWrite/glifi in `pbe_text.dll` senza dover creare alcun oggetto testo in scena.", "Tupla `(width, height)` in pixel (o `None`) in NORMAL; `0` (`PBE_OK`) scrivendo `out_wh[2]` in MAX.", pbe_ok_errs, "Indispensabile per centrare perfettamente un pulsante o dimensionare dinamicamente un fumetto attorno al testo!"),
            "TextOutline": ("Aggiunge un contorno colorato (stroke SDF) di spessore `width` attorno ai caratteri del testo (`width=0.0` lo disattiva).", "Calcola il bordo anti-aliased direttamente nello shader SDF di `pbe_text.dll` senza duplicare il testo.", pbe_ok_ret, pbe_ok_errs, "Un contorno nero di `1.5..2.5` pixel rende qualsiasi testo HUD perfettamente leggibile sopra sfondi chiari o caotici."),
            "TextShadow": ("Aggiunge un'ombra portata morbida (drop shadow) con offset `(dx, dy)`, colore RGBA e morbidezza `softness` dietro il testo.", "Renderizza l'ombra in un singolo pass shader SDF in `pbe_text.dll` con costo GPU trascurabile.", pbe_ok_ret, pbe_ok_errs, "Usa `FTextShadow(id, 2.0, 2.0, 0, 0, 0, 0.7, softness=0.12)` per titoli e HUD dall'aspetto professionale."),
            "TextSetMaxWidth": ("Imposta la larghezza massima in pixel (`max_width_px`) oltre la quale il testo va a capo automaticamente per parole (word-wrap; `0.0` disattiva).", "Attiva il word-wrapping nativo in `pbe_text.dll` ricalcolando automaticamente le righe.", pbe_ok_ret, pbe_ok_errs, "Combinalo con `FTextSetAlign` e `FTextSetLineSpacing` per creare finestre di dialogo RPG e descrizioni oggetti perfette."),
            "TextSetAlign": ("Imposta l'allineamento orizzontale del testo multiriga: `PBE_TEXT_ALIGN_LEFT` (0), `PBE_TEXT_ALIGN_CENTER` (1) o `PBE_TEXT_ALIGN_RIGHT` (2).", "Allinea ogni riga calcolata dentro `max_width` in `pbe_text.dll`.", pbe_ok_ret, pbe_ok_errs, "Imposta prima `FTextSetMaxWidth(id, larghezza_box)` così il centro e il bordo destro abbiano un riferimento preciso."),
            "TextSetLineSpacing": ("Imposta il moltiplicatore di interlinea (`mult`, default `1.0`) tra le righe di un testo multiriga.", "Scala l'avanzamento verticale tra righe consecutive in `pbe_text.dll`.", pbe_ok_ret, pbe_ok_errs, "Un valore di `1.25` o `1.35` migliora moltissimo la leggibilità dei paragrafi lunghi."),
        }
        if base in t_map:
            desc, beh, ret_d, errs, tip = t_map[base]
            return (desc, beh, ret_d, ["Verifica che l'ID del testo esista e che i parametri numerici siano finiti."], errs, [tip], [MAX_WARNING] if is_max else [])

    # --- PBE_WINDOW ---
    if mod == "PBE_WINDOW":
        w_map = {
            "WindowSetClipboard": ("Copia la stringa UTF-16 `text` negli appunti di sistema Windows (Clipboard).", "Apre gli appunti Win32 (`OpenClipboard`/`SetClipboardData` con `CF_UNICODETEXT`) in `pbe_window.dll`.", win32_ret, win32_errs, "Utile per pulsanti 'Copia codice stanza', 'Copia seed mappa' o editor in-game."),
            "WindowGetClipboard": ("Legge il testo Unicode attualmente presente negli appunti di sistema Windows (Clipboard).", "Estrae `CF_UNICODETEXT` dalla Clipboard Win32 in `pbe_window.dll`.", "Stringa `str` letta dagli appunti oppure `None` in NORMAL; codice Win32 `0` (`ERROR_SUCCESS`) in MAX.", win32_errs, "Combinalo con `FNewKeyEvent` su `Ctrl+V` per supportare l'incolla nei campi testo del gioco."),
            "WindowSetIcon": ("Imposta l'icona personalizzata della finestra (barra del titolo e barra delle applicazioni Windows) da un file `.ico` (`path=None` ripristina l'icona di sistema).", "Carica l'icona con `LoadImageW` e invia `WM_SETICON` (`ICON_SMALL` e `ICON_BIG`) in `pbe_window.dll`.", win32_ret, win32_errs, "Passa un file `.ico` multi-risoluzione (16×16, 32×32, 48×48) per una resa nitida sia in barra titolo sia nella taskbar."),
            "WindowSetMinMaxSize": ("Impone limiti minimi `(min_w, min_h)` e massimi `(max_w, max_h)` di ridimensionamento finestra (`0` = nessun limite su quel lato).", "Intercetta `WM_GETMINMAXINFO` in `pbe_window.dll` impedendo all'utente di rimpicciolire la finestra oltre la soglia leggibile.", win32_ret, win32_errs, "Imposta almeno `FWindowSetMinMaxSize(win, 640, 360)` nei giochi ridimensionabili per proteggere l'HUD."),
            "WindowMinimize": ("Riduce a icona (minimizza) la finestra Win32 sulla barra delle applicazioni.", "Invoca `ShowWindow(hwnd, SW_MINIMIZE)` in modo thread-safe in `pbe_window.dll`.", win32_ret, win32_errs, "Utile se crei una barra del titolo personalizzata in modalità `PBE_BORDERLESS`."),
            "WindowMaximize": ("Ingrandisce (massimizza) la finestra Win32 occupando l'intera area di lavoro del monitor.", "Invoca `ShowWindow(hwnd, SW_MAXIMIZE)` in modo thread-safe in `pbe_window.dll`.", win32_ret, win32_errs, "Ripristina la dimensione precedente con `FWindowRestore(win)`."),
            "WindowRestore": ("Ripristina una finestra minimizzata o massimizzata alla sua posizione e dimensione normale.", "Invoca `ShowWindow(hwnd, SW_RESTORE)` in modo thread-safe in `pbe_window.dll`.", win32_ret, win32_errs, "Usala in coppia con `FWindowMaximize` per il pulsante Massimizza/Ripristina."),
            "WindowFocus": ("Porta la finestra in primo piano e le assegna il focus di tastiera Win32.", "Invoca `SetForegroundWindow`/`SetFocus` in `pbe_window.dll`.", win32_ret, win32_errs, "Utile quando passi da una finestra secondaria alla finestra principale di gioco."),
            "WindowSetOpacity": ("Imposta l'opacità globale della finestra Win32 tra `0.0` (trasparente) e `1.0` (opaca) tramite `WS_EX_LAYERED`.", "Applica `SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA)` in `pbe_window.dll`.", win32_ret, win32_errs, "Perfetta per widget desktop, overlay semi-trasparenti o dissolvenze di apertura/chiusura finestra."),
            "WindowFlash": ("Fa lampeggiare l'icona della finestra sulla barra delle applicazioni Windows `count` volte per richiamare l'attenzione dell'utente.", "Invoca `FlashWindowEx` in `pbe_window.dll`.", win32_ret, win32_errs, "Ideale per avvisare il giocatore in background quando è il suo turno o una partita multiplayer è pronta!"),
            "WindowLockCursor": ("Confina (`locked=True`) o libera (`locked=False`) il cursore del mouse all'interno dell'area client della finestra (`ClipCursor`).", "Gestisce `ClipCursor` in `pbe_window.dll` aggiornando automaticamente il rettangolo di confinamento.", win32_ret, win32_errs, "Abbinalo a `FWindowSetCursor(win, PBE_CURSOR_NONE)` e `FNewRawMouseEvent` per controlli FPS autentici! Ricorda di liberarlo in pausa."),
            "WindowGetMonitors": ("Enumera tutti i monitor collegati al PC restituendo per ciascuno coordinate desktop, area di lavoro, DPI, frequenza di aggiornamento (`refresh_hz`) e flag `primary`.", "Chiama `EnumDisplayMonitors`, `GetMonitorInfoW`, `GetDpiForMonitor` e `EnumDisplaySettingsW` in `pbe_window.dll`.", "Lista `list[dict]` con chiavi `x, y, w, h, work_x, work_y, work_w, work_h, dpi, refresh_hz, primary` in NORMAL; codice Win32 in MAX.", win32_errs, "Permette di centrare perfettamente la finestra sul monitor scelto o adattare il cap FPS al `refresh_hz` nativo!"),
        }
        if base in w_map:
            desc, beh, ret_d, errs, tip = w_map[base]
            return (desc, beh, ret_d, ["`window` deve essere un handle `HWND` gestito valido (non `bool`)."], errs, [tip], [MAX_WARNING] if is_max else [])

    # --- PBE_WORLD ---
    if mod == "PBE_WORLD":
        wo_map = {
            "WorldOrbitDeg": ("Fa orbitare un oggetto attorno a un altro esprimendo velocità (`speed_deg`) e fase iniziale (`phase_deg`) direttamente in GRADI invece che in radianti.", "Converte i gradi in radianti e chiama il motore orbite nativo in `pbe_world.dll`.", pbe_ok_ret, pbe_ok_errs, "Puoi anche passare `degrees=True` direttamente a `FWorldOrbit`!"),
            "WorldQueryRect": ("Trova in C tutte le entità della scena (filtrate da `type_mask`) che intersecano il rettangolo mondo `(x, y, w, h)`.", "Esegue un test spaziale AABB cross-modulo in `pbe_world.dll` restituendo fino a `max_results` coppie `(object_type, object_id)`.", "Lista `list[tuple[int, int]]` di coppie `(type, id)` in NORMAL; `0` (`PBE_OK`) in MAX.", pbe_ok_errs, "Perfetta per selezione rettangolare stile RTS (box-select) o attacchi ad area rettangolari!"),
            "WorldQueryCircle": ("Trova in C tutte le entità della scena (filtrate da `type_mask`) entro il raggio `radius` dal centro `(cx, cy)`.", "Esegue una query circolare cross-modulo in `pbe_world.dll` restituendo fino a `max_results` coppie `(object_type, object_id)`.", "Lista `list[tuple[int, int]]` di coppie `(type, id)` in NORMAL; `0` (`PBE_OK`) in MAX.", pbe_ok_errs, "Ideale per esplosioni ad area (AoE), magneti raccogli-monete e raggio di allerta nemici!"),
            "WorldRaycast": ("Lancia un raggio da `(ox, oy)` in direzione `(dx, dy)` fino a `max_dist` e restituisce il PRIMO oggetto colpito con punto esatto e distanza.", "Esegue ray-vs-AABB/shape cross-modulo in `pbe_world.dll` restituendo il colpo più vicino.", "Dizionario `{'type', 'id', 'x', 'y', 'dist'}` oppure `None` in NORMAL; `0`/`1` in MAX.", pbe_ok_errs, "Fondamentale per linee di vista nemici (LoS), laser istantanei, proiettili hitscan e sensori di terreno!"),
            "WorldRaycastAll": ("Lancia un raggio da `(ox, oy)` in direzione `(dx, dy)` fino a `max_dist` e restituisce TUTTI gli oggetti attraversati ordinati per distanza.", "Raccoglie tutte le intersezioni lungo il raggio in `pbe_world.dll` fino a `max_results`.", "Lista `list[dict]` ordinata per `dist` (`type, id, x, y, dist`) in NORMAL; `0` (`PBE_OK`) in MAX.", pbe_ok_errs, "Perfetto per raggi perforanti (railgun) o per ignorare oggetti trasparenti/alleati lungo la linea di tiro."),
            "WorldAttach": ("Aggancia un oggetto figlio (`child_type, child_id`) a un genitore (`parent_type, parent_id`) con offset locale `(off_x, off_y, off_rot)` formando una gerarchia Parent-Child aggiornata ogni frame in C.", "Registra il vincolo gerarchico in `pbe_world.dll`: muovendo o ruotando il genitore, il figlio segue automaticamente secondo `flags` (`PBE_ATTACH_POS`, `ROT` o `ALL`).", pbe_ok_ret, pbe_ok_errs, "Fantastico per armi in mano al giocatore, barre vita sopra i nemici, scudi o torrette montate su veicoli!"),
            "WorldDetach": ("Scollega l'oggetto figlio (`child_type, child_id`) dal suo genitore lasciandolo nella posizione corrente.", "Rimuove il legame gerarchico da `pbe_world.dll`.", pbe_ok_ret, pbe_ok_errs, "Utile quando un personaggio lancia un oggetto o una parte di nave spaziale si stacca."),
            "WorldAttachBatch": ("Aggancia in una sola chiamata un intero gruppo di figli (`child_ids`) allo stesso genitore (`parent_type, parent_id`) con lista opzionale di offset.", "Registra in blocco tutti i vincoli parent-child in `pbe_world.dll`.", batch_ret, batch_errs, "Ideale per assemblare boss multi-parte, armature composte o formazioni di droni."),
            "WorldDetachBatch": ("Scollega in una sola chiamata un intero gruppo di figli (`child_ids`) dai rispettivi genitori.", "Rimuove in blocco i vincoli gerarchici in `pbe_world.dll`.", batch_ret, batch_errs, "Perfetto per far disperdere istantaneamente tutti i pezzi di una struttura."),
        }
        if base in wo_map:
            desc, beh, ret_d, errs, tip = wo_map[base]
            return (desc, beh, ret_d, ["Verifica che i tipi `PBE_WORLD_*` e gli ID entità siano validi."], errs, [tip], [MAX_WARNING] if is_max else [])

    # Fallback
    return (
        f"Operazione nativa `{name}` del modulo `{mod}`.",
        f"Invoca l'implementazione nativa in `{dll}`.",
        pbe_ok_ret,
        ["Verifica che i parametri rispettino i tipi richiesti."],
        pbe_ok_errs,
        ["Consulta gli esempi qui sotto per l'uso corretto."],
        [MAX_WARNING] if is_max else [],
    )


def parse_module_ast(path: Path) -> tuple[dict[str, ast.FunctionDef], dict[str, tuple[list[str], str]]]:
    """Extract top-level Python FunctionDefs and MAX ctypes bindings (argtypes/restype) from a PBE_*.py file."""
    src = path.read_text(encoding="utf-8")
    tree = ast.parse(src)
    py_defs: dict[str, ast.FunctionDef] = {}
    max_argtypes: dict[str, list[str]] = {}
    max_restype: dict[str, str] = {}

    for node in tree.body:
        if isinstance(node, ast.FunctionDef) and not node.name.startswith("_"):
            py_defs[node.name] = node
        elif isinstance(node, ast.Assign):
            # Look for _API = { "Name": ((arg1, ...), res), ... }
            if len(node.targets) == 1 and isinstance(node.targets[0], ast.Name) and node.targets[0].id == "_API" and isinstance(node.value, ast.Dict):
                for k, v in zip(node.value.keys, node.value.values):
                    if isinstance(k, ast.Constant) and isinstance(k.value, str) and isinstance(v, ast.Tuple) and len(v.elts) == 2:
                        args_node, res_node = v.elts
                        if isinstance(args_node, ast.Tuple):
                            max_argtypes[k.value] = [resolve_ctype(ast.unparse(e)) for e in args_node.elts]
                        max_restype[k.value] = resolve_ctype(ast.unparse(res_node))
            # Look for Foo.argtypes = (...) or Foo.restype = ...
            for tgt in node.targets:
                if isinstance(tgt, ast.Attribute) and isinstance(tgt.value, ast.Name):
                    fname = tgt.value.id
                    if tgt.attr == "argtypes":
                        if isinstance(node.value, (ast.Tuple, ast.List)):
                            max_argtypes[fname] = [resolve_ctype(ast.unparse(e)) for e in node.value.elts]
                        else:
                            max_argtypes[fname] = []
                    elif tgt.attr == "restype":
                        max_restype[fname] = resolve_ctype(ast.unparse(node.value))
        elif isinstance(node, ast.Expr) and isinstance(node.value, ast.Call):
            # Look for _bind("Name", (...), res)
            call = node.value
            if isinstance(call.func, ast.Name) and call.func.id == "_bind" and len(call.args) >= 3:
                if isinstance(call.args[0], ast.Constant) and isinstance(call.args[0].value, str):
                    fname = call.args[0].value
                    if isinstance(call.args[1], (ast.Tuple, ast.List)):
                        max_argtypes[fname] = [resolve_ctype(ast.unparse(e)) for e in call.args[1].elts]
                    max_restype[fname] = resolve_ctype(ast.unparse(call.args[2]))

    # Handle alias assignments like SpriteUVBatch = SpriteTexBatch
    for node in tree.body:
        if isinstance(node, ast.Assign) and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name) and isinstance(node.value, ast.Name):
            lhs, rhs = node.targets[0].id, node.value.id
            if rhs in py_defs and lhs not in py_defs:
                py_defs[lhs] = py_defs[rhs]
            if rhs in max_argtypes and lhs not in max_argtypes:
                max_argtypes[lhs] = max_argtypes[rhs]
                max_restype[lhs] = max_restype.get(rhs, "c_int32")

    max_binds: dict[str, tuple[list[str], str]] = {}
    for k in set(max_argtypes) | set(max_restype):
        max_binds[k] = (max_argtypes.get(k, []), max_restype.get(k, "c_int32"))

    return py_defs, max_binds


def param_description(name: str, ptype: str, fn_name: str, default_val: str | None, is_max: bool) -> str:
    if name == "dx" and "Raycast" in fn_name:
        base = "Componente X del vettore direzione del raggio."
    elif name == "dx" and "Shadow" in fn_name:
        base = "Offset orizzontale dell'ombra del testo in pixel."
    elif name in EXTRA_PARAM_DESC:
        base = EXTRA_PARAM_DESC[name]
    elif name.startswith("out_"):
        base = f"Puntatore/buffer di output ctypes per `{name[4:]}`."
    elif name.startswith("n_"):
        base = f"Numero di elementi nel buffer `{name[2:]}`."
    elif name in ("r0", "g0", "b0", "a0"):
        base = f"Canale colore iniziale `{name[0].upper()}` delle particelle (0.0..1.0)."
    elif name in ("r1", "g1", "b1", "a1"):
        base = f"Canale colore finale `{name[0].upper()}` delle particelle (0.0..1.0)."
    elif name in ("r", "g", "b", "a"):
        base = f"Canale colore `{name.upper()}` (0.0..1.0); in NORMAL `r` può essere anche una tupla RGB/RGBA."
    elif name in ("u0", "v0", "u1", "v1"):
        base = f"Coordinata UV normalizzata `{name}` (0.0..1.0)."
    elif name in ("x", "y", "w", "h"):
        base = {"x": "Coordinata X in pixel/unità mondo.", "y": "Coordinata Y in pixel/unità mondo.", "w": "Larghezza in pixel (o colonne nella regione).", "h": "Altezza in pixel (o righe nella regione)."}[name]
    elif name == "id":
        base = "ID numerico univoco (`int32`) dell'oggetto nella scena."
    elif name == "ids":
        base = "Sequenza o buffer `int32` di ID elementi da aggiornare in blocco."
    elif name == "count":
        base = "Numero di elementi o iterazioni da processare."
    elif name == "path":
        base = "Percorso del file su disco."
    elif name == "paths":
        base = "Sequenza di percorsi file da elaborare."
    elif name == "text":
        base = "Stringa di testo Unicode UTF-16."
    elif name == "font":
        base = "Nome del font Windows o alias caricato con `FTextLoadFont`."
    elif name == "size":
        base = "Dimensione del font in pixel."
    elif name == "volume":
        base = "Volume audio tra `0.0` (muto) e `1.0` (massimo)."
    elif name == "pan":
        base = "Bilanciamento stereo tra `-1.0` (sinistra), `0.0` (centro) e `+1.0` (destra)."
    elif name == "loop":
        base = "Se `True` (1) ripete in loop continuo; se `False` (0) esegue una sola volta."
    elif name == "z":
        base = "Ordine di profondità intero Z-order (valori più alti disegnano sopra)."
    elif name == "radius":
        base = "Raggio in pixel/unità mondo."
    elif name == "value":
        base = "Valore numerico limite da impostare."
    elif name == "window" or name == "hwnd":
        base = "Handle Win32 della finestra (`HWND`) restituito da `FWindow`."
    elif name == "callback":
        base = "Funzione Python invocata dal motore nativo al verificarsi dell'evento."
    elif name == "uvs":
        base = "Tupla `(u0, v0, u1, v1)` o sequenza di rettangoli UV float32."
    elif name in ("tex_id", "sprite_id", "track_id", "object_id", "target_id", "object_type", "target_type"):
        base = f"Identificativo numerico `{name}` dell'entità."
    elif name in ("cx", "cy"):
        base = f"Coordinata {name[1].upper()} del centro della query circolare."
    elif name in ("cap_chars", "max_monitors"):
        base = "Capacità massima del buffer di output allocato dal chiamante."
    else:
        base = f"Parametro `{name}` passato a `{fn_name}`."

    if is_max:
        return f"{base} (ABI C diretta: posizionale obbligatorio, nessun default)."
    if default_val is not None and "default" not in base.lower():
        return f"{base} (Default: {default_val})."
    return base


def build_examples(mod: str, name: str, params: list[dict[str, Any]], is_max: bool) -> tuple[str, str]:
    imports = [name]
    req_args = []
    all_args = []

    def maybe_add_import(val: str):
        for token in re.findall(r"\bPBE_[A-Z0-9_]+\b", val):
            if token not in imports:
                imports.append(token)

    for p in params:
        val = sample_val(p["name"], p["type"], name, is_max)
        maybe_add_import(val)
        if p["required"]:
            req_args.append(val)
            all_args.append((p["name"], val, False))
        else:
            all_args.append((p["name"], val, not is_max))

    prefix_lines = ["import ctypes"] if is_max and any("ctypes." in v for _, v, _ in all_args) else []
    imp_line = f"from PyBitEngine import {', '.join(imports)}"
    min_call = f"res = {name}({', '.join(req_args)})"
    minimal = "\n".join(prefix_lines + [imp_line, min_call])

    if not all_args:
        full = minimal
    else:
        arg_lines = []
        for idx, (pname, val, use_kw) in enumerate(all_args):
            comma = "," if idx < len(all_args) - 1 else ""
            expr = f"{pname}={val}" if use_kw else val
            arg_lines.append(f"    {expr}{comma}")
        full = "\n".join(prefix_lines + [imp_line, f"res = {name}(", *arg_lines, ")"])

    return minimal, full


def build_new_function_entry(
    mod: str,
    name: str,
    py_defs: dict[str, ast.FunctionDef],
    max_binds: dict[str, tuple[list[str], str]],
    all_export_names: set[str],
) -> dict[str, Any]:
    dll = MODULE_DLL[mod]

    # Special case: AlignedBuffer class in PBE_PACK
    if name == "AlignedBuffer":
        is_max = True
        lane = "max"
        tier = "MAX"
        is_batch = False
        wrapper_kind = "max-allocator"
        paired = "FPackAlignedBuffer"
        params = [
            {"name": "nbytes", "type": "int", "required": True, "defaultValue": None, "keywordOnly": False, "description": param_description("nbytes", "int", name, None, False)},
            {"name": "align", "type": "int", "required": False, "defaultValue": "64", "keywordOnly": False, "description": param_description("align", "int", name, "64", False)},
        ]
        sig = "AlignedBuffer(nbytes: int, align: int = 64) -> AlignedBuffer"
        ret_type = "AlignedBuffer"
        c_export = "PackAllocAligned"
        c_sig = "void* PackAllocAligned(uint64_t nbytes)"
        desc, beh, ret_d, val_r, errs, tips, warns = describe_new_function(mod, name, False)
        minimal = "from PyBitEngine import AlignedBuffer\nwith AlignedBuffer(4096) as buf:\n    mv = buf.as_memoryview()"
        full = "from PyBitEngine import AlignedBuffer\nwith AlignedBuffer(nbytes=4096, align=64) as buf:\n    arr = buf.as_ctypes()"
        group, dim = classify_group_and_dim(mod, name)
        return {
            "id": f"{mod}.{name}",
            "name": name,
            "module": mod,
            "dll": dll,
            "lane": lane,
            "tier": tier,
            "isBatch": is_batch,
            "dimension": dim,
            "group": group,
            "wrapperKind": wrapper_kind,
            "wrapperNote": "Classe allocatore RAII MAX (gestisce automaticamente `PackAllocAligned` / `PackFreeAligned` con supporto `with`). Puoi usare anche l'helper `FPackAlignedBuffer`.",
            "pairedSymbol": paired,
            "cExport": c_export,
            "signature": sig,
            "description": desc,
            "params": params,
            "returnType": ret_type,
            "returnDescription": ret_d,
            "minimalExample": minimal,
            "fullExample": full,
            "cSignature": c_sig,
            "nativeBehavior": beh,
            "validationRules": val_r,
            "errorCodes": errs,
            "tips": tips,
            "warnings": warns,
            "limits": ["`align` deve essere una potenza di 2 (default 64 byte)."],
        }

    # Check if this is an installed scene extra on Rect/Sprite/Text/Line
    scene_prefix = {"PBE_RECT": "Rect", "PBE_SPRITE": "Sprite", "PBE_TEXT": "Text", "PBE_LINE": "Line"}.get(mod)
    scene_extra_normal_suf = None
    scene_extra_max_suf = None
    if scene_prefix:
        if name.startswith("F" + scene_prefix):
            cand = name[1 + len(scene_prefix):]
            if cand in SCENE_EXTRAS_NORMAL_SPECS:
                scene_extra_normal_suf = cand
        elif name.startswith(scene_prefix):
            cand = name[len(scene_prefix):]
            if cand in SCENE_EXTRAS_MAX_SPECS:
                scene_extra_max_suf = cand

    is_normal = name.startswith("F") and len(name) > 1 and name[1].isupper()
    is_max = not is_normal
    is_batch = "Batch" in name or "Range" in name
    lane = ("max-batch" if is_batch else "max") if is_max else ("normal-batch" if is_batch else "normal")
    tier = "MAX" if is_max else "NORMAL"
    wrapper_kind = "max-pointer" if is_max else "normal-wrapper"

    # Paired symbol
    if name in SPECIAL_PAIRS:
        paired = SPECIAL_PAIRS[name]
    elif is_normal and name[1:] in all_export_names:
        paired = name[1:]
    elif is_max and ("F" + name) in all_export_names:
        paired = "F" + name
    else:
        paired = None

    params: list[dict[str, Any]] = []
    ret_type = "int"
    c_export: str | None = None
    c_sig: str | None = None

    if scene_extra_normal_suf is not None:
        pspecs, ret_type = SCENE_EXTRAS_NORMAL_SPECS[scene_extra_normal_suf]
        for pname, ptype, req, dval in pspecs:
            params.append({
                "name": pname,
                "type": ptype,
                "required": req,
                "defaultValue": dval,
                "keywordOnly": False,
                "description": param_description(pname, ptype, name, dval, False),
            })
        max_suf = "SetAnimCallback" if scene_extra_normal_suf == "OnAnimDone" else scene_extra_normal_suf
        c_export = scene_prefix + max_suf
        mp_names, mp_types, mp_res = SCENE_EXTRAS_MAX_SPECS[max_suf]
        c_sig = f"{mp_res} {c_export}({', '.join(f'{t} {n}' for n, t in zip(mp_names, mp_types))})"
        sig_args = ", ".join(
            f"{p['name']}: {p['type']} = {p['defaultValue']}" if p["defaultValue"] is not None else f"{p['name']}: {p['type']}"
            for p in params
        )
        sig = f"{name}({sig_args}) -> {ret_type}"
    elif scene_extra_max_suf is not None:
        mp_names, mp_types, ret_type = SCENE_EXTRAS_MAX_SPECS[scene_extra_max_suf]
        for pname, ptype in zip(mp_names, mp_types):
            params.append({
                "name": pname,
                "type": ptype,
                "required": True,
                "defaultValue": None,
                "keywordOnly": False,
                "description": param_description(pname, ptype, name, None, True),
            })
        c_export = name
        c_sig = f"{ret_type} {name}({', '.join(f'{t} {n}' for n, t in zip(mp_names, mp_types))})"
        sig = f"{name}({', '.join(p['name'] + ': ' + p['type'] for p in params)}) -> {ret_type}"
    elif is_normal and name in py_defs:
        node = py_defs[name]
        args = node.args
        all_pos = list(args.posonlyargs) + list(args.args)
        n_def = len(args.defaults)
        first_def_idx = len(all_pos) - n_def
        for i, arg in enumerate(all_pos):
            dval = ast.unparse(args.defaults[i - first_def_idx]) if i >= first_def_idx else None
            ptype = ast.unparse(arg.annotation) if arg.annotation else "Any"
            params.append({
                "name": arg.arg,
                "type": ptype,
                "required": dval is None,
                "defaultValue": dval,
                "keywordOnly": False,
                "description": param_description(arg.arg, ptype, name, dval, False),
            })
        for arg, dnode in zip(args.kwonlyargs, args.kw_defaults):
            dval = ast.unparse(dnode) if dnode is not None else None
            ptype = ast.unparse(arg.annotation) if arg.annotation else "Any"
            params.append({
                "name": arg.arg,
                "type": ptype,
                "required": dval is None,
                "defaultValue": dval,
                "keywordOnly": True,
                "description": param_description(arg.arg, ptype, name, dval, False),
            })
        ret_type = ast.unparse(node.returns) if node.returns else "int"
        sig_args_parts = []
        kw_started = False
        for p in params:
            if p["keywordOnly"] and not kw_started:
                sig_args_parts.append("*")
                kw_started = True
            t_str = f": {p['type']}" if p["type"] != "Any" else ""
            if p["defaultValue"] is not None:
                sig_args_parts.append(f"{p['name']}{t_str} = {p['defaultValue']}")
            else:
                sig_args_parts.append(f"{p['name']}{t_str}")
        sig = f"{name}({', '.join(sig_args_parts)}) -> {ret_type}"
        c_export = paired if paired and paired in max_binds else (paired if paired and mod != "PBE_COMMON" else None)
        if c_export and c_export in max_binds:
            ct, cr = max_binds[c_export]
            c_names = NEW_MAX_PARAMS.get(c_export, [f"arg{i+1}" for i in range(len(ct))])
            c_sig = f"{cr} {c_export}({', '.join(f'{t} {n}' for n, t in zip(c_names, ct))})"
    else:
        # MAX function from max_binds (or WorldOrbitDeg which is a python wrapper in PBE_WORLD!)
        if name in py_defs:
            node = py_defs[name]
            args = node.args
            all_pos = list(args.posonlyargs) + list(args.args)
            n_def = len(args.defaults)
            first_def_idx = len(all_pos) - n_def
            for i, arg in enumerate(all_pos):
                dval = ast.unparse(args.defaults[i - first_def_idx]) if i >= first_def_idx else None
                ptype = ast.unparse(arg.annotation) if arg.annotation else "Any"
                params.append({
                    "name": arg.arg,
                    "type": ptype,
                    "required": dval is None,
                    "defaultValue": dval,
                    "keywordOnly": False,
                    "description": param_description(arg.arg, ptype, name, dval, True),
                })
            ret_type = ast.unparse(node.returns) if node.returns else "int"
            sig = f"{name}({', '.join(p['name'] + ': ' + p['type'] for p in params)}) -> {ret_type}"
            c_export = name
        else:
            ctypes_list, ret_type = max_binds.get(name, ([], "c_int32"))
            pnames = NEW_MAX_PARAMS.get(name, [f"arg{i+1}" for i in range(len(ctypes_list))])
            if len(pnames) != len(ctypes_list):
                pnames = [f"arg{i+1}" for i in range(len(ctypes_list))]
            for pname, ptype in zip(pnames, ctypes_list):
                params.append({
                    "name": pname,
                    "type": ptype,
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": param_description(pname, ptype, name, None, True),
                })
            c_export = name
            c_sig = f"{ret_type} {name}({', '.join(f'{t} {n}' for n, t in zip(pnames, ctypes_list))})"
            sig = f"{name}({', '.join(p['name'] + ': ' + p['type'] for p in params)}) -> {ret_type}"

    desc, beh, ret_d, val_r, errs, tips, warns = describe_new_function(mod, name, is_max)
    group, dim = classify_group_and_dim(mod, name)
    minimal, full = build_examples(mod, name, params, is_max)

    if is_max:
        wrapper_note = (
            f"Puntatore diretto MAX (modalità C esperta): chiama la funzione C `{c_export or name}` "
            f"dentro `{dll}` senza controlli Python automatici e senza valori di default."
            + (f" Se stai creando un gioco normale, usa invece `{paired}`." if paired else "")
        )
    else:
        if paired:
            wrapper_note = (
                f"Wrapper Python NORMAL (consigliato per creare giochi): incapsula `{paired}` "
                f"in `{dll}` aggiungendo valori di default, validazione dei tipi e conversioni automatiche."
            )
        else:
            wrapper_note = (
                f"Orchestratore Python NORMAL ad alto livello del modulo `{mod}`: coordina in modo sicuro "
                f"più sottosistemi nativi PyBitEngine con una singola chiamata."
            )

    return {
        "id": f"{mod}.{name}",
        "name": name,
        "module": mod,
        "dll": dll,
        "lane": lane,
        "tier": tier,
        "isBatch": is_batch,
        "dimension": dim,
        "group": group,
        "wrapperKind": wrapper_kind,
        "wrapperNote": wrapper_note,
        "pairedSymbol": paired,
        "cExport": c_export,
        "signature": sig,
        "description": desc,
        "params": params,
        "returnType": ret_type,
        "returnDescription": ret_d,
        "minimalExample": minimal,
        "fullExample": full,
        "cSignature": c_sig,
        "nativeBehavior": beh,
        "validationRules": val_r,
        "errorCodes": errs,
        "tips": tips,
        "warnings": warns,
        "limits": [f"Modulo nativo: `{dll}`."],
    }


def update_changed_existing_functions(functions: list[dict[str, Any]]) -> None:
    by_name = {f["name"]: f for f in functions}

    # 1. FRectColor & FTextColor now also accept tuple/list RGB/RGBA in `r`
    for fname in ("FRectColor", "FTextColor"):
        fn = by_name.get(fname)
        if fn:
            fn["signature"] = f"{fname}(id: int, r: float | tuple | list | None = None, g: float | None = None, b: float | None = None, a: float | None = None) -> int"
            for p in fn["params"]:
                if p["name"] == "r":
                    p["type"] = "float | tuple | list | None"
                    p["description"] = "Canale rosso (0.0–1.0), oppure tupla/lista `(r, g, b)` o `(r, g, b, a)` passata come primo argomento (Default: None)."
            tip = f"Novità: puoi passare direttamente una tupla colore come `{fname}(1, (0.2, 0.8, 1.0, 1.0))` invece di spacchettare i canali!"
            if tip not in fn["tips"]:
                fn["tips"].insert(0, tip)

    # 2. FWorldOrbit gained `degrees: bool = False`
    wo = by_name.get("FWorldOrbit")
    if wo:
        wo["signature"] = "FWorldOrbit(object_type: int, object_id: int, target_type: int, target_id: int, radius: float, speed: float, phase: float = 0.0, degrees: bool = False) -> int"
        if not any(p["name"] == "degrees" for p in wo["params"]):
            wo["params"].append({
                "name": "degrees",
                "type": "bool",
                "required": False,
                "defaultValue": "False",
                "keywordOnly": False,
                "description": "Se `True`, interpreta `speed` e `phase` in gradi invece che in radianti (equivalente a `FWorldOrbitDeg`). (Default: False).",
            })
        tip = "Novità: passa `degrees=True` (o usa `FWorldOrbitDeg`) se preferisci lavorare in gradi/secondo invece che in radianti/secondo."
        if tip not in wo["tips"]:
            wo["tips"].insert(0, tip)


def recompute_stats(catalog: dict[str, Any]) -> None:
    funcs = catalog["functions"]
    by_mod: dict[str, list[dict[str, Any]]] = {}
    for f in funcs:
        by_mod.setdefault(f["module"], []).append(f)

    total_consts = 0
    for m in catalog["modules"]:
        mf = by_mod.get(m["id"], [])
        groups = []
        seen_g = set()
        for f in mf:
            if f["group"] not in seen_g:
                seen_g.add(f["group"])
                groups.append(f["group"])
        m["groups"] = groups
        m["counts"] = {
            "total": len(mf),
            "normal": sum(1 for f in mf if f["lane"] == "normal"),
            "normalBatch": sum(1 for f in mf if f["lane"] == "normal-batch"),
            "max": sum(1 for f in mf if f["lane"] == "max"),
            "maxBatch": sum(1 for f in mf if f["lane"] == "max-batch"),
            "constants": len(m["constants"]),
            "dim2d": sum(1 for f in mf if f["dimension"] == "2d"),
            "dim25d": sum(1 for f in mf if f["dimension"] == "2.5d"),
            "dimCore": sum(1 for f in mf if f["dimension"] == "core"),
        }
        total_consts += len(m["constants"])

    catalog["stats"] = {
        "totalModules": len(catalog["modules"]),
        "totalFunctions": len(funcs),
        "normal": sum(1 for f in funcs if f["lane"] == "normal"),
        "normalBatch": sum(1 for f in funcs if f["lane"] == "normal-batch"),
        "max": sum(1 for f in funcs if f["lane"] == "max"),
        "maxBatch": sum(1 for f in funcs if f["lane"] == "max-batch"),
        "totalConstants": total_consts,
        "dim2d": sum(1 for f in funcs if f["dimension"] == "2d"),
        "dim25d": sum(1 for f in funcs if f["dimension"] == "2.5d"),
        "dimCore": sum(1 for f in funcs if f["dimension"] == "core"),
    }


def main() -> None:
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))

    # Load authoritative _api_exports
    ns: dict[str, Any] = {}
    exec((ASSETS / LATEST_EXPORTS_FILE).read_text(encoding="utf-8"), ns)
    exports: dict[str, Any] = ns["EXPORTS"]
    all_export_names = set(exports.keys())

    # 1. Insert PBE_PARTICLE module right after PBE_MEDIA if not present
    mod_ids = [m["id"] for m in catalog["modules"]]
    if "PBE_PARTICLE" not in mod_ids:
        idx = mod_ids.index("PBE_MEDIA") + 1
        catalog["modules"].insert(idx, dict(PBE_PARTICLE_MODULE))

    # Update module summaries
    for m in catalog["modules"]:
        if m["id"] in MODULE_SUMMARY_UPDATES:
            m["summary"] = MODULE_SUMMARY_UPDATES[m["id"]]

    # 2. Add new constants
    existing_const_names = {c["name"] for m in catalog["modules"] for c in m["constants"]}
    mod_by_id = {m["id"]: m for m in catalog["modules"]}
    added_consts = 0
    for mod_id, clist in NEW_CONSTANTS.items():
        m = mod_by_id[mod_id]
        for c in clist:
            if c["name"] not in existing_const_names:
                m["constants"].append({
                    "name": c["name"],
                    "value": c["value"],
                    "module": mod_id,
                    "group": c["group"],
                    "description": c["description"],
                })
                existing_const_names.add(c["name"])
                added_consts += 1

    # 3. Parse AST of all 13 Python modules
    parsed_py: dict[str, dict[str, ast.FunctionDef]] = {}
    parsed_max: dict[str, dict[str, tuple[list[str], str]]] = {}
    for mod_id, fname in LATEST_PY_FILES.items():
        py_d, max_b = parse_module_ast(ASSETS / fname)
        parsed_py[mod_id] = py_d
        parsed_max[mod_id] = max_b

    # 4. Update changed existing functions
    update_changed_existing_functions(catalog["functions"])

    # 5. Add all missing functions/classes from _api_exports
    existing_fn_names = {f["name"] for f in catalog["functions"]}
    added_fns = 0
    for sym, mod_rel in sorted(exports.items()):
        mod_id = (mod_rel[0] if isinstance(mod_rel, tuple) else str(mod_rel)).lstrip(".")
        if sym in existing_fn_names or sym in existing_const_names:
            continue
        if sym == mod_id or sym == "annotations":
            continue
        entry = build_new_function_entry(
            mod_id,
            sym,
            parsed_py[mod_id],
            parsed_max[mod_id],
            all_export_names,
        )
        catalog["functions"].append(entry)
        existing_fn_names.add(sym)
        added_fns += 1

    # Sort functions cleanly by module order, preserving relative order within each module
    mod_order = {m["id"]: i for i, m in enumerate(catalog["modules"])}
    catalog["functions"].sort(key=lambda f: mod_order.get(f["module"], 99))

    # 6. Recompute stats
    recompute_stats(catalog)

    # 7. Self-audit: zero duplicates, 100% export coverage, valid Python AST on every new example
    seen_fn = set()
    for f in catalog["functions"]:
        assert f["name"] not in seen_fn, f"Duplicate fn: {f['name']}"
        seen_fn.add(f["name"])
        for ex_field in ("minimalExample", "fullExample"):
            try:
                ast.parse(f[ex_field])
            except SyntaxError as exc:
                raise SystemExit(f"SyntaxError in {f['name']}.{ex_field}: {exc}\n{f[ex_field]}")

    seen_c = set()
    for m in catalog["modules"]:
        for c in m["constants"]:
            assert c["name"] not in seen_c, f"Duplicate const: {c['name']}"
            seen_c.add(c["name"])

    uncovered = [
        s for s, mr in exports.items()
        if s not in seen_fn and s not in seen_c and s != (mr[0] if isinstance(mr, tuple) else str(mr)).lstrip(".") and s != "annotations"
    ]
    assert not uncovered, f"Uncovered exports: {uncovered}"

    CATALOG_PATH.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Synced catalog successfully! Added {added_fns} functions and {added_consts} constants.")
    print("New stats:", json.dumps(catalog["stats"], indent=2))


if __name__ == "__main__":
    main()
