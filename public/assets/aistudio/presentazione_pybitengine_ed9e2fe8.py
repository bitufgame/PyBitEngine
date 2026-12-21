"""Presentazione automatica di PyBitEngine per Windows / DirectX 12.

Avvio interattivo:
    python presentazione_pybitengine.py

Controlli:
    Freccia destra / sinistra  capitolo successivo / precedente
    Spazio                     pausa / riprendi autoplay
    ESC                        chiudi

Verifica grafica headless:
    python presentazione_pybitengine.py --capture artifacts/presentazione

Il frame loop, le animazioni, le orbite, la catena, le collisioni, le luci,
le ombre e il rendering restano nel motore nativo. Il thread Python di
presentazione interviene solo ai cambi di capitolo con chiamate batch.
"""
from __future__ import annotations

import argparse
import ctypes
import math
import struct
import threading
import time
import zlib
from pathlib import Path

from PyBitEngine import *  # noqa: F403


WIDTH, HEIGHT = 1360, 820
FONT = "Segoe UI"
AUTOPLAY_SECONDS = 8.0
PAGE_COUNT = 5

# ID separati per scena/widget: ogni capitolo e' creato una volta e poi
# mostrato/nascosto con una sola chiamata batch nativa.
COMMON_RECT_IDS = (1, 2, 3, 4, 5, 6)
COMMON_TEXT_IDS = (10, 11, 12, 13)
NORMAL_FIRST, NORMAL_COUNT = 10_000, 360
MAX_FIRST, MAX_COUNT, MAX_COLS = 20_000, 4_096, 64

CHAIN_ID = 30
CHAIN_HEAD_ID = 3_100
CHAIN_ANCHOR_ID = 3_101
ORBIT_ID = 3_102
CHAIN_TAIL_FIRST = 3_110
CHAIN_TAIL_COUNT = 12

COLLISION_HEAD_ID, COLLISION_TARGET_ID = 4_100, 4_101
COLLISION_LABEL_ARMED, COLLISION_LABEL_HIT = 4_110, 4_111

EFFECT_RECT_IDS = (5_100, 5_101, 5_102, 5_103, 5_104, 5_105)
EFFECT_SPRITE_ID = 5_200
EFFECT_LINE_ID = 5_300
LIGHT_IDS = (1, 2, 3)
SHADOW_IDS = (1, 2, 3)
REFLECTION_IDS = (1, 2)
_WM_CLOSE = 0x0010
_post_message = ctypes.WinDLL("user32", use_last_error=True).PostMessageW
_post_message.argtypes = (ctypes.c_void_p, ctypes.c_uint, ctypes.c_size_t,
                           ctypes.c_ssize_t)
_post_message.restype = ctypes.c_int


def _require(result, label: str, *, exact: int | None = None):
    if result is None or result < 0 or (exact is not None and result != exact):
        raise RuntimeError(f"{label}: risultato inatteso {result}")
    return result


def _all_ids(pages, key):
    return [ident for page in pages for ident in page[key]]


def _text(ident: int, x: float, y: float, value: str, size: float,
          color=(0.88, 0.93, 1.0, 1.0)):
    _require(FText(ident, x, y, value, FONT, size, *color), f"FText {ident}", exact=PBE_OK)  # noqa: F405
    _require(FTextMaterial(ident, PBE_MATERIAL_UNLIT), f"TextMaterial {ident}")  # noqa: F405
    _require(FTextSpace(ident, PBE_SPACE_HUD), f"TextSpace {ident}")  # noqa: F405
    # La UI deve restare davanti ai pannelli Rect, che a parita' di Z vengono
    # composti prima dei glifi.
    _require(FTextZ(ident, 1_000), f"TextZ {ident}", exact=PBE_OK)  # noqa: F405


def _rgba_orb(size: int = 72) -> bytes:
    """Genera una texture RGBA alpha, una sola volta, per lo Sprite nativo."""
    pixels = bytearray(size * size * 4)
    center = (size - 1) * 0.5
    radius = size * 0.42
    for y in range(size):
        for x in range(size):
            dx, dy = x - center, y - center
            dist = math.hypot(dx, dy)
            ring = abs(dist - radius * (0.72 + 0.12 * math.sin(math.atan2(dy, dx) * 6.0)))
            alpha = max(0.0, min(1.0, 1.0 - ring / 4.0))
            core = max(0.0, 1.0 - dist / (radius * 0.62))
            offset = (y * size + x) * 4
            pixels[offset:offset + 4] = bytes((
                int(60 + 110 * core), int(170 + 70 * core), 255,
                int(255 * max(alpha, core * 0.72)),
            ))
    return bytes(pixels)


