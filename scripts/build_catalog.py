#!/usr/bin/env python3
"""
Deterministic PyBitEngine API catalog builder.
Parses all 12 attached PyBitEngine Python modules via AST + C ABI inspection,
verifies 100% coverage against _api_exports, and generates rich Italian
documentation with separated NORMAL / NORMAL-BATCH / MAX / MAX-BATCH lanes,
full parameter tables (with default states), and dual code examples (minimal +
all-parameters concrete example) for every single function.
"""
from __future__ import annotations

import ast
import glob
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))

from c_metadata import (
    MODULE_ARCHITECTURE_NOTES,
    describe_constant,
    extract_c_prototypes,
    get_native_c_metadata,
)

ASSETS_DIR = ROOT / "public" / "assets" / "aistudio"
OUT_JSON = ROOT / "src" / "data" / "pbeCatalog.json"

MODULE_META: list[dict[str, str]] = [
    {
        "id": "PBE_WINDOW",
        "title": "Finestre Win32",
        "shortTitle": "Finestre",
        "dll": "pbe_window.dll",
        "summary": "Creazione e gestione di finestre Win32 native, preset di stile (windowed, fixed, borderless, fullscreen, overlay) e ritagli trasparenti verso il desktop.",
    },
    {
        "id": "PBE_DX12",
        "title": "Renderer DirectX 12",
        "shortTitle": "Renderer DX12",
        "dll": "pbe_dx12.dll",
        "summary": "Inizializzazione GPU DirectX 12, loop nativo, camera 2D con parallasse e shake, luci puntiformi e spot, ombre morbide, riflessi planari, bloom, tone mapping, Y-Sort e profiler.",
    },
    {
        "id": "PBE_RECT",
        "title": "Rettangoli",
        "shortTitle": "Rettangoli",
        "dll": "pbe_rect.dll",
        "summary": "Primitive rettangolari GPU, angoli arrotondati, bordi, estrusione 2.5D, trasformazioni, animazioni native, collisioni e corsie batch ad alta densità (SoA, XYFast, Palette, Borrow).",
    },
    {
        "id": "PBE_TEXT",
        "title": "Testo e Contatori",
        "shortTitle": "Testo",
        "dll": "pbe_text.dll",
        "summary": "Rendering nativo di testi multiriga Unicode con atlas di glifi gestito in C, contatori numerici nativi, estrusione 2.5D, materiali, collisioni e aggiornamenti batch.",
    },
    {
        "id": "PBE_SPRITE",
        "title": "Sprite e Texture",
        "shortTitle": "Sprite",
        "dll": "pbe_sprite.dll",
        "summary": "Caricamento immagini PNG/JPEG/RGBA e normal map, gestione UV, ritaglio pixel (crop), flip/nearest, estrusione 2.5D, collisioni alpha-aware e corsie batch GPU.",
    },
    {
        "id": "PBE_LINE",
        "title": "Linee e Curve",
        "shortTitle": "Linee",
        "dll": "pbe_line.dll",
        "summary": "Segmenti, curve di Bézier quadratiche/cubiche, polilinee e path SVG-like nativi DX12 con cap/join, tratteggio, gradienti, collisioni esatte con ogni widget e helper luce/ombra/riflesso.",
    },
    {
        "id": "PBE_MEDIA",
        "title": "GIF e Media Animati",
        "shortTitle": "GIF e Media",
        "dll": "pbe_media.dll",
        "summary": "Decodifica nativa di GIF animate e controllo playback (pausa, ripresa, frame, velocità), con ereditarietà completa di tutte le operazioni Sprite su posizione, colore, collisioni e materiali.",
    },
    {
        "id": "PBE_AUDIO",
        "title": "Audio Windows",
        "shortTitle": "Audio",
        "dll": "pbe_audio.dll",
        "summary": "Backend audio nativo basato su Media Foundation e XAudio2 per WAV e MP3: riproduzione in loop, voci one-shot sovrapposte, controllo volume e bilanciamento stereo (pan).",
    },
    {
        "id": "PBE_EVENT",
        "title": "Input ed Eventi",
        "shortTitle": "Eventi",
        "dll": "pbe_window.dll",
        "summary": "Registrazione nativa di callback per tastiera, mouse, finestra, bordi Rect e hit-test diretto su widget (Rect, Text, Sprite/GIF, Line), con oltre 240 costanti VK e codici evento.",
    },
    {
        "id": "PBE_WORLD",
        "title": "Orbite e Catene",
        "shortTitle": "World",
        "dll": "pbe_world.dll",
        "summary": "Relazioni cinematiche cross-tipo gestite in C: orbite attorno a qualsiasi oggetto (Rect, Text, Sprite, Line), catene di inseguimento (serpenti/scie) e test d'intersezione universale.",
    },
    {
        "id": "PBE_PACK",
        "title": "Generatori Pack e Buffer",
        "shortTitle": "Pack e Buffer",
        "dll": "pbe_pack.dll",
        "summary": "Allocatori MAX di buffer ctypes riutilizzabili (New*) e generatori nativi in C (Pack* / FPack*) per griglie, cerchi, linee, rampe, palette arcobaleno, gradienti e record batch.",
    },
    {
        "id": "PBE_COMMON",
        "title": "Costanti ed Helper Comuni",
        "shortTitle": "Common",
        "dll": "Python (modulo condiviso)",
        "summary": "Helper NORMAL zero-copy per impacchettare ID, float, interi e colori RGBA, più le costanti globali condivise (codici errore PBE_ERR_*, maschere dati, materiali LIT/UNLIT e spazio WORLD/HUD).",
    },
]

MODULE_DLL = {m["id"]: m["dll"] for m in MODULE_META}

CTYPE_MAP = {
    "_i": "c_int32",
    "_i32": "c_int32",
    "_u": "c_uint32",
    "_u32": "c_uint32",
    "_u8": "c_uint8",
    "_u64": "c_uint64",
    "_i64": "c_int64",
    "_f": "c_float",
    "_w": "c_wchar_p",
    "_p": "c_void_p",
    "_vp": "c_void_p",
    "_ip": "c_ssize_t",
    "_pi": "POINTER(c_int32)",
    "_pi32": "POINTER(c_int32)",
    "_pu": "POINTER(c_uint32)",
    "_pu32": "POINTER(c_uint32)",
    "_u_out": "POINTER(c_uint32)",
    "_pu8": "POINTER(c_uint8)",
    "_pf": "POINTER(c_float)",
    "_pw": "POINTER(c_wchar_p)",
    "_pwp": "POINTER(c_wchar_p)",
    "_p64": "POINTER(c_int64)",
    "i32": "c_int32",
    "u32": "c_uint32",
    "f32": "c_float",
    "vp": "c_void_p",
    "u8p": "POINTER(c_uint8)",
    "pi": "POINTER(c_int32)",
    "_c.c_int": "c_int",
    "_c.c_int32": "c_int32",
    "_c.c_int64": "c_int64",
    "_c.c_uint": "c_uint",
    "_c.c_uint32": "c_uint32",
    "_c.c_uint64": "c_uint64",
    "_c.c_uint8": "c_uint8",
    "_c.c_float": "c_float",
    "_c.c_double": "c_double",
    "_c.c_void_p": "c_void_p",
    "_c.c_wchar_p": "c_wchar_p",
    "_c.c_char_p": "c_char_p",
    "_c.c_ssize_t": "c_ssize_t",
    "_c.POINTER(_RECT)": "POINTER(RECT)",
    "_c.POINTER(_f)": "POINTER(c_float)",
    "_c.POINTER(_i)": "POINTER(c_int32)",
    "_c.POINTER(_u)": "POINTER(c_uint32)",
    "_c.POINTER(_pf)": "POINTER(POINTER(c_float))",
    "_c.POINTER(_pu32)": "POINTER(POINTER(c_uint32))",
    "_c.POINTER(_c.c_uint8)": "POINTER(c_uint8)",
    "_c.POINTER(_c.c_int32)": "POINTER(c_int32)",
    "_c.POINTER(_c.c_uint32)": "POINTER(c_uint32)",
    "_c.POINTER(_c.c_float)": "POINTER(c_float)",
    "_c.POINTER(i32)": "POINTER(c_int32)",
    "_c.POINTER(u32)": "POINTER(c_uint32)",
    "_c.POINTER(f32)": "POINTER(c_float)",
    "None": "None (void)",
}


def resolve_ctype(expr_str: str) -> str:
    s = expr_str.strip()
    if s in CTYPE_MAP:
        return CTYPE_MAP[s]
    m = re.match(r"^_c\.POINTER\((.+)\)$", s)
    if m:
        return f"POINTER({resolve_ctype(m.group(1))})"
    return s.replace("_c.", "")


def find_module_file(mod_id: str) -> Path:
    matches = sorted(ASSETS_DIR.glob(f"{mod_id}_*.py"))
    if not matches:
        raise FileNotFoundError(f"Missing attached module {mod_id}")
    return matches[0]


# Semantic parameter dictionary (Italian) covering every parameter name across PyBitEngine
PARAM_DESCRIPTIONS: dict[str, str] = {
    "id": "Numero intero univoco (`int32`, es. 1, 2, 100) che scegli tu per identificare questo oggetto nella sua scena.",
    "id1": "Numero ID (`int32`) dell'oggetto di partenza su cui applicare l'operazione.",
    "id2": "Numero ID (`int32`) dell'oggetto bersaglio (es. destinazione o oggetto seguito).",
    "ids": "Lista Python o buffer di numeri ID (`int32`) degli elementi da aggiornare tutti insieme nel batch.",
    "first_id": "Primo ID numerico di un blocco consecutivo (gli elementi avranno ID `first_id`, `first_id+1`, ..., `first_id+count-1`).",
    "first": "Valore iniziale della sequenza generata.",
    "count": "Quanti elementi creare, aggiornare o generare.",
    "step": "Incremento aggiunto tra un elemento consecutivo e il successivo.",
    "dx": "Handle del renderer DirectX 12 (la variabile `dx` restituita da `FDx12Init(win, ...)` che rappresenta la scheda video attiva sulla tua finestra).",
    "window": "Handle finestra Windows (`HWND`, cioè la variabile `win` restituita da `FWindow(...)`); `None` usa la finestra principale dove consentito.",
    "hwnd": "Handle finestra Windows (`HWND`): il codice identificativo numerico restituito da `FWindow` / `Window`.",
    "parent": "Handle `HWND` di una finestra genitore (se vuoi una sotto-finestra), oppure `None` per una normale finestra indipendente.",
    "new_parent": "Nuovo handle `HWND` della finestra genitore, oppure `None` per renderla indipendente.",
    "title": "Testo mostrato nella barra del titolo in alto alla finestra.",
    "new_title": "Nuovo testo da mostrare nella barra del titolo della finestra.",
    "flags": "Stile della finestra (combinabile con l'operatore `|`): usa un preset pronto come `PBE_WINDOWED`, `PBE_BORDERLESS`, `PBE_GAME_FULLSCREEN` o `PBE_OVERLAY` (internamente è una bitmask Win32 a 64 bit).",
    "new_flags": "Nuovo stile/preset finestra (`PBE_WINDOWED`, `PBE_GAME_FULLSCREEN`, ecc.) da applicare subito alla finestra aperta.",
    "rects": "Lista di rettangoli `(left, top, right, bottom)` in pixel interni (area client) da ritagliare come 'buchi' trasparenti verso il desktop; lista vuota `[]` richiude la finestra.",
    "x": "Coordinata orizzontale X in pixel (o unità mondo in spazio WORLD).",
    "y": "Coordinata verticale Y in pixel (o unità mondo in spazio WORLD).",
    "new_x": "Nuova coordinata schermo X in pixel della finestra.",
    "new_y": "Nuova coordinata schermo Y in pixel della finestra.",
    "w": "Larghezza in pixel; per Sprite/GIF -1.0 (SPRITE_AUTO_SIZE) usa la larghezza originale della texture.",
    "h": "Altezza in pixel; per Sprite/GIF -1.0 (SPRITE_AUTO_SIZE) usa l'altezza originale della texture.",
    "new_w": "Nuova larghezza in pixel della finestra.",
    "new_h": "Nuova altezza in pixel della finestra.",
    "r": "Canale rosso del colore RGBA (float normalizzato tra 0.0 e 1.0).",
    "g": "Canale verde del colore RGBA (float normalizzato tra 0.0 e 1.0).",
    "b": "Canale blu del colore RGBA (float normalizzato tra 0.0 e 1.0).",
    "a": "Canale alpha / opacità RGBA (0.0 trasparente, 1.0 opaco).",
    "alpha": "Opacità complessiva dell'oggetto (float tra 0.0 trasparente e 1.0 completamente opaco).",
    "alphas": "Singolo valore o sequenza di valori alpha float32 (riciclati ciclicamente se più corti degli ID).",
    "color": "Colore RGB (3 float) o RGBA (4 float) tra 0.0 e 1.0; nei collider opzionale per disegnare l'hitbox di debug (None = disattivato).",
    "colors": "Uno o più colori RGB/RGBA (o buffer float32 RGBA contiguo); se più corto degli ID viene riutilizzato ciclicamente.",
    "radius": "Raggio in pixel (degli angoli arrotondati, della luce puntiforme/spot o dell'orbita).",
    "radii": "Sequenza o buffer float32 dei raggi per ogni elemento del batch.",
    "thickness": "Spessore del bordo in pixel (0.0 disattiva il bordo).",
    "thicknesses": "Singolo valore o sequenza float32 di spessori bordo in pixel.",
    "filled": "Se 1/True riempie l'interno del rettangolo; se 0/False disegna solo il contorno (cavo).",
    "fills": "Singolo valore o sequenza int32 (1 pieno, 0 solo contorno) per il batch bordi.",
    "height": "Altezza dell'estrusione 2.5D in pixel (0.0 disattiva l'estrusione).",
    "lean_x": "Inclinazione orizzontale della proiezione 2.5D (0.0 = estrusione verticale dritta).",
    "shade_front": "Fattore di ombreggiatura della faccia frontale estrusa (0.0–1.0).",
    "shade_side": "Fattore di ombreggiatura delle facce laterali estruse (0.0–1.0).",
    "bevel": "Intensità dello smusso/highlights sui bordi dell'estrusione 2.5D (0.0–1.0).",
    "extrudes": "Altezza scalare oppure sequenza di tuple (height[, lean_x, shade_front, shade_side, bevel]) o buffer float32 a gruppi di 5.",
    "z": "Ordine di profondità intero Z-order: valori più bassi vengono disegnati dietro, valori più alti davanti.",
    "zs": "Singolo intero Z o sequenza int32 di profondità (riciclata ciclicamente se più corta degli ID).",
    "degrees": "Angolo di rotazione in gradi in senso orario attorno al centro geometrico (o sequenza nel batch).",
    "angle_deg": "Angolo di direzione in gradi (0° = destra, 90° = giù).",
    "inner_deg": "Semi-angolo interno del cono della Spot Light in gradi (luce a piena intensità).",
    "outer_deg": "Semi-angolo esterno del cono della Spot Light in gradi (oltre il quale la luce si attenua a zero).",
    "sx": "Fattore di scala orizzontale (1.0 = dimensione invariata).",
    "sy": "Fattore di scala verticale (1.0 = dimensione invariata).",
    "scale": "Fattore di scala moltiplicativo (float).",
    "sxy": "Coppia (sx, sy) o sequenza piatta di fattori di scala X/Y float32.",
    "scales": "Singolo valore o sequenza float32 di fattori di scala.",
    "mask": "Bitmask dei campi o assi da modificare (es. PBE_DATA_POSITION | PBE_DATA_COLOR, RECT_MOVE_X | RECT_MOVE_Y, LINE_SIZE_W).",
    "speed": "Velocità in pixel/secondo (oppure radianti/secondo per WorldOrbit, moltiplicatore per GIF, unità alpha/secondo per fade).",
    "speeds": "Singola velocità o sequenza float32 di velocità (in WorldOrbit: radianti/secondo; riciclata ciclicamente se più corta degli ID).",
    "max_alpha": "Valore alpha di destinazione (0.0–1.0) verso cui animare gradualmente la trasparenza.",
    "max_alpha_speed": "Coppia (max_alpha, speed) o sequenza piatta di coppie float32 per animazioni di trasparenza batch.",
    "interval": "Intervallo in secondi tra un cambio colore e il successivo nella sequenza ciclica.",
    "intervals": "Singolo intervallo o sequenza float32 in secondi per il cambio colore batch.",
    "stagger": "Se True o PBE_BATCH_STAGGER, ogni elemento del batch parte sfalsato da un indice diverso della palette colori.",
    "flags_or_stagger": "Flag batch opzionale (0 oppure PBE_BATCH_STAGGER).",
    "swsh": "Coppia (dw, dh) o sequenza di velocità di ridimensionamento in pixel/secondo.",
    "xy": "Coppie di coordinate (x, y) come lista di tuple o buffer float32 piatto [x0, y0, x1, y1, ...].",
    "wh": "Coppie (w, h) di larghezza/altezza come tuple o buffer float32 piatto (riciclate se più corte degli ID).",
    "xs": "Buffer/sequenza float32 separata delle coordinate X (layout SoA ad alte prestazioni).",
    "ys": "Buffer/sequenza float32 separata delle coordinate Y (layout SoA ad alte prestazioni).",
    "x_arr": "Puntatore POINTER(c_float) all'array contiguo delle coordinate X (layout SoA).",
    "y_arr": "Puntatore POINTER(c_float) all'array contiguo delle coordinate Y (layout SoA).",
    "palette": "Sequenza o buffer RGBA float32 di colori (o uint32 RGBA8) usati come palette indicizzata.",
    "data": "Buffer contiguo di record dati (es. da FPackRectData/NewRectData) o sequenza di record.",
    "records": "Sequenza di record o buffer float32 contiguo con i campi richiesti dal batch.",
    "text": "Testo stringa UTF-16 da visualizzare (supporta multiriga '\\n' e Unicode).",
    "texts": "Stringa singola o sequenza di stringhe per il batch di testi.",
    "font": "Nome del font di sistema Windows (es. 'Segoe UI', 'Consolas', 'Arial').",
    "fonts": "Nome font singolo o sequenza di nomi font per il batch di testi.",
    "size": "Dimensione del font in pixel.",
    "sizes": "Singola dimensione font o sequenza float32 per il batch di testi.",
    "prefix": "Stringa di formato del contatore contenente esattamente un segnaposto '{}' per il valore int64 (es. 'Punteggio: {}').",
    "prefixes": "Stringa di formato singola o sequenza (ciascuna con esattamente un segnaposto '{}') per i contatori batch.",
    "format": "Stringa di formato UTF-16 contenente esattamente un segnaposto '{}' (in TextCounter), oppure formato GPU Rect (PBE_RECT_GPU_*).",
    "value": "Valore numerico intero (o enum PBE_MATERIAL_* / PBE_SPACE_*) da impostare.",
    "values": "Valore singolo o sequenza di valori da applicare agli elementi del batch.",
    "delta": "Incremento (positivo o negativo) da sommare al valore corrente del contatore nativo.",
    "deltas": "Incremento singolo o sequenza int64 di delta per i contatori batch.",
    "path": "Percorso del file su disco (PNG, JPEG, GIF, WAV o MP3).",
    "paths": "Percorso singolo o sequenza di percorsi file per il batch.",
    "tex_id": "ID intero della texture caricata con FSpriteLoad / FSpriteLoadMemory / FSpriteLoadRGBA.",
    "tex_ids": "ID texture singolo o sequenza int32 di ID texture per il batch.",
    "normal_map_id": "ID della normal map caricata con FSpriteNormalMapLoad* (0 o negativo rimuove la normal map).",
    "normal_map_ids": "Sequenza o buffer int32 di ID normal map per il batch.",
    "asset_id": "ID intero dell'asset GIF restituito da FMediaGifLoad / MediaGifLoad.",
    "asset_ids": "ID asset GIF singolo o sequenza int32 per la creazione batch di Sprite animati.",
    "sprite_id": "ID int32 dello Sprite animato (condiviso con la scena Sprite).",
    "sprite_ids": "Sequenza o buffer int32 degli ID Sprite GIF su cui operare.",
    "frame_index": "Indice 0-based del fotogramma GIF da selezionare manualmente.",
    "loop_limit": "Numero massimo di cicli GIF (0 = loop infinito).",
    "loop_limits": "Singolo valore o sequenza uint32 di limiti di ripetizione (0 = infinito).",
    "track_id": "ID intero della traccia audio restituito da FAudioLoadWav / FAudioLoadMp3.",
    "loop": "Se True (o 1 in MAX) ripete la traccia audio all'infinito; se False (0) la riproduce una sola volta.",
    "volume": "Volume di riproduzione tra 0.0 (muto) e 1.0 (volume massimo).",
    "pan": "Bilanciamento stereo tra -1.0 (tutto a sinistra), 0.0 (centro) e 1.0 (tutto a destra).",
    "u0": "Coordinata UV normalizzata sinistra (0.0–1.0) sulla texture.",
    "v0": "Coordinata UV normalizzata superiore (0.0–1.0) sulla texture.",
    "u1": "Coordinata UV normalizzata destra (0.0–1.0) sulla texture.",
    "v1": "Coordinata UV normalizzata inferiore (0.0–1.0) sulla texture.",
    "uvs": "Tupla (u0, v0, u1, v1) o sequenza piatta di rettangoli UV float32.",
    "crops": "Tupla (x, y, w, h) in pixel della texture o sequenza piatta di aree di ritaglio.",
    "pixels": "Buffer di byte RGBA8 grezzi (4 byte per pixel: R, G, B, A).",
    "stride": "Numero di byte per riga nel buffer RGBA (0 = larghezza * 4 contiguo).",
    "width": "Larghezza in pixel (o spessore stroke in pixel per le Line).",
    "widths": "Singolo spessore o sequenza float32 di spessori stroke per le Line.",
    "points": "Sequenza di punti (x, y): 2 punti = segmento, 3 = Bézier quadratica, 4 = Bézier cubica, >4 = polilinea.",
    "commands": "Sequenza di comandi path SVG-like: ('M', x, y), ('L', x, y), ('Q', cx, cy, x, y), ('C', c1x, c1y, c2x, c2y, x, y), ('Z',).",
    "path_or_commands": "Sequenza di comandi path ('M'/'L'/'Q'/'C'/'Z') o punti con cui sostituire il percorso della linea.",
    "closed": "Se True chiude automaticamente il percorso collegando l'ultimo punto al primo.",
    "cap": "Stile delle estremità della linea: PBE_LINE_CAP_BUTT (0), PBE_LINE_CAP_ROUND (1), PBE_LINE_CAP_SQUARE (2).",
    "caps": "Singolo stile cap o sequenza uint32 per il batch linee.",
    "join": "Stile delle giunzioni tra segmenti: PBE_LINE_JOIN_MITER (0), PBE_LINE_JOIN_ROUND (1), PBE_LINE_JOIN_BEVEL (2).",
    "joins": "Singolo stile join o sequenza uint32 per il batch linee.",
    "miter_limit": "Limite massimo del rapporto miter prima del fallback a bevel (predefinito 4.0).",
    "miter_limits": "Singolo valore o sequenza float32 di miter_limit.",
    "tolerance": "Tolleranza adattiva di appiattimento curve Bézier in pixel schermo (predefinita PBE_LINE_DEFAULT_TOLERANCE = 0.25).",
    "pattern": "Sequenza di lunghezze alternate pieno/vuoto in pixel per il tratteggio (es. [12.0, 6.0]).",
    "offset": "Sfasamento iniziale in pixel lungo il percorso del pattern di tratteggio (o offset scalare in PackAffine).",
    "stops": "Fermate del gradiente: in FLineGradient sequenza di 2-tuple (offset, (r, g, b[, a])) con offset in 0.0..1.0; in FPackGradient colori (r, g, b[, a]).",
    "callback": "Funzione Python invocata dal motore nativo al verificarsi dell'evento o della collisione (in NORMAL per *Collider prende 0 argomenti).",
    "collider_id": "ID int32 dell'oggetto bersaglio (hitbox): se lasci color=None viene nascosto automaticamente come hitbox invisibile (passa color=(r,g,b,a) per mantenerlo visibile); ogni 1° ID sorgente ha 1 solo slot collider attivo.",
    "collider_ids": "Sequenza int32 degli ID bersaglio accoppiati elemento per elemento a ids (nascosti come hitbox se color=None).",
    "event": "Codice tipo evento (es. EVENT_PRESS, EVENT_RELEASE, MOUSE_CLICKED, WINDOW_RESIZE).",
    "key": "Codice tasto virtuale Windows (costanti KEY_*, es. KEY_ESCAPE, KEY_SPACE, KEY_W).",
    "button": "Pulsante mouse (MOUSE_LEFT, MOUSE_RIGHT, MOUSE_MIDDLE, MOUSE_X1, MOUSE_X2 o MOUSE_NONE per movimento).",
    "target": "Finestra HWND o ID Rect a cui limitare l'evento mouse (None = finestra principale).",
    "targets": "Sequenza di ID bersaglio o coppie (tipo, id) per il batch.",
    "object_type": "Tipo di widget nella scena World/Event: 0=Rect, 1=Text, 2=Sprite/GIF, 3=Line (PBE_WORLD_* / PBE_WIDGET_*).",
    "object_id": "ID int32 dell'oggetto nella scena indicata da object_type.",
    "target_type": "Tipo dell'oggetto bersaglio (PBE_WORLD_RECT, PBE_WORLD_TEXT, PBE_WORLD_SPRITE, PBE_WORLD_LINE).",
    "target_id": "ID int32 dell'oggetto bersaglio da agganciare o seguire.",
    "target_ids": "Sequenza int32 degli ID bersaglio nel batch.",
    "objects": "Sequenza di coppie (object_type, object_id) per le API batch di PBE_WORLD.",
    "kind": "Tipo di oggetto/widget (PBE_WORLD_RECT=0, PBE_WORLD_TEXT=1, PBE_WORLD_SPRITE=2, PBE_WORLD_LINE=3).",
    "kind_a": "Tipo del primo oggetto (PBE_WORLD_RECT / TEXT / SPRITE / LINE).",
    "id_a": "ID int32 del primo oggetto.",
    "kind_b": "Tipo del secondo oggetto (PBE_WORLD_RECT / TEXT / SPRITE / LINE).",
    "id_b": "ID int32 del secondo oggetto.",
    "threshold": "Soglia alpha (0–255) usata per considerare opaco un pixel di Sprite/GIF o glifo Text (default 128).",
    "alpha_threshold": "Soglia alpha (0–255) per estrarre i contorni d'ombra dalla texture dello Sprite.",
    "chain_id": "ID int32 univoco della catena di inseguimento in PBE_WORLD.",
    "chain_ids": "Sequenza int32 degli ID delle catene da rimuovere.",
    "head_id": "ID int32 dell'oggetto testa che guida l'intera catena.",
    "segment_id": "ID int32 del segmento esistente da accodare alla catena.",
    "segment_ids": "Sequenza int32 degli ID dei segmenti esistenti che formano la coda.",
    "spacing": "Distanza fissa in pixel mantenuta tra un segmento e il successivo lungo la catena.",
    "phase": "Angolo iniziale dell'orbita in RADIANTI (es. 0.0, 1.57 = 90°, 3.14159 = 180°; default 0.0).",
    "phases": "Sequenza float32 degli angoli iniziali di fase in RADIANTI (None = tutti 0.0).",
    "enabled": "1 / True per attivare la funzionalità, 0 / False per disattivarla.",
    "intensity": "Intensità/moltiplicatore dell'effetto o della sorgente luminosa.",
    "falloff": "Esponente di attenuazione della luce con la distanza (valori più alti = bordo più netto; default 2.0).",
    "ambient_r": "Componente rossa della luce ambientale globale (0.0–1.0).",
    "ambient_g": "Componente verde della luce ambientale globale (0.0–1.0).",
    "ambient_b": "Componente blu della luce ambientale globale (0.0–1.0).",
    "ambient_intensity": "Intensità complessiva della luce ambientale (0.0 = buio totale, 1.0 = illuminazione piena).",
    "softness": "Morbidezza della vignettatura o sfocatura della penombra delle ombre 2D in pixel ([0.0, 64.0], 0 = ombre nette a 1 tap).",
    "soft_knee": "Transizione morbida attorno alla soglia del bloom nell'intervallo [0.0, 1.0] (default 0.5).",
    "roundness": "Rotondità della vignettatura (0.0 quadrata, 1.0 circolare).",
    "blur": "Raggio di sfocatura del riflesso planare in pixel (>= 0.0).",
    "opacity": "Opacità del riflesso planare nell'intervallo [0.0, 1.0].",
    "fade": "Distanza di dissolvenza progressiva del riflesso in pixel (>= 0.0).",
    "fade_distance": "Distanza di dissolvenza progressiva del riflesso in pixel (>= 0.0).",
    "plane_y": "Coordinata Y del piano orizzontale di riflessione.",
    "tint_r": "Componente rossa della tinta applicata al riflesso (0.0–1.0).",
    "tint_g": "Componente verde della tinta applicata al riflesso (0.0–1.0).",
    "tint_b": "Componente blu della tinta applicata al riflesso (0.0–1.0).",
    "x0": "Coordinata X iniziale (griglia, linea, intervallo casuale o primo estremo del pannello).",
    "y0": "Coordinata Y iniziale (griglia, linea, intervallo casuale o primo estremo del pannello).",
    "x1": "Coordinata X finale (linea, intervallo casuale o secondo estremo del pannello).",
    "y1": "Coordinata Y finale (linea, intervallo casuale o secondo estremo del pannello).",
    "depth": "Profondità/estensione in pixel del pannello riflettente lungo la sua normale.",
    "side": "Lato del pannello verso cui proiettare il riflesso (+1.0 o -1.0).",
    "p0": "Primo estremo locale normalizzato o coordinata (x0, y0) del pannello riflettente.",
    "p1": "Secondo estremo locale normalizzato o coordinata (x1, y1) del pannello riflettente.",
    "offset_x": "Offset orizzontale in pixel rispetto al bersaglio agganciato.",
    "offset_y": "Offset verticale in pixel rispetto al bersaglio agganciato.",
    "offsets": "Coppie (offset_x, offset_y) per l'aggancio batch delle luci (None = zero offset).",
    "fps": "Limite target di fotogrammi al secondo (0 = nessun limite software).",
    "frames": "Numero massimo di frame in coda GPU (latenza swapchain, tipicamente 1–3).",
    "stage": "Costante PBE_PROFILE_* che identifica la fase nativa del frame di cui leggere il tempo in nanosecondi.",
    "cols": "Numero di colonne della griglia generata.",
    "tile_w": "Larghezza in pixel di ciascuna cella della griglia procedurale.",
    "tile_h": "Altezza in pixel di ciascuna cella della griglia procedurale.",
    "ox": "Spostamento orizzontale (scroll) in pixel della griglia procedurale.",
    "oy": "Spostamento verticale (scroll) in pixel della griglia procedurale.",
    "zoom": "Fattore di zoom della camera 2D (1.0 = scala nativa, >1.0 ingrandisce, <1.0 allontana).",
    "rotation": "Angolo di rotazione della camera 2D in gradi.",
    "dx_px": "Spostamento relativo orizzontale della camera in pixel mondo.",
    "dy_px": "Spostamento relativo verticale della camera in pixel mondo.",
    "world_x": "Coordinata mondo X verso cui puntare o convertire.",
    "world_y": "Coordinata mondo Y verso cui puntare o convertire.",
    "screen_x": "Coordinata schermo client X da convertire in coordinate mondo.",
    "screen_y": "Coordinata schermo client Y da convertire in coordinate mondo.",
    "min_x": "Limite minimo X entro cui vincolare la camera 2D.",
    "min_y": "Limite minimo Y entro cui vincolare la camera 2D.",
    "max_x": "Limite massimo X entro cui vincolare la camera 2D.",
    "max_y": "Limite massimo Y entro cui vincolare la camera 2D.",
    "smooth": "Fattore di smorzamento/inseguimento morbido della camera (0.0 = istantaneo).",
    "amplitude": "Ampiezza massima dello shake camera in pixel.",
    "duration": "Durata dello shake camera in secondi.",
    "frequency": "Frequenza di oscillazione dello shake in Hz (default 24.0).",
    "z_min": "Valore Z minimo (incluso) della banda di parallasse.",
    "z_max": "Valore Z massimo (incluso) della banda di parallasse.",
    "fx": "Fattore di parallasse orizzontale (0.0 = fisso, 0.5 = sfondo lento, 1.0 = normale).",
    "fy": "Fattore di parallasse verticale (None = usa lo stesso valore di fx).",
    "knee": "Transizione morbida (soft knee) attorno alla soglia del bloom (0.0–1.0).",
    "mode": "Modalità di tone mapping GPU (PBE_TONEMAP_NONE, PBE_TONEMAP_REINHARD, PBE_TONEMAP_ACES).",
    "exposure": "Esposizione HDR applicata prima del tone mapping (default 1.0).",
    "event_id": "ID uint64 dell'evento restituito dalle funzioni FNew*Event / Event*Add.",
    "rect_id": "ID int32 del rettangolo monitorato rispetto ai bordi della finestra.",
    "seed": "Seme uint32 per il generatore pseudocasuale deterministico (0 = seme automatico/predefinito).",
    "lo": "Valore minimo (scalare o tupla RGBA) dell'intervallo casuale.",
    "hi": "Valore massimo (scalare o tupla RGBA) dell'intervallo casuale.",
    "start": "Valore iniziale della sequenza o angolo di partenza in giri (0.0–1.0).",
    "stop": "Valore finale incluso della sequenza lineare.",
    "span": "Ampiezza dell'arco in giri completi (1.0 = cerchio intero 360°).",
    "cx": "Coordinata X del centro del cerchio o dell'ellisse.",
    "cy": "Coordinata Y del centro del cerchio o dell'ellisse.",
    "rx": "Raggio orizzontale in pixel.",
    "ry": "Raggio verticale in pixel (None = uguale a rx per un cerchio perfetto).",
    "sat": "Saturazione HSV dei colori arcobaleno (0.0 grigio – 1.0 pieno).",
    "val": "Luminosità/valore HSV dei colori arcobaleno (0.0 nero – 1.0 pieno).",
    "hue0": "Tinta HSV iniziale in giri (0.0 = rosso, 0.33 = verde, 0.66 = blu).",
    "hue_span": "Ampiezza dello spettro di tinte in giri (1.0 = arcobaleno completo).",
    "src": "Buffer ctypes sorgente contenente il pattern da ripetere ciclicamente.",
    "group": "Numero di elementi che compongono ciascun gruppo logico da ripetere (es. 4 per RGBA, 2 per XY).",
    "base_x": "Buffer o sequenza float32 delle coordinate X di base.",
    "base_y": "Buffer o sequenza float32 delle coordinate Y di base.",
    "dx_step": "Passo orizzontale tra colonne consecutive della griglia.",
    "dy_step": "Passo verticale tra righe consecutive della griglia.",
    "out": "Buffer ctypes di destinazione già allocato (es. con NewIds / NewFloats / NewXY / NewColors).",
    "out_x": "Buffer ctypes float32 di destinazione per le coordinate X.",
    "out_y": "Buffer ctypes float32 di destinazione per le coordinate Y.",
    "out_w": "Puntatore POINTER(c_uint32) che riceve la larghezza in pixel.",
    "out_h": "Puntatore POINTER(c_uint32) che riceve l'altezza in pixel.",
    "out_xy": "Puntatore POINTER(c_float) al buffer di uscita per le coordinate convertite.",
    "out_mask": "Puntatore POINTER(c_uint8) che riceve 1/0 per ogni elemento applicato o colpito.",
    "out_flags": "Puntatore POINTER(c_int32) che riceve la bitmask dei bordi per ciascun elemento.",
    "n_values": "Numero di elementi/gruppi presenti nel buffer precedente (usato per il riciclo modulo i % n).",
    "cb_ptr": "Puntatore c_void_p a una callback C nativa (es. cast di CFUNCTYPE/WINFUNCTYPE; mantenere il riferimento vivo in Python).",
    "debug": "1 per disegnare il contorno di debug della hitbox, 0 per disattivarlo.",
    "rect_count": "Numero di strutture RECT nell'array passato alla DLL.",
    "n_rects": "Numero di strutture RECT nell'array nativo.",
    "buf": "Puntatore al buffer di byte grezzi in memoria.",
    "nbytes": "Dimensione in byte del buffer passato.",
    "vertex_count": "Numero di vertici del poligono.",
    "vertices": "Buffer float32 piatto [x0, y0, x1, y1, ...] dei vertici del poligono.",
    "cmds": "Buffer uint8 dei codici comando path (PBE_LINE_SEG_*).",
    "n_cmds": "Numero di comandi nel buffer cmds.",
    "n_pts": "Numero di punti (coppie XY) nel buffer punti.",
    "n_stops": "Numero di fermate nel gradiente.",
    "ts": "Buffer float32 delle posizioni normalizzate t (0.0–1.0) delle fermate gradiente.",
    "n_pat": "Numero di segmenti nel pattern di tratteggio.",
    "out_cap": "Puntatore POINTER(c_uint32) che riceve lo stile cap corrente.",
    "out_join": "Puntatore POINTER(c_uint32) che riceve lo stile join corrente.",
    "out_miter": "Puntatore POINTER(c_float) che riceve il miter_limit corrente.",
    "out_bounds": "Puntatore POINTER(c_float) a un array di 4 float che riceve [x, y, w, h].",
    "out_x_ptr": "Puntatore POINTER(c_float) che riceve la X del bounding box.",
    "out_y_ptr": "Puntatore POINTER(c_float) che riceve la Y del bounding box.",
    "out_w_ptr": "Puntatore POINTER(c_float) che riceve la larghezza del bounding box.",
    "out_h_ptr": "Puntatore POINTER(c_float) che riceve l'altezza del bounding box.",
    "rgba8_colors": "Buffer uint32 di colori RGBA8 impacchettati (R nel byte meno significativo).",
    "src_bytes": "Dimensione in byte di un singolo gruppo elemento sorgente.",
    "n_src": "Numero di gruppi presenti nel buffer sorgente.",
    "n_colors": "Numero di colori RGBA nel buffer colori.",
    "n_wh": "Numero di coppie (w, h) nel buffer dimensioni.",
    "n_xy": "Numero di coppie (x, y) nel buffer posizioni.",
    "n_tex": "Numero di ID texture o percorsi nel buffer.",
    "n_targets": "Numero di ID bersaglio nel buffer.",
    "n_speeds": "Numero di velocità nel buffer.",
    "n_intervals": "Numero di intervalli nel buffer.",
    "n_radii": "Numero di raggi nel buffer.",
    "n_thick": "Numero di spessori nel buffer.",
    "n_fills": "Numero di flag riempimento nel buffer.",
    "n_extrudes": "Numero di record estrusione (5 float ciascuno) nel buffer.",
    "n_caps": "Numero di stili cap nel buffer.",
    "n_joins": "Numero di stili join nel buffer.",
    "n_miters": "Numero di miter_limit nel buffer.",
    "n_assets": "Numero di ID asset GIF nel buffer.",
    "n_loops": "Numero di valori loop_limit nel buffer.",
    "n_texts": "Numero di stringhe nel buffer.",
    "n_fonts": "Numero di nomi font nel buffer.",
    "n_sizes": "Numero di dimensioni font nel buffer.",
    "n_prefixes": "Numero di prefissi nel buffer.",
    "n_deltas": "Numero di incrementi int64 nel buffer.",
    "n_zs": "Numero di valori Z nel buffer.",
    "n_flags": "Numero di flag nel buffer.",
    "n_uvs": "Numero di rettangoli UV nel buffer.",
    "n_crops": "Numero di rettangoli di ritaglio nel buffer.",
    "n_pts_xy": "Numero di punti di test nel buffer.",
    "n_points": "Numero di coppie (x, y) da trasformare.",
    "in_xy": "Puntatore POINTER(c_float) al buffer di ingresso [x0, y0, ...].",
    "out_rgba": "Buffer di destinazione per i pixel RGBA8 dello screenshot.",
    "buf_bytes": "Capacità in byte del buffer di destinazione dello screenshot.",
    "out_ptr_x": "Puntatore POINTER(POINTER(c_float)) che riceve il puntatore upload X.",
    "out_ptr_y": "Puntatore POINTER(POINTER(c_float)) che riceve il puntatore upload Y.",
    "out_ptr_c": "Puntatore POINTER(POINTER(c_uint32)) che riceve il puntatore upload colori RGBA8.",
    "clear_mask": "Bitmask dei flag da azzerare (clear) prima di applicare set_mask.",
    "set_mask": "Bitmask dei flag da impostare (es. SPRITE_FLIP_X | SPRITE_NEAREST).",
    "in_data": "Buffer float32 sorgente da convertire o trasformare.",
    "lo_rgba": "Buffer float32 di 4 valori [r, g, b, a] minimi.",
    "hi_rgba": "Buffer float32 di 4 valori [r, g, b, a] massimi.",
    "target_ptr": "Target nativo: HWND, ID Rect oppure PBE_TARGET_PRIMARY per la finestra principale.",
    "hook_ptr": "Puntatore c_void_p alla funzione C invocata quando un evento viene rimosso.",
    "trusted": "Ottimizzazione avanzata (default `False`): se `True`, salta la validazione Python dei buffer perché garantisci che sono già buffer `ctypes` o `NumPy` contigui e validi.",
    "tint": "Colore tinta RGB o RGBA tra `0.0` e `1.0` applicato al riflesso o al materiale (default `(1.0, 1.0, 1.0)` = nessuna alterazione di colore).",
    "line_id": "Numero intero univoco (`int32`) della linea creata in `PBE_LINE` su cui applicare l'operazione.",
    "z_values": "Un singolo numero intero `z` oppure una lista di livelli di profondità (`int32`) per ogni elemento del batch (valori più alti disegnano sopra).",
    "rgba8": "Buffer `ctypes` di colori `uint32` impacchettati in formato RGBA8 (4 byte per colore, generato con `PackRGBA8` o `NewRGBA8`) per aggiornamenti ultra-veloci.",
    "amount": "Quantità intera (`int64`, positiva per aggiungere o negativa per sottrarre) da sommare al contatore nativo (o lista di quantità nel batch).",
    "rgba": "Sequenza o buffer di byte `uint8` con i pixel grezzi dell'immagine (4 byte per pixel nell'ordine Rosso, Verde, Blu, Alpha tra `0` e `255`).",
    "normal_tex_id": "ID intero della normal map caricata con `FSpriteNormalMapLoad*` (`0` o `-1` rimuove la normal map dallo sprite).",
    "normal_tex_ids": "Un singolo ID normal map oppure una lista di ID normal map (`int32`) da assegnare agli sprite del batch (`0` o `-1` la rimuove).",
    "alpha_speed": "Coppia `(alpha_finale, velocità)` oppure lista di coppie per animare gradualmente la trasparenza degli elementi del batch.",
    "uv": "Tupla `(u0, v0, u1, v1)` tra `0.0` e `1.0` (o lista di tuple) per ritagliare la porzione di texture da mostrare (es. un frame di uno spritesheet).",
    "reflection_id": "Numero intero univoco (`int32`) che identifica il piano o pannello riflettente in `PBE_DX12`.",
    "blocker_id": "ID intero (`int32`) dell'ostacolo d'ombra (`ShadowBlocker`); se `None`, usa automaticamente lo stesso ID della linea.",
    "segments": "Lista di segmenti `((x0, y0), (x1, y1))` o buffer `float32` piatto `[x0, y0, x1, y1, ...]` con le coordinate di inizio e fine di ogni linea.",
    "ambient": "Intensità o colore della luce ambientale di base presente ovunque nella scena (`0.0` = buio totale fuori dalle luci, `1.0` = scena illuminata al massimo).",
    "factor": "Fattore moltiplicativo di scala (`float`): `1.0` mantiene la dimensione attuale, `2.0` la raddoppia, `0.5` la dimezza.",
    "factors": "Un singolo fattore di scala (`float`) oppure una lista di fattori da applicare agli elementi del batch.",
    "light_id": "Numero intero univoco (`int32`) della luce creata con `FDx12PointLight` o `FDx12SpotLight`.",
    "n_coords": "Numero di segmenti (gruppi da 4 float `[x0, y0, x1, y1]`) presenti nel buffer `segments`.",
    "n_widths": "Numero di spessori `float32` presenti nel buffer `widths` (se inferiore a `count`, i valori vengono riciclati ciclicamente).",
}


def param_desc(name: str, module_id: str, fn_name: str, default_val: str | None) -> str:
    # Special contextual overrides
    if name == "dx" and module_id == "PBE_PACK":
        return "Passo orizzontale in pixel tra colonne consecutive della griglia."
    if name == "dy" and module_id == "PBE_PACK":
        return "Passo verticale in pixel tra righe consecutive della griglia."
    if name == "dx" and "Camera" in fn_name:
        return "Contesto/handle nativo del renderer DirectX 12 restituito da FDx12Init."
    if name == "mask" and "Color" in fn_name and "Data" not in fn_name:
        return "Bitmask dei canali colore da aggiornare (es. R=1, G=2, B=4, A=8; 15 = tutti i canali RGBA)."
    if name == "mask" and "Move" in fn_name:
        return "Bitmask degli assi di movimento (es. RECT_MOVE_X | RECT_MOVE_Y)."
    if name == "mask" and ("Size" in fn_name or "Sizing" in fn_name or "Scale" in fn_name):
        return "Bitmask delle dimensioni da modificare (es. RECT_SIZE_W | RECT_SIZE_H)."
    if name == "mask" and "DataBatch" in fn_name:
        return "Bitmask dei gruppi dati da applicare (PBE_DATA_POSITION, PBE_DATA_SIZE, PBE_DATA_COLOR, PBE_DATA_ALL, opzionale PBE_DATA_TRUSTED)."
    if name == "mask" and "RectWindowEvent" in fn_name:
        return "Bitmask evento contatto bordi (RECT_WINDOW_TOUCH o RECT_WINDOW_EXIT combinato con RECT_WINDOW_WITH_INFO o RECT_WINDOW_NO_INFO)."
    if name == "w" and "Line" in fn_name and "Width" not in fn_name:
        return "Nuova larghezza dei bounds della linea in pixel (None lascia invariata X)."
    if name == "h" and "Line" in fn_name:
        return "Nuova altezza dei bounds della linea in pixel (None lascia invariata Y)."
    if name == "value" and "Material" in fn_name:
        return "Modalità materiale: PBE_MATERIAL_LIT (0, illuminato dalle luci 2D) o PBE_MATERIAL_UNLIT (1, colore pieno non illuminato)."
    if name == "values" and "Material" in fn_name:
        return "Singolo materiale o sequenza di PBE_MATERIAL_LIT / PBE_MATERIAL_UNLIT."
    if name == "value" and "Space" in fn_name:
        return "Spazio coordinate: PBE_SPACE_WORLD (0, segue la camera 2D) o PBE_SPACE_HUD (1, ancorato allo schermo)."
    if name == "values" and "Space" in fn_name:
        return "Singolo spazio o sequenza di PBE_SPACE_WORLD / PBE_SPACE_HUD."
    if name == "id" and "Light" in fn_name:
        return "ID int32 univoco della luce nel renderer DX12."
    if name == "id" and "Reflection" in fn_name:
        return "ID int32 univoco della superficie riflettente nel renderer DX12."
    if name == "id" and "ShadowBlocker" in fn_name:
        return "ID int32 univoco dell'occlusore d'ombra nel renderer DX12."
    if name == "radius" and "Bloom" in fn_name:
        return "Raggio di diffusione/blur del bloom nell'intervallo (0.0, 8.0] (default 1.0)."
    if name == "threshold" and "Bloom" in fn_name:
        return "Soglia di luminanza HDR oltre la quale i pixel contribuiscono al bloom (>= 0.0, default 0.85)."
    if name in ("u0", "v0", "u1", "v1") and "Reflection" in fn_name:
        return f"Coordinata locale normalizzata '{name}' del pannello riflettente rispetto al bersaglio (intervallo [-16.0, 16.0])."
    if name == "threshold" and ("ShadowBlocker" in fn_name or "WidgetCollider" in fn_name or "Intersects" in fn_name):
        return "Soglia alpha intera in [1, 255] usata per estrarre i contorni opachi (default 128 in NORMAL)."
    if name == "speed" and "Orbit" in fn_name:
        return "Velocità angolare dell'orbita in RADIANTI/secondo (es. 1.57 ≈ 90°/s, 6.283 = 1 giro/s)."
    if name == "format":
        if "Counter" in fn_name:
            return "Stringa di formato UTF-16 contenente esattamente un segnaposto '{}' (es. 'Punteggio: {}') sostituito automaticamente dal contatore C int64."
        return "Formato dati GPU dei rettangoli (es. PBE_RECT_GPU_RGBA8, PBE_RECT_GPU_XY_RGBA8_SOA o PBE_RECT_GPU_FLOAT4)." + (f" (Default: {default_val})." if default_val is not None else "")
    if name == "n_values":
        return "Numero di elementi o gruppi contenuti nel buffer precedente (riciclo automatico modulo i % n)."
    base = PARAM_DESCRIPTIONS.get(name)
    if base:
        if default_val is not None and "default" not in base.lower() and "predefinit" not in base.lower():
            return f"{base} (Default: {default_val})."
        return base
    # Fallback smart generator for any rare param name
    clean = name.replace("_", " ")
    if name.startswith("n_"):
        return f"Numero di elementi nel buffer '{name[2:]}'."
    if name.startswith("out_"):
        return f"Buffer o puntatore di output per '{name[4:]}'."
    return f"Parametro '{clean}' passato all'operazione {fn_name}." + (f" (Default: {default_val})." if default_val is not None else "")