def _png_bytes(width: int, height: int, rgba) -> bytes:
    raw = b"".join(
        b"\x00" + bytes(rgba[y * width * 4:(y + 1) * width * 4])
        for y in range(height)
    )

    def chunk(tag, payload):
        return (struct.pack(">I", len(payload)) + tag + payload +
                struct.pack(">I", zlib.crc32(tag + payload) & 0xFFFFFFFF))

    header = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) +
            chunk(b"IDAT", zlib.compress(raw, 6)) + chunk(b"IEND", b""))


def _save_screenshot(dx, path: Path):
    shot = FDx12Screenshot(dx)  # noqa: F405
    if shot is None:
        raise RuntimeError("FDx12Screenshot non ha restituito un frame")
    width, height, rgba = shot
    path.write_bytes(_png_bytes(width, height, rgba))
    return shot


def _contact_sheet(shots, path: Path):
    """Mosaico 3x2 per rivedere tutti i capitoli in un'unica immagine."""
    thumb_w, thumb_h = 680, 410
    sheet_w, sheet_h = thumb_w * 3, thumb_h * 2
    sheet = bytearray(sheet_w * sheet_h * 4)
    for index, (width, height, src) in enumerate(shots):
        x0 = (index % 3) * thumb_w
        y0 = (index // 3) * thumb_h
        for y in range(thumb_h):
            sy = min(height - 1, y * height // thumb_h)
            for x in range(thumb_w):
                sx = min(width - 1, x * width // thumb_w)
                si = (sy * width + sx) * 4
                di = ((y0 + y) * sheet_w + x0 + x) * 4
                sheet[di:di + 4] = src[si:si + 4]
    path.write_bytes(_png_bytes(sheet_w, sheet_h, sheet))


def _request_window_close(window):
    """Chiede al thread Win32 proprietario di chiudere la finestra."""
    hwnd = getattr(window, "value", window)
    if not _post_message(hwnd, _WM_CLOSE, 0, 0):
        error = ctypes.get_last_error()
        raise OSError(error, ctypes.FormatError(error), "PostMessageW(WM_CLOSE)")


def _build_chrome():
    # Cornice e barra superiore/finale sono sempre presenti e UNLIT.
    _require(FRect(1, 0, 0, WIDTH, HEIGHT, 0.018, 0.026, 0.050, 1.0), "fondo", exact=PBE_OK)  # noqa: F405
    _require(FRect(2, 0, 0, WIDTH, 94, 0.028, 0.046, 0.084, 1.0), "header", exact=PBE_OK)  # noqa: F405
    _require(FRect(3, 0, 94, WIDTH, 2, 0.19, 0.78, 1.0, 0.78), "header line", exact=PBE_OK)  # noqa: F405
    _require(FRect(4, 0, 764, WIDTH, 56, 0.025, 0.040, 0.073, 1.0), "footer", exact=PBE_OK)  # noqa: F405
    _require(FRect(5, 58, 202, 1244, 1, 0.20, 0.60, 0.86, 0.32), "stage line", exact=PBE_OK)  # noqa: F405
    _require(FRect(6, 58, 748, 1244, 1, 0.20, 0.60, 0.86, 0.24), "footer line", exact=PBE_OK)  # noqa: F405
    _require(FRectZBatch(COMMON_RECT_IDS, -100), "chrome behind content")  # noqa: F405
    _require(FRectMaterialBatch(COMMON_RECT_IDS, PBE_MATERIAL_UNLIT), "chrome material")  # noqa: F405
    for ident, x, y, value, size, color in (
        (10, 60, 22, "P Y B I T E N G I N E", 17, (0.40, 0.84, 1.0, 1.0)),
        (11, 60, 51, "MOTORE NATIVO  /  PRESENTAZIONE INTERATTIVA", 12, (0.56, 0.69, 0.84, 1.0)),
        (12, 60, 780, "AUTOPLAY  •  ← / → capitolo  •  SPAZIO pausa  •  ESC esci", 12,
         (0.56, 0.69, 0.84, 1.0)),
        (13, 1100, 780, "WINDOWS  /  DX12", 12, (0.40, 0.84, 1.0, 1.0)),
    ):
        _text(ident, x, y, value, size, color)


def _build_max_grid():
    """Crea il range MAX quando la scena Rect e' ancora vuota e densa."""
    max_x, max_y = NewFloats(MAX_COUNT), NewFloats(MAX_COUNT)  # noqa: F405
    max_rgba = NewColors(MAX_COUNT)  # noqa: F405
    _require(PackGridXY(max_x, max_y, MAX_COUNT, 727, 291, 7.0, 6.5, MAX_COLS),
             "MAX PackGridXY", exact=PBE_OK)  # noqa: F405
    _require(PackRainbow(max_rgba, MAX_COUNT, 0.42, 0.34, 0.78, 0.92, 1.0),
             "MAX PackRainbow", exact=PBE_OK)  # noqa: F405
    _require(RectBatchRangeXYFast(MAX_FIRST, MAX_COUNT, max_x, max_y, 6.0, 6.0,
                                  max_rgba, MAX_COUNT),
             "MAX native batch", exact=MAX_COUNT)  # noqa: F405


def _build_pages(dx):
    pages = [dict(rects=[], sprites=[], texts=[], lines=[]) for _ in range(PAGE_COUNT)]

    titles = (
        ("Un motore. Due modi di guidarlo.", "Python orchestra. C esegue. DirectX 12 disegna."),
        ("NORMAL e MAX: ergonomia e controllo.", "Stessa scena nativa. Batch comodi o buffer diretti."),
        ("Il mondo si aggiorna nel motore.", "Orbita e catena 2.5D: simulazioni native, senza ciclo Python per elemento."),
        ("Le collisioni diventano eventi.", "Geometria e movimento in C; Python riceve il contatto, una sola volta."),
        ("Luce. Ombra. Riflesso. Profondita'.", "Point e spot light, blocker alpha, pannelli riflettenti, bloom e tone mapping."),
    )
    for index, (title, subtitle) in enumerate(titles):
        base = 100 + index * 10
        _text(base, 64, 112, f"0{index + 1}  /  {title}", 29,
              (0.92, 0.96, 1.0, 1.0))
        _text(base + 1, 66, 156, subtitle, 15,
              (0.55, 0.70, 0.84, 1.0))
        _text(base + 2, 1010, 114, f"CAPITOLO  0{index + 1} / 0{PAGE_COUNT}", 11,
              (0.29, 0.76, 0.97, 1.0))
        pages[index]["texts"].extend((base, base + 1, base + 2))

    # 01 — panorama dei widget: Rect, Sprite RGBA, Line/Bezier e Text.
    p = pages[0]
    _require(FRectRounded(1_000, 92, 226, 294, 284, 28, 0.08, 0.20, 0.34, 1.0), "hero tile", exact=PBE_OK)  # noqa: F405
    _require(FRectRounded(1_001, 425, 226, 294, 284, 28, 0.08, 0.16, 0.28, 1.0), "hero tile", exact=PBE_OK)  # noqa: F405
    _require(FRectRounded(1_002, 758, 226, 510, 284, 28, 0.08, 0.16, 0.28, 1.0), "hero tile", exact=PBE_OK)  # noqa: F405
    p["rects"].extend((1_000, 1_001, 1_002))
    _require(FRectZBatch((1_000, 1_001, 1_002), -10), "hero cards behind widgets")  # noqa: F405
    _require(FRect(1_010, 142, 288, 174, 106, 0.10, 0.72, 0.95, 1.0), "hero Rect", exact=PBE_OK)  # noqa: F405
    _require(FRectRounded(1_011, 470, 292, 168, 128, 62, 0.82, 0.29, 0.48, 1.0), "hero rounded", exact=PBE_OK)  # noqa: F405
    _require(FRectExtrude(1_010, 32, -9, 0.54, 0.31, 0.92), "hero extrude")  # noqa: F405
    _require(FRectExtrude(1_011, 42, 8, 0.52, 0.30, 0.94), "hero extrude")  # noqa: F405
    p["rects"].extend((1_010, 1_011))
    _text(1_020, 112, 535, "RECT  /  BATCH", 13, (0.52, 0.86, 1.0, 1.0))
    _text(1_021, 450, 535, "SPRITE  /  ALPHA", 13, (1.0, 0.66, 0.74, 1.0))
    _text(1_022, 788, 535, "LINE  /  TEXT  /  EVENTI", 13, (0.70, 0.89, 1.0, 1.0))
    p["texts"].extend((1_020, 1_021, 1_022))
    _require(FLine(1_030, [(810, 410), (905, 280), (1010, 440), (1120, 300)],
                   width=8, color=(0.18, 0.84, 1.0, 1.0),
                   cap=PBE_LINE_CAP_ROUND, join=PBE_LINE_JOIN_ROUND), "hero curve")  # noqa: F403
    _require(FLineMaterial(1_030, PBE_MATERIAL_UNLIT), "hero line material")  # noqa: F405
    p["lines"].append(1_030)
    _text(1_031, 834, 346, "BEZIER", 19, (0.87, 0.96, 1.0, 1.0))
    p["texts"].append(1_031)
    texture = _require(FSpriteLoadRGBA(_rgba_orb(), 72, 72), "procedural sprite")
    _require(FSpriteTex(1_040, 529, 316, texture, 52, 52,
                        color=(0.72, 0.95, 1.0, 1.0)), "hero Sprite", exact=PBE_OK)  # noqa: F405
    _require(FSpriteMaterial(1_040, PBE_MATERIAL_UNLIT), "hero Sprite material")  # noqa: F405
    _require(FSpriteZ(1_040, 2), "hero Sprite above Rects", exact=PBE_OK)  # noqa: F405
    p["sprites"].append(1_040)
    _text(1_041, 92, 620, "C / DX12  →  scene, simulazione e rendering nativi", 18,
          (0.78, 0.89, 1.0, 1.0))
    _text(1_042, 92, 656, "Le chiamate Python configurano la scena; il loop nativo aggiorna e presenta ogni frame.", 14,
          (0.48, 0.65, 0.81, 1.0))
    p["texts"].extend((1_041, 1_042))

    # 02 — NORMAL usa batch leggibili; MAX alloca e genera dati in C e chiama
    # direttamente la DLL con buffer ctypes riutilizzabili.
    p = pages[1]
    for rid, x, title, tint in (
        (2_000, 82, "NORMAL  /  FRectBatchRange", (0.08, 0.17, 0.29, 1.0)),
        (2_001, 694, "MAX  /  PackGridXY + RectBatchRangeXYFast", (0.07, 0.18, 0.25, 1.0)),
    ):
        _require(FRectRounded(rid, x, 232, 584, 512, 18, *tint), "batch card", exact=PBE_OK)  # noqa: F405
        p["rects"].append(rid)
    _require(FRectZBatch((2_000, 2_001), -10), "batch cards behind grid")  # noqa: F405
    _text(2_010, 112, 251, "360 ELEMENTI  •  un batch nativo", 13,
          (0.42, 0.84, 1.0, 1.0))
    _text(2_011, 724, 251, "4.096 ELEMENTI  •  coordinate e colori generati in C", 13,
          (0.55, 1.0, 0.78, 1.0))
    _text(2_012, 112, 624, "API immediata; conversione e chiamata batch una volta.", 12,
          (0.56, 0.70, 0.84, 1.0))
    _text(2_013, 724, 718, "Buffer riusabili; un passaggio diretto a C.", 12,
          (0.56, 0.76, 0.67, 1.0))
    p["texts"].extend((2_010, 2_011, 2_012, 2_013))

    normal_xy, normal_colors = [], []
    for row in range(15):
        for col in range(24):
            normal_xy.append((112 + col * 21, 292 + row * 20))
            hue = col / 24.0
            normal_colors.append((0.08 + 0.12 * hue, 0.46 + 0.28 * hue,
                                 0.82 + 0.12 * (1.0 - hue), 1.0))
    _require(FRectBatchRange(NORMAL_FIRST, NORMAL_COUNT, normal_xy, (16, 15), normal_colors),
             "NORMAL grid", exact=NORMAL_COUNT)  # noqa: F405
    p["rects"].extend(range(NORMAL_FIRST, NORMAL_FIRST + NORMAL_COUNT))

    p["rects"].extend(range(MAX_FIRST, MAX_FIRST + MAX_COUNT))

    # 03 — la catena segue una testa in orbita; trasformazioni e Y-sort sono C.
    p = pages[2]
    _require(FRectRounded(CHAIN_ANCHOR_ID, 632, 330, 40, 40, 20,
                          0.30, 0.78, 1.0, 0.75), "chain anchor", exact=PBE_OK)  # noqa: F405
    _require(FRectMaterial(CHAIN_ANCHOR_ID, PBE_MATERIAL_UNLIT), "anchor material")  # noqa: F405
    _require(FRectRounded(ORBIT_ID, 802, 336, 30, 30, 15,
                          0.25, 0.92, 1.0, 1.0), "orbiting body", exact=PBE_OK)  # noqa: F405
    _require(FRectBorder(ORBIT_ID, 2.0, (0.72, 0.98, 1.0, 1.0)), "orbit edge")  # noqa: F405
    _require(FRect(CHAIN_HEAD_ID, 820, 540, 48, 48, 0.14, 0.78, 0.96, 1.0), "chain head", exact=PBE_OK)  # noqa: F405
    _require(FRectBorder(CHAIN_HEAD_ID, 2.0, (0.58, 0.96, 1.0, 1.0)), "head border")  # noqa: F405
    _require(FRectExtrude(CHAIN_HEAD_ID, 34, 8, 0.55, 0.34, 0.95), "head depth")  # noqa: F405
    p["rects"].extend((CHAIN_ANCHOR_ID, ORBIT_ID, CHAIN_HEAD_ID))
    tail_ids = list(range(CHAIN_TAIL_FIRST, CHAIN_TAIL_FIRST + CHAIN_TAIL_COUNT))
    tail_xy = [(778 - i * 42, 545 + (i % 2) * 2) for i in range(CHAIN_TAIL_COUNT)]
    tail_colors = [(0.08, max(0.24, 0.72 - i * 0.034), 0.90, 1.0)
                   for i in range(CHAIN_TAIL_COUNT)]
    _require(FRectBatch(tail_ids, tail_xy, (38, 38), tail_colors), "chain segments", exact=CHAIN_TAIL_COUNT)  # noqa: F405
    _require(FRectBorderBatch(tail_ids, 1.5, (0.34, 0.82, 1.0, 0.74)), "tail edge")  # noqa: F405
    _require(FRectExtrudeBatch(tail_ids, [(17, 4, 0.52, 0.34, 0.92)]), "tail depth")  # noqa: F405
    p["rects"].extend(tail_ids)
    _require(FRectMaterial(ORBIT_ID, PBE_MATERIAL_UNLIT), "orbit material")  # noqa: F405
    _text(3_120, 92, 618, "WORLD ORBIT  +  WORLD CHAIN  +  Z / Y-SORT", 16,
          (0.54, 0.88, 1.0, 1.0))
    _text(3_121, 92, 652, "Una trasformazione sulla testa; 12 segmenti seguono nel motore nativo.", 13,
          (0.54, 0.68, 0.82, 1.0))
    p["texts"].extend((3_120, 3_121))

    # 04 — collisione reale, edge-triggered: il callback Python scatta solo al contatto.
    p = pages[3]
    _require(FRectRounded(4_000, 92, 230, 1176, 434, 20, 0.045, 0.085, 0.15, 1.0), "collision arena", exact=PBE_OK)  # noqa: F405
    _require(FRectZ(4_000, -10), "collision arena behind actors")  # noqa: F405
    _require(FRect(COLLISION_HEAD_ID, 190, 406, 56, 56,
                   0.10, 0.80, 1.0, 1.0), "moving collider", exact=PBE_OK)  # noqa: F405
    _require(FRectBorder(COLLISION_HEAD_ID, 2, (0.55, 0.95, 1.0, 1.0)), "moving border")  # noqa: F405
    _require(FRectExtrude(COLLISION_HEAD_ID, 35, 7, 0.54, 0.32, 0.96), "moving depth")  # noqa: F405
    _require(FRect(COLLISION_TARGET_ID, 835, 394, 80, 80,
                   1.0, 0.27, 0.20, 1.0), "collision target", exact=PBE_OK)  # noqa: F405
    _require(FRectBorder(COLLISION_TARGET_ID, 3, (1.0, 0.70, 0.42, 1.0)), "target border")  # noqa: F405
    _require(FRectExtrude(COLLISION_TARGET_ID, 48, -9, 0.55, 0.32, 1.0), "target depth")  # noqa: F405
    _require(FRectZ(COLLISION_HEAD_ID, 1), "moving z")  # noqa: F405
    _require(FRectZ(COLLISION_TARGET_ID, 1), "target z")  # noqa: F405
    p["rects"].extend((4_000, COLLISION_HEAD_ID, COLLISION_TARGET_ID))
    _text(COLLISION_LABEL_ARMED, 500, 568, "IN ATTESA DEL CONTATTO  /  collider nativi", 17,
          (0.55, 0.82, 1.0, 1.0))
    _text(COLLISION_LABEL_HIT, 500, 568, "CONTATTO RILEVATO  /  callback evento", 17,
          (0.48, 1.0, 0.70, 1.0))
    _text(4_120, 164, 326, "TESTA", 12, (0.60, 0.88, 1.0, 1.0))
    _text(4_121, 840, 326, "HITBOX", 12, (1.0, 0.68, 0.52, 1.0))
    p["texts"].extend((COLLISION_LABEL_ARMED, COLLISION_LABEL_HIT, 4_120, 4_121))
    FTextHide(COLLISION_LABEL_HIT)  # noqa: F405

    # 05 — luci, blocker, Sprite alpha, riflesso locale e pipeline HDR.
    p = pages[4]
    effect_positions = (
        (5_100, 172, 238, 230, 230, (0.12, 0.22, 0.40, 1.0)),
        (5_101, 450, 300, 204, 172, (0.13, 0.25, 0.43, 1.0)),
        (5_102, 715, 246, 180, 218, (0.12, 0.18, 0.36, 1.0)),
        (5_103, 960, 310, 184, 154, (0.09, 0.29, 0.32, 1.0)),
        (5_104, 142, 548, 1050, 138, (0.05, 0.12, 0.20, 1.0)),
        (5_105, 452, 468, 204, 2, (0.36, 0.80, 1.0, 0.75)),
    )
    for ident, x, y, w, h, color in effect_positions:
        _require(FRect(ident, x, y, w, h, *color), f"effect Rect {ident}", exact=PBE_OK)  # noqa: F405
        p["rects"].append(ident)
    for ident, height, lean in ((5_100, 58, -10), (5_101, 78, 7),
                                (5_102, 92, -6), (5_103, 46, 9)):
        _require(FRectExtrude(ident, height, lean, 0.54, 0.32, 0.98), f"extrude {ident}")  # noqa: F405
        _require(FRectBorder(ident, 2, (0.50, 0.84, 1.0, 0.78)), f"border {ident}")  # noqa: F405
    _require(FRectMaterial(5_105, PBE_MATERIAL_UNLIT), "effect neon material")  # noqa: F405
    _require(FRectZBatch([5_100, 5_101, 5_102, 5_103], [2, 3, 1, 2]), "effect z batch")  # noqa: F405
    rgba = _rgba_orb()
    tex = _require(FSpriteLoadRGBA(rgba, 72, 72), "effect sprite texture")
    _require(FSpriteTex(EFFECT_SPRITE_ID, 500, 235, tex, 92, 92,
                        color=(0.62, 0.92, 1.0, 1.0)), "effect Sprite", exact=PBE_OK)  # noqa: F405
    _require(FSpriteMaterial(EFFECT_SPRITE_ID, PBE_MATERIAL_UNLIT), "effect Sprite unlit")  # noqa: F405
    _require(FSpriteZ(EFFECT_SPRITE_ID, 4), "effect Sprite above blockers", exact=PBE_OK)  # noqa: F405
    p["sprites"].append(EFFECT_SPRITE_ID)
    _require(FLine(EFFECT_LINE_ID, [(180, 514), (370, 480), (520, 510), (710, 466), (1090, 512)],
                   width=6, color=(0.28, 0.86, 1.0, 0.92),
                   cap=PBE_LINE_CAP_ROUND, join=PBE_LINE_JOIN_ROUND), "effect curve")  # noqa: F403
    _require(FLineMaterial(EFFECT_LINE_ID, PBE_MATERIAL_UNLIT), "effect line unlit")  # noqa: F405
    p["lines"].append(EFFECT_LINE_ID)
    _text(5_310, 150, 700, "POINT + SPOT LIGHT  •  SOFT SHADOW  •  ALPHA OCCLUSION  •  PLANAR REFLECTION  •  HDR", 13,
          (0.65, 0.84, 0.98, 1.0))
    p["texts"].append(5_310)

    # I capitoli didattici restano leggibili senza dipendere dalle luci HDR del
    # quinto capitolo. Gli oggetti della scena effetti restano invece LIT.
    for page_index, page in enumerate(pages[:4]):
        _require(FRectMaterialBatch(PackIds(page["rects"]), PBE_MATERIAL_UNLIT),  # noqa: F405
                 f"chapter {page_index + 1} unlit material",
                 exact=len(page["rects"]))

    # La scena avanzata e' configurata tutta in C/DX12; le luci agganciate
    # seguono i widget senza aggiornamenti per-frame da Python.
    _require(FDx12PointLightBatch(dx, LIGHT_IDS, [
        (280, 280, 470, 1.65, 0.20, 0.64, 1.0, 2.0),
        (850, 280, 420, 1.75, 1.0, 0.27, 0.16, 2.2),
        (0, 0, 235, 1.8, 0.36, 0.92, 1.0, 2.5),
    ]), "point lights", exact=len(LIGHT_IDS))  # noqa: F405
    _require(FDx12PointLightAttach(dx, LIGHT_IDS[2], PBE_WORLD_SPRITE,
                                  EFFECT_SPRITE_ID), "light follows Sprite", exact=PBE_OK)  # noqa: F405
    _require(FDx12SpotLight(dx, 4, 685, 176, 610, 1.45, 0.60, 0.82, 1.0,
                            3.2, 112, 22, 52), "spot light", exact=PBE_OK)  # noqa: F405
    for blocker_id, object_id in zip(SHADOW_IDS, (5_100, 5_101, 5_102)):
        _require(FDx12ShadowBlockerAttach(dx, blocker_id, PBE_WORLD_RECT, object_id),
                 f"shadow blocker {object_id}", exact=PBE_OK)  # noqa: F405
    _require(FDx12ShadowBlockerAlphaAttach(dx, 4, EFFECT_SPRITE_ID, 128),
             "alpha shadow", exact=PBE_OK)  # noqa: F405
    # Le superfici seguono la visibilita' del pavimento: il riflesso non
    # contamina i capitoli precedenti quando la scena effetti e' nascosta.
    _require(FDx12PlanarReflectionAttach(dx, REFLECTION_IDS[0], PBE_WORLD_RECT, 5_104,
                                         opacity=0.56, fade_distance=165,
                                         blur=4, tint=(0.54, 0.78, 1.0)),
             "local mirror", exact=1)  # noqa: F405
    _require(FDx12PlanarReflectionPanelAttach(
        dx, REFLECTION_IDS[1], PBE_WORLD_RECT, 5_104,
        (0.0, 0.0), (1.0, 0.10), 155, opacity=0.45,
        fade_distance=150, blur=3, tint=(0.54, 0.82, 1.0)),
        "tilted mirror", exact=1)  # noqa: F405

    return pages, texture


class Presentation:
    def __init__(self, dx, window, pages, interval=AUTOPLAY_SECONDS, once=False):
        self.dx = dx
        self.window = window
        self.pages = pages
        self.interval = float(interval)
        self.once = once
        self.index = 0
        self.paused = False
        self.stopped = threading.Event()
        self.lock = threading.Lock()
        # Converte gli ID una volta sola: ogni cambio capitolo riusa i buffer
        # ctypes senza riconvertire migliaia di ID in Python.
        self._all_rects = PackIds(_all_ids(pages, "rects"))  # noqa: F405
        self._all_sprites = PackIds(_all_ids(pages, "sprites"))  # noqa: F405
        self._all_texts = PackIds(_all_ids(pages, "texts"))  # noqa: F405
        self._all_lines = PackIds(_all_ids(pages, "lines"))  # noqa: F405
        self.collision_seen = False
        self._packed_pages = [
            {kind: PackIds(page[kind]) for kind in ("rects", "sprites", "texts", "lines")}
            for page in pages
        ]
        _require(FRectCollider(COLLISION_HEAD_ID, COLLISION_TARGET_ID, self._collision),
                 "collision event", exact=PBE_OK)  # noqa: F405

    def _collision(self, *_args):
        # Callback solo sull'evento; ricerca e geometria sono gia' native.
        self.collision_seen = True
        FRectStop(COLLISION_HEAD_ID)  # noqa: F405
        FRectColor(COLLISION_HEAD_ID, 0.30, 1.0, 0.55, 1.0)  # noqa: F405
        FTextHide(COLLISION_LABEL_ARMED)  # noqa: F405
        FTextShow(COLLISION_LABEL_HIT)  # noqa: F405

    def _start_collision_demo(self, animate=True):
        FRectStop(COLLISION_HEAD_ID)  # noqa: F405
        FRectMove(COLLISION_HEAD_ID, 190, 406)  # noqa: F405
        FRectColor(COLLISION_HEAD_ID, 0.10, 0.80, 1.0, 1.0)  # noqa: F405
        FTextShow(COLLISION_LABEL_ARMED)  # noqa: F405
        FTextHide(COLLISION_LABEL_HIT)  # noqa: F405
        if animate:
            _require(FRectMoving(COLLISION_HEAD_ID, RECT_MOVE_X, 270),  # noqa: F405
                     "native collision motion", exact=PBE_OK)

    def show(self, index: int, *, animate=True):
        index %= len(self.pages)
        with self.lock:
            previous = self.index
            for fn, ids in (
                (FRectHideBatch, self._all_rects),  # noqa: F405
                (FSpriteHideBatch, self._all_sprites),  # noqa: F405
                (FTextHideBatch, self._all_texts),  # noqa: F405
                (FLineHideBatch, self._all_lines),  # noqa: F405
            ):
                if ids:
                    _require(fn(ids), "hide previous chapter")
            if previous == 3 and index != 3:
                FRectStop(COLLISION_HEAD_ID)  # noqa: F405
            if previous == 2 and index != 2:
                FRectStop(CHAIN_HEAD_ID)  # noqa: F405
                _require(FWorldOrbitStop(PBE_WORLD_RECT, ORBIT_ID),  # noqa: F405
                         "stop native orbit", exact=1)
                _require(FWorldChainRemove(CHAIN_ID), "stop native chain", exact=1)  # noqa: F405
            page = self._packed_pages[index]
            for fn, ids in (
                (FRectShowBatch, page["rects"]),  # noqa: F405
                (FSpriteShowBatch, page["sprites"]),  # noqa: F405
                (FTextShowBatch, page["texts"]),  # noqa: F405
                (FLineShowBatch, page["lines"]),  # noqa: F405
            ):
                if ids:
                    _require(fn(ids), "show chapter")
            self.index = index
            if index == 2:
                _require(FWorldChainCreate(
                    CHAIN_ID, PBE_WORLD_RECT, CHAIN_HEAD_ID,
                    range(CHAIN_TAIL_FIRST, CHAIN_TAIL_FIRST + CHAIN_TAIL_COUNT), 42.0),
                    "native articulated chain", exact=PBE_OK)  # noqa: F405
                _require(FWorldOrbit(PBE_WORLD_RECT, ORBIT_ID, PBE_WORLD_RECT,
                                     CHAIN_ANCHOR_ID, 170.0, 0.62),
                         "native orbit", exact=1)  # noqa: F405
                _require(FRectMove(CHAIN_HEAD_ID, 820, 540), "reset chain head", exact=PBE_OK)  # noqa: F405
                if animate:
                    _require(FRectMoving(CHAIN_HEAD_ID, RECT_MOVE_X, 50),  # noqa: F405
                             "native chain motion", exact=PBE_OK)
            if index == 3:
                self._start_collision_demo(animate=animate)

    def next(self):
        self.show(self.index + 1)

    def previous(self):
        self.show(self.index - 1)

    def toggle_pause(self):
        with self.lock:
            self.paused = not self.paused

    def start(self):
        self.show(0)
        threading.Thread(target=self._autoplay, name="PBE-Presentation", daemon=True).start()

    def _autoplay(self):
        while not self.stopped.wait(self.interval):
            with self.lock:
                if self.paused:
                    continue
                next_index = self.index + 1
                if next_index >= len(self.pages):
                    if self.once:
                        self.stopped.set()
                        _request_window_close(self.window)
                        return
                    next_index = 0
            self.show(next_index)

    def stop(self):
        self.stopped.set()


def _install_global_effects(dx):
    _require(FDx12SetLighting(dx, 1, 0.31, 0.40, 0.58, 0.18), "HDR lighting", exact=1)  # noqa: F405
    _require(FDx12SetShadows(dx, 1, 10.0), "soft shadows", exact=1)  # noqa: F405
    _require(FDx12SetBloom(dx, 1, 0.76, 0.72, 1.32, 0.52), "HDR bloom", exact=1)  # noqa: F405
    _require(FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.08), "ACES tone mapping", exact=1)  # noqa: F405
    _require(FDx12SetVignette(dx, 1, 0.28, 0.61, 0.82, 0.015, 0.022, 0.045),
             "vignette", exact=1)  # noqa: F405
    _require(FDx12SetYSort(dx, True), "native Y-sort", exact=1)  # noqa: F405


def _capture_all(dx, deck: Presentation, output: Path):
    output.mkdir(parents=True, exist_ok=True)
    shots = []
    names = ("01_controllo_nativo", "02_normal_max", "03_world_chain",
             "04_collisioni", "05_luce_ombra_riflesso")
    for index, name in enumerate(names):
        deck.show(index, animate=False)
        if index == 3:
            # L'AABB e' semiaperta: una sovrapposizione subpixel (0,1 px)
            # attiva il contatto, ma a schermo i bordi appaiono allineati.
            FRectMove(COLLISION_HEAD_ID, 779.1, 406)  # noqa: F405
        for _ in range(3):
            FDx12Draw(dx)  # noqa: F405
            FDx12WaitIdle(dx)  # noqa: F405
            time.sleep(0.015)
        shot = _save_screenshot(dx, output / f"{name}.png")
        shots.append(shot)
        if index == 3 and not deck.collision_seen:
            raise RuntimeError("la prova visiva non ha ricevuto l'evento di collisione")
    _contact_sheet(shots, output / "presentazione_mosaico.png")
    print(f"5 capitoli DX12 acquisiti; callback collisione verificato. Output: {output.resolve()}")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Presentazione automatica PyBitEngine / DX12")
    parser.add_argument("--capture", type=Path,
                        help="cattura ogni capitolo e il mosaico, senza entrare nel loop")
    parser.add_argument("--interval", type=float, default=AUTOPLAY_SECONDS,
                        help="secondi per capitolo nell'autoplay (default: 8)")
    parser.add_argument("--once", action="store_true",
                        help="riproduci una sequenza e chiudi; utile per smoke test")
    args = parser.parse_args(argv)
    if args.interval <= 0:
        parser.error("--interval deve essere > 0")

    flags = PBE_WINDOWED | PBE_NOPAINT  # noqa: F405
    x, y = ((-2000, -2000) if args.capture else (40, 35))
    window = FWindow(None, "PyBitEngine — Presentazione nativa", x, y,
                     WIDTH, HEIGHT, flags)  # noqa: F405
    if not window:
        raise RuntimeError("FWindow non e' riuscita")
    dx = None
    deck = None
    try:
        dx = FDx12Init(window, 0.018, 0.026, 0.050, 1.0)  # noqa: F405
        if not dx:
            raise RuntimeError("FDx12Init non e' riuscita")
        _require(FDx12SetFps(dx, 60), "Fps")  # noqa: F405
        _install_global_effects(dx)
        # Questo percorso MAX e' intenzionalmente creato per primo: la DLL puo'
        # usare la mappa densa ID->slot richiesta dall'API XYFast.
        _build_max_grid()
        _build_chrome()
        pages, _texture = _build_pages(dx)
        deck = Presentation(dx, window, pages, args.interval, args.once)
        if args.capture:
            _capture_all(dx, deck, args.capture)
            return 0

        deck.start()
        FNewKeyEvent(EVENT_PRESS, KEY_RIGHT, window, deck.next)  # noqa: F405
        FNewKeyEvent(EVENT_PRESS, KEY_LEFT, window, deck.previous)  # noqa: F405
        FNewKeyEvent(EVENT_PRESS, KEY_SPACE, window, deck.toggle_pause)  # noqa: F405
        FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, window, lambda: FWindowClose(window))  # noqa: F405
        print("Presentazione attiva: frecce, spazio per pausa, ESC per uscire.")
        FDx12Loop(dx)  # noqa: F405
        if args.once:
            if not deck.collision_seen:
                raise RuntimeError("autoplay terminato senza evento di collisione")
            print("Autoplay completato; callback collisione verificato.")
        return 0
    finally:
        if deck is not None:
            deck.stop()
        if window:
            FRemoveWindowEvents(window)  # noqa: F405
        if dx:
            FDx12WaitIdle(dx)  # noqa: F405
            FDx12Free(dx)  # noqa: F405
        if window:
            FWindowClose(window)  # noqa: F405


if __name__ == "__main__":
    raise SystemExit(main())