# Exact C ABI parameter name maps for MAX DLL pointers (so MAX NEVER shows generic arg1/arg2!)
EXACT_MAX_PARAMS: dict[str, list[str]] = {
    # PBE_WINDOW
    "Window": ["parent", "title", "x", "y", "w", "h", "flags"],
    "WindowClose": ["hwnd"],
    "NewWinParent": ["hwnd", "new_parent"],
    "NewWinTitle": ["hwnd", "new_title"],
    "NewWinPos": ["hwnd", "new_x", "new_y"],
    "NewWinSize": ["hwnd", "new_w", "new_h"],
    "NewWinFlags": ["hwnd", "new_flags"],
    "WindowSetTransparentRects": ["hwnd", "rects", "n_rects"],
    "WindowClearTransparentRects": ["hwnd"],
    # PBE_AUDIO
    "AudioInit": [],
    "AudioShutdown": [],
    "AudioLoadMp3": ["path"],
    "AudioLoadWav": ["path"],
    "AudioStart": ["track_id", "loop"],
    "AudioPause": ["track_id"],
    "AudioResume": ["track_id"],
    "AudioStop": ["track_id"],
    "AudioUnload": ["track_id"],
    "AudioSetVolume": ["track_id", "volume"],
    "AudioSetPan": ["track_id", "pan"],
    "AudioPlayOneShot": ["track_id", "volume", "pan"],
    "AudioIsPlaying": ["track_id"],
    # PBE_EVENT
    "NewKeyEvent": ["event", "key", "hwnd", "cb_ptr"],
    "NewMouseEvent": ["event", "target_ptr", "button", "cb_ptr"],
    "NewWindowEvent": ["event", "hwnd", "cb_ptr"],
    "NewRectWindowEvent": ["mask", "rect_id", "cb_ptr"],
    "EventKeyAdd": ["hwnd", "event", "key", "cb_ptr"],
    "EventMouseAdd": ["hwnd", "event", "button", "cb_ptr"],
    "EventMouseMoveAdd": ["hwnd", "cb_ptr"],
    "EventMouseWheelAdd": ["hwnd", "cb_ptr"],
    "EventMouseHWheelAdd": ["hwnd", "cb_ptr"],
    "EventMouseEnterAdd": ["hwnd", "cb_ptr"],
    "EventMouseLeaveAdd": ["hwnd", "cb_ptr"],
    "EventWidgetMouseAdd": ["object_type", "object_id", "event", "button", "cb_ptr"],
    "EventWidgetMouseMoveAdd": ["object_type", "object_id", "cb_ptr"],
    "EventWidgetMouseWheelAdd": ["object_type", "object_id", "cb_ptr"],
    "EventWidgetMouseHWheelAdd": ["object_type", "object_id", "cb_ptr"],
    "EventWidgetMouseEnterAdd": ["object_type", "object_id", "cb_ptr"],
    "EventWidgetMouseLeaveAdd": ["object_type", "object_id", "cb_ptr"],
    "RemoveEvent": ["event_id"],
    "RemoveWindowEvents": ["hwnd"],
    "EventSetReleaseHook": ["hook_ptr"],
    "EventLastError": [],
    # PBE_WORLD
    "WorldOrbit": ["object_type", "object_id", "target_type", "target_id", "radius", "speed", "phase"],
    "WorldOrbitBatch": ["count", "object_type", "ids", "target_type", "target_ids", "radii", "speeds", "phases"],
    "WorldOrbitStop": ["object_type", "object_id"],
    "WorldOrbitStopBatch": ["count", "object_type", "ids"],
    "WorldChainCreate": ["chain_id", "object_type", "head_id", "segment_ids", "count", "spacing"],
    "WorldChainAppend": ["chain_id", "segment_id"],
    "WorldChainAppendBatch": ["chain_id", "segment_ids", "count"],
    "WorldChainRemove": ["chain_id"],
    "WorldChainRemoveBatch": ["count", "chain_ids"],
    "WorldIntersects": ["kind_a", "id_a", "kind_b", "id_b", "threshold"],
    # PBE_PACK
    "PackIdRange": ["out", "count", "first", "step"],
    "PackI64Range": ["out", "count", "first", "step"],
    "PackIdShuffle": ["out", "count", "seed"],
    "PackToInt32": ["out", "in_data", "count"],
    "PackTile": ["out", "count", "src", "n_src", "src_bytes"],
    "PackTileDirect": ["out", "count", "src", "n_src", "src_bytes"],
    "PackLinspace": ["out", "count", "start", "stop"],
    "PackRamp": ["out", "count", "start", "step"],
    "PackRandomF": ["out", "count", "lo", "hi", "seed"],
    "PackAffine": ["out", "count", "scale", "offset"],
    "PackGrid": ["out", "count", "x0", "y0", "dx", "dy", "cols"],
    "PackGridXY": ["out_x", "out_y", "count", "x0", "y0", "dx", "dy", "cols"],
    "PackOffsetXY": ["out_x", "out_y", "base_x", "base_y", "count", "offset_x", "offset_y"],
    "PackLine": ["out", "count", "x0", "y0", "x1", "y1"],
    "PackCircle": ["out", "count", "cx", "cy", "rx", "ry", "start", "span"],
    "PackCircleXY": ["out_x", "out_y", "count", "cx", "cy", "rx", "ry", "start", "span"],
    "PackRandomXY": ["out", "count", "x0", "y0", "x1", "y1", "seed"],
    "PackRainbow": ["out", "count", "hue0", "hue_span", "sat", "val", "alpha"],
    "PackGradient": ["out", "count", "stops", "n_stops"],
    "PackRandomRGBA": ["out", "count", "lo_rgba", "hi_rgba", "seed"],
    "PackRectData": ["out", "count", "xy", "wh", "n_wh", "colors", "n_colors"],
    "PackTextData": ["out", "count", "xy", "sizes", "n_sizes", "colors", "n_colors"],
    "PackSpriteData": ["out", "count", "xy", "wh", "n_wh", "colors", "n_colors"],
    "PackLineData": ["out", "count", "xy", "wh", "n_wh", "colors", "n_colors"],
    # PBE_DX12
    "Dx12Init": ["hwnd", "r", "g", "b", "a"],
    "Dx12Color": ["dx", "r", "g", "b", "a"],
    "Dx12Draw": ["dx"],
    "Dx12PollEvents": ["dx"],
    "Dx12WaitIdle": ["dx"],
    "Dx12SetProfiling": ["dx", "enabled"],
    "Dx12ProfileNs": ["dx", "stage"],
    "Dx12Loop": ["dx"],
    "Dx12Free": ["dx"],
    "Dx12Alive": [],
    "Dx12LastError": [],
    "Dx12SetFps": ["dx", "fps"],
    "Dx12SetVSync": ["dx", "enabled"],
    "Dx12SetMaxFrameLatency": ["dx", "frames"],
    "Dx12SetOpaqueMode": ["dx", "enabled"],
    "Dx12SetRectFormat": ["dx", "format"],
    "Dx12SetRectUniformSize": ["dx", "w", "h"],
    "Dx12RectBytes": ["dx"],
    "Dx12AcquireRectUpload": ["dx", "out_ptr_x", "out_ptr_y", "out_ptr_c"],
    "Dx12PackRectFrameXYC": ["dx", "first_id", "count", "x_arr", "y_arr", "rgba8_colors", "n_colors", "w", "h"],
    "Dx12SetProceduralGrid": ["dx", "count", "cols", "x0", "y0", "tile_w", "tile_h", "rgba8_colors", "n_colors"],
    "Dx12DrawProceduralGrid": ["dx", "ox", "oy"],
    "Dx12SetVignette": ["dx", "enabled", "intensity", "softness", "roundness", "r", "g", "b"],
    "Dx12SetLighting": ["dx", "enabled", "ambient_r", "ambient_g", "ambient_b", "ambient_intensity"],
    "Dx12PointLight": ["dx", "id", "x", "y", "radius", "falloff", "r", "g", "b", "intensity"],
    "Dx12PointLightMove": ["dx", "id", "x", "y"],
    "Dx12PointLightRadius": ["dx", "id", "radius", "falloff"],
    "Dx12PointLightColor": ["dx", "id", "r", "g", "b", "intensity"],
    "Dx12PointLightIntensity": ["dx", "id", "intensity"],
    "Dx12PointLightAttach": ["dx", "id", "kind", "target_id", "offset_x", "offset_y"],
    "Dx12PointLightDetach": ["dx", "id"],
    "Dx12PointLightRemove": ["dx", "id"],
    "Dx12PointLightExists": ["dx", "id"],
    "Dx12PointLightCount": ["dx"],
    "Dx12PointLightBatch": ["dx", "ids", "count", "records"],
    "Dx12PointLightBatchRange": ["dx", "first_id", "count", "records"],
    "Dx12PointLightDataBatch": ["dx", "ids", "count", "mask", "data"],
    "Dx12PointLightDataBatchRange": ["dx", "first_id", "count", "mask", "data"],
    "Dx12PointLightRemoveBatch": ["dx", "ids", "count"],
    "Dx12PointLightAttachBatch": ["dx", "ids", "count", "kind", "target_ids", "offsets"],
    "Dx12SetPlanarReflection": ["dx", "enabled", "plane_y", "opacity", "fade_distance", "blur", "tint_r", "tint_g", "tint_b"],
    "Dx12PlanarReflectionRect": ["dx", "id", "x", "y", "width", "height", "opacity", "fade_distance", "blur", "tint_r", "tint_g", "tint_b"],
    "Dx12PlanarReflectionAttach": ["dx", "id", "kind", "target_id", "opacity", "fade_distance", "blur", "tint_r", "tint_g", "tint_b"],
    "Dx12PlanarReflectionPanel": ["dx", "id", "x0", "y0", "x1", "y1", "depth", "opacity", "fade_distance", "blur", "tint_r", "tint_g", "tint_b"],
    "Dx12PlanarReflectionPanelAttach": ["dx", "id", "kind", "target_id", "u0", "v0", "u1", "v1", "depth", "opacity", "fade_distance", "blur", "tint_r", "tint_g", "tint_b"],
    "Dx12PlanarReflectionRemove": ["dx", "id"],
    "Dx12SetShadows": ["dx", "enabled", "softness"],
    "Dx12ShadowBlocker": ["dx", "id", "x", "y", "w", "h"],
    "Dx12ShadowBlockerAttach": ["dx", "id", "kind", "target_id"],
    "Dx12ShadowBlockerAlphaAttach": ["dx", "id", "target_id", "threshold"],
    "Dx12ShadowBlockerLineAttach": ["dx", "id", "target_id", "threshold"],
    "Dx12ShadowBlockerPolygon": ["dx", "id", "vertex_count", "vertices"],
    "Dx12ShadowBlockerPolygonAttach": ["dx", "id", "kind", "target_id", "vertex_count", "vertices"],
    "Dx12ShadowBlockerRemove": ["dx", "id"],
    "Dx12CameraSet": ["dx", "x", "y", "zoom", "rotation"],
    "Dx12CameraMove": ["dx", "dx_px", "dy_px"],
    "Dx12CameraLookAt": ["dx", "world_x", "world_y"],
    "Dx12CameraZoom": ["dx", "zoom"],
    "Dx12CameraRotation": ["dx", "degrees"],
    "Dx12CameraReset": ["dx"],
    "Dx12CameraGet": ["dx", "out"],
    "Dx12CameraBounds": ["dx", "enabled", "min_x", "min_y", "max_x", "max_y"],
    "Dx12CameraFollow": ["dx", "kind", "target_id", "smooth", "offset_x", "offset_y"],
    "Dx12CameraFollowStop": ["dx"],
    "Dx12CameraShake": ["dx", "amplitude", "duration", "frequency"],
    "Dx12CameraShakeStop": ["dx"],
    "Dx12ScreenToWorld": ["dx", "screen_x", "screen_y", "out_xy"],
    "Dx12WorldToScreen": ["dx", "world_x", "world_y", "out_xy"],
    "Dx12ScreenToWorldBatch": ["dx", "n_points", "in_xy", "out_xy"],
    "Dx12WorldToScreenBatch": ["dx", "n_points", "in_xy", "out_xy"],
    "Dx12SetYSort": ["dx", "enabled"],
    "Dx12CameraParallax": ["dx", "z_min", "z_max", "fx", "fy"],
    "Dx12CameraParallaxRemove": ["dx", "z_min", "z_max"],
    "Dx12CameraParallaxClear": ["dx"],
    "Dx12SpotLight": ["dx", "id", "x", "y", "radius", "falloff", "r", "g", "b", "intensity", "angle_deg", "inner_deg", "outer_deg"],
    "Dx12SpotLightDirection": ["dx", "id", "angle_deg"],
    "Dx12SpotLightCone": ["dx", "id", "inner_deg", "outer_deg"],
    "Dx12SpotLightBatch": ["dx", "ids", "count", "records"],
    "Dx12SpotLightBatchRange": ["dx", "first_id", "count", "records"],
    "Dx12SetBloom": ["dx", "enabled", "threshold", "intensity", "radius", "soft_knee"],
    "Dx12SetToneMapping": ["dx", "mode", "exposure"],
    "Dx12Screenshot": ["dx", "out_rgba", "buf_bytes", "out_w", "out_h"],
    "Dx12ScalingIsNone": ["dx"],
    # PBE_MEDIA core
    "MediaGifLoad": ["path"],
    "MediaGifImageSize": ["asset_id", "out_w", "out_h"],
    "MediaGifSprite": ["sprite_id", "asset_id", "x", "y", "w", "h", "r", "g", "b", "a", "speed", "loop_limit"],
    "MediaGifSpriteBatch": ["sprite_ids", "count", "asset_ids", "n_assets", "xy", "n_xy", "wh", "n_wh", "colors", "n_colors", "speeds", "n_speeds", "loop_limits", "n_loops"],
    "MediaGifPause": ["sprite_id"],
    "MediaGifPauseBatch": ["sprite_ids", "count"],
    "MediaGifResume": ["sprite_id"],
    "MediaGifResumeBatch": ["sprite_ids", "count"],
    "MediaGifStop": ["sprite_id"],
    "MediaGifSetFrame": ["sprite_id", "frame_index"],
    "MediaGifSetSpeed": ["sprite_id", "speed"],
    "MediaGifStopBatch": ["sprite_ids", "count"],
    "MediaGifRemoveSprite": ["sprite_id"],
    "MediaGifRemoveSpriteBatch": ["sprite_ids", "count"],
    "MediaGifExists": ["sprite_id"],
    "MediaGifExistsBatch": ["sprite_ids", "count", "out_mask"],
    "MediaGifUnload": ["asset_id"],
    "MediaGifCrop": ["id", "x", "y", "w", "h"],
    "MediaGifCropBatch": ["ids", "count", "crops", "n_crops"],
    "MediaGifFlags": ["id", "clear_mask", "set_mask"],
    "MediaGifFlagsBatch": ["ids", "count", "clear_mask", "flags", "n_flags"],
    "MediaGifUv": ["id", "u0", "v0", "u1", "v1"],
    "MediaGifUvBatch": ["ids", "count", "uvs", "n_uvs"],
    # PBE_LINE specific
    "Line": ["id", "points", "n_pts", "width", "r", "g", "b", "a", "z"],
    "LinePath": ["id", "cmds", "n_cmds", "points", "n_pts", "closed", "width", "r", "g", "b", "a", "cap", "join", "miter_limit", "tolerance", "z"],
    "LinePolyline": ["id", "points", "n_pts", "closed", "width", "r", "g", "b", "a", "cap", "join", "miter_limit", "tolerance", "z"],
    "LineBatch": ["ids", "count", "segments", "n_coords", "widths", "n_widths", "colors", "n_colors", "zs", "n_zs"],
    "LineBatchRange": ["first_id", "count", "segments", "n_coords", "widths", "n_widths", "colors", "n_colors", "zs", "n_zs"],
    "LineSetPath": ["id", "cmds", "n_cmds", "points", "n_pts", "closed"],
    "LineSetPoints": ["id", "points", "n_pts", "closed"],
    "LineWidth": ["id", "width"],
    "LineWidthBatch": ["ids", "count", "widths", "n_values"],
    "LineStyle": ["id", "cap", "join", "miter_limit"],
    "LineCap": ["id", "cap"],
    "LineJoin": ["id", "join", "miter_limit"],
    "LineStyleBatch": ["ids", "count", "caps", "n_caps", "joins", "n_joins", "miter_limits", "n_miters"],
    "LineGetStyle": ["id", "out_cap", "out_join", "out_miter"],
    "LineSetTolerance": ["id", "tolerance"],
    "LineGradient": ["id", "ts", "colors", "n_stops"],
    "LineGradientClear": ["id"],
    "LineDash": ["id", "pattern", "n_pat", "offset"],
    "LineDashClear": ["id"],
    "LineBounds": ["id", "out_bounds"],
    "LineHitTest": ["id", "x", "y"],
    "LineHitTestBatch": ["ids", "count", "points", "n_pts_xy", "out_mask"],
    "LineIntersectsLine": ["id1", "id2"],
    "LineIntersectsRect": ["id", "x", "y", "w", "h"],
    "LineIntersectsWidget": ["id", "kind", "target_id", "threshold"],
    "LineWidgetCollider": ["id", "kind", "target_id", "threshold", "cb_ptr"],
    "LineWidgetColliderStop": ["id", "kind", "target_id"],
    # PBE_RECT specific
    "Rect": ["id", "x", "y", "w", "h", "r", "g", "b", "a"],
    "RectRounded": ["id", "x", "y", "w", "h", "radius", "r", "g", "b", "a"],
    "RectCornerRadius": ["id", "radius"],
    "RectBorder": ["id", "thickness", "r", "g", "b", "a", "filled"],
    "RectBatch": ["ids", "count", "xy", "wh", "n_wh", "colors", "n_colors"],
    "RectRoundedBatch": ["ids", "count", "xy", "wh", "n_wh", "radii", "n_radii", "colors", "n_colors"],
    "RectBorderBatch": ["ids", "count", "thicknesses", "n_thick", "colors", "n_colors", "fills", "n_fills"],
    "RectBorderRange": ["first_id", "count", "thicknesses", "n_thick", "colors", "n_colors", "fills", "n_fills"],
    "RectBatchRange": ["first_id", "count", "xy", "wh", "n_wh", "colors", "n_colors"],
    "RectBatchRangeXYFast": ["first_id", "count", "x_arr", "y_arr", "w", "h", "colors", "n_colors"],
    "RectDataBatchRangeXYFast": ["first_id", "count", "x_arr", "y_arr", "colors", "n_colors"],
    "RectPaletteBatchRangeXYFast": ["first_id", "count", "x_arr", "y_arr", "palette", "n_colors"],
    "RectBorrowRangeXYC": ["first_id", "count", "x_arr", "y_arr", "rgba8_colors"],
    "RectPaletteIsActive": [],
    # PBE_SPRITE specific
    "SpriteLoad": ["path"],
    "SpriteLoadMemory": ["buf", "nbytes"],
    "SpriteLoadRGBA": ["pixels", "width", "height", "stride"],
    "SpriteNormalMapLoad": ["path"],
    "SpriteNormalMapLoadMemory": ["buf", "nbytes"],
    "SpriteNormalMapLoadRGBA": ["pixels", "width", "height", "stride"],
    "SpriteNormalMap": ["id", "normal_map_id"],
    "SpriteNormalMapBatch": ["ids", "count", "normal_map_ids"],
    "SpriteNormalMapRange": ["first_id", "count", "normal_map_id"],
    "SpriteImageSize": ["tex_id", "out_w", "out_h"],
    "SpriteUnload": ["tex_id"],
    "Sprite": ["id", "x", "y", "path", "w", "h", "r", "g", "b", "a"],
    "SpriteTex": ["id", "x", "y", "tex_id", "w", "h", "r", "g", "b", "a"],
    "SpriteImage": ["id", "path"],
    "SpriteSetTex": ["id", "tex_id"],
    "SpriteFlags": ["id", "clear_mask", "set_mask"],
    "SpriteUv": ["id", "u0", "v0", "u1", "v1"],
    "SpriteUV": ["id", "u0", "v0", "u1", "v1"],
    "SpriteCrop": ["id", "x", "y", "w", "h"],
    "SpriteBatch": ["ids", "count", "xy", "wh", "n_wh", "paths", "n_tex", "colors", "n_colors"],
    "SpriteBatchRange": ["first_id", "count", "xy", "wh", "n_wh", "paths", "n_tex", "colors", "n_colors"],
    "SpriteTexBatch": ["ids", "count", "xy", "wh", "n_wh", "tex_ids", "n_tex", "colors", "n_colors"],
    "SpriteTexBatchRange": ["first_id", "count", "xy", "wh", "n_wh", "tex_ids", "n_tex", "colors", "n_colors"],
    "SpriteBatchRangeXYFast": ["first_id", "count", "x_arr", "y_arr", "w", "h", "tex_id", "colors", "n_colors"],
    "SpriteImageBatch": ["ids", "count", "paths", "n_tex"],
    "SpriteSetTexBatch": ["ids", "count", "tex_ids", "n_tex"],
    "SpriteFlagsBatch": ["ids", "count", "clear_mask", "flags", "n_flags"],
    "SpriteUvBatch": ["ids", "count", "uvs", "n_uvs"],
    "SpriteCropBatch": ["ids", "count", "crops", "n_crops"],
    "SpriteDataBatchRangeXYFast": ["first_id", "count", "x_arr", "y_arr", "colors", "n_colors"],
    "SpriteBorrowRangeXYC": ["first_id", "count", "x_arr", "y_arr", "rgba8_colors"],
    # PBE_TEXT specific
    "Text": ["id", "x", "y", "text", "font", "size", "r", "g", "b", "a"],
    "TextContent": ["id", "text"],
    "TextSize": ["id", "size"],
    "TextScale": ["id", "scale"],
    "TextSizing": ["id", "speed"],
    "TextSizingStop": ["id"],
    "TextCounter": ["id", "prefix", "value"],
    "TextCounterAdd": ["id", "delta"],
    "TextBatch": ["ids", "count", "xy", "texts", "n_texts", "fonts", "n_fonts", "sizes", "n_sizes", "colors", "n_colors"],
    "TextBatchRange": ["first_id", "count", "xy", "texts", "n_texts", "fonts", "n_fonts", "sizes", "n_sizes", "colors", "n_colors"],
    "TextDataBatchRangeXYFast": ["first_id", "count", "x_arr", "y_arr", "colors", "n_colors"],
    "TextContentBatch": ["ids", "count", "texts", "n_texts"],
    "TextSizeBatch": ["ids", "count", "sizes", "n_sizes"],
    "TextScaleBatch": ["ids", "count", "scales", "n_values"],
    "TextSizingBatch": ["ids", "count", "speeds", "n_speeds"],
    "TextSizingStopBatch": ["ids", "count"],
    "TextCounterBatch": ["ids", "count", "prefixes", "n_prefixes", "values", "n_values"],
    "TextCounterAddBatch": ["ids", "count", "deltas", "n_deltas"],
}

# Shared scene suffix -> MAX parameter names (for Rect, Text, Sprite, Line, MediaGif)
SHARED_SCENE_MAX_PARAMS: dict[str, list[str]] = {
    "Remove": ["id"],
    "RemoveBatch": ["ids", "count"],
    "Exists": ["id"],
    "ExistsBatch": ["ids", "count", "out_mask"],
    "Hide": ["id"],
    "Show": ["id"],
    "HideBatch": ["ids", "count"],
    "ShowBatch": ["ids", "count"],
    "HitTest": ["id", "x", "y"],
    "HitTestBatch": ["ids", "count", "points", "n_pts_xy", "out_mask"],
    "Bounds": ["id", "out_x_ptr", "out_y_ptr", "out_w_ptr", "out_h_ptr"],
    "Move": ["id", "mask", "x", "y"],
    "MoveBatch": ["ids", "count", "mask", "xy", "n_xy"],
    "Size": ["id", "mask", "w", "h"],
    "SizeBatch": ["ids", "count", "mask", "wh", "n_wh"],
    "Scale": ["id", "sx", "sy"],
    "ScaleBatch": ["ids", "count", "sxy", "n_values"],
    "Rotation": ["id", "degrees"],
    "RotationBatch": ["ids", "count", "degrees", "n_values"],
    "Z": ["id", "z"],
    "ZBatch": ["ids", "count", "zs", "n_zs"],
    "Color": ["id", "mask", "r", "g", "b", "a"],
    "ColorBatch": ["ids", "count", "mask", "colors", "n_colors"],
    "Transparency": ["id", "alpha"],
    "TransparencyBatch": ["ids", "count", "alphas", "n_values"],
    "TransparencyTo": ["id", "max_alpha", "speed"],
    "TransparencyToBatch": ["ids", "count", "max_alpha_speed", "n_values"],
    "Moving": ["id", "mask", "speed"],
    "MovingBatch": ["ids", "count", "mask", "speeds", "n_speeds"],
    "Stop": ["id", "mask"],
    "StopBatch": ["ids", "count", "mask"],
    "StopMovement": ["id", "mask"],
    "StopMovementBatch": ["ids", "count", "mask"],
    "MovingStop": ["id", "mask"],
    "MovingStopBatch": ["ids", "count", "mask"],
    "GoTo": ["id1", "id2", "mask", "speed"],
    "GoToBatch": ["ids", "count", "targets", "n_targets", "mask", "speeds", "n_speeds"],
    "Follow": ["id1", "id2", "mask", "speed"],
    "FollowBatch": ["ids", "count", "targets", "n_targets", "mask", "speeds", "n_speeds"],
    "PathStop": ["id"],
    "PathStopBatch": ["ids", "count"],
    "RandomMove": ["id", "mask", "speed"],
    "RandomMoveBatch": ["ids", "count", "mask", "speeds", "n_speeds"],
    "Sizing": ["id", "mask", "w", "h"],
    "SizingBatch": ["ids", "count", "mask", "swsh", "n_values"],
    "SizingStop": ["id", "mask"],
    "SizingStopBatch": ["ids", "count", "mask"],
    "Coloring": ["id", "interval", "colors", "n_colors"],
    "ColoringBatch": ["ids", "count", "intervals", "n_intervals", "colors", "n_colors", "stagger"],
    "ColoringStop": ["id"],
    "ColoringStopBatch": ["ids", "count"],
    "DataBatch": ["ids", "count", "mask", "data"],
    "DataBatchRange": ["first_id", "count", "mask", "data"],
    "DataBatchRangeSoA": ["first_id", "count", "mask", "xy", "n_xy", "wh", "n_wh", "colors", "n_colors"],
    "Collider": ["id", "collider_id", "debug", "r", "g", "b", "a", "cb_ptr"],
    "ColliderStatic": ["id", "collider_id", "debug", "r", "g", "b", "a", "cb_ptr"],
    "ColliderStop": ["id", "collider_id"],
    "WindowCollider": ["id", "hwnd", "cb_ptr"],
    "WindowColliderStop": ["id"],
    "WindowEdgeContact": ["id"],
    "WindowOutOfBounds": ["id"],
    "ColliderBatch": ["ids", "collider_ids", "count", "debug", "r", "g", "b", "a", "cb_ptr", "out_mask"],
    "ColliderStaticBatch": ["ids", "collider_ids", "count", "debug", "r", "g", "b", "a", "cb_ptr", "out_mask"],
    "ColliderStopBatch": ["ids", "collider_ids", "count"],
    "WindowColliderBatch": ["ids", "count", "hwnd", "cb_ptr", "out_mask"],
    "WindowColliderStopBatch": ["ids", "count"],
    "WindowEdgeContactBatch": ["ids", "count", "out_flags"],
    "WindowOutOfBoundsBatch": ["ids", "count", "out_flags"],
    "Material": ["id", "value"],
    "MaterialBatch": ["ids", "count", "values", "n_values"],
    "MaterialRange": ["first_id", "count", "values", "n_values"],
    "Space": ["id", "value"],
    "SpaceBatch": ["ids", "count", "values", "n_values"],
    "SpaceRange": ["first_id", "count", "values", "n_values"],
    "Extrude": ["id", "height", "lean_x", "shade_front", "shade_side", "bevel"],
    "ExtrudeBatch": ["ids", "count", "extrudes", "n_extrudes"],
    "ExtrudeRange": ["first_id", "count", "extrudes", "n_extrudes"],
    "Scale_Line": ["id", "mask", "sx", "sy"],
    "ScaleBatch_Line": ["ids", "count", "mask", "sxy", "n_values"],
}

# Load EXACT descriptions from attached generate_catalog.py so we preserve every author-crafted explanation
def load_author_descriptions() -> dict[str, str]:
    cat_path = ASSETS_DIR / "generate_catalog_6e8efebe.py"
    src = cat_path.read_text(encoding="utf-8")
    tree = ast.parse(src)
    exact: dict[str, str] = {}
    for node in tree.body:
        if isinstance(node, ast.Assign):
            for t in node.targets:
                if isinstance(t, ast.Name) and t.id == "EXACT":
                    exact = ast.literal_eval(node.value)
    return exact


AUTHOR_EXACT = load_author_descriptions()

# Extra high-precision descriptions for newer functions (Camera, SpotLight, Bloom, ToneMapping, NormalMap, Space, Extrude, etc.)
EXTRA_EXACT: dict[str, str] = {
    "Dx12Init": "Inizializza il contesto renderer DirectX 12 sulla finestra Win32 specificata con il colore di clear RGBA (ABI C diretta MAX).",
    "Dx12Color": "Imposta il colore di pulizia dello sfondo DX12 (RGBA float 0.0–1.0) tramite puntatore diretto MAX.",
    "Dx12Draw": "Disegna e presenta un singolo frame DX12 elaborando i messaggi pendenti (puntatore diretto MAX).",
    "Dx12PollEvents": "Elabora i messaggi Win32 pendenti della finestra DX12 senza disegnare un frame (puntatore diretto MAX).",
    "Dx12WaitIdle": "Attende che la coda comandi GPU completi tutto il lavoro in volo prima di proseguire.",
    "FDx12WaitIdle": "Attende che la coda comandi GPU completi tutto il lavoro in volo (utile prima di smontare risorse o misurare tempi).",
    "Dx12Loop": "Avvia il loop nativo C/DX12 di aggiornamento scena e presentazione frame (puntatore diretto MAX).",
    "Dx12Free": "Arresta il renderer e rilascia le risorse GPU native (puntatore diretto MAX; per il rilascio completo dei riferimenti Python usa FDx12Free).",
    "Dx12Alive": "Restituisce 1 se il renderer DX12 è ancora attivo, 0 altrimenti (ABI C diretta MAX).",
    "Dx12ProfileNs": "Restituisce in nanosecondi il tempo misurato nell'ultima iterazione per la fase PBE_PROFILE_* specificata.",
    "FDx12ProfileNs": "Restituisce in nanosecondi il tempo misurato dal profiler nativo per la fase PBE_PROFILE_* richiesta.",
    "FDx12SetFps": "Imposta il limite massimo di frame al secondo del loop DX12 (0 = illimitato).",
    "Dx12SetFps": "Imposta il limite massimo di FPS del loop DX12 (puntatore diretto MAX).",
    "FDx12SetVSync": "Attiva o disattiva la sincronizzazione verticale (PBE_VSYNC_ON / PBE_VSYNC_OFF).",
    "Dx12SetVSync": "Attiva o disattiva il VSync del swapchain DX12 (puntatore diretto MAX).",
    "FDx12SetMaxFrameLatency": "Configura il numero massimo di frame in coda GPU (tipicamente 1 per minima latenza di input).",
    "Dx12SetMaxFrameLatency": "Configura la latenza massima dei frame in coda GPU (puntatore diretto MAX).",
    "FDx12SetVignette": "Configura l'effetto vignettatura GPU con intensità, morbidezza, rotondità e colore RGB.",
    "Dx12SetVignette": "Configura l'effetto vignettatura GPU tramite ABI C diretta MAX.",
    "FDx12SetLighting": "Attiva o disattiva l'illuminazione dinamica 2D e imposta colore RGB e intensità della luce ambientale.",
    "Dx12SetLighting": "Attiva o disattiva l'illuminazione dinamica 2D e imposta la luce ambientale (ABI C diretta MAX).",
    "FDx12SetBloom": "Configura il post-processing Bloom HDR (soglia luminanza, intensità, sfocatura e soft knee).",
    "Dx12SetBloom": "Configura il post-processing Bloom HDR tramite ABI C diretta MAX.",
    "FDx12SetToneMapping": "Seleziona l'operatore di tone mapping GPU (PBE_TONEMAP_NONE, REINHARD o ACES) e l'esposizione.",
    "Dx12SetToneMapping": "Seleziona l'operatore di tone mapping GPU e l'esposizione (ABI C diretta MAX).",
    "FDx12PointLight": "Crea o aggiorna una Point Light 2D con posizione, raggio, attenuazione (falloff), colore RGB e intensità.",
    "FDx12PointLightAttachBatch": "Aggancia in blocco più Point Light ai rispettivi oggetti della scena con offset opzionali.",
    "Dx12PointLightAttachBatch": "Aggancia in blocco più Point Light ai rispettivi oggetti tramite puntatori ctypes MAX.",
    "FDx12PointLightRemoveBatch": "Rimuove in blocco le Point Light indicate dalla lista o buffer di ID.",
    "Dx12PointLightRemoveBatch": "Rimuove in blocco le Point Light indicate tramite buffer int32 MAX.",
    "FDx12SpotLight": "Crea o aggiorna una Spot Light 2D direzionale con cono interno/esterno, direzione in gradi, raggio e colore.",
    "Dx12SpotLight": "Crea o aggiorna una Spot Light 2D direzionale tramite ABI C diretta MAX.",
    "FDx12SpotLightDirection": "Aggiorna l'angolo di direzione in gradi di una Spot Light 2D esistente.",
    "Dx12SpotLightDirection": "Aggiorna l'angolo di direzione in gradi di una Spot Light 2D (ABI C diretta MAX).",
    "FDx12SpotLightCone": "Imposta i semi-angoli interno ed esterno del cono luminoso di una Spot Light 2D.",
    "Dx12SpotLightCone": "Imposta i semi-angoli del cono di una Spot Light 2D (ABI C diretta MAX).",
    "FDx12SpotLightBatch": "Crea o aggiorna in blocco più Spot Light da ID espliciti e record di 11 float ciascuno.",
    "Dx12SpotLightBatch": "Crea o aggiorna in blocco più Spot Light tramite buffer nativi MAX.",
    "FDx12SpotLightBatchRange": "Crea o aggiorna un intervallo consecutivo di Spot Light a partire da first_id.",
    "Dx12SpotLightBatchRange": "Crea o aggiorna un intervallo consecutivo di Spot Light tramite buffer nativi MAX.",
    "FDx12CameraSet": "Imposta direttamente posizione (x, y), zoom e rotazione in gradi della camera 2D.",
    "Dx12CameraSet": "Imposta posizione, zoom e rotazione della camera 2D (ABI C diretta MAX).",
    "FDx12CameraMove": "Sposta la camera 2D di un delta relativo (dx_px, dy_px) in coordinate mondo.",
    "Dx12CameraMove": "Sposta la camera 2D di un delta relativo (ABI C diretta MAX).",
    "FDx12CameraLookAt": "Centra istantaneamente la camera 2D sulle coordinate mondo (world_x, world_y).",
    "Dx12CameraLookAt": "Centra la camera 2D sulle coordinate mondo indicate (ABI C diretta MAX).",
    "FDx12CameraZoom": "Imposta il fattore di ingrandimento della camera 2D (1.0 = scala nativa).",
    "Dx12CameraZoom": "Imposta il fattore di zoom della camera 2D (ABI C diretta MAX).",
    "FDx12CameraRotation": "Imposta l'angolo di rotazione della camera 2D in gradi.",
    "Dx12CameraRotation": "Imposta la rotazione della camera 2D in gradi (ABI C diretta MAX).",
    "FDx12CameraReset": "Ripristina la camera 2D allo stato iniziale (x=0, y=0, zoom=1.0, rotation=0°).",
    "Dx12CameraReset": "Ripristina la camera 2D allo stato iniziale (ABI C diretta MAX).",
    "FDx12CameraGet": "Restituisce la tupla (x, y, zoom, rotation) dello stato corrente della camera 2D.",
    "Dx12CameraGet": "Scrive i 4 float (x, y, zoom, rotation) della camera 2D nel buffer di uscita (ABI C diretta MAX).",
    "FDx12CameraBounds": "Attiva o disattiva i limiti rettangolari del mondo entro cui la camera 2D rimane confinata.",
    "Dx12CameraBounds": "Configura i limiti rettangolari del mondo per la camera 2D (ABI C diretta MAX).",
    "FDx12CameraFollow": "Aggancia la camera 2D a un oggetto (Rect, Text, Sprite/GIF o Line) con smorzamento smooth e offset opzionali.",
    "Dx12CameraFollow": "Aggancia la camera 2D a un oggetto della scena tramite ABI C diretta MAX.",
    "FDx12CameraFollowStop": "Scollega la camera 2D dall'oggetto attualmente seguito.",
    "Dx12CameraFollowStop": "Scollega la camera 2D dall'oggetto seguito (ABI C diretta MAX).",
    "FDx12CameraShake": "Avvia un effetto tremolio (camera shake) nativo con ampiezza in pixel, durata in secondi e frequenza in Hz.",
    "Dx12CameraShake": "Avvia un camera shake nativo (ABI C diretta MAX).",
    "FDx12CameraShakeStop": "Interrompe immediatamente qualsiasi camera shake attivo.",
    "Dx12CameraShakeStop": "Interrompe immediatamente il camera shake attivo (ABI C diretta MAX).",
    "FDx12ScreenToWorld": "Converte un punto in pixel schermo client (screen_x, screen_y) nelle corrispondenti coordinate mondo (world_x, world_y).",
    "Dx12ScreenToWorld": "Converte un punto schermo in coordinate mondo scrivendo [wx, wy] nel buffer out_xy (ABI C diretta MAX).",
    "FDx12WorldToScreen": "Converte un punto in coordinate mondo (world_x, world_y) in coordinate schermo client (screen_x, screen_y).",
    "Dx12WorldToScreen": "Converte un punto mondo in coordinate schermo scrivendo [sx, sy] nel buffer out_xy (ABI C diretta MAX).",
    "FDx12ScreenToWorldBatch": "Converte in blocco una sequenza di punti schermo in coordinate mondo con una sola chiamata nativa.",
    "Dx12ScreenToWorldBatch": "Converte in blocco punti schermo in coordinate mondo usando buffer float32 MAX.",
    "FDx12WorldToScreenBatch": "Converte in blocco una sequenza di punti mondo in coordinate schermo con una sola chiamata nativa.",
    "Dx12WorldToScreenBatch": "Converte in blocco punti mondo in coordinate schermo usando buffer float32 MAX.",
    "FDx12CameraParallaxRemove": "Rimuove la regola di parallasse associata esattamente alla banda Z [z_min, z_max].",
    "Dx12CameraParallaxRemove": "Rimuove la banda di parallasse [z_min, z_max] (ABI C diretta MAX).",
    "FSpriteLoadMemory": "Decodifica una texture PNG o JPEG direttamente da un buffer di byte in memoria e restituisce l'ID texture.",
    "SpriteLoadMemory": "Decodifica una texture PNG/JPEG da un puntatore byte in memoria (ABI C diretta MAX).",
    "FSpriteLoadRGBA": "Crea una texture GPU direttamente da pixel grezzi RGBA8 in memoria (larghezza, altezza, stride opzionale).",
    "SpriteLoadRGBA": "Crea una texture GPU da pixel grezzi RGBA8 tramite puntatore byte (ABI C diretta MAX).",
    "FSpriteNormalMapLoad": "Carica da file una normal map tangente per l'illuminazione 2D degli Sprite e restituisce il suo ID.",
    "SpriteNormalMapLoad": "Carica da file una normal map tangente (ABI C diretta MAX).",
    "FSpriteNormalMapLoadMemory": "Decodifica una normal map PNG/JPEG direttamente da byte in memoria.",
    "SpriteNormalMapLoadMemory": "Decodifica una normal map da puntatore byte in memoria (ABI C diretta MAX).",
    "FSpriteNormalMapLoadRGBA": "Crea una normal map direttamente da un buffer di pixel RGBA8 in memoria.",
    "SpriteNormalMapLoadRGBA": "Crea una normal map da pixel RGBA8 grezzi (ABI C diretta MAX).",
    "FSpriteNormalMap": "Associa (o rimuove con 0) una normal map caricata a uno Sprite per illuminazione 2D per-pixel.",
    "SpriteNormalMap": "Associa una normal map a uno Sprite (ABI C diretta MAX).",
    "FSpriteNormalMapBatch": "Associa in blocco normal map a un elenco di Sprite.",
    "SpriteNormalMapBatch": "Associa in blocco normal map a un buffer int32 di ID Sprite (ABI C diretta MAX).",
    "FSpriteNormalMapRange": "Associa la stessa normal map a un intervallo consecutivo di Sprite a partire da first_id.",
    "SpriteNormalMapRange": "Associa una normal map a un intervallo consecutivo di Sprite (ABI C diretta MAX).",
    "FNewWidgetMouseWheelEvent": "Registra una callback per la rotella verticale del mouse quando il puntatore è sopra un widget specifico (Rect, Text, Sprite/GIF o Line).",
    "FNewWidgetMouseHWheelEvent": "Registra una callback per la rotella orizzontale del mouse sopra un widget specifico.",
    "EventWidgetMouseAdd": "Registra un callback C nativo per i pulsanti del mouse sopra un widget (ABI C diretta MAX).",
    "EventWidgetMouseMoveAdd": "Registra un callback C nativo per il movimento del puntatore sopra un widget (ABI C diretta MAX).",
    "EventWidgetMouseWheelAdd": "Registra un callback C nativo per la rotella verticale sopra un widget (ABI C diretta MAX).",
    "EventWidgetMouseHWheelAdd": "Registra un callback C nativo per la rotella orizzontale sopra un widget (ABI C diretta MAX).",
    "EventWidgetMouseEnterAdd": "Registra un callback C nativo all'ingresso del puntatore nella sagoma del widget (ABI C diretta MAX).",
    "EventWidgetMouseLeaveAdd": "Registra un callback C nativo all'uscita del puntatore dalla sagoma del widget (ABI C diretta MAX).",
    "LineGetStyle": "Legge stile cap, stile join e miter_limit correnti della Line nei puntatori di uscita (ABI C diretta MAX).",
}


def is_batch_name(name: str, module_id: str) -> bool:
    if module_id == "PBE_PACK":
        # In PBE_PACK, New* are MAX allocators (non-batch single-purpose allocators) or Pack* are batch data generators!
        # Wait: keep PBE_PACK clean: New* -> MAX (Allocatori buffer), Pack* -> MAX · BATCH (Generatori C per batch), FPack* -> NORMAL · BATCH (Generatori Python per batch)
        if name.startswith("New"):
            return False
        return True
    if module_id == "PBE_COMMON":
        return name in ("PackColors", "PackIds", "PackFloats", "PackInts")
    batch_tokens = (
        "Batch", "Range", "SoA", "XYFast", "Borrow", "PaletteBatch",
    )
    return any(tok in name for tok in batch_tokens)


def classify_lane(name: str, module_id: str, is_normal: bool) -> str:
    batch = is_batch_name(name, module_id)
    if is_normal:
        return "normal-batch" if batch else "normal"
    return "max-batch" if batch else "max"


def classify_group(name: str, module_id: str) -> str:
    n = name[1:] if name.startswith("F") and not name.startswith("FLAG") else name
    if module_id == "PBE_WINDOW":
        if "Transparent" in n:
            return "Trasparenza e Ritagli"
        if n in ("Window", "WindowClose"):
            return "Creazione e Chiusura"
        return "Proprietà Finestra"
    if module_id == "PBE_AUDIO":
        if n in ("AudioInit", "AudioShutdown"):
            return "Inizializzazione Backend"
        if "Load" in n or "Unload" in n:
            return "Caricamento Tracce"
        if "Volume" in n or "Pan" in n:
            return "Mixaggio e Stereo"
        return "Riproduzione e Stato"
    if module_id == "PBE_WORLD":
        if "Orbit" in n:
            return "Orbite Cross-Tipo"
        if "Chain" in n:
            return "Catene e Scie"
        return "Intersezioni Universali"
    if module_id == "PBE_PACK":
        if n.startswith("New"):
            return "Allocatori Buffer MAX"
        if any(k in n for k in ("RectData", "TextData", "SpriteData", "LineData")):
            return "Record Dati Scena"
        if any(k in n for k in ("Rainbow", "Gradient", "RandomRGBA", "RandomColors")):
            return "Palette e Colori"
        if any(k in n for k in ("Grid", "Circle", "Line", "OffsetXY", "RandomXY")):
            return "Geometria e Coordinate"
        return "Sequenze, ID e Trasformazioni"
    if module_id == "PBE_COMMON":
        return "Helper Conversione Buffer"
    if module_id == "PBE_EVENT":
        if "Widget" in n:
            return "Eventi Mouse su Widget"
        if "Key" in n:
            return "Tastiera"
        if "Mouse" in n:
            return "Mouse su Finestra"
        if "Remove" in n or "Release" in n or "Error" in n:
            return "Gestione e Diagnostica"
        return "Finestra e Bordi Rect"
    if module_id == "PBE_DX12":
        if "Camera" in n or "ScreenToWorld" in n or "WorldToScreen" in n:
            return "Camera 2D e Parallasse"
        if "PointLight" in n or "SpotLight" in n or "Lighting" in n:
            return "Illuminazione 2D"
        if "Shadow" in n:
            return "Ombre 2D e Blocker"
        if "Reflection" in n:
            return "Riflessi Planari"
        if any(k in n for k in ("Bloom", "ToneMapping", "Vignette")):
            return "Post-Processing GPU"
        if any(k in n for k in ("Profile", "Screenshot", "Scaling", "LastError", "WaitIdle", "Alive")):
            return "Profiler e Diagnostica"
        if any(k in n for k in ("Grid", "RectFormat", "RectUniform", "RectBytes", "AcquireRect", "PackRect", "Opaque", "YSort")):
            return "Corsie GPU e Griglia"
        return "Ciclo Vita e Frame"
    # Scene modules: RECT, TEXT, SPRITE, LINE, MEDIA
    if module_id == "PBE_LINE" and n.startswith("Dx12Line"):
        return "Integrazione DX12 (Luci, Ombre, Riflessi)"
    if any(k in n for k in ("Collider", "WindowEdge", "WindowOutOfBounds", "HitTest", "Intersects")):
        return "Collisioni e Hit-Test"
    if any(k in n for k in ("Moving", "GoTo", "Follow", "RandomMove", "PathStop", "Sizing", "Coloring", "TransparencyTo", "StopMovement", "Stop")):
        if not n.endswith("MediaGifStop") and not n.endswith("MediaGifStopBatch"):
            return "Animazioni Native"
    if any(k in n for k in ("Pause", "Resume", "SetFrame", "SetSpeed", "MediaGifStop", "MediaGifLoad", "MediaGifUnload", "MediaGifImageSize")):
        return "Asset GIF e Playback"
    if any(k in n for k in ("Load", "Unload", "NormalMap", "ImageSize", "SetTex", "Image", "Uv", "UV", "Crop", "Flags")):
        return "Texture, Normal Map e UV"
    if any(k in n for k in ("DataBatch", "Borrow", "Palette")):
        return "Corsie Dati Ad Alte Prestazioni"
    if any(k in n for k in ("Material", "Space", "Extrude", "Hide", "Show", "Z")):
        return "Visibilità, Spazio, Materiali e 2.5D"
    if any(k in n for k in ("Color", "Transparency", "Border", "CornerRadius", "Rounded", "Gradient", "Dash", "Style", "Cap", "Join", "Width", "Tolerance")):
        return "Aspetto, Stile e Colore"
    if any(k in n for k in ("Content", "Counter")):
        return "Contenuto e Contatori"
    if any(k in n for k in ("Move", "Size", "Scale", "Rotation", "Bounds", "SetPath", "SetPoints")):
        return "Trasformazioni e Geometria"
    return "Creazione e Ciclo di Vita"


EXTRA_MISSING_DESCRIPTIONS: dict[str, str] = {
    "FDx12LastError": "Restituisce l'ultimo codice di errore nativo (Win32 / HRESULT / PBE_ERR_*) registrato dal renderer DirectX 12 sul thread corrente.",
    "FDx12PointLightCount": "Restituisce il numero corrente di luci puntiformi attive registrate nel renderer DirectX 12.",
    "FDx12RectBytes": "Calcola e restituisce la dimensione in byte del buffer RGBA8 necessario per catturare uno screenshot di un rettangolo di dimensioni w × h.",
    "FDx12ScalingIsNone": "Verifica se la modalità di scaling della superficie DX12 è PBE_SCALE_NONE (1 = nessuno scaling, 0 = scaling attivo).",
    "FRectBorder": "Imposta spessore del bordo, colore RGBA del contorno e modalità di riempimento (pieno o solo bordo) del Rect.",
    "FRectCornerRadius": "Imposta il raggio di arrotondamento degli angoli in pixel per un Rect esistente (0.0 = spigoli vivi).",
    "FSpriteImageSize": "Legge e restituisce le dimensioni originali (larghezza, altezza in pixel) dell'immagine caricata tramite ID texture.",
    "FSpriteUnload": "Scarica dalla GPU e dalla cache nativa una texture Sprite identificata dal suo ID, liberandone la memoria.",
    "FMediaGifImageSize": "Legge e restituisce le dimensioni originali (larghezza, altezza in pixel) di un asset GIF caricato.",
    "FMediaGifSpriteBatch": "Crea in blocco più Sprite GIF animati nella scena nativa a partire dagli ID asset GIF caricati.",
    "FMediaGifUnload": "Scarica dalla memoria nativa e dalla GPU un asset GIF caricato, invalidando l'asset ID.",
    "FAudioShutdown": "Arresta tutte le tracce attive e rilascia definitivamente il motore audio nativo di Windows.",
    "FAudioUnload": "Rilascia dalla memoria nativa una traccia audio WAV o MP3 caricata tramite track_id.",
    "FWorldChainAppendBatch": "Aggiunge in blocco più segmenti alla coda di una catena cinematografica World esistente.",
    "FWorldChainRemoveBatch": "Rimuove in blocco più catene World tramite array di chain_id senza eliminare gli oggetti collegati.",
    "FWorldOrbitBatch": "Avvia in blocco orbite circolari native attorno a bersagli (velocità angolare in radianti/secondo).",
    "FWorldOrbitStopBatch": "Arresta in blocco le orbite attive per una sequenza di oggetti del tipo indicato.",
    "FPackAffine": "Applica in C la trasformazione lineare out[i] = out[i] * scale + offset su un buffer float32.",
    "FPackCircle": "Genera un buffer piatto interleaved [x0, y0, ...] di punti disposti lungo un cerchio o un'ellisse.",
    "FPackCircleXY": "Genera due buffer separati (xs, ys) di coordinate disposte lungo un cerchio o un'ellisse.",
    "FPackGradient": "Genera un buffer di colori RGBA interpolati linearmente tra due colori estremi.",
    "FPackI64Range": "Genera un buffer ctypes int64 con progressione aritmetica (first, first+step, ...), ideale per delta o contatori.",
    "FPackLinspace": "Genera un buffer float32 di valori equispaziati linearmente nell'intervallo chiuso [start, stop].",
    "FPackRainbow": "Genera un buffer di colori RGBA lungo lo spettro HSV (tinta, saturazione e luminosità configurabili).",
    "FPackRamp": "Genera un buffer float32 con rampa lineare (start, start+step, ...) in C ad alte prestazioni.",
    "FPackRandomFloats": "Genera un buffer float32 di numeri pseudocasuali uniformi nell'intervallo [lo, hi] con seme deterministico opzionale.",
    "FPackRandomXY": "Genera due buffer separati (xs, ys) di coordinate pseudocasuali uniformi dentro il rettangolo specificato.",
    "FPackTile": "Ripete ciclicamente un pattern di elementi sorgente fino a riempire count elementi nel buffer di destinazione.",
    "FPackToInt32": "Converte ad alte prestazioni un buffer float32 in un buffer int32 (troncamento verso zero in C).",
    "NewLineData": "Alloca un buffer ctypes compatto di record LineData riutilizzabile per chiamate MAX batch senza allocazioni per frame.",
}


def build_description(name: str, module_id: str, is_normal: bool) -> str:
    if name in EXTRA_MISSING_DESCRIPTIONS:
        return EXTRA_MISSING_DESCRIPTIONS[name]
    if name in EXTRA_EXACT:
        return EXTRA_EXACT[name]
    if name in AUTHOR_EXACT:
        return AUTHOR_EXACT[name]
    if not is_normal:
        normal_key = f"F{name}"
        base_normal = (
            EXTRA_MISSING_DESCRIPTIONS.get(normal_key)
            or EXTRA_EXACT.get(normal_key)
            or AUTHOR_EXACT.get(normal_key)
        )
        if base_normal:
            return base_normal.rstrip(".") + " (puntatore diretto ABI C MAX)."
    n = name[1:] if name.startswith("F") else name
    family_map = [
        ("MediaGif", "Sprite GIF"),
        ("Rect", "Rect"),
        ("Text", "Text"),
        ("Sprite", "Sprite"),
        ("Line", "Line"),
        ("Dx12", "renderer DX12"),
        ("Audio", "traccia audio"),
        ("World", "relazione World"),
        ("Pack", "buffer Pack"),
        ("Window", "finestra Win32"),
    ]
    family_key = ""
    subject = "oggetto"
    for fk, subj in family_map:
        if n.startswith(fk):
            family_key = fk
            subject = subj
            break
    action = n[len(family_key):] if family_key else n

    suffix_note = "" if is_normal else " (puntatore diretto ABI C MAX)."
    # Precise action rules
    action_rules = [
        ("DataBatchRangeSoA", f"Aggiorna in blocco un intervallo consecutivo di {subject} usando array separati (SoA) per posizione, dimensione e colore selezionati dalla bitmask"),
        ("DataBatchRangeXYFast", f"Aggiorna ad alte prestazioni posizione e colore di un intervallo consecutivo di {subject} con array X e Y separati"),
        ("DataBatchRange", f"Aggiorna i campi selezionati dalla maschera di un intervallo consecutivo di {subject} tramite record compatti da 8 float"),
        ("DataBatch", f"Aggiorna in blocco i campi selezionati dalla maschera per gli ID {subject} specificati tramite record compatti"),
        ("PaletteBatchRangeXYFast", f"Crea o aggiorna un intervallo consecutivo di {subject} usando coordinate X/Y separate e una palette RGBA indicizzata"),
        ("BorrowRangeXYC", f"Aggiorna un intervallo consecutivo di {subject} prendendo in prestito diretto i buffer nativi X, Y e colori RGBA8 senza copia"),
        ("BatchRangeXYFast", f"Crea o aggiorna un intervallo consecutivo di {subject} con dimensione uniforme, coordinate X/Y separate e colori"),
        ("BatchRange", f"Crea o aggiorna un intervallo consecutivo di {subject} a partire da first_id con una sola chiamata nativa"),
        ("RoundedBatch", f"Crea in blocco {subject} con angoli arrotondati, posizioni, dimensioni, raggi e colori"),
        ("TexBatchRange", f"Crea un intervallo consecutivo di {subject} riutilizzando ID di texture già caricate"),
        ("TexBatch", f"Crea in blocco {subject} associando a ciascun ID una texture già caricata"),
        ("BorderBatch", f"Imposta in blocco spessore del bordo, colore e modalità pieno/vuoto per più {subject}"),
        ("BorderRange", f"Imposta spessore del bordo, colore e riempimento per un intervallo consecutivo di {subject}"),
        ("ExtrudeBatch", f"Applica in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura e bevel) a più {subject}"),
        ("ExtrudeRange", f"Applica l'estrusione 2.5D a un intervallo consecutivo di {subject}"),
        ("Extrude", f"Configura l'estrusione 2.5D (altezza, inclinazione, ombreggiatura frontale/laterale e bevel) di un {subject}"),
        ("MaterialBatch", f"Imposta in blocco il materiale (PBE_MATERIAL_LIT o PBE_MATERIAL_UNLIT) per più {subject}"),
        ("MaterialRange", f"Imposta il materiale LIT/UNLIT per un intervallo consecutivo di {subject}"),
        ("Material", f"Imposta il materiale di rendering (PBE_MATERIAL_LIT o PBE_MATERIAL_UNLIT) di un {subject}"),
        ("SpaceBatch", f"Imposta in blocco lo spazio coordinate (PBE_SPACE_WORLD o PBE_SPACE_HUD) per più {subject}"),
        ("SpaceRange", f"Imposta lo spazio coordinate WORLD/HUD per un intervallo consecutivo di {subject}"),
        ("Space", f"Imposta lo spazio coordinate (PBE_SPACE_WORLD per seguire la camera o PBE_SPACE_HUD ancorato allo schermo) di un {subject}"),
        ("WindowColliderStopBatch", f"Rimuove in blocco il rilevamento dei bordi finestra da più {subject}"),
        ("WindowColliderStop", f"Rimuove il rilevamento di collisione con i bordi della finestra da un {subject}"),
        ("WindowColliderBatch", f"Registra in blocco una callback per il contatto tra più {subject} e i bordi della finestra"),
        ("WindowCollider", f"Registra una callback nativa invocata quando il {subject} tocca i bordi della finestra"),
        ("WindowEdgeContactBatch", f"Restituisce in blocco la bitmask dei bordi finestra (PBE_EDGE_*) toccati da ciascun {subject}"),
        ("WindowEdgeContact", f"Restituisce la bitmask dei bordi finestra (PBE_EDGE_LEFT/RIGHT/TOP/BOTTOM) attualmente toccati dal {subject}"),
        ("WindowOutOfBoundsBatch", f"Verifica in blocco quali {subject} sono completamente usciti dall'area della finestra"),
        ("WindowOutOfBounds", f"Verifica se il {subject} è completamente fuori dai limiti della finestra"),
        ("ColliderStaticBatch", f"Registra in blocco collisioni contro bersagli statici per più coppie di {subject}"),
        ("ColliderStatic", f"Registra una collisione nativa tra un {subject} mobile e una hitbox statica"),
        ("ColliderStopBatch", f"Rimuove in blocco le coppie di collisione registrate tra {subject}"),
        ("ColliderStop", f"Disattiva il rilevamento collisione per la coppia di {subject} specificata"),
        ("ColliderBatch", f"Registra in blocco collisioni dinamiche tra coppie di {subject} con callback condivisa"),
        ("Collider", f"Registra una collisione nativa dinamica tra due {subject} con callback e colore debug opzionale"),
        ("HideBatch", f"Nasconde in blocco più {subject} mantenendone intatto lo stato in memoria"),
        ("ShowBatch", f"Rende nuovamente visibili in blocco più {subject} precedentemente nascosti"),
        ("Hide", f"Nasconde il {subject} senza eliminarlo dalla scena"),
        ("Show", f"Rende nuovamente visibile un {subject} precedentemente nascosto"),
        ("RemoveSpriteBatch", f"Rimuove in blocco più {subject} e i relativi player GIF nativi"),
        ("RemoveSprite", f"Rimuove uno {subject} dalla scena e arresta il relativo player GIF nativo"),
        ("RemoveBatch", f"Rimuove in blocco più {subject} dalla scena nativa"),
        ("Remove", f"Rimuove definitivamente il {subject} dalla scena nativa"),
        ("ExistsBatch", f"Verifica in blocco l'esistenza di una sequenza di ID {subject}"),
        ("Exists", f"Verifica se esiste un {subject} attivo con l'ID specificato"),
        ("HitTestBatch", f"Verifica in blocco se ciascun punto colpisce il corrispondente {subject}"),
        ("HitTest", f"Verifica se le coordinate indicate ricadono dentro la sagoma del {subject}"),
        ("Bounds", f"Legge il bounding box mondo esatto (x, y, w, h) del {subject}"),
        ("MoveBatch", f"Aggiorna in blocco la posizione X/Y di più {subject} in una singola chiamata nativa"),
        ("Move", f"Imposta la posizione X e/o Y del {subject}"),
        ("SizeBatch", f"Aggiorna in blocco le dimensioni di più {subject}"),
        ("Size", f"Imposta le dimensioni (larghezza/altezza o dimensione font) del {subject}"),
        ("ScaleBatch", f"Applica in blocco fattori di scala a più {subject}"),
        ("Scale", f"Applica fattori di scala al {subject}"),
        ("RotationBatch", f"Imposta in blocco la rotazione in gradi di più {subject}"),
        ("Rotation", f"Imposta l'angolo di rotazione in gradi attorno al centro del {subject}"),
        ("ZBatch", f"Imposta in blocco la profondità Z-order di più {subject}"),
        ("Z", f"Imposta l'ordine di profondità Z del {subject} (valori più bassi vengono disegnati dietro)"),
        ("ColorBatch", f"Aggiorna in blocco il colore RGBA di più {subject}"),
        ("Color", f"Imposta i canali di colore RGBA (0.0–1.0) del {subject}"),
        ("TransparencyToBatch", f"Avvia in blocco transizioni animate di opacità per più {subject}"),
        ("TransparencyTo", f"Anima gradualmente l'opacità del {subject} verso max_alpha alla velocità indicata"),
        ("TransparencyBatch", f"Imposta in blocco il canale alpha (trasparenza) di più {subject}"),
        ("Transparency", f"Imposta direttamente il canale alpha (0.0–1.0) del {subject}"),
        ("MovingStopBatch", f"Ferma in blocco il movimento continuo per più {subject}"),
        ("MovingStop", f"Ferma il movimento continuo attivo sul {subject} sugli assi indicati"),
        ("MovingBatch", f"Avvia in blocco un movimento continuo nativo a velocità costante per più {subject}"),
        ("Moving", f"Avvia un movimento continuo nativo in C lungo gli assi selezionati alla velocità indicata"),
        ("StopMovementBatch", f"Ferma in blocco ogni movimento nativo di più {subject} senza fermare l'animazione dei frame"),
        ("StopMovement", f"Ferma il movimento nativo dello {subject} senza interrompere la riproduzione dei frame GIF"),
        ("StopBatch", f"Ferma in blocco i movimenti attivi sugli assi selezionati per più {subject}"),
        ("Stop", f"Ferma i movimenti attivi del {subject} sugli assi selezionati dalla maschera"),
        ("GoToBatch", f"Avvia in blocco lo spostamento di più {subject} verso i rispettivi oggetti destinazione"),
        ("GoTo", f"Sposta nativamente il {subject} verso la posizione dell'oggetto bersaglio fino al raggiungimento"),
        ("FollowBatch", f"Imposta in blocco l'inseguimento continuo di oggetti bersaglio per più {subject}"),
        ("Follow", f"Fa inseguire continuamente al {subject} l'oggetto bersaglio indicato"),
        ("PathStopBatch", f"Interrompe in blocco i percorsi GoTo/Follow/RandomMove per più {subject}"),
        ("PathStop", f"Interrompe il percorso attivo (GoTo, Follow o RandomMove) del {subject}"),
        ("RandomMoveBatch", f"Avvia in blocco un movimento casuale nativo per più {subject}"),
        ("RandomMove", f"Avvia un movimento casuale nativo del {subject} sugli assi indicati"),
        ("SizingStopBatch", f"Ferma in blocco l'animazione di ridimensionamento per più {subject}"),
        ("SizingStop", f"Ferma l'animazione di ridimensionamento attiva sul {subject}"),
        ("SizingBatch", f"Avvia in blocco un'animazione continua delle dimensioni per più {subject}"),
        ("Sizing", f"Avvia un'animazione nativa continua delle dimensioni del {subject} in pixel al secondo"),
        ("ColoringStopBatch", f"Ferma in blocco il cambio ciclico di colore per più {subject}"),
        ("ColoringStop", f"Ferma il cambio ciclico di colore attivo sul {subject}"),
        ("ColoringBatch", f"Avvia in blocco un ciclo continuo tra più colori RGBA per un gruppo di {subject}"),
        ("Coloring", f"Avvia un cambio ciclico automatico del colore del {subject} ogni interval secondi"),
        ("FlagsBatch", f"Aggiorna in blocco i flag grafici (flip X/Y, filtro nearest) per più {subject}"),
        ("Flags", f"Modifica i flag di rendering dello {subject} (es. SPRITE_FLIP_X, SPRITE_FLIP_Y, SPRITE_NEAREST)"),
        ("UvBatch", f"Imposta in blocco le coordinate UV normalizzate (u0, v0, u1, v1) per più {subject}"),
        ("Uv", f"Imposta le coordinate UV normalizzate sulla texture dello {subject}"),
        ("UV", f"Alias NORMAL di FSpriteUv per impostare le coordinate UV normalizzate dello {subject}"),
        ("CropBatch", f"Imposta in blocco il rettangolo di ritaglio pixel (x, y, w, h) della texture per più {subject}"),
        ("Crop", f"Seleziona una sotto-regione rettangolare in pixel della texture per lo {subject}"),
        ("SetTexBatch", f"Sostituisce in blocco l'ID texture associato a più {subject}"),
        ("SetTex", f"Sostituisce la texture dello {subject} con un'altra già caricata tramite ID"),
        ("ContentBatch", f"Aggiorna in blocco le stringhe visualizzate da più {subject}"),
        ("Content", f"Sostituisce la stringa testuale visualizzata dal {subject}"),
        ("CounterAddBatch", f"Incrementa o decrementa in blocco più contatori nativi {subject}"),
        ("CounterAdd", f"Somma un delta intero int64 al contatore nativo del {subject} aggiornando il testo in C"),
        ("CounterBatch", f"Configura in blocco prefisso e valore iniziale di più contatori nativi {subject}"),
        ("Counter", f"Configura il {subject} come contatore nativo (prefisso + intero int64 formattato in C)"),
        ("PauseBatch", f"Mette in pausa in blocco la riproduzione di più {subject}"),
        ("Pause", f"Mette in pausa la riproduzione animata dello {subject}"),
        ("ResumeBatch", f"Riprende in blocco la riproduzione di più {subject}"),
        ("Resume", f"Riprende la riproduzione animata dello {subject} dal frame corrente"),
        ("SetFrame", f"Seleziona manualmente il fotogramma corrente dello {subject}"),
        ("SetSpeed", f"Imposta il moltiplicatore di velocità di riproduzione dello {subject} (1.0 = normale)"),
        ("WidthBatch", f"Aggiorna in blocco lo spessore dello stroke di più {subject}"),
        ("StyleBatch", f"Imposta in blocco cap, join e miter_limit di più {subject}"),
        ("Batch", f"Crea o aggiorna in blocco più {subject} in una singola chiamata nativa alla DLL"),
        ("", f"Crea un nuovo {subject} nella scena nativa"),
    ]
    for tok, desc in action_rules:
        if action == tok:
            return desc + (suffix_note if suffix_note else ".")
    return f"Esegue l'operazione {name} sul modulo {module_id}" + (suffix_note if suffix_note else ".")


def infer_return_info(name: str, module_id: str, is_normal: bool, restype: str, ret_ann: str | None) -> tuple[str, str]:
    if ret_ann:
        rt = ret_ann
    elif not is_normal:
        rt = restype or "c_int32"
    else:
        rt = "int"

    n = name[1:] if name.startswith("F") else name
    if module_id == "PBE_PACK":
        if name.startswith("New"):
            return "ctypes.Array", "Nuovo buffer ctypes contiguo azzerato, pronto da riempire e riutilizzare nelle chiamate MAX."
        if is_normal:
            if name in ("FPackGridXY", "FPackCircleXY", "FPackOffsetXY"):
                return "tuple[ctypes.Array, ctypes.Array]", "Coppia di buffer ctypes float32 separati (x, y) pronti per le corsie SoA / XYFast."
            return "ctypes.Array", "Buffer ctypes allocato e riempito nativamente in C (solleva ValueError se i parametri non sono validi)."
        return "c_int32", "0 (PBE_OK) se il buffer è stato riempito correttamente; valore negativo PBE_ERR_* in caso di errore."
    if module_id == "PBE_COMMON":
        return "ctypes.Array", "Array ctypes contiguo (o vista zero-copy su buffer compatibile) pronto per i batch."
    if rt in ("None", "None (void)"):
        return rt, "Nessun valore di ritorno (void)."
    if rt == "HWND" or n == "Window":
        return rt, "Handle Win32 (HWND) della finestra creata, oppure None / 0 se la creazione fallisce."
    if rt == "DX12" or n == "Dx12Init":
        return rt, "Handle nativo del contesto DirectX 12, oppure None / 0 se l'inizializzazione GPU fallisce."
    if n == "Dx12Screenshot":
        if is_normal:
            return "tuple[int, int, bytes] | None", "Tupla (width, height, rgba8_bytes) del backbuffer GPU, oppure None se fallisce."
        return "c_int32", "0 se lo screenshot è stato scritto nel buffer; negativo o codice errore altrimenti."
    if n == "Dx12CameraGet":
        if is_normal:
            return "tuple[float, float, float, float] | None", "Tupla (x, y, zoom, rotation) dello stato corrente della camera 2D."
        return "c_int32", "0 se lo stato camera è stato scritto nei 4 float del buffer out."
    if n in ("Dx12ScreenToWorld", "Dx12WorldToScreen"):
        if is_normal:
            return "tuple[float, float] | None", "Coppia (x, y) convertita nel sistema di coordinate di destinazione."
        return "c_int32", "0 se la conversione è riuscita."
    if n in ("Dx12ScreenToWorldBatch", "Dx12WorldToScreenBatch"):
        if is_normal:
            return "list[tuple[float, float]] | None", "Lista di coppie (x, y) convertite."
        return "c_int32", "Numero di punti convertiti oppure valore negativo PBE_ERR_*."
    if "Bounds" in n and is_normal:
        return "tuple[int, float, float, float, float]", "Tupla (rc, x, y, w, h) con codice risultato (0 = PBE_OK) e bounding box mondo."
    if "ImageSize" in n and is_normal:
        return "tuple[int, int, int]", "Tupla (rc, width, height) con codice risultato e dimensioni originali in pixel."
    if rt == "bool":
        return "bool", "True se la condizione è verificata, False altrimenti."
    if "ExistsBatch" in n or "HitTestBatch" in n:
        if is_normal:
            return "list[bool] | int", "Lista di booleani corrispondente agli ID passati, oppure codice negativo PBE_ERR_*."
        return "c_int32", "Numero di elementi valutati (>= 0) scrivendo 1/0 in out_mask, oppure PBE_ERR_*."
    if "WindowEdgeContactBatch" in n or "WindowOutOfBoundsBatch" in n:
        if is_normal:
            return "list[int] | int", "Lista di bitmask/flag interi per ciascun ID, oppure codice negativo PBE_ERR_*."
        return "c_int32", "Numero di elementi elaborati (>= 0) scrivendo i risultati in out_flags, oppure PBE_ERR_*."
    if "WindowEdgeContact" in n:
        return rt, "Bitmask dei bordi toccati (combinazione di PBE_EDGE_LEFT/RIGHT/TOP/BOTTOM; 0 = nessun bordo)."
    if "WindowOutOfBounds" in n:
        return rt, "1 se l'oggetto è completamente fuori dalla finestra, 0 se è almeno parzialmente dentro, < 0 errore."
    if "Load" in n:
        return rt, "ID intero >= 0 dell'asset/texture/traccia caricata, oppure codice negativo PBE_ERR_* in caso di errore."
    if module_id == "PBE_EVENT":
        if "Remove" in n:
            return rt, "0 (PBE_EV_OK) se rimosso, oppure codice negativo PBE_EV_*."
        if "Error" in n:
            return rt, "Ultimo codice errore nativo del sottosistema eventi sul thread corrente."
        if "ReleaseHook" in n:
            return "None (void)", "Nessun valore di ritorno."
        return rt, "ID uint64 > 0 dell'evento registrato (da passare a FRemoveEvent), oppure 0 se la registrazione fallisce."
    if "Count" in n or "Bytes" in n or "ProfileNs" in n:
        return rt, "Valore numerico non negativo letto dallo stato nativo del renderer."
    if is_batch_name(name, module_id):
        return rt, "Numero di elementi applicati (>= 0), oppure codice di errore negativo PBE_ERR_*."
    return rt, "0 (PBE_OK) in caso di successo, oppure codice di errore negativo PBE_ERR_*."


# Realistic sample value generator for concrete examples
def sample_value(param_name: str, ptype: str, module_id: str, fn_name: str, is_normal: bool, default_val: str | None = None, use_non_default: bool = False) -> tuple[str, str]:
    """Returns (python_expr, short_inline_italian_comment)."""
    n = param_name
    fn = fn_name

    # If NORMAL and optional and use_non_default=True, pick an explicit meaningful value (showing default in comment!)
    def with_def(expr: str, note: str) -> tuple[str, str]:
        if default_val is not None:
            return expr, f"{note} (default: {default_val})"
        return expr, note

    if n == "dx":
        if module_id == "PBE_PACK" or "float" in ptype.lower():
            return with_def("32.0", "passo orizzontale X tra elementi (px)")
        return with_def("dx", "contesto DX12 creato con FDx12Init")
    if n in ("window", "hwnd"):
        return with_def("win", "handle Win32 della finestra")
    if n == "parent":
        return with_def("None", "nessuna finestra padre (finestra principale)")
    if n == "new_parent":
        return with_def("None", "rende la finestra indipendente")
    if n in ("title", "new_title"):
        return with_def('"PyBitEngine Demo"', "titolo nella barra finestra")
    if n in ("flags", "new_flags"):
        if "Sprite" in fn or "MediaGif" in fn:
            if "Batch" in fn:
                return with_def("[SPRITE_FLIP_X, SPRITE_NEAREST]" if is_normal else "flags_buf", "flag grafici per elemento")
            return with_def("SPRITE_FLIP_X | SPRITE_NEAREST", "bitmask flag Sprite")
        return with_def("PBE_WINDOWED" if not use_non_default else "PBE_BORDERLESS", "preset stile finestra Win32")
    if n == "rects":
        return with_def("[(40, 40, 240, 180)]" if is_normal else "rects_arr", "rettangoli client trasparenti (l, t, r, b)")
    if n == "n_rects":
        return with_def("1", "numero di rettangoli nell'array")
    if n == "id":
        if "Light" in fn:
            return with_def("1", "ID della luce")
        if "Shadow" in fn:
            return with_def("1", "ID dell'occlusore d'ombra")
        if "Reflection" in fn:
            return with_def("1", "ID della superficie riflettente")
        return with_def("10", "ID univoco dell'oggetto")
    if n == "id1":
        return with_def("10", "ID dell'oggetto sorgente")
    if n == "id2":
        return with_def("20", "ID dell'oggetto bersaglio")
    if n == "ids":
        return with_def("[10, 11, 12]" if is_normal else "ids", "ID degli elementi del batch")
    if n in ("first_id", "first"):
        return with_def("100", "primo ID dell'intervallo consecutivo")
    if n == "count":
        return with_def("3" if "Batch" in fn or "Range" in fn else "100", "numero di elementi")
    if n == "step":
        return with_def("2" if use_non_default else "1", "passo tra elementi consecutivi")
    if n in ("x", "new_x"):
        return with_def("120.0" if "float" in ptype or is_normal else "120", "coordinata X in pixel")
    if n in ("y", "new_y"):
        return with_def("80.0" if "float" in ptype or is_normal else "80", "coordinata Y in pixel")
    if n in ("w", "new_w"):
        if "Sizing" in fn:
            return with_def("40.0", "velocità crescita larghezza (px/s)")
        return with_def("160.0" if "float" in ptype or not n.startswith("new_") else "1280", "larghezza in pixel")
    if n in ("h", "new_h"):
        if "Sizing" in fn:
            return with_def("25.0", "velocità crescita altezza (px/s)")
        return with_def("90.0" if "float" in ptype or not n.startswith("new_") else "720", "altezza in pixel")
    if n == "r":
        return with_def("0.20", "canale rosso (0.0–1.0)")
    if n == "g":
        return with_def("0.65", "canale verde (0.0–1.0)")
    if n == "b":
        return with_def("1.00", "canale blu (0.0–1.0)")
    if n == "a":
        return with_def("0.95" if use_non_default else "1.0", "canale alpha / opacità (0.0–1.0)")
    if n == "alpha":
        return with_def("0.85", "opacità complessiva (0.0–1.0)")
    if n == "alphas":
        return with_def("[0.9, 0.6, 0.3]" if is_normal else "alphas", "valori alpha per elemento")
    if n == "color":
        if "Collider" in fn:
            return with_def("(0.0, 1.0, 0.35, 0.4)", "colore RGBA hitbox debug (None = disattivato)")
        return with_def("(0.2, 0.75, 1.0, 1.0)", "colore RGBA normalizzato")
    if n == "colors":
        if "ProceduralGrid" in fn:
            return with_def("[0xFF2B6CB0, 0xFF1E293B]" if is_normal else "colors_u32", "palette RGBA8 della griglia")
        return with_def("[(0.2, 0.7, 1.0, 1.0), (1.0, 0.45, 0.25, 1.0)]" if is_normal else "colors", "colori RGBA (riciclati se più corti)")
    if n == "radius":
        if "Bloom" in fn:
            return with_def("1.5" if use_non_default else "1.0", "raggio diffusione bloom in (0.0, 8.0]")
        return with_def("220.0" if "Light" in fn else ("80.0" if "Orbit" in fn else "14.0"), "raggio in pixel")
    if n == "radii":
        return with_def("[8.0, 12.0, 16.0]" if is_normal else "radii", "raggi in pixel")
    if n == "thickness":
        return with_def("3.0", "spessore del bordo in pixel")
    if n == "thicknesses":
        return with_def("[2.0, 3.0, 4.0]" if is_normal else "thicknesses", "spessori bordo in pixel")
    if n == "filled":
        return with_def("1" if not use_non_default else "0", "1 = interno pieno, 0 = solo contorno")
    if n == "fills":
        return with_def("[1, 0, 1]" if is_normal else "fills", "1 = pieno, 0 = contorno")
    if n == "height":
        if "LoadRGBA" in fn:
            return with_def("64", "altezza texture in pixel")
        if "Reflection" in fn:
            return with_def("180.0", "altezza del rettangolo riflettente in pixel")
        return with_def("28.0", "altezza estrusione 2.5D in pixel")
    if n == "lean_x":
        return with_def("0.25", "inclinazione orizzontale 2.5D")
    if n == "shade_front":
        return with_def("0.70", "ombreggiatura faccia frontale")
    if n == "shade_side":
        return with_def("0.42", "ombreggiatura facce laterali")
    if n == "bevel":
        return with_def("0.40", "intensità smusso spigoli 2.5D")
    if n == "extrudes":
        return with_def("[(24.0, 0.15, 0.65, 0.45, 0.35)]" if is_normal else "extrudes", "parametri estrusione 2.5D")
    if n == "z":
        return with_def("5", "livello Z-order (più alto = davanti)")
    if n == "zs":
        return with_def("[1, 2, 3]" if is_normal else "zs", "profondità Z per elemento")
    if n == "degrees":
        if "Batch" in fn:
            return with_def("[15.0, 30.0, 45.0]" if is_normal else "degrees", "angoli di rotazione in gradi")
        return with_def("35.0", "angolo di rotazione in gradi")
    if n == "angle_deg":
        return with_def("45.0", "direzione del fascio in gradi")
    if n == "inner_deg":
        return with_def("20.0", "semi-angolo interno cono luce (°)")
    if n == "outer_deg":
        return with_def("42.0", "semi-angolo esterno cono luce (°)")
    if n == "sx":
        return with_def("1.5", "scala orizzontale")
    if n == "sy":
        return with_def("1.25", "scala verticale")
    if n == "scale":
        return with_def("1.5", "fattore di scala")
    if n == "sxy":
        return with_def("[(1.2, 1.2), (1.5, 1.0)]" if is_normal else "sxy", "fattori di scala (sx, sy)")
    if n == "scales":
        return with_def("[1.0, 1.25, 1.5]" if is_normal else "scales", "fattori di scala")
    if n == "mask":
        if "DataBatch" in fn:
            return with_def("PBE_DATA_POSITION | PBE_DATA_COLOR", "bitmask gruppi dati da applicare")
        if "RectWindowEvent" in fn:
            return with_def("RECT_WINDOW_TOUCH | RECT_WINDOW_WITH_INFO", "bitmask contatto bordi finestra")
        if "Color" in fn:
            return with_def("15", "bitmask canali RGBA (15 = tutti)")
        if "Size" in fn or "Sizing" in fn or ("Scale" in fn and module_id == "PBE_LINE"):
            pref = "LINE" if module_id == "PBE_LINE" else ("SPRITE" if module_id in ("PBE_SPRITE", "PBE_MEDIA") else "RECT")
            return with_def(f"{pref}_SIZE_W | {pref}_SIZE_H", "bitmask dimensioni W/H")
        pref = "LINE" if module_id == "PBE_LINE" else ("TEXT" if module_id == "PBE_TEXT" else ("SPRITE" if module_id in ("PBE_SPRITE", "PBE_MEDIA") else "RECT"))
        return with_def(f"{pref}_MOVE_X | {pref}_MOVE_Y", "bitmask assi X/Y")
    if n == "speed":
        if "MediaGif" in fn:
            return with_def("1.5", "moltiplicatore velocità riproduzione GIF")
        if "TransparencyTo" in fn:
            return with_def("1.2", "velocità variazione alpha al secondo")
        if "Orbit" in fn:
            return with_def("1.57", "velocità angolare in RADIANTI/secondo (1.57 ≈ 90°/s)")
        return with_def("180.0", "velocità in pixel/secondo")
    if n == "speeds":
        return with_def("[120.0, 180.0, 240.0]" if is_normal else "speeds", "velocità per elemento")
    if n == "max_alpha":
        return with_def("0.25", "alpha finale obiettivo (0.0–1.0)")
    if n == "max_alpha_speed":
        return with_def("[(0.2, 0.8), (1.0, 0.5)]" if is_normal else "alpha_pairs", "coppie (max_alpha, velocità)")
    if n == "interval":
        return with_def("0.35", "intervallo cambio colore in secondi")
    if n == "intervals":
        return with_def("[0.25, 0.5, 0.75]" if is_normal else "intervals", "intervalli in secondi")
    if n == "stagger":
        return with_def("True" if is_normal else "PBE_BATCH_STAGGER", "sfasa l'indice colore iniziale per elemento")
    if n == "swsh":
        return with_def("[(30.0, 20.0), (-15.0, 10.0)]" if is_normal else "swsh", "velocità crescita (dw, dh) px/s")
    if n == "xy":
        return with_def("[(40, 40), (140, 40), (240, 40)]" if is_normal else "xy", "posizioni (x, y) in pixel")
    if n == "wh":
        return with_def("[(48, 48), (64, 48), (48, 64)]" if is_normal else "wh", "dimensioni (w, h) in pixel")
    if n in ("xs", "x_arr", "base_x"):
        return with_def("xs", "buffer float32 delle coordinate X")
    if n in ("ys", "y_arr", "base_y"):
        return with_def("ys", "buffer float32 delle coordinate Y")
    if n == "palette":
        return with_def("palette", "palette colori RGBA contigua")
    if n in ("data", "records"):
        if "PointLight" in fn or "SpotLight" in fn:
            return with_def("records", "buffer record float32 delle luci")
        return with_def("records", "buffer record dati (8 float per elemento)")
    if n == "text":
        return with_def('"Punteggio: 100"', "testo UTF-16 da visualizzare")
    if n == "texts":
        return with_def('["HP", "MP", "XP"]' if is_normal else "texts", "stringhe di testo del batch")
    if n == "font":
        return with_def('"Segoe UI"', "nome del font di sistema Windows")
    if n == "fonts":
        return with_def('["Segoe UI"]' if is_normal else "fonts", "nomi font del batch")
    if n == "size":
        return with_def("28.0", "dimensione font in pixel")
    if n == "sizes":
        return with_def("[24.0, 28.0, 32.0]" if is_normal else "sizes", "dimensioni font in pixel")
    if n == "prefix":
        return with_def('"Punteggio: {}"', "stringa formato con un solo segnaposto '{}' per int64")
    if n == "prefixes":
        return with_def('["P1: {}", "P2: {}", "P3: {}"]' if is_normal else "prefixes", "stringhe formato con '{}' per i contatori")
    if n == "format" and "Counter" in fn:
        return with_def('"Punteggio: {}"', "stringa formato UTF-16 con un solo '{}'")
    if n == "value":
        if "Material" in fn:
            return with_def("PBE_MATERIAL_LIT", "materiale LIT (illuminato) o UNLIT")
        if "Space" in fn:
            return with_def("PBE_SPACE_HUD", "spazio WORLD (camera) o HUD (schermo)")
        return with_def("100", "valore numerico iniziale")
    if n == "values":
        if "Material" in fn:
            return with_def("[PBE_MATERIAL_LIT, PBE_MATERIAL_UNLIT]" if is_normal else "values", "materiali per elemento")
        if "Space" in fn:
            return with_def("[PBE_SPACE_WORLD, PBE_SPACE_HUD]" if is_normal else "values", "spazi coordinate per elemento")
        if "Counter" in fn:
            return with_def("[10, 20, 30]" if is_normal else "values", "valori iniziali int64")
        return with_def("[1.0, 2.0, 3.0]" if is_normal else "values", "valori numerici da convertire")
    if n == "delta":
        return with_def("10", "incremento da sommare al contatore")
    if n == "deltas":
        return with_def("[5, -2, 10]" if is_normal else "deltas", "incrementi int64 per contatore")
    if n == "path":
        if module_id == "PBE_AUDIO":
            ext = "mp3" if "Mp3" in fn else "wav"
            return with_def(f'"assets/audio.{ext}"', f"percorso del file {ext.upper()}")
        if module_id == "PBE_MEDIA":
            return with_def('"assets/anim.gif"', "percorso del file GIF")
        if "NormalMap" in fn:
            return with_def('"assets/hero_normal.png"', "percorso della normal map")
        return with_def('"assets/hero.png"', "percorso immagine PNG/JPEG")
    if n == "paths":
        return with_def('["assets/a.png", "assets/b.png"]' if is_normal else "paths", "percorsi file immagine")
    if n == "tex_id":
        return with_def("tex_id", "ID texture da FSpriteLoad")
    if n == "tex_ids":
        return with_def("[tex_id]" if is_normal else "tex_ids", "ID texture per elemento")
    if n == "normal_map_id":
        return with_def("nmap_id", "ID normal map da FSpriteNormalMapLoad")
    if n == "normal_map_ids":
        return with_def("[nmap_id, nmap_id, nmap_id]" if is_normal else "nmap_ids", "ID normal map per Sprite")
    if n == "asset_id":
        return with_def("gif_asset", "ID asset GIF da FMediaGifLoad")
    if n == "asset_ids":
        return with_def("[gif_asset]" if is_normal else "asset_ids", "ID asset GIF per elemento")
    if n == "sprite_id":
        return with_def("30", "ID dello Sprite GIF")
    if n == "sprite_ids":
        return with_def("[30, 31, 32]" if is_normal else "sprite_ids", "ID degli Sprite GIF")
    if n == "frame_index":
        return with_def("2", "indice fotogramma (0-based)")
    if n == "loop_limit":
        return with_def("3" if use_non_default else "0", "limite cicli (0 = infinito)")
    if n == "loop_limits":
        return with_def("[0, 2, 1]" if is_normal else "loop_limits", "limiti cicli (0 = infinito)")
    if n == "track_id":
        return with_def("track", "ID traccia da FAudioLoadWav / FAudioLoadMp3")
    if n == "loop":
        return with_def("True" if is_normal else "1", "ripetizione continua in loop")
    if n == "volume":
        return with_def("0.75", "volume tra 0.0 (muto) e 1.0 (massimo)")
    if n == "pan":
        return with_def("-0.25", "bilanciamento stereo (-1.0 sx, 0.0 centro, 1.0 dx)")
    if n == "u0":
        return with_def("0.0", "UV sinistro (0.0–1.0)")
    if n == "v0":
        return with_def("0.0", "UV superiore (0.0–1.0)")
    if n == "u1":
        return with_def("0.5", "UV destro (0.0–1.0)")
    if n == "v1":
        return with_def("0.5", "UV inferiore (0.0–1.0)")
    if n == "uvs":
        return with_def("[(0.0, 0.0, 0.5, 0.5)]" if is_normal else "uvs", "rettangoli UV (u0, v0, u1, v1)")
    if n == "crops":
        return with_def("[(0, 0, 32, 32)]" if is_normal else "crops", "aree di ritaglio in pixel (x, y, w, h)")
    if n == "pixels":
        return with_def("rgba_bytes", "buffer pixel RGBA8 (4 byte/pixel)")
    if n == "stride":
        return with_def("256", "byte per riga (0 = larghezza * 4)")
    if n == "width":
        if "LoadRGBA" in fn:
            return with_def("64", "larghezza immagine in pixel")
        if "Reflection" in fn:
            return with_def("320.0", "larghezza del rettangolo riflettente in pixel")
        return with_def("6.0", "spessore stroke in pixel")
    if n == "widths":
        return with_def("[3.0, 5.0, 8.0]" if is_normal else "widths", "spessori stroke in pixel")
    if n == "points":
        if "HitTestBatch" in fn:
            return with_def("[(120, 80), (200, 150), (320, 90)]" if is_normal else "pts", "coordinate (x, y) dei punti di test")
        if "ScreenToWorld" in fn or "WorldToScreen" in fn:
            return with_def("[(320.0, 240.0), (640.0, 360.0)]", "lista di punti (x, y) da convertire")
        return with_def("[(60.0, 80.0), (220.0, 140.0), (340.0, 60.0)]" if is_normal else "pts", "sequenza di punti (x, y)")
    if n in ("commands", "path_or_commands"):
        return with_def('[("M", 40.0, 40.0), ("L", 220.0, 40.0), ("Q", 280.0, 120.0, 180.0, 180.0), ("Z",)]', "comandi path M/L/Q/C/Z")
    if n == "closed":
        return with_def("True" if is_normal else "1", "chiude il percorso collegando ultimo e primo punto")
    if n == "cap":
        return with_def("PBE_LINE_CAP_SQUARE" if use_non_default else "PBE_LINE_CAP_ROUND", "stile estremità (BUTT, ROUND, SQUARE)")
    if n == "caps":
        return with_def("[PBE_LINE_CAP_ROUND, PBE_LINE_CAP_SQUARE]" if is_normal else "caps", "stili cap per linea")
    if n == "join":
        return with_def("PBE_LINE_JOIN_BEVEL" if use_non_default else "PBE_LINE_JOIN_ROUND", "stile giunzione (MITER, ROUND, BEVEL)")
    if n == "joins":
        return with_def("[PBE_LINE_JOIN_ROUND, PBE_LINE_JOIN_MITER]" if is_normal else "joins", "stili join per linea")
    if n == "miter_limit":
        return with_def("6.0" if use_non_default else "4.0", "limite rapporto miter prima del bevel")
    if n == "miter_limits":
        return with_def("[4.0, 6.0]" if is_normal else "miters", "limiti miter per linea")
    if n == "tolerance":
        return with_def("0.20" if use_non_default else "PBE_LINE_DEFAULT_TOLERANCE", "tolleranza appiattimento Bézier in pixel")
    if n == "pattern":
        return with_def("[14.0, 6.0]" if is_normal else "dash_pat", "lunghezze pieno/vuoto del tratteggio (px)")
    if n == "offset":
        return with_def("4.0", "sfasamento iniziale (px o offset affine)")
    if n == "stops":
        if module_id == "PBE_LINE":
            return with_def("[(0.0, (0.1, 0.7, 1.0, 1.0)), (1.0, (1.0, 0.3, 0.5, 1.0))]", "fermate gradiente (offset, (r, g, b, a))")
        return with_def("(0.1, 0.6, 1.0, 1.0), (1.0, 0.35, 0.2, 1.0)" if is_normal else "stops_buf", "colori fermate gradiente RGBA")
    if n == "callback":
        return with_def("on_event", "funzione callback Python")
    if n == "collider_id":
        return with_def("20", "ID dell'oggetto hitbox bersaglio")
    if n == "collider_ids":
        return with_def("[20, 21, 22]" if is_normal else "collider_ids", "ID bersaglio accoppiati")
    if n == "event":
        if "Key" in fn:
            return with_def("EVENT_PRESS", "tipo evento tastiera (PRESS/RELEASE/REPEAT)")
        if "Window" in fn:
            return with_def("WINDOW_RESIZE", "tipo evento finestra")
        return with_def("MOUSE_CLICKED", "tipo evento mouse")
    if n == "key":
        return with_def("KEY_SPACE", "codice tasto virtuale KEY_*")
    if n == "button":
        return with_def("MOUSE_LEFT", "pulsante mouse (MOUSE_LEFT/RIGHT/MIDDLE)")
    if n == "target":
        return with_def("win", "finestra HWND o ID Rect bersaglio")
    if n == "target_ptr":
        return with_def("PBE_TARGET_PRIMARY", "finestra principale, HWND o ID Rect")
    if n == "targets":
        if module_id == "PBE_WORLD":
            return with_def("[(PBE_WORLD_TEXT, 20), (PBE_WORLD_RECT, 21)]", "coppie (tipo, id) dei bersagli")
        return with_def("[20, 21, 22]" if is_normal else "targets", "ID bersaglio per elemento")
    if n in ("object_type", "kind", "kind_a"):
        return with_def("PBE_WORLD_RECT" if module_id != "PBE_EVENT" else "PBE_WIDGET_RECT", "tipo oggetto (0=Rect, 1=Text, 2=Sprite/GIF, 3=Line)")
    if n in ("target_type", "kind_b"):
        return with_def("PBE_WORLD_SPRITE", "tipo oggetto bersaglio")
    if n in ("object_id", "id_a"):
        return with_def("10", "ID del primo oggetto")
    if n in ("target_id", "id_b"):
        return with_def("20", "ID dell'oggetto bersaglio")
    if n == "target_ids":
        return with_def("[20, 21, 22]" if is_normal else "target_ids", "ID bersaglio nel batch")
    if n == "objects":
        return with_def("[(PBE_WORLD_RECT, 10), (PBE_WORLD_SPRITE, 11)]", "coppie (tipo, id) degli oggetti")
    if n in ("threshold", "alpha_threshold"):
        if "Bloom" in fn:
            return with_def("0.80", "soglia di luminanza per il bloom")
        return with_def("128", "soglia alpha (0–255)")
    if n == "chain_id":
        return with_def("1", "ID univoco della catena")
    if n == "chain_ids":
        return with_def("[1, 2]" if is_normal else "chain_ids", "ID delle catene")
    if n == "head_id":
        return with_def("10", "ID dell'oggetto testa")
    if n == "segment_id":
        return with_def("14", "ID del segmento da accodare")
    if n == "segment_ids":
        return with_def("[11, 12, 13]" if is_normal else "segment_ids", "ID dei segmenti della coda")
    if n == "spacing":
        return with_def("22.0", "distanza in pixel tra segmenti")
    if n == "phase":
        return with_def("0.785", "angolo iniziale di fase in RADIANTI (0.785 ≈ 45°)")
    if n == "phases":
        return with_def("[0.0, 3.14159]" if is_normal else "phases", "angoli di fase iniziali in RADIANTI")
    if n == "enabled":
        if "VSync" in fn:
            return with_def("PBE_VSYNC_ON", "PBE_VSYNC_ON (1) o PBE_VSYNC_OFF (0)")
        return with_def("True" if is_normal and "bool" in ptype else "1", "1/True attiva, 0/False disattiva")
    if n == "intensity":
        return with_def("1.4", "intensità dell'effetto/luce")
    if n == "falloff":
        return with_def("2.0", "esponente attenuazione luce")
    if n == "ambient_r":
        return with_def("0.18", "rosso luce ambientale (0.0–1.0)")
    if n == "ambient_g":
        return with_def("0.20", "verde luce ambientale (0.0–1.0)")
    if n == "ambient_b":
        return with_def("0.28", "blu luce ambientale (0.0–1.0)")
    if n == "ambient_intensity":
        return with_def("0.35", "intensità luce ambientale")
    if n == "softness":
        return with_def("6.0" if "Shadow" in fn else "0.55", "morbidezza effetto (ombre: 0–64 px)")
    if n == "soft_knee":
        return with_def("0.5", "ginocchio morbido bloom [0.0, 1.0]")
    if n == "roundness":
        return with_def("0.8", "rotondità vignettatura (0.0–1.0)")
    if n == "blur":
        return with_def("2.5", "raggio sfocatura riflesso (px)")
    if n == "opacity":
        return with_def("0.55", "opacità riflesso (0.0–1.0)")
    if n in ("fade", "fade_distance"):
        return with_def("140.0", "distanza dissolvenza riflesso (px)")
    if n == "plane_y":
        return with_def("420.0", "coordinata Y del piano riflettente")
    if n == "tint_r":
        return with_def("0.85", "tinta rossa riflesso")
    if n == "tint_g":
        return with_def("0.92", "tinta verde riflesso")
    if n == "tint_b":
        return with_def("1.00", "tinta blu riflesso")
    if n == "x0":
        return with_def("40.0", "coordinata X iniziale")
    if n == "y0":
        return with_def("40.0", "coordinata Y iniziale")
    if n == "x1":
        return with_def("360.0", "coordinata X finale")
    if n == "y1":
        return with_def("240.0", "coordinata Y finale")
    if n == "depth":
        return with_def("120.0", "profondità pannello riflettente (px)")
    if n == "side":
        return with_def("1.0", "lato riflessione (+1.0 o -1.0)")
    if n == "offset_x":
        return with_def("12.0", "offset orizzontale (px)")
    if n == "offset_y":
        return with_def("-8.0", "offset verticale (px)")
    if n == "offsets":
        return with_def("[(0.0, -16.0), (12.0, 0.0)]" if is_normal else "offsets", "offset (x, y) per luce")
    if n == "fps":
        return with_def("120", "target FPS (0 = illimitato)")
    if n == "frames":
        return with_def("1", "frame massimi in coda GPU")
    if n == "format":
        return with_def("PBE_RECT_GPU_RGBA8", "formato GPU dei rettangoli")
    if n == "stage":
        return with_def("PBE_PROFILE_GPU", "fase profiler da leggere")
    if n == "cols":
        return with_def("20", "numero di colonne della griglia")
    if n == "tile_w":
        return with_def("24.0", "larghezza cella in pixel")
    if n == "tile_h":
        return with_def("24.0", "altezza cella in pixel")
    if n == "ox":
        return with_def("16.0", "scroll orizzontale griglia (px)")
    if n == "oy":
        return with_def("8.0", "scroll verticale griglia (px)")
    if n == "zoom":
        return with_def("1.25", "zoom camera (1.0 = nativo)")
    if n == "rotation":
        return with_def("5.0", "rotazione camera in gradi")
    if n == "dx_px":
        return with_def("24.0", "spostamento relativo X")
    if n == "dy_px":
        return with_def("-12.0", "spostamento relativo Y")
    if n == "world_x":
        return with_def("640.0", "coordinata mondo X")
    if n == "world_y":
        return with_def("360.0", "coordinata mondo Y")
    if n == "screen_x":
        return with_def("480.0", "coordinata schermo client X")
    if n == "screen_y":
        return with_def("270.0", "coordinata schermo client Y")
    if n == "min_x":
        return with_def("0.0", "limite minimo X del mondo")
    if n == "min_y":
        return with_def("0.0", "limite minimo Y del mondo")
    if n == "max_x":
        return with_def("2560.0", "limite massimo X del mondo")
    if n == "max_y":
        return with_def("1440.0", "limite massimo Y del mondo")
    if n == "smooth":
        return with_def("0.15", "smorzamento inseguimento (0.0 = istantaneo)")
    if n == "amplitude":
        return with_def("10.0", "ampiezza shake in pixel")
    if n == "duration":
        return with_def("0.4", "durata shake in secondi")
    if n == "frequency":
        return with_def("28.0", "frequenza oscillazione in Hz")
    if n == "z_min":
        return with_def("-10", "Z minimo della banda parallasse")
    if n == "z_max":
        return with_def("-1", "Z massimo della banda parallasse")
    if n == "fx":
        return with_def("0.4", "fattore parallasse X")
    if n == "fy":
        return with_def("0.3", "fattore parallasse Y (None = fx)")
    if n == "knee":
        return with_def("0.5", "soft knee della soglia bloom")
    if n == "mode":
        return with_def("PBE_TONEMAP_ACES", "operatore tone mapping GPU")
    if n == "exposure":
        return with_def("1.1", "esposizione HDR")
    if n == "event_id":
        return with_def("ev_id", "ID evento da FNew*Event")
    if n == "rect_id":
        return with_def("10", "ID del Rect monitorato")
    if n == "seed":
        return with_def("42", "seme deterministico uint32")
    if n == "lo":
        return with_def("(0.1, 0.2, 0.3, 1.0)" if "Color" in fn else "0.0", "limite inferiore")
    if n == "hi":
        return with_def("(0.9, 0.9, 1.0, 1.0)" if "Color" in fn else "100.0", "limite superiore")
    if n == "start":
        return with_def("0.0", "valore/angolo iniziale")
    if n == "stop":
        return with_def("1.0", "valore finale")
    if n == "span":
        return with_def("1.0", "ampiezza arco in giri (1.0 = 360°)")
    if n == "cx":
        return with_def("480.0", "centro X in pixel")
    if n == "cy":
        return with_def("270.0", "centro Y in pixel")
    if n == "rx":
        return with_def("140.0", "raggio orizzontale (px)")
    if n == "ry":
        return with_def("100.0", "raggio verticale (px; None = rx)")
    if n == "sat":
        return with_def("0.9", "saturazione HSV (0.0–1.0)")
    if n == "val":
        return with_def("1.0", "luminosità HSV (0.0–1.0)")
    if n == "hue0":
        return with_def("0.1", "tinta iniziale in giri (0.0–1.0)")
    if n == "hue_span":
        return with_def("0.8", "ampiezza spettro tinte in giri")
    if n == "src":
        return with_def("pattern_buf", "buffer ctypes sorgente da ripetere")
    if n == "group":
        return with_def("4", "elementi per gruppo logico (es. 4 per RGBA)")
    if n == "clear_mask":
        return with_def("0", "flag da azzerare")
    if n == "set_mask":
        return with_def("SPRITE_FLIP_X", "flag da impostare")
    if n == "debug":
        return with_def("1", "1 = disegna hitbox debug, 0 = off")
    if n == "cb_ptr":
        return with_def("cb_ptr", "puntatore c_void_p alla callback C")
    if n == "hook_ptr":
        return with_def("hook_ptr", "puntatore c_void_p release hook")
    if n.startswith("n_"):
        return with_def("3", f"numero di elementi nel buffer {n[2:]}")
    if n.startswith("out"):
        return with_def(n, f"buffer ctypes di uscita '{n}'")
    if n in ("buf", "in_data", "in_xy", "rgba8_colors", "cmds", "vertices", "ts", "lo_rgba", "hi_rgba"):
        return with_def(n, f"buffer ctypes '{n}'")
    if n == "nbytes":
        return with_def("len(buf)", "dimensione in byte del buffer")
    if n == "buf_bytes":
        return with_def("len(out_rgba)", "capacità in byte del buffer RGBA8")
    if n == "src_bytes":
        return with_def("16", "byte per singolo gruppo sorgente")
    if n == "vertex_count":
        return with_def("4", "numero di vertici del poligono")
    if n == "dx" and module_id == "PBE_PACK":
        return with_def("32.0", "passo X tra colonne (px)")
    if n == "dy" and module_id == "PBE_PACK":
        return with_def("32.0", "passo Y tra righe (px)")
    if "float" in ptype:
        return with_def("1.0", f"valore float per {n}")
    if "int" in ptype or "uint" in ptype:
        return with_def("1", f"valore intero per {n}")
    return with_def(n, f"parametro {n}")


def generate_examples(
    name: str,
    module_id: str,
    is_normal: bool,
    params: list[dict[str, Any]],
) -> tuple[str, str]:
    """Generate both a minimal example and a full all-parameters example with clear Italian comments."""
    # Determine imports needed
    imports = [name]
    req_params = [p for p in params if p["required"]]
    opt_params = [p for p in params if not p["required"]]

    # Helper to gather constant names referenced in expressions
    known_consts = (
        "PBE_WINDOWED", "PBE_BORDERLESS", "PBE_VSYNC_ON", "PBE_RECT_GPU_RGBA8",
        "PBE_PROFILE_GPU", "PBE_TONEMAP_ACES", "PBE_MATERIAL_LIT", "PBE_MATERIAL_UNLIT",
        "PBE_SPACE_WORLD", "PBE_SPACE_HUD", "PBE_DATA_POSITION", "PBE_DATA_COLOR",
        "PBE_BATCH_STAGGER", "PBE_WORLD_RECT", "PBE_WORLD_TEXT", "PBE_WORLD_SPRITE",
        "PBE_WIDGET_RECT", "PBE_LINE_CAP_ROUND", "PBE_LINE_CAP_SQUARE",
        "PBE_LINE_JOIN_ROUND", "PBE_LINE_JOIN_BEVEL", "PBE_LINE_DEFAULT_TOLERANCE",
        "RECT_MOVE_X", "RECT_MOVE_Y", "RECT_SIZE_W", "RECT_SIZE_H",
        "TEXT_MOVE_X", "TEXT_MOVE_Y", "SPRITE_MOVE_X", "SPRITE_MOVE_Y",
        "SPRITE_SIZE_W", "SPRITE_SIZE_H", "SPRITE_FLIP_X", "SPRITE_NEAREST",
        "LINE_MOVE_X", "LINE_MOVE_Y", "LINE_SIZE_W", "LINE_SIZE_H",
        "EVENT_PRESS", "KEY_SPACE", "MOUSE_LEFT", "MOUSE_CLICKED",
        "WINDOW_RESIZE", "RECT_WINDOW_TOUCH", "RECT_WINDOW_WITH_INFO",
        "PBE_TARGET_PRIMARY",
    )

    def collect_imports(exprs: list[str]) -> list[str]:
        found = [name]
        joined = " ".join(exprs)
        for c in known_consts:
            if re.search(rf"\b{c}\b", joined) and c not in found:
                found.append(c)
        return found

    # Build minimal call arguments (required params only; for NORMAL *args like FPackGradient include 2 stops)
    min_args: list[tuple[str, str, str]] = []
    for p in req_params:
        expr, note = sample_value(p["name"], p["type"], module_id, name, is_normal, None, False)
        min_args.append((p["name"], expr, note))

    # Build full call arguments (ALL parameters explicitly passed with non-default or explicit values + comments!)
    full_args: list[tuple[str, str, str, bool]] = []
    for p in params:
        is_opt = not p["required"]
        expr, note = sample_value(
            p["name"], p["type"], module_id, name, is_normal, p["defaultValue"], use_non_default=is_opt
        )
        full_args.append((p["name"], expr, note, p["keywordOnly"] or is_opt))

    # Optional short buffer prelude for MAX functions or special helpers
    def build_prelude(arg_list: list[tuple[str, str, ...]], full: bool) -> list[str]:
        lines: list[str] = []
        used_exprs = {a[1] for a in arg_list}
        # Contextual prerequisite hints so beginners never wonder where dx/win/track come from
        if full:
            prereqs: list[str] = []
            if "dx" in used_exprs and name not in ("FDx12Init", "Dx12Init"):
                prereqs.append("dx = FDx12Init(win, 0.05, 0.06, 0.09, 1.0)")
            if "win" in used_exprs and name not in ("FWindow", "Window"):
                prereqs.append('win = FWindow(None, "App", 80, 60, 1280, 720)')
            if "track" in used_exprs:
                prereqs.append('track = FAudioLoadWav("assets/audio.wav")')
            if "tex_id" in used_exprs:
                prereqs.append('tex_id = FSpriteLoad("assets/hero.png")')
            if "gif_asset" in used_exprs:
                prereqs.append('gif_asset = FMediaGifLoad("assets/anim.gif")')
            if prereqs:
                lines.append("# Contesto richiesto: " + "; ".join(prereqs))

        if not is_normal and any(
            k in used_exprs for k in (
                "ids", "xy", "wh", "xs", "ys", "colors", "records", "palette", "out",
                "out_x", "out_y", "out_mask", "out_flags", "out_xy", "out_bounds",
                "out_w", "out_h", "out_x_ptr", "out_cap", "cb_ptr", "rects_arr",
                "rgba8_colors", "speeds", "alphas", "degrees", "zs", "sizes",
                "radii", "thicknesses", "fills", "extrudes", "collider_ids", "targets",
                "target_ids", "segment_ids", "chain_ids", "sprite_ids", "asset_ids",
                "tex_ids", "nmap_ids", "offsets", "uvs", "crops", "flags_buf", "pts",
                "dash_pat", "stops_buf", "cmds", "vertices", "out_rgba", "out_ptr_x",
            )
        ):
            lines.append("import ctypes")
            if "ids" in used_exprs or "collider_ids" in used_exprs or "targets" in used_exprs or "target_ids" in used_exprs or "segment_ids" in used_exprs or "chain_ids" in used_exprs or "sprite_ids" in used_exprs or "asset_ids" in used_exprs or "tex_ids" in used_exprs or "nmap_ids" in used_exprs:
                for nm in ("ids", "collider_ids", "targets", "target_ids", "segment_ids", "chain_ids", "sprite_ids", "asset_ids", "tex_ids", "nmap_ids"):
                    if nm in used_exprs:
                        lines.append(f"{nm} = (ctypes.c_int32 * 3)(10, 11, 12)")
            if "xs" in used_exprs or "ys" in used_exprs:
                lines.append("xs = (ctypes.c_float * 3)(40.0, 140.0, 240.0)")
                lines.append("ys = (ctypes.c_float * 3)(60.0, 60.0, 60.0)")
            if "xy" in used_exprs or "pts" in used_exprs or "offsets" in used_exprs:
                for nm in ("xy", "pts", "offsets"):
                    if nm in used_exprs:
                        lines.append(f"{nm} = (ctypes.c_float * 6)(40.0, 60.0, 140.0, 60.0, 240.0, 60.0)")
            if "wh" in used_exprs or "sxy" in used_exprs or "swsh" in used_exprs or "alpha_pairs" in used_exprs:
                for nm in ("wh", "sxy", "swsh", "alpha_pairs"):
                    if nm in used_exprs:
                        lines.append(f"{nm} = (ctypes.c_float * 6)(48.0, 48.0, 48.0, 48.0, 48.0, 48.0)")
            if "colors" in used_exprs or "palette" in used_exprs or "stops_buf" in used_exprs:
                for nm in ("colors", "palette", "stops_buf"):
                    if nm in used_exprs:
                        lines.append(f"{nm} = (ctypes.c_float * 12)(0.2, 0.7, 1.0, 1.0,  1.0, 0.5, 0.2, 1.0,  0.3, 0.9, 0.5, 1.0)")
            if "rgba8_colors" in used_exprs or "colors_u32" in used_exprs:
                nm = "rgba8_colors" if "rgba8_colors" in used_exprs else "colors_u32"
                lines.append(f"{nm} = (ctypes.c_uint32 * 3)(0xFFFFAA33, 0xFF33AAFF, 0xFF66EE88)")
            if "records" in used_exprs:
                lines.append("records = (ctypes.c_float * 24)()  # record contigui riempiti con Pack*Data")
            for nm in ("speeds", "alphas", "degrees", "sizes", "radii", "thicknesses", "widths", "scales", "intervals", "miters", "phases", "dash_pat", "ts"):
                if nm in used_exprs:
                    lines.append(f"{nm} = (ctypes.c_float * 3)(1.0, 1.5, 2.0)")
            for nm in ("zs", "fills", "values", "deltas"):
                if nm in used_exprs:
                    ct = "c_int64" if nm == "deltas" else "c_int32"
                    lines.append(f"{nm} = (ctypes.{ct} * 3)(1, 2, 3)")
            for nm in ("caps", "joins", "loop_limits", "flags_buf"):
                if nm in used_exprs:
                    lines.append(f"{nm} = (ctypes.c_uint32 * 3)(1, 1, 1)")
            if "extrudes" in used_exprs:
                lines.append("extrudes = (ctypes.c_float * 5)(24.0, 0.15, 0.62, 0.45, 0.35)")
            if "uvs" in used_exprs or "crops" in used_exprs:
                nm = "uvs" if "uvs" in used_exprs else "crops"
                lines.append(f"{nm} = (ctypes.c_float * 4)(0.0, 0.0, 1.0, 1.0)")
            if "out" in used_exprs:
                if "Id" in name or "ToInt32" in name:
                    lines.append("out = (ctypes.c_int32 * 100)()")
                elif "I64" in name:
                    lines.append("out = (ctypes.c_int64 * 100)()")
                else:
                    lines.append("out = (ctypes.c_float * 400)()")
            if "out_x" in used_exprs and "out_y" in used_exprs:
                lines.append("out_x, out_y = (ctypes.c_float * 100)(), (ctypes.c_float * 100)()")
            if "out_mask" in used_exprs:
                lines.append("out_mask = (ctypes.c_uint8 * 3)()")
            if "out_flags" in used_exprs:
                lines.append("out_flags = (ctypes.c_int32 * 3)()")
            if "out_xy" in used_exprs:
                lines.append("out_xy = (ctypes.c_float * 6)()")
            if "out_bounds" in used_exprs:
                lines.append("out_bounds = (ctypes.c_float * 4)()")
            if "out_w" in used_exprs and "out_h" in used_exprs:
                lines.append("w_val, h_val = ctypes.c_uint32(), ctypes.c_uint32()")
                lines.append("out_w, out_h = ctypes.byref(w_val), ctypes.byref(h_val)")
            if "out_x_ptr" in used_exprs:
                lines.append("bx, by, bw, bh = (ctypes.c_float(), ctypes.c_float(), ctypes.c_float(), ctypes.c_float())")
                lines.append("out_x_ptr, out_y_ptr, out_w_ptr, out_h_ptr = map(ctypes.byref, (bx, by, bw, bh))")
            if "out_cap" in used_exprs:
                lines.append("cap_v, join_v, miter_v = ctypes.c_uint32(), ctypes.c_uint32(), ctypes.c_float()")
                lines.append("out_cap, out_join, out_miter = map(ctypes.byref, (cap_v, join_v, miter_v))")
            if "out_ptr_x" in used_exprs:
                lines.append("px, py, pc = ctypes.POINTER(ctypes.c_float)(), ctypes.POINTER(ctypes.c_float)(), ctypes.POINTER(ctypes.c_uint32)()")
                lines.append("out_ptr_x, out_ptr_y, out_ptr_c = map(ctypes.byref, (px, py, pc))")
            if "cb_ptr" in used_exprs:
                lines.append("cb_native = ctypes.CFUNCTYPE(None, ctypes.c_int32, ctypes.c_int32)(lambda a, b: None)")
                lines.append("cb_ptr = ctypes.cast(cb_native, ctypes.c_void_p)")
            if "rects_arr" in used_exprs:
                lines.append("from PyBitEngine import RECT")
                lines.append("rects_arr = (RECT * 1)(RECT(40, 40, 240, 180))")
            if "cmds" in used_exprs:
                lines.append("cmds = (ctypes.c_uint8 * 3)(0, 1, 4)  # MOVE, LINE, CLOSE")
            if "vertices" in used_exprs:
                lines.append("vertices = (ctypes.c_float * 8)(100.0, 100.0, 220.0, 100.0, 220.0, 200.0, 100.0, 200.0)")
            if "out_rgba" in used_exprs:
                lines.append("out_rgba = (ctypes.c_uint8 * (1280 * 720 * 4))()")
        elif "on_event" in used_exprs:
            lines.append("def on_event(*args):")
            lines.append("    pass  # gestisci qui l'evento o la collisione")
        return lines

    # Format minimal example
    min_imp = collect_imports([e for _, e, _ in min_args])
    min_lines = [f"from PyBitEngine import {', '.join(min_imp)}"]
    min_prelude = build_prelude(min_args, full=False)
    if min_prelude:
        min_lines.extend(min_prelude)
    if not min_args:
        min_lines.append(f"res = {name}()")
    elif len(min_args) <= 4 and sum(len(e) for _, e, _ in min_args) < 55:
        call_str = ", ".join(e for _, e, _ in min_args)
        opt_word = "parametro opzionale" if len(opt_params) == 1 else "parametri opzionali"
        note_opt = f"  # usa i valori di default per {len(opt_params)} {opt_word}" if opt_params else ""
        min_lines.append(f"res = {name}({call_str}){note_opt}")
    else:
        min_lines.append(f"res = {name}(")
        for i, (_, e, _) in enumerate(min_args):
            comma = "," if i < len(min_args) - 1 else ""
            min_lines.append(f"    {e}{comma}")
        min_lines.append(")")
    minimal_code = "\n".join(min_lines)

    # Format full example (ALL parameters in use with explicit Italian inline comments!)
    full_imp = collect_imports([e for _, e, _, _ in full_args])
    full_lines = [f"from PyBitEngine import {', '.join(full_imp)}"]
    full_prelude = build_prelude(full_args, full=True)
    if full_prelude:
        full_lines.extend(full_prelude)

    if not full_args:
        full_lines.append(f"res = {name}()  # nessun parametro richiesto")
    else:
        full_lines.append(f"res = {name}(")
        for i, (pname, expr, note, use_kw) in enumerate(full_args):
            comma = "," if i < len(full_args) - 1 else ""
            if is_normal and use_kw and not pname.startswith("*"):
                piece = f"    {pname}={expr}{comma}"
            else:
                piece = f"    {expr}{comma}"
            pad = max(2, 34 - len(piece))
            full_lines.append(f"{piece}{' ' * pad}# {pname}: {note}")
        full_lines.append(")")
    full_code = "\n".join(full_lines)
    return minimal_code, full_code


def parse_python_func(node: ast.FunctionDef) -> dict[str, Any]:
    """Extract exact parameter metadata (names, types, defaults, keyword-only) from a Python def."""
    args = node.args
    pos_args = list(args.posonlyargs) + list(args.args)
    n_pos = len(pos_args)
    n_def = len(args.defaults)
    first_def_idx = n_pos - n_def

    params: list[dict[str, Any]] = []
    for idx, a in enumerate(pos_args):
        ann = ast.unparse(a.annotation) if a.annotation else "Any"
        if idx >= first_def_idx:
            def_val = ast.unparse(args.defaults[idx - first_def_idx])
            required = False
        else:
            def_val = None
            required = True
        params.append({
            "name": a.arg,
            "type": ann,
            "required": required,
            "defaultValue": def_val,
            "keywordOnly": False,
        })
    if args.vararg:
        a = args.vararg
        ann = ast.unparse(a.annotation) if a.annotation else "Any"
        params.append({
            "name": f"*{a.arg}",
            "type": ann,
            "required": True,
            "defaultValue": None,
            "keywordOnly": False,
        })
    for a, d in zip(args.kwonlyargs, args.kw_defaults):
        ann = ast.unparse(a.annotation) if a.annotation else "Any"
        if d is not None:
            def_val = ast.unparse(d)
            required = False
        else:
            def_val = None
            required = True
        params.append({
            "name": a.arg,
            "type": ann,
            "required": required,
            "defaultValue": def_val,
            "keywordOnly": True,
        })

    ret_ann = ast.unparse(node.returns) if node.returns else None
    sig_parts = []
    kw_started = False
    for p in params:
        if p["keywordOnly"] and not kw_started:
            sig_parts.append("*")
            kw_started = True
        s = p["name"]
        if p["type"] != "Any":
            s += f": {p['type']}"
        if p["defaultValue"] is not None:
            s += f" = {p['defaultValue']}"
        sig_parts.append(s)
    sig = f"({', '.join(sig_parts)})" + (f" -> {ret_ann}" if ret_ann else "")
    return {
        "name": node.name,
        "params": params,
        "signature": sig,
        "retAnn": ret_ann,
        "doc": (ast.get_docstring(node) or "").strip(),
    }


def extract_c_abis(tree: ast.Module) -> tuple[dict[str, tuple[list[str], str]], dict[str, str]]:
    """
    Extract C ABI definitions from a PyBitEngine module AST:
    - _d.Foo.argtypes = (...) / _d.Foo.restype = ...
    - dict definitions like _ABI, _SINGLE_ABI, _BATCH_ABI, _TEXT_BATCH_ABI, _LIGHT_API, _PACK_ABI, _API
    - direct pointer aliases like Foo = _d.Bar
    Returns (abi_by_c_name: {c_name: (argtypes, restype)}, alias_to_c: {py_name: c_name})
    """
    argtypes_map: dict[str, list[str]] = {}
    restype_map: dict[str, str] = {}
    alias_to_c: dict[str, str] = {}

    def walk_stmts(stmts: list[ast.stmt]):
        for stmt in stmts:
            if isinstance(stmt, ast.If):
                walk_stmts(stmt.body)
                walk_stmts(stmt.orelse)
                continue
            if isinstance(stmt, ast.Assign):
                # Check _d.Name.argtypes / _d.Name.restype
                for t in stmt.targets:
                    if isinstance(t, ast.Attribute) and isinstance(t.value, ast.Attribute):
                        if isinstance(t.value.value, ast.Name) and t.value.value.id == "_d":
                            cname = t.value.attr
                            if t.attr == "argtypes":
                                if isinstance(stmt.value, (ast.Tuple, ast.List)):
                                    argtypes_map[cname] = [resolve_ctype(ast.unparse(e)) for e in stmt.value.elts]
                            elif t.attr == "restype":
                                restype_map[cname] = resolve_ctype(ast.unparse(stmt.value))
                    elif isinstance(t, ast.Name):
                        # Dict ABI tables
                        if t.id in ("_API", "_ABI", "_SINGLE_ABI", "_BATCH_ABI", "_TEXT_BATCH_ABI", "_LIGHT_API", "_PACK_ABI") and isinstance(stmt.value, ast.Dict):
                            for k_node, v_node in zip(stmt.value.keys, stmt.value.values):
                                if isinstance(k_node, ast.Constant) and isinstance(k_node.value, str) and isinstance(v_node, (ast.Tuple, ast.List)):
                                    cname = k_node.value
                                    argtypes_map[cname] = [resolve_ctype(ast.unparse(e)) for e in v_node.elts]
                                    restype_map.setdefault(cname, "c_int32")
                        # Direct pointer assignments: Name = _d.CName or getattr(_d, "CName", ...)
                        elif not t.id.startswith("_"):
                            val_src = ast.unparse(stmt.value)
                            m = re.match(r"^_d\.([A-Za-z0-9_]+)$", val_src)
                            if m:
                                alias_to_c[t.id] = m.group(1)
                            else:
                                m2 = re.search(r"getattr\(_d,\s*['\"]([A-Za-z0-9_]+)['\"]", val_src)
                                if m2:
                                    alias_to_c[t.id] = m2.group(1)
                                else:
                                    m3 = re.search(r"_d\.([A-Za-z0-9_]+)\s+if\s+hasattr", val_src)
                                    if m3:
                                        alias_to_c[t.id] = m3.group(1)

    walk_stmts(tree.body)
    abi = {k: (argtypes_map[k], restype_map.get(k, "c_int32")) for k in argtypes_map}
    return abi, alias_to_c


def extract_constants(tree: ast.Module, mod_id: str) -> list[dict[str, str]]:
    consts: list[dict[str, str]] = []
    seen = set()
    for stmt in tree.body:
        if isinstance(stmt, ast.Assign):
            for t in stmt.targets:
                if isinstance(t, ast.Name) and not t.id.startswith("_"):
                    name = t.id
                    if name.isupper() or name.startswith("KEY_"):
                        if name in seen:
                            continue
                        seen.add(name)
                        val = ast.unparse(stmt.value)
                        grp, desc = describe_constant(name, val, mod_id)
                        consts.append({
                            "name": name,
                            "value": val,
                            "module": mod_id,
                            "group": grp,
                            "description": desc,
                        })
    return consts


def get_dynamic_installed(prefix: str, has_collider: bool, has_vis: bool, has_mat: bool, has_space: bool, has_extrude: bool):
    """Return synthetic definitions for install_*_api functions from PBE_COMMON."""
    normals: dict[str, dict[str, Any]] = {}
    max_abis: dict[str, tuple[list[str], str]] = {}

    if has_collider:
        c_abi = {
            "Collider": (["c_int32", "c_int32", "c_uint32", "c_float", "c_float", "c_float", "c_float", "c_void_p"], "c_int32"),
            "ColliderStatic": (["c_int32", "c_int32", "c_uint32", "c_float", "c_float", "c_float", "c_float", "c_void_p"], "c_int32"),
            "ColliderStop": (["c_int32", "c_int32"], "c_int32"),
            "WindowCollider": (["c_int32", "c_void_p", "c_void_p"], "c_int32"),
            "WindowColliderStop": (["c_int32"], "c_int32"),
            "WindowEdgeContact": (["c_int32"], "c_int32"),
            "WindowOutOfBounds": (["c_int32"], "c_int32"),
            "ColliderBatch": (["POINTER(c_int32)", "POINTER(c_int32)", "c_uint32", "c_uint32", "c_float", "c_float", "c_float", "c_float", "c_void_p", "POINTER(c_uint8)"], "c_int32"),
            "ColliderStaticBatch": (["POINTER(c_int32)", "POINTER(c_int32)", "c_uint32", "c_uint32", "c_float", "c_float", "c_float", "c_float", "c_void_p", "POINTER(c_uint8)"], "c_int32"),
            "ColliderStopBatch": (["POINTER(c_int32)", "POINTER(c_int32)", "c_uint32"], "c_int32"),
            "WindowColliderBatch": (["POINTER(c_int32)", "c_uint32", "c_void_p", "c_void_p", "POINTER(c_uint8)"], "c_int32"),
            "WindowColliderStopBatch": (["POINTER(c_int32)", "c_uint32"], "c_int32"),
            "WindowEdgeContactBatch": (["POINTER(c_int32)", "c_uint32", "POINTER(c_int32)"], "c_int32"),
            "WindowOutOfBoundsBatch": (["POINTER(c_int32)", "c_uint32", "POINTER(c_int32)"], "c_int32"),
        }
        for k, v in c_abi.items():
            max_abis[prefix + k] = v

        def mk(fn_name: str, p_list: list[tuple[str, str, bool, str | None]], ret: str = "int"):
            sig_parts = []
            params = []
            for pn, pt, req, dv in p_list:
                params.append({"name": pn, "type": pt, "required": req, "defaultValue": dv, "keywordOnly": False})
                s = pn + (f": {pt}" if pt != "Any" else "") + (f" = {dv}" if dv is not None else "")
                sig_parts.append(s)
            normals[fn_name] = {
                "name": fn_name,
                "params": params,
                "signature": f"({', '.join(sig_parts)}) -> {ret}",
                "retAnn": ret,
                "doc": "",
            }

        mk(f"F{prefix}Collider", [("id", "int", True, None), ("collider_id", "int", True, None), ("callback", "Callable[[], None]", True, None), ("color", "tuple[float, ...] | None", False, "None")])
        mk(f"F{prefix}ColliderStatic", [("id", "int", True, None), ("collider_id", "int", True, None), ("callback", "Callable[[], None]", True, None), ("color", "tuple[float, ...] | None", False, "None")])
        mk(f"F{prefix}ColliderBatch", [("ids", "Sequence[int]", True, None), ("collider_ids", "Sequence[int]", True, None), ("callback", "Callable[[], None]", True, None), ("color", "tuple[float, ...] | None", False, "None")])
        mk(f"F{prefix}ColliderStaticBatch", [("ids", "Sequence[int]", True, None), ("collider_ids", "Sequence[int]", True, None), ("callback", "Callable[[], None]", True, None), ("color", "tuple[float, ...] | None", False, "None")])
        mk(f"F{prefix}ColliderStop", [("id", "int", True, None), ("collider_id", "int", True, None)])
        mk(f"F{prefix}ColliderStopBatch", [("ids", "Sequence[int]", True, None), ("collider_ids", "Sequence[int]", True, None)])
        mk(f"F{prefix}WindowCollider", [("id", "int", True, None), ("window", "HWND", True, None), ("callback", "Callable[[int], None]", True, None)])
        mk(f"F{prefix}WindowColliderBatch", [("ids", "Sequence[int]", True, None), ("window", "HWND", True, None), ("callback", "Callable[[int], None]", True, None)])
        mk(f"F{prefix}WindowColliderStop", [("id", "int", True, None)])
        mk(f"F{prefix}WindowColliderStopBatch", [("ids", "Sequence[int]", True, None)])
        mk(f"F{prefix}WindowEdgeContact", [("id", "int", True, None)])
        mk(f"F{prefix}WindowEdgeContactBatch", [("ids", "Sequence[int]", True, None)], "list[int] | int")
        mk(f"F{prefix}WindowOutOfBounds", [("id", "int", True, None)])
        mk(f"F{prefix}WindowOutOfBoundsBatch", [("ids", "Sequence[int]", True, None)], "list[int] | int")

    if has_vis:
        for suf in ("HideBatch", "ShowBatch"):
            max_abis[prefix + suf] = (["POINTER(c_int32)", "c_uint32"], "c_int32")
            normals[f"F{prefix}{suf}"] = {
                "name": f"F{prefix}{suf}",
                "params": [{"name": "ids", "type": "Sequence[int]", "required": True, "defaultValue": None, "keywordOnly": False}],
                "signature": "(ids: Sequence[int]) -> int",
                "retAnn": "int",
                "doc": "",
            }

    for enabled, suf in ((has_mat, "Material"), (has_space, "Space")):
        if not enabled:
            continue
        max_abis[prefix + suf] = (["c_int32", "c_uint32"], "c_int32")
        max_abis[prefix + suf + "Batch"] = (["POINTER(c_int32)", "c_uint32", "POINTER(c_uint32)", "c_uint32"], "c_int32")
        max_abis[prefix + suf + "Range"] = (["c_int32", "c_uint32", "POINTER(c_uint32)", "c_uint32"], "c_int32")
        normals[f"F{prefix}{suf}"] = {
            "name": f"F{prefix}{suf}",
            "params": [
                {"name": "id", "type": "int", "required": True, "defaultValue": None, "keywordOnly": False},
                {"name": "value", "type": "int", "required": True, "defaultValue": None, "keywordOnly": False},
            ],
            "signature": "(id: int, value: int) -> int",
            "retAnn": "int",
            "doc": "",
        }
        normals[f"F{prefix}{suf}Batch"] = {
            "name": f"F{prefix}{suf}Batch",
            "params": [
                {"name": "ids", "type": "Sequence[int]", "required": True, "defaultValue": None, "keywordOnly": False},
                {"name": "values", "type": "int | Sequence[int]", "required": True, "defaultValue": None, "keywordOnly": False},
            ],
            "signature": "(ids: Sequence[int], values: int | Sequence[int]) -> int",
            "retAnn": "int",
            "doc": "",
        }
        normals[f"F{prefix}{suf}Range"] = {
            "name": f"F{prefix}{suf}Range",
            "params": [
                {"name": "first_id", "type": "int", "required": True, "defaultValue": None, "keywordOnly": False},
                {"name": "count", "type": "int", "required": True, "defaultValue": None, "keywordOnly": False},
                {"name": "values", "type": "int | Sequence[int]", "required": True, "defaultValue": None, "keywordOnly": False},
            ],
            "signature": "(first_id: int, count: int, values: int | Sequence[int]) -> int",
            "retAnn": "int",
            "doc": "",
        }

    if has_extrude:
        max_abis[prefix + "Extrude"] = (["c_int32", "c_float", "c_float", "c_float", "c_float", "c_float"], "c_int32")
        max_abis[prefix + "ExtrudeBatch"] = (["POINTER(c_int32)", "c_uint32", "POINTER(c_float)", "c_uint32"], "c_int32")
        max_abis[prefix + "ExtrudeRange"] = (["c_int32", "c_uint32", "POINTER(c_float)", "c_uint32"], "c_int32")
        normals[f"F{prefix}Extrude"] = {
            "name": f"F{prefix}Extrude",
            "params": [
                {"name": "id", "type": "int", "required": True, "defaultValue": None, "keywordOnly": False},
                {"name": "height", "type": "float", "required": True, "defaultValue": None, "keywordOnly": False},
                {"name": "lean_x", "type": "float", "required": False, "defaultValue": "0.0", "keywordOnly": False},
                {"name": "shade_front", "type": "float", "required": False, "defaultValue": "0.62", "keywordOnly": False},
                {"name": "shade_side", "type": "float", "required": False, "defaultValue": "0.45", "keywordOnly": False},
                {"name": "bevel", "type": "float", "required": False, "defaultValue": "0.35", "keywordOnly": False},
            ],
            "signature": "(id: int, height: float, lean_x: float = 0.0, shade_front: float = 0.62, shade_side: float = 0.45, bevel: float = 0.35) -> int",
            "retAnn": "int",
            "doc": "",
        }
        normals[f"F{prefix}ExtrudeBatch"] = {
            "name": f"F{prefix}ExtrudeBatch",
            "params": [
                {"name": "ids", "type": "Sequence[int]", "required": True, "defaultValue": None, "keywordOnly": False},
                {"name": "extrudes", "type": "float | Sequence", "required": True, "defaultValue": None, "keywordOnly": False},
            ],
            "signature": "(ids: Sequence[int], extrudes: float | Sequence) -> int",
            "retAnn": "int",
            "doc": "",
        }
        normals[f"F{prefix}ExtrudeRange"] = {
            "name": f"F{prefix}ExtrudeRange",
            "params": [
                {"name": "first_id", "type": "int", "required": True, "defaultValue": None, "keywordOnly": False},
                {"name": "count", "type": "int", "required": True, "defaultValue": None, "keywordOnly": False},
                {"name": "extrudes", "type": "float | Sequence", "required": True, "defaultValue": None, "keywordOnly": False},
            ],
            "signature": "(first_id: int, count: int, extrudes: float | Sequence) -> int",
            "retAnn": "int",
            "doc": "",
        }

    return normals, max_abis


def resolve_max_param_names(name: str, argtypes: list[str], module_id: str) -> list[str]:
    if name in EXACT_MAX_PARAMS and len(EXACT_MAX_PARAMS[name]) == len(argtypes):
        return EXACT_MAX_PARAMS[name]
    # Check scene suffix
    for pref in ("MediaGif", "Rect", "Text", "Sprite", "Line"):
        if name.startswith(pref):
            suf = name[len(pref):]
            if pref == "Line" and f"{suf}_Line" in SHARED_SCENE_MAX_PARAMS and len(SHARED_SCENE_MAX_PARAMS[f"{suf}_Line"]) == len(argtypes):
                return SHARED_SCENE_MAX_PARAMS[f"{suf}_Line"]
            if suf in SHARED_SCENE_MAX_PARAMS and len(SHARED_SCENE_MAX_PARAMS[suf]) == len(argtypes):
                return SHARED_SCENE_MAX_PARAMS[suf]
    # Fallback: try exact match ignoring length mismatch gracefully
    if name in EXACT_MAX_PARAMS:
        base = list(EXACT_MAX_PARAMS[name])
        while len(base) < len(argtypes):
            base.append(f"param_{len(base)+1}")
        return base[:len(argtypes)]
    return [f"param_{i+1}" for i in range(len(argtypes))]


def main():
    # Load official _api_exports table to cross-check 100% coverage!
    exp_ns: dict[str, Any] = {}
    exec((ASSETS_DIR / "_api_exports_92fc884f.py").read_text(encoding="utf-8"), exp_ns)
    official_exports: dict[str, str] = exp_ns["EXPORTS"]

    # Extract verbatim C prototypes from all attached pbe_*.c / pbe_*.h sources!
    c_protos = extract_c_prototypes(ASSETS_DIR)
    print(f"Parsed {len(c_protos)} verbatim C prototypes from native .c/.h sources.")

    parsed_by_mod: dict[str, dict[str, Any]] = {}
    all_constants: dict[str, list[dict[str, str]]] = {}

    # Pass 1: Parse all 12 source modules
    for meta in MODULE_META:
        mod_id = meta["id"]
        path = find_module_file(mod_id)
        src = path.read_text(encoding="utf-8")
        tree = ast.parse(src)

        py_funcs: dict[str, dict[str, Any]] = {}
        for node in tree.body:
            if isinstance(node, ast.FunctionDef) and not node.name.startswith("_"):
                if mod_id == "PBE_COMMON" and node.name.startswith("install_"):
                    continue  # internal installer helpers, not user API
                py_funcs[node.name] = parse_python_func(node)

        abi_by_c, alias_to_c = extract_c_abis(tree)
        # Also include direct dict-loop bindings where globals()[name] = fn (PBE_DX12 _LIGHT_API, PBE_LINE _ABI)
        for cname in abi_by_c:
            # Handle DX12 special renamed exports (SetFps -> Dx12SetFps, RectGpuBytes -> Dx12RectBytes, AcquireRectUpload -> Dx12AcquireRectUpload)
            if mod_id == "PBE_DX12" and cname in ("SetFps", "SetVSync", "SetMaxFrameLatency", "SetOpaqueMode", "SetRectFormat", "SetRectUniformSize"):
                alias_to_c["Dx12" + cname] = cname
            elif mod_id == "PBE_DX12" and cname == "RectGpuBytes":
                alias_to_c["Dx12RectBytes"] = cname
            elif mod_id == "PBE_DX12" and cname == "AcquireRectUpload":
                alias_to_c["Dx12AcquireRectUpload"] = cname
            elif mod_id == "PBE_EVENT" and cname in ("EventRemove", "EventRemoveWindow"):
                pass  # aliased to RemoveEvent / RemoveWindowEvents
            elif cname not in alias_to_c and cname not in py_funcs:
                alias_to_c[cname] = cname

        # Handle dynamic installers
        dyn_normals, dyn_max = {}, {}
        for pref, m_target in (("Rect", "PBE_RECT"), ("Text", "PBE_TEXT"), ("Sprite", "PBE_SPRITE"), ("Line", "PBE_LINE")):
            if mod_id == m_target:
                dyn_normals, dyn_max = get_dynamic_installed(
                    pref,
                    has_collider=f"_install_collider_api(_d, '{pref}'" in src or f'_install_collider_api(_d, "{pref}"' in src,
                    has_vis=f"_install_visibility_api(_d, '{pref}'" in src or f'_install_visibility_api(_d, "{pref}"' in src,
                    has_mat=f"_install_material_api(_d, '{pref}'" in src or f'_install_material_api(_d, "{pref}"' in src,
                    has_space=f"_install_space_api(_d, '{pref}'" in src or f'_install_space_api(_d, "{pref}"' in src,
                    has_extrude=f"_install_extrude_api(_d, '{pref}'" in src or f'_install_extrude_api(_d, "{pref}"' in src,
                )

        # Merge dynamic installers (don't overwrite explicit defs in PBE_RECT like FRectExtrude)
        for k, v in dyn_normals.items():
            py_funcs.setdefault(k, v)
        for k, v in dyn_max.items():
            abi_by_c.setdefault(k, v)
            alias_to_c.setdefault(k, k)

        # Special PBE_DX12 aliases: Dx12Screenshot, Dx12ScalingIsNone
        if mod_id == "PBE_DX12":
            alias_to_c["Dx12Screenshot"] = "Dx12Screenshot"
            alias_to_c["Dx12ScalingIsNone"] = "Dx12ScalingIsNone"
        if mod_id == "PBE_RECT":
            # RectExists, RectHitTest, RectBounds, RectBorrowRangeXYC, RectPaletteIsActive
            for extra_c, extra_args in (
                ("RectExists", (["c_int32"], "c_int32")),
                ("RectHitTest", (["c_int32", "c_int32", "c_int32"], "c_int32")),
                ("RectBounds", (["c_int32", "POINTER(c_float)", "POINTER(c_float)", "POINTER(c_float)", "POINTER(c_float)"], "c_int32")),
                ("RectBorrowRangeXYC", (["c_int32", "c_uint32", "POINTER(c_float)", "POINTER(c_float)", "POINTER(c_uint32)"], "c_int32")),
                ("RectPaletteIsActive", ([], "c_int32")),
            ):
                abi_by_c.setdefault(extra_c, extra_args)
                alias_to_c.setdefault(extra_c, extra_c)

        # Special aliases in PBE_SPRITE: FSpriteUV = FSpriteUv, SpriteUV = SpriteUv
        if mod_id == "PBE_SPRITE":
            if "FSpriteUv" in py_funcs:
                uv_copy = dict(py_funcs["FSpriteUv"])
                uv_copy["name"] = "FSpriteUV"
                py_funcs["FSpriteUV"] = uv_copy
            if "SpriteUv" in abi_by_c:
                alias_to_c["SpriteUV"] = "SpriteUv"

        parsed_by_mod[mod_id] = {
            "py_funcs": py_funcs,
            "abi_by_c": abi_by_c,
            "alias_to_c": alias_to_c,
        }
        all_constants[mod_id] = extract_constants(tree, mod_id)

    # Pass 2: Expand PBE_MEDIA delegated Sprite operations!
    media_src = find_module_file("PBE_MEDIA").read_text(encoding="utf-8")
    media_tree = ast.parse(media_src)
    delegated_suffixes: list[str] = []
    for stmt in media_tree.body:
        if isinstance(stmt, ast.For) and isinstance(stmt.target, ast.Name) and stmt.target.id == "_n":
            delegated_suffixes = list(ast.literal_eval(stmt.iter))
    sprite_data = parsed_by_mod["PBE_SPRITE"]
    media_data = parsed_by_mod["PBE_MEDIA"]
    for suf in delegated_suffixes:
        sp_norm = "FSprite" + suf
        sp_max = "Sprite" + suf
        if sp_norm in sprite_data["py_funcs"]:
            fcopy = dict(sprite_data["py_funcs"][sp_norm])
            fcopy["name"] = "FMediaGif" + suf
            media_data["py_funcs"]["FMediaGif" + suf] = fcopy
        if sp_max in sprite_data["alias_to_c"]:
            cname = sprite_data["alias_to_c"][sp_max]
            media_data["abi_by_c"]["MediaGif" + suf] = sprite_data["abi_by_c"][cname]
            media_data["alias_to_c"]["MediaGif" + suf] = "MediaGif" + suf
    # Explicit StopMovement aliases in PBE_MEDIA
    for suf, sp_suf in (("StopMovement", "Stop"), ("StopMovementBatch", "StopBatch")):
        fcopy = dict(sprite_data["py_funcs"]["FSprite" + sp_suf])
        fcopy["name"] = "FMediaGif" + suf
        media_data["py_funcs"]["FMediaGif" + suf] = fcopy
        cname = sprite_data["alias_to_c"]["Sprite" + sp_suf]
        media_data["abi_by_c"]["MediaGif" + suf] = sprite_data["abi_by_c"][cname]
        media_data["alias_to_c"]["MediaGif" + suf] = "MediaGif" + suf

    # Pass 3: Build unified function records across all 12 modules
    functions: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    for meta in MODULE_META:
        mod_id = meta["id"]
        dll = meta["dll"]
        pdata = parsed_by_mod[mod_id]
        py_funcs = pdata["py_funcs"]
        abi_by_c = pdata["abi_by_c"]
        alias_to_c = pdata["alias_to_c"]

        # Map all MAX symbols in this module first
        max_names = set(alias_to_c.keys())
        # Plus PBE_PACK New* allocators are Python defs that belong to MAX!
        pack_allocators = {k for k in py_funcs if mod_id == "PBE_PACK" and k.startswith("New")}

        # Build NORMAL functions
        for fname, fmeta in sorted(py_funcs.items()):
            if fname in pack_allocators:
                continue
            is_normal = True
            # Determine paired MAX symbol
            paired = None
            if fname.startswith("F") and fname[1:] in max_names:
                paired = fname[1:]
            elif fname == "FPackRandomFloats" and "PackRandomF" in max_names:
                paired = "PackRandomF"
            elif fname == "FPackRandomColors" and "PackRandomRGBA" in max_names:
                paired = "PackRandomRGBA"
            elif fname == "FSpriteUV" and "SpriteUv" in max_names:
                paired = "SpriteUv"
            elif fname.startswith("FNew") and fname.endswith("Event"):
                cand = "Event" + fname[4:-5] + "Add"
                if cand in max_names:
                    paired = cand

            lane = classify_lane(fname, mod_id, is_normal=True)
            enriched_params = []
            for p in fmeta["params"]:
                enriched_params.append({
                    "name": p["name"],
                    "type": p["type"],
                    "required": p["required"],
                    "defaultValue": p["defaultValue"],
                    "keywordOnly": p["keywordOnly"],
                    "description": param_desc(p["name"].lstrip("*"), mod_id, fname, p["defaultValue"]),
                })
            ret_type, ret_desc = infer_return_info(fname, mod_id, True, "", fmeta["retAnn"])
            min_ex, full_ex = generate_examples(fname, mod_id, True, enriched_params)

            has_defaults = any(not p["required"] for p in enriched_params)
            if mod_id == "PBE_COMMON":
                wrapper_kind = "normal-helper"
                wrapper_note = "Funzione helper NORMAL in PBE_COMMON: trasforma normali liste Python (o array NumPy senza copie extra) in blocchi di memoria compatibili con le DLL C."
            elif paired:
                if has_defaults:
                    wrapper_note = f"Wrapper Python NORMAL (consigliato per creare giochi): è una 'copertura sicura' attorno al puntatore diretto `{paired}` in `{dll}` che aggiunge valori di default opzionali, controlla che i dati siano validi e converte automaticamente liste, colori e funzioni Python."
                else:
                    wrapper_note = f"Wrapper Python NORMAL (consigliato per creare giochi): è una 'copertura sicura' attorno al puntatore diretto `{paired}` in `{dll}` che controlla gli argomenti e converte i tipi Python prima di chiamare il codice C veloce della DLL."
                wrapper_kind = "normal-wrapper"
            else:
                wrapper_kind = "normal-wrapper"
                wrapper_note = f"Funzione Python NORMAL del modulo {mod_id} ({dll}): gestisce controlli di sicurezza, valori di default e conversioni automatiche prima di chiamare il motore nativo C."

            rec_id = f"{mod_id}.{fname}"
            seen_ids.add(fname)
            c_export_name = alias_to_c.get(paired) if paired else None
            c_args_for_norm = abi_by_c[c_export_name][0] if (c_export_name and c_export_name in abi_by_c) else None
            c_ret_for_norm = abi_by_c[c_export_name][1] if (c_export_name and c_export_name in abi_by_c) else None
            c_pnames_for_norm = resolve_max_param_names(paired, c_args_for_norm, mod_id) if (paired and c_args_for_norm is not None) else None
            native_meta = get_native_c_metadata(
                fname, c_export_name, mod_id, True, c_protos,
                argtypes=c_args_for_norm, pnames=c_pnames_for_norm, restype=c_ret_for_norm,
            )
            functions.append({
                "id": rec_id,
                "name": fname,
                "module": mod_id,
                "dll": dll,
                "lane": lane,
                "tier": "NORMAL",
                "isBatch": lane.endswith("batch"),
                "group": classify_group(fname, mod_id),
                "wrapperKind": wrapper_kind,
                "wrapperNote": wrapper_note,
                "pairedSymbol": paired,
                "cExport": c_export_name,
                "signature": f"{fname}{fmeta['signature']}",
                "description": build_description(fname, mod_id, True),
                "params": enriched_params,
                "returnType": ret_type,
                "returnDescription": ret_desc,
                "minimalExample": min_ex,
                "fullExample": full_ex,
                **native_meta,
            })

        # Build MAX allocators in PBE_PACK (New*)
        for fname in sorted(pack_allocators):
            fmeta = py_funcs[fname]
            enriched_params = [
                {
                    "name": p["name"],
                    "type": p["type"],
                    "required": p["required"],
                    "defaultValue": p["defaultValue"],
                    "keywordOnly": False,
                    "description": param_desc(p["name"], mod_id, fname, p["defaultValue"]),
                }
                for p in fmeta["params"]
            ]
            ret_type, ret_desc = infer_return_info(fname, mod_id, False, "", fmeta["retAnn"])
            min_ex, full_ex = generate_examples(fname, mod_id, True, enriched_params)
            seen_ids.add(fname)
            native_meta = get_native_c_metadata(fname, None, mod_id, False, c_protos)
            functions.append({
                "id": f"{mod_id}.{fname}",
                "name": fname,
                "module": mod_id,
                "dll": dll,
                "lane": "max",
                "tier": "MAX",
                "isBatch": False,
                "group": "Allocatori Buffer MAX",
                "wrapperKind": "max-allocator",
                "wrapperNote": "Allocatore di buffer ctypes riutilizzabile per il percorso MAX: alloca memoria contigua una sola volta fuori dal frame loop, da riempire con le funzioni Pack*.",
                "pairedSymbol": None,
                "cExport": None,
                "signature": f"{fname}{fmeta['signature']}",
                "description": build_description(fname, mod_id, False),
                "params": enriched_params,
                "returnType": ret_type,
                "returnDescription": ret_desc,
                "minimalExample": min_ex,
                "fullExample": full_ex,
                **native_meta,
            })

        # Build MAX direct ctypes DLL pointers
        for mname in sorted(max_names):
            cname = alias_to_c[mname]
            if cname not in abi_by_c:
                continue
            argtypes, restype = abi_by_c[cname]
            pnames = resolve_max_param_names(mname, argtypes, mod_id)

            paired = None
            if ("F" + mname) in py_funcs:
                paired = "F" + mname
            elif mname == "PackRandomF" and "FPackRandomFloats" in py_funcs:
                paired = "FPackRandomFloats"
            elif mname == "PackRandomRGBA" and "FPackRandomColors" in py_funcs:
                paired = "FPackRandomColors"
            elif mname.startswith("EventMouse") and mname.endswith("Add"):
                cand = mname.replace("Event", "FNew").replace("Add", "Event")
                if cand in py_funcs:
                    paired = cand
            elif mname.startswith("EventWidgetMouse") and mname.endswith("Add"):
                cand = mname.replace("Event", "FNew").replace("Add", "Event")
                if cand in py_funcs:
                    paired = cand

            lane = classify_lane(mname, mod_id, is_normal=False)
            enriched_params = []
            for pname, ctype in zip(pnames, argtypes):
                enriched_params.append({
                    "name": pname,
                    "type": ctype,
                    "required": True,
                    "defaultValue": None,
                    "keywordOnly": False,
                    "description": param_desc(pname, mod_id, mname, None) + " (ABI C diretta: posizionale obbligatorio, nessun default).",
                })
            sig_args = ", ".join(f"{p['name']}: {p['type']}" for p in enriched_params)
            sig = f"{mname}({sig_args}) -> {restype}"
            ret_type, ret_desc = infer_return_info(mname, mod_id, False, restype, None)
            min_ex, full_ex = generate_examples(mname, mod_id, False, enriched_params)

            if paired:
                wrapper_note = f"Puntatore MAX diretto alla funzione C `{cname}` in `{dll}` (per prestazioni estreme): parla direttamente con la DLL senza controlli Python né valori di default, quindi devi passare tutti i parametri nel giusto ordine e tipo. Per comodità, default e messaggi di errore chiari usa il wrapper NORMAL `{paired}`."
            else:
                wrapper_note = f"Puntatore MAX diretto alla funzione C `{cname}` in `{dll}` (uso avanzato): chiamata diretta alla libreria C senza wrapper Python né valori di default."

            seen_ids.add(mname)
            native_meta = get_native_c_metadata(
                mname, cname, mod_id, False, c_protos,
                argtypes=argtypes, pnames=pnames, restype=restype,
            )
            functions.append({
                "id": f"{mod_id}.{mname}",
                "name": mname,
                "module": mod_id,
                "dll": dll,
                "lane": lane,
                "tier": "MAX",
                "isBatch": lane.endswith("batch"),
                "group": classify_group(mname, mod_id),
                "wrapperKind": "max-pointer",
                "wrapperNote": wrapper_note,
                "pairedSymbol": paired,
                "cExport": cname,
                "signature": sig,
                "description": build_description(mname, mod_id, False),
                "params": enriched_params,
                "returnType": ret_type,
                "returnDescription": ret_desc,
                "minimalExample": min_ex,
                "fullExample": full_ex,
                **native_meta,
            })

    # Verify 100% coverage against _api_exports_92fc884f.py!
    expected_funcs = {
        sym for sym in official_exports
        if not sym.isupper() and not sym.startswith("KEY_") and sym != "annotations"
    }
    missing = sorted(expected_funcs - seen_ids)
    if missing:
        print(f"WARNING: {len(missing)} missing exported functions: {missing[:30]}")
    else:
        print(f"OK: 100% coverage! All {len(expected_funcs)} official exported functions accounted for (total documented: {len(functions)}).")

    # Compute per-module stats
    modules_out = []
    for meta in MODULE_META:
        mid = meta["id"]
        mod_fns = [f for f in functions if f["module"] == mid]
        counts = {
            "total": len(mod_fns),
            "normal": sum(1 for f in mod_fns if f["lane"] == "normal"),
            "normalBatch": sum(1 for f in mod_fns if f["lane"] == "normal-batch"),
            "max": sum(1 for f in mod_fns if f["lane"] == "max"),
            "maxBatch": sum(1 for f in mod_fns if f["lane"] == "max-batch"),
            "constants": len(all_constants.get(mid, [])),
            "dim2d": sum(1 for f in mod_fns if f["dimension"] == "2d"),
            "dim25d": sum(1 for f in mod_fns if f["dimension"] == "2.5d"),
            "dimCore": sum(1 for f in mod_fns if f["dimension"] == "core"),
        }
        groups = sorted({f["group"] for f in mod_fns})
        modules_out.append({
            **meta,
            "architectureNotes": MODULE_ARCHITECTURE_NOTES.get(mid, []),
            "counts": counts,
            "groups": groups,
            "constants": all_constants.get(mid, []),
        })

    payload = {
        "stats": {
            "totalModules": len(modules_out),
            "totalFunctions": len(functions),
            "normal": sum(1 for f in functions if f["lane"] == "normal"),
            "normalBatch": sum(1 for f in functions if f["lane"] == "normal-batch"),
            "max": sum(1 for f in functions if f["lane"] == "max"),
            "maxBatch": sum(1 for f in functions if f["lane"] == "max-batch"),
            "totalConstants": sum(len(v) for v in all_constants.values()),
            "dim2d": sum(1 for f in functions if f["dimension"] == "2d"),
            "dim25d": sum(1 for f in functions if f["dimension"] == "2.5d"),
            "dimCore": sum(1 for f in functions if f["dimension"] == "core"),
        },
        "modules": modules_out,
        "functions": functions,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_JSON.stat().st_size / 1024
    print(f"Wrote {OUT_JSON} ({size_kb:.1f} KB)")
    print("Stats:", json.dumps(payload["stats"], indent=2))


if __name__ == "__main__":
    main()
