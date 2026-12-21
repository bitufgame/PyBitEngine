"""NEON SERPENT 2.5D — MODERN CYBER ARENA (Windows / DirectX 12).

Videogioco Snake 2.5D progettato secondo la filosofia PyBitEngine:
- Tutta la simulazione pesante gira nativamente in C / DirectX 12:
  movimento continuo (`FRectMovingBatch`), inseguimento nemico (`FRectFollow`),
  orbite (`FWorldOrbit`), catena articolata della coda (`FWorldChainCreate` /
  `FWorldChainAppend`), collisioni O(1) con muro, nemici, cellula e auto-collisione
  (`FRectCollider`), Y-Sort in C (`FDx12SetYSort`), parallasse su bande Z
  (`FDx12CameraParallax`), ombre morbide, luci puntiformi, riflesso planare,
  HDR Bloom, ACES tone mapping ed estrusione GPU 2.5D.
- Python funge esclusivamente da livello di controllo ad eventi discreti:
  sterzata WASD/Frecce, callback di collisione e pulsanti UI nativi di Game Over.

Nemici di colore diverso (ciascuno con luce dedicata, ombra morbida ed estrusione 2.5D):
- Virus Rosso    (Orbiter): orbita nel quadrante medio-sinistro.
- Virus Viola    (Sentinel): contro-orbita nel quadrante destro.
- Virus Ambra    (Hunter): insegue dinamicamente il serpente (`FRectFollow`).
- Virus Smeraldo (Patrol): pattuglia orizzontale con rimbalzo su sensori nativi.

Controlli:
    WASD / Frecce     Direziona il serpente (impedita inversione a 180 gradi)
    R / INVIO         Ricomincia subito
    SPAZIO            Impulso camera shake
    Mouse             Hover e click su "RICOMINCIA" / "ESCI" nel Game Over
    ESC               Esci

Uso headless per test grafici:
    python esempio_snake_2_5d.py --screenshot gameplay.png
    python esempio_snake_2_5d.py --screenshot-gameover gameover.png
"""

from __future__ import annotations

import argparse
import random
import struct
import zlib

from PyBitEngine.src import *  # noqa: F403

WIDTH, HEIGHT = 1280, 800
FONT = "Segoe UI"

ARENA_X, ARENA_Y = 128.0, 122.0
COLS, ROWS = 18, 10
TILE = 64.0
ARENA_W, ARENA_H = COLS * TILE, ROWS * TILE  # 1152 x 640
WALL_THICK = 20.0

# -----------------------------------------------------------------------------
# Identificatori univoci della scena
# -----------------------------------------------------------------------------
BG_TOWER_START = 100
BG_PYLON_START = 200
FLOOR_START = 1000
BORDER_IDS = [50, 51, 52, 53]
BASTION_IDS = [60, 61, 62, 63]
PATROL_SENSOR_L = 70
PATROL_SENSOR_R = 71

PLAYER_ID = 5000
PLAYER_HITBOX_ID = 5001
TAIL_START = 5100
MAX_TAIL = 22
INITIAL_TAIL = 4
CELL_ID = 5200

ENEMY_RED_ID = 5300
ENEMY_VIOLET_ID = 5301
ENEMY_AMBER_ID = 5302
ENEMY_GREEN_ID = 5303
ENEMY_GREEN_HITBOX_ID = 5304
ANCHOR_RED_ID = 5400
ANCHOR_VIOLET_ID = 5401

# HUD moderna superiore e inferiore (PBE_SPACE_HUD)
HUD_BAR_ID = 9000
HUD_BAR_LINE_ID = 9001
HUD_PILL_SCORE_ID = 9002
HUD_PILL_TAIL_ID = 9003
HUD_PILL_BEST_ID = 9004
HUD_FOOTER_ID = 9005

HUD_TITLE_ID = 9010
HUD_SUB_ID = 9011
HUD_SCORE_ID = 9012
HUD_LENGTH_ID = 9013
HUD_BEST_ID = 9014
HUD_READY_ID = 9015

# Schermata Game Over moderna (PBE_SPACE_HUD, Z=200..215)
GO_BACKDROP_ID = 9100
GO_PANEL_ID = 9101
GO_ACCENT_ID = 9102
GO_CARD_SCORE_ID = 9103
GO_CARD_BEST_ID = 9104
GO_CARD_CELLS_ID = 9105
GO_BTN_RESTART_ID = 9110
GO_BTN_EXIT_ID = 9111

GO_TITLE_ID = 9200
GO_REASON_ID = 9201
GO_CARD_SCORE_LBL_ID = 9202
GO_CARD_SCORE_VAL_ID = 9203
GO_CARD_BEST_LBL_ID = 9204
GO_CARD_BEST_VAL_ID = 9205
GO_CARD_CELLS_LBL_ID = 9206
GO_CARD_CELLS_VAL_ID = 9207
GO_SUBHINT_ID = 9208
GO_BTN_RESTART_TXT_ID = 9210
GO_BTN_EXIT_TXT_ID = 9211

WORLD_CHAIN_ID = 10

PLAYER_SIZE = 40.0
HITBOX_PAD = 4.0
HITBOX_SIZE = PLAYER_SIZE - HITBOX_PAD * 2.0
CHARACTER_DEPTH = 11.0
CHARACTER_LEAN_X = 2.0
PLAYER_SPEED = 240.0
PATROL_SPEED = 185.0
HUNTER_SPEED = 84.0


def _require(rc, label: str):
    if rc is None or (isinstance(rc, int) and rc < 0):
        raise RuntimeError(f"{label} fallito: {rc}")
    return rc


def save_png_rgba(path: str, w: int, h: int, buf) -> None:
    raw = bytes(buf)
    stride = w * 4
    rows = b"".join(b"\x00" + raw[y * stride:(y + 1) * stride] for y in range(h))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(rows, 6)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


class Snake25DGame:
    """Istanza completa del gioco Snake 2.5D moderno con reset atomico sicuro."""

    # Sagoma octagonale che segue gli angoli arrotondati dei personaggi.
    CHARACTER_SHADOW = (
        (0.24, 0.0), (0.76, 0.0), (1.0, 0.24), (1.0, 0.76),
        (0.76, 1.0), (0.24, 1.0), (0.0, 0.76), (0.0, 0.24),
    )

    ENEMY_SPECS = [
        # (id, nome, x, y, size, color, border_color, light_color)
        (ENEMY_RED_ID, "Virus Rosso (Orbiter)", ARENA_X + 460.0, ARENA_Y + 210.0, 40.0,
         (0.96, 0.10, 0.24, 1.0), (1.0, 0.50, 0.58, 1.0), (1.0, 0.16, 0.28)),
        (ENEMY_VIOLET_ID, "Virus Viola (Sentinel)", ARENA_X + 760.0, ARENA_Y + 295.0, 40.0,
         (0.68, 0.14, 1.00, 1.0), (0.90, 0.58, 1.0, 1.0), (0.78, 0.24, 1.0)),
        (ENEMY_AMBER_ID, "Virus Ambra (Hunter)", ARENA_X + 860.0, ARENA_Y + 76.0, 40.0,
         (1.00, 0.52, 0.06, 1.0), (1.0, 0.82, 0.36, 1.0), (1.0, 0.60, 0.14)),
        (ENEMY_GREEN_ID, "Virus Smeraldo (Patrol)", ARENA_X + 520.0, ARENA_Y + 468.0, 40.0,
         (0.08, 0.92, 0.48, 1.0), (0.56, 1.0, 0.76, 1.0), (0.16, 1.0, 0.54)),
    ]

    def __init__(self, visible: bool = True, fps: int = 60, seed: int = 25):
        self.rng = random.Random(seed)
        self.visible = visible
        self.win = None
        self.dx = None
        self._event_ids: list[int] = []
        self._rect_ids: list[int] = []
        self._text_ids: list[int] = []
        self._light_ids: list[int] = []
        self._shadow_ids: list[int] = []

        self.score = 0
        self.best_score = 0
        self.cells_collected = 0
        self.tail_len = INITIAL_TAIL
        self.game_over = False
        self.game_over_reason = ""
        self.dir_vec = (0, 0)
        self._facing = (1, 0)
        self._hunter_started = False
        self._resetting = False
        self.restored_tiles: set[tuple[int, int]] = set()
        self.cell_col = 11
        self.cell_row = 2
        self.patrol_dir = 1

        if visible:
            win_flags = PBE_WINDOWED | PBE_NOPAINT
            wx, wy = 40, 30
        else:
            win_flags = (PBE_BORDERLESS & ~PBE_CENTER & ~WS_VISIBLE) | PBE_NOPAINT
            wx, wy = -2400, -2400

        self.win = FWindow(None, "PyBitEngine 2.5D — Neon Serpent", wx, wy, WIDTH, HEIGHT, win_flags)
        if not self.win:
            raise RuntimeError("FWindow fallita")

        try:
            self.dx = FDx12Init(self.win, 0.010, 0.014, 0.026, 1.0)
            if not self.dx:
                raise RuntimeError("FDx12Init fallita")

            FDx12SetFps(self.dx, fps if visible else 0)
            FDx12SetLighting(self.dx, 1, 0.38, 0.54, 0.72, 0.66)
            FDx12SetBloom(self.dx, 1, 0.82, 0.72, 1.10, 0.58)
            FDx12SetToneMapping(self.dx, PBE_TONEMAP_ACES, 1.08)
            FDx12SetShadows(self.dx, 1, 12.0)
            FDx12SetVignette(self.dx, 1, 0.32, 0.66, 0.58, 0.012, 0.018, 0.05)
            FDx12SetPlanarReflection(
                self.dx, 1, ARENA_Y + ARENA_H + 18.0, 0.30, 190.0, 2.2, (0.30, 0.54, 1.0)
            )
            FDx12SetYSort(self.dx, True)

            # Parallasse su due bande Z di sfondo calcolata interamente in C
            FDx12CameraParallax(self.dx, -40, -21, 0.18, 0.18)
            FDx12CameraParallax(self.dx, -20, -11, 0.42, 0.42)

            self._build_environment()
            self._build_snake_and_cell()
            self._build_enemies()
            self._build_hud_and_gameover()
            self._bind_colliders()
            self._bind_events()

            self.px0 = ARENA_X + 240.0
            self.py0 = ARENA_Y + ARENA_H * 0.5 - PLAYER_SIZE * 0.5
            self.restart_game(initial=True)
        except Exception:
            self.close()
            raise

    def _reg_rect(self, rid: int) -> int:
        self._rect_ids.append(rid)
        return rid

    def _reg_text(self, tid: int) -> int:
        self._text_ids.append(tid)
        return tid

    def _build_environment(self) -> None:
        # Torri minimaliste lontane (z=-30, parallax 0.18)
        bg_ids, bg_xy, bg_wh, bg_col = [], [], [], []
        for i in range(11):
            rid = self._reg_rect(BG_TOWER_START + i)
            bg_ids.append(rid)
            bg_xy.append((30.0 + i * 145.0, 68.0 + (i % 3) * 80.0))
            bg_wh.append((30.0, 310.0 + (i % 2) * 90.0))
            bg_col.append((0.025, 0.040, 0.075, 1.0))
        _require(FRectBatch(bg_ids, bg_xy, bg_wh, bg_col), "bg towers")
        _require(FRectZBatch(bg_ids, -30), "bg towers z")
        _require(FRectExtrudeBatch(bg_ids, [(20.0, 8.0, 0.52, 0.34, 0.30)]), "bg towers extrude")

        # Piloni architetturali intermedi (z=-15, parallax 0.42)
        mid_ids, mid_xy, mid_wh, mid_col = [], [], [], []
        for i in range(7):
            rid = self._reg_rect(BG_PYLON_START + i)
            mid_ids.append(rid)
            mid_xy.append((95.0 + i * 210.0, 165.0 + (i % 2) * 140.0))
            mid_wh.append((44.0, 185.0))
            mid_col.append((0.040, 0.068, 0.125, 1.0))
        _require(FRectBatch(mid_ids, mid_xy, mid_wh, mid_col), "mid pylons")
        _require(FRectZBatch(mid_ids, -15), "mid pylons z")
        _require(FRectExtrudeBatch(mid_ids, [(26.0, 10.0, 0.58, 0.36, 0.40)]), "mid pylons extrude")

        # Pavimento moderno a piastrelle arrotondate grafite scuro (z=-5)
        floor_ids, floor_xy, floor_col = [], [], []
        for r in range(ROWS):
            for c in range(COLS):
                rid = self._reg_rect(FLOOR_START + r * COLS + c)
                floor_ids.append(rid)
                floor_xy.append((ARENA_X + c * TILE + 2.5, ARENA_Y + r * TILE + 2.5))
                t = 0.064 if (r + c) % 2 == 0 else 0.079
                floor_col.append((t, t + 0.020, t + 0.052, 1.0))
        _require(
            FRectRoundedBatch(floor_ids, floor_xy, [(TILE - 5.0, TILE - 5.0)], 5.0, floor_col),
            "floor rounded batch",
        )
        _require(FRectBorderBatch(floor_ids, 1.0, (0.14, 0.30, 0.48, 0.34), True), "floor tile borders")
        _require(FRectExtrudeBatch(floor_ids, [(2.4, 1.0, 0.76, 0.54, 0.32)]), "floor tile bevel")
        _require(FRectZBatch(floor_ids, -5), "floor z")

        # Cornice perimetrale in titanio spazzolato con filo neon sottile ed estrusione 2.5D
        walls = [
            (BORDER_IDS[0], ARENA_X - WALL_THICK, ARENA_Y - WALL_THICK, ARENA_W + WALL_THICK * 2.0, WALL_THICK),
            (BORDER_IDS[1], ARENA_X - WALL_THICK, ARENA_Y + ARENA_H, ARENA_W + WALL_THICK * 2.0, WALL_THICK),
            (BORDER_IDS[2], ARENA_X - WALL_THICK, ARENA_Y, WALL_THICK, ARENA_H),
            (BORDER_IDS[3], ARENA_X + ARENA_W, ARENA_Y, WALL_THICK, ARENA_H),
        ]
        for wid, x, y, w, h in walls:
            _require(FRect(wid, x, y, w, h, 0.055, 0.095, 0.18, 1.0), "wall")
            self._reg_rect(wid)
            _require(FRectBorder(wid, 2.0, (0.28, 0.76, 1.0, 0.92), True), "wall border")
            _require(FRectZ(wid, 0), "wall z")
            _require(FRectExtrude(wid, 22.0, 10.0, 0.50, 0.31, 0.98), "wall extrude")

        # 4 bastioni angolari arrotondati con luce bordo ciano e ombra morbida
        corners = [
            (BASTION_IDS[0], ARENA_X - 24.0, ARENA_Y - 24.0),
            (BASTION_IDS[1], ARENA_X + ARENA_W - 6.0, ARENA_Y - 24.0),
            (BASTION_IDS[2], ARENA_X - 24.0, ARENA_Y + ARENA_H - 6.0),
            (BASTION_IDS[3], ARENA_X + ARENA_W - 6.0, ARENA_Y + ARENA_H - 6.0),
        ]
        for idx, (bid, bx, by) in enumerate(corners):
            _require(FRectRounded(bid, bx, by, 30.0, 30.0, 5.0, 0.095, 0.16, 0.30, 1.0), "bastion")
            self._reg_rect(bid)
            _require(FRectBorder(bid, 2.0, (0.35, 0.86, 1.0, 1.0), True), "bastion border")
            _require(FRectZ(bid, 1), "bastion z")
            _require(FRectExtrude(bid, 36.0, 12.0, 0.50, 0.31, 1.0), "bastion extrude")
            lid = 30 + idx
            FDx12PointLight(self.dx, lid, bx + 15.0, by + 15.0, 205.0, 2.1, 0.12, 0.52, 1.0, 0.62)
            FDx12PointLightAttach(self.dx, lid, PBE_WORLD_RECT, bid, 15.0, 15.0)
            self._light_ids.append(lid)

        # Sensori invisibili ai margini interni per rimbalzo del Virus Smeraldo
        _require(FRect(PATROL_SENSOR_L, ARENA_X, ARENA_Y + 420.0, 14.0, 110.0, 0.0, 0.0, 0.0, 0.0), "sensor L")
        self._reg_rect(PATROL_SENSOR_L)
        FRectHide(PATROL_SENSOR_L)
        _require(FRect(PATROL_SENSOR_R, ARENA_X + ARENA_W - 14.0, ARENA_Y + 420.0, 14.0, 110.0, 0.0, 0.0, 0.0, 0.0), "sensor R")
        self._reg_rect(PATROL_SENSOR_R)
        FRectHide(PATROL_SENSOR_R)

    def _build_snake_and_cell(self) -> None:
        px0 = ARENA_X + 240.0
        py0 = ARENA_Y + ARENA_H * 0.5 - PLAYER_SIZE * 0.5

        # Testa in lega blu profonda, con silhouette più morbida e bordo energetico.
        _require(FRectRounded(PLAYER_ID, px0, py0, PLAYER_SIZE, PLAYER_SIZE, 9.0, 0.035, 0.16, 0.24, 1.0), "player")
        self._reg_rect(PLAYER_ID)
        _require(FRectBorder(PLAYER_ID, 2.2, (0.43, 0.94, 1.0, 1.0), True), "player border")
        _require(FRectZ(PLAYER_ID, 0), "player z")
        _require(FRectExtrude(PLAYER_ID, CHARACTER_DEPTH, CHARACTER_LEAN_X,
                              0.58, 0.38, 0.88), "player extrude")

        # Hitbox condivisa nascosta centrata dentro la testa del serpente
        _require(
            FRect(PLAYER_HITBOX_ID, -9000.0, -9000.0, HITBOX_SIZE, HITBOX_SIZE, 0.0, 0.0, 0.0, 0.0),
            "player hitbox",
        )
        self._reg_rect(PLAYER_HITBOX_ID)
        FRectHide(PLAYER_HITBOX_ID)

        FDx12PointLight(self.dx, 1, px0 + 21.0, py0 + 21.0, 235.0, 1.95, 0.22, 0.82, 1.0, 1.95)
        FDx12PointLightAttach(self.dx, 1, PBE_WORLD_RECT, PLAYER_ID, 21.0, 21.0)
        self._light_ids.append(1)
        FDx12ShadowBlockerPolygonAttach(
            self.dx, 1, PBE_WORLD_RECT, PLAYER_ID, self.CHARACTER_SHADOW
        )
        self._shadow_ids.append(1)

        # Segmenti coda affusolati (dimensioni e altezze 2.5D scalate lungo la coda)
        for i in range(MAX_TAIL):
            tid = self._reg_rect(TAIL_START + i)
            seg_size = max(26.0, 36.0 - i * 0.45)
            t = min(1.0, i / max(1, MAX_TAIL - 1))
            tail_color = (
                0.055 + 0.090 * t,
                0.34 - 0.10 * t,
                0.66 - 0.12 * t,
                1.0,
            )
            b_r = 0.16 * (1.0 - t) + 0.30 * t
            b_g = 0.82 * (1.0 - t) + 0.42 * t
            b_b = 1.00
            _require(
                FRectRounded(tid, -5000.0, -5000.0, seg_size, seg_size,
                             seg_size * 0.24, *tail_color),
                f"tail {i}",
            )
            _require(FRectBorder(tid, 1.35, (b_r, b_g, b_b, 1.0), True), f"tail border {i}")
            _require(FRectZ(tid, 0), f"tail z {i}")
            _require(FRectExtrude(tid, max(5.0, 10.0 - i * 0.22), 1.5,
                                  0.58, 0.38, 0.78), f"tail ext {i}")

        # Cristallo di memoria blu luminoso (UNLIT + HDR Bloom + PointLight)
        cx0 = ARENA_X + self.cell_col * TILE + 13.0
        cy0 = ARENA_Y + self.cell_row * TILE + 13.0
        _require(FRectRounded(CELL_ID, cx0, cy0, 38.0, 38.0, 9.0, 0.08, 0.58, 0.86, 1.0), "cell")
        self._reg_rect(CELL_ID)
        _require(FRectBorder(CELL_ID, 2.0, (0.70, 0.94, 1.0, 1.0), True), "cell border")
        _require(FRectMaterial(CELL_ID, PBE_MATERIAL_UNLIT), "cell unlit")
        _require(FRectZ(CELL_ID, 0), "cell z")
        _require(FRectExtrude(CELL_ID, 10.0, 3.0, 0.68, 0.42, 0.92), "cell extrude")
        _require(FRectRotation(CELL_ID, 45.0), "cell rotation")

        FDx12PointLight(self.dx, 2, cx0 + 19.0, cy0 + 19.0, 245.0, 1.85, 0.16, 0.82, 1.0, 2.1)
        FDx12PointLightAttach(self.dx, 2, PBE_WORLD_RECT, CELL_ID, 19.0, 19.0)
        self._light_ids.append(2)
        FDx12ShadowBlockerPolygonAttach(
            self.dx, 2, PBE_WORLD_RECT, CELL_ID, self.CHARACTER_SHADOW
        )
        self._shadow_ids.append(2)

    def _build_enemies(self) -> None:
        # Ancore orbita per Rosso (centro-sinistra sicura) e Viola (destra)
        _require(FRect(ANCHOR_RED_ID, ARENA_X + 460.0, ARENA_Y + 210.0, 16.0, 16.0, 0.0, 0.0, 0.0, 0.0), "anchor red")
        self._reg_rect(ANCHOR_RED_ID)
        FRectHide(ANCHOR_RED_ID)

        _require(FRect(ANCHOR_VIOLET_ID, ARENA_X + 760.0, ARENA_Y + 295.0, 16.0, 16.0, 0.0, 0.0, 0.0, 0.0), "anchor violet")
        self._reg_rect(ANCHOR_VIOLET_ID)
        FRectHide(ANCHOR_VIOLET_ID)

        for idx, (eid, _name, ex, ey, esz, col, bcol, lcol) in enumerate(self.ENEMY_SPECS):
            _require(FRectRounded(eid, ex, ey, esz, esz, esz * 0.24, *col), f"enemy {eid}")
            self._reg_rect(eid)
            _require(FRectBorder(eid, 2.0, bcol, True), f"enemy border {eid}")
            _require(FRectZ(eid, 0), f"enemy z {eid}")
            _require(FRectExtrude(eid, CHARACTER_DEPTH, CHARACTER_LEAN_X,
                                  0.60, 0.38, 0.90), f"enemy extrude {eid}")

            lid = 10 + idx
            FDx12PointLight(self.dx, lid, ex + esz * 0.5, ey + esz * 0.5,
                            215.0, 1.95, *lcol, 1.55)
            FDx12PointLightAttach(self.dx, lid, PBE_WORLD_RECT, eid, esz * 0.5, esz * 0.5)
            self._light_ids.append(lid)

            sid = 10 + idx
            FDx12ShadowBlockerPolygonAttach(
                self.dx, sid, PBE_WORLD_RECT, eid, self.CHARACTER_SHADOW
            )
            self._shadow_ids.append(sid)

        _require(
            FRect(ENEMY_GREEN_HITBOX_ID, ARENA_X + 520.0, ARENA_Y + 468.0,
                  self.ENEMY_SPECS[3][4], self.ENEMY_SPECS[3][4], 0.0, 0.0, 0.0, 0.0),
            "green hitbox",
        )
        self._reg_rect(ENEMY_GREEN_HITBOX_ID)
        FRectHide(ENEMY_GREEN_HITBOX_ID)

    def _build_hud_and_gameover(self) -> None:
        # Barra HUD moderna effetto vetro scuro
        _require(FRect(HUD_BAR_ID, 0.0, 0.0, float(WIDTH), 62.0, 0.018, 0.026, 0.048, 0.94), "hud bar")
        self._reg_rect(HUD_BAR_ID)
        _require(FRectSpace(HUD_BAR_ID, PBE_SPACE_HUD), "hud space")
        _require(FRectMaterial(HUD_BAR_ID, PBE_MATERIAL_UNLIT), "hud unlit")
        _require(FRectZ(HUD_BAR_ID, 100), "hud z")

        _require(FRect(HUD_BAR_LINE_ID, 0.0, 61.0, float(WIDTH), 1.5, 0.22, 0.84, 1.0, 0.85), "hud hairline")
        self._reg_rect(HUD_BAR_LINE_ID)
        _require(FRectSpace(HUD_BAR_LINE_ID, PBE_SPACE_HUD), "hud hairline space")
        _require(FRectMaterial(HUD_BAR_LINE_ID, PBE_MATERIAL_UNLIT), "hud hairline unlit")
        _require(FRectZ(HUD_BAR_LINE_ID, 101), "hud hairline z")

        # Pillule statistiche nella barra HUD
        pills = [
            (HUD_PILL_SCORE_ID, float(WIDTH - 510), 12.0, 150.0, 38.0, (0.18, 0.78, 1.0, 0.7)),
            (HUD_PILL_TAIL_ID, float(WIDTH - 344), 12.0, 134.0, 38.0, (0.24, 0.92, 0.56, 0.7)),
            (HUD_PILL_BEST_ID, float(WIDTH - 194), 12.0, 170.0, 38.0, (1.0, 0.74, 0.24, 0.7)),
        ]
        for pid, px, py, pw, ph, bcol in pills:
            _require(FRectRounded(pid, px, py, pw, ph, 8.0, 0.04, 0.065, 0.115, 0.95), f"pill {pid}")
            self._reg_rect(pid)
            _require(FRectBorder(pid, 1.2, bcol, True), f"pill border {pid}")
            _require(FRectSpace(pid, PBE_SPACE_HUD), f"pill space {pid}")
            _require(FRectMaterial(pid, PBE_MATERIAL_UNLIT), f"pill unlit {pid}")
            _require(FRectZ(pid, 101), f"pill z {pid}")

        # Barra inferiore discreta con comandi
        _require(FRect(HUD_FOOTER_ID, 0.0, float(HEIGHT - 34), float(WIDTH), 34.0, 0.015, 0.022, 0.040, 0.86), "footer")
        self._reg_rect(HUD_FOOTER_ID)
        _require(FRectSpace(HUD_FOOTER_ID, PBE_SPACE_HUD), "footer space")
        _require(FRectMaterial(HUD_FOOTER_ID, PBE_MATERIAL_UNLIT), "footer unlit")
        _require(FRectZ(HUD_FOOTER_ID, 100), "footer z")

        hud_texts = [
            (HUD_TITLE_ID, 24.0, 10.0, "NEON SERPENT 2.5D", 20.0, (0.92, 0.98, 1.0, 1.0)),
            (HUD_SUB_ID, 24.0, 36.0, "ARENA CIBERNETICA  |  4 VIRUS ATTIVI", 12.0, (0.50, 0.72, 0.90, 1.0)),
            (HUD_SCORE_ID, float(WIDTH - 494), 19.0, "PUNTI: 0", 17.5, (0.34, 0.94, 1.0, 1.0)),
            (HUD_LENGTH_ID, float(WIDTH - 328), 19.0, f"CODA: {INITIAL_TAIL}", 17.5, (0.42, 1.0, 0.66, 1.0)),
            (HUD_BEST_ID, float(WIDTH - 178), 19.0, "RECORD: 0", 17.5, (1.0, 0.82, 0.34, 1.0)),
            (HUD_READY_ID, 385.0, float(HEIGHT - 27), "WASD / Frecce: guida  |  R: ricomincia  |  SPAZIO: shake  |  ESC: esci",
             13.0, (0.64, 0.78, 0.94, 1.0)),
        ]
        for tid, tx, ty, txt, sz, col in hud_texts:
            _require(FText(tid, tx, ty, txt, FONT, sz, *col), f"hud txt {tid}")
            self._reg_text(tid)
            _require(FTextSpace(tid, PBE_SPACE_HUD), "hud txt space")
            _require(FTextMaterial(tid, PBE_MATERIAL_UNLIT), "hud txt unlit")
            _require(FTextZ(tid, 102), "hud txt z")

        # Modal Game Over moderna con card statistiche e pulsanti 2.5D
        _require(FRect(GO_BACKDROP_ID, 0.0, 0.0, float(WIDTH), float(HEIGHT), 0.010, 0.014, 0.030, 0.82), "go backdrop")
        self._reg_rect(GO_BACKDROP_ID)
        _require(FRectSpace(GO_BACKDROP_ID, PBE_SPACE_HUD), "go backdrop space")
        _require(FRectMaterial(GO_BACKDROP_ID, PBE_MATERIAL_UNLIT), "go backdrop unlit")
        _require(FRectZ(GO_BACKDROP_ID, 200), "go backdrop z")

        px, py, pw, ph = 320.0, 165.0, 640.0, 445.0
        _require(FRectRounded(GO_PANEL_ID, px, py, pw, ph, 16.0, 0.038, 0.052, 0.098, 0.97), "go panel")
        self._reg_rect(GO_PANEL_ID)
        _require(FRectBorder(GO_PANEL_ID, 2.5, (0.98, 0.22, 0.34, 1.0), True), "go panel border")
        _require(FRectSpace(GO_PANEL_ID, PBE_SPACE_HUD), "go panel space")
        _require(FRectMaterial(GO_PANEL_ID, PBE_MATERIAL_UNLIT), "go panel unlit")
        _require(FRectZ(GO_PANEL_ID, 202), "go panel z")
        _require(FRectExtrude(GO_PANEL_ID, 18.0, 7.0, 0.60, 0.38, 0.72), "go panel extrude")

        _require(FRect(GO_ACCENT_ID, px + 44.0, py + 94.0, pw - 88.0, 2.0, 0.98, 0.24, 0.36, 0.82), "go accent")
        self._reg_rect(GO_ACCENT_ID)
        _require(FRectSpace(GO_ACCENT_ID, PBE_SPACE_HUD), "go accent space")
        _require(FRectMaterial(GO_ACCENT_ID, PBE_MATERIAL_UNLIT), "go accent unlit")
        _require(FRectZ(GO_ACCENT_ID, 203), "go accent z")

        # 3 card statistiche incassate
        card_y = py + 158.0
        card_w, card_h = 166.0, 82.0
        cards = [
            (GO_CARD_SCORE_ID, px + 48.0, (0.24, 0.88, 1.0, 0.65)),
            (GO_CARD_BEST_ID, px + 237.0, (1.0, 0.76, 0.26, 0.65)),
            (GO_CARD_CELLS_ID, px + 426.0, (0.30, 0.96, 0.62, 0.65)),
        ]
        for cid, cx, cbcol in cards:
            _require(FRectRounded(cid, cx, card_y, card_w, card_h, 10.0, 0.025, 0.036, 0.070, 0.98), f"card {cid}")
            self._reg_rect(cid)
            _require(FRectBorder(cid, 1.5, cbcol, True), f"card border {cid}")
            _require(FRectSpace(cid, PBE_SPACE_HUD), f"card space {cid}")
            _require(FRectMaterial(cid, PBE_MATERIAL_UNLIT), f"card unlit {cid}")
            _require(FRectZ(cid, 204), f"card z {cid}")

        # Pulsante RICOMINCIA (ciano luminoso 2.5D)
        bx1, by1, bw1, bh1 = px + 68.0, py + 318.0, 232.0, 58.0
        _require(FRectRounded(GO_BTN_RESTART_ID, bx1, by1, bw1, bh1, 10.0, 0.06, 0.56, 0.84, 1.0), "btn restart")
        self._reg_rect(GO_BTN_RESTART_ID)
        _require(FRectBorder(GO_BTN_RESTART_ID, 2.2, (0.50, 0.96, 1.0, 1.0), True), "btn restart border")
        _require(FRectSpace(GO_BTN_RESTART_ID, PBE_SPACE_HUD), "btn restart space")
        _require(FRectMaterial(GO_BTN_RESTART_ID, PBE_MATERIAL_UNLIT), "btn restart unlit")
        _require(FRectZ(GO_BTN_RESTART_ID, 205), "btn restart z")
        _require(FRectExtrude(GO_BTN_RESTART_ID, 10.0, 4.0, 0.65, 0.42, 0.85), "btn restart extrude")

        # Pulsante ESCI (rosso cremisi 2.5D)
        bx2, by2, bw2, bh2 = px + pw - 68.0 - 208.0, py + 318.0, 208.0, 58.0
        _require(FRectRounded(GO_BTN_EXIT_ID, bx2, by2, bw2, bh2, 10.0, 0.62, 0.11, 0.20, 1.0), "btn exit")
        self._reg_rect(GO_BTN_EXIT_ID)
        _require(FRectBorder(GO_BTN_EXIT_ID, 2.2, (1.0, 0.48, 0.56, 1.0), True), "btn exit border")
        _require(FRectSpace(GO_BTN_EXIT_ID, PBE_SPACE_HUD), "btn exit space")
        _require(FRectMaterial(GO_BTN_EXIT_ID, PBE_MATERIAL_UNLIT), "btn exit unlit")
        _require(FRectZ(GO_BTN_EXIT_ID, 205), "btn exit z")
        _require(FRectExtrude(GO_BTN_EXIT_ID, 10.0, 4.0, 0.65, 0.42, 0.85), "btn exit extrude")

        go_texts = [
            (GO_TITLE_ID, px + 195.0, py + 24.0, "GAME OVER", 46.0, (1.0, 0.30, 0.38, 1.0)),
            (GO_REASON_ID, px + 48.0, py + 112.0, "Collisione rilevata", 19.0, (0.94, 0.96, 1.0, 1.0)),
            (GO_CARD_SCORE_LBL_ID, px + 68.0, card_y + 12.0, "PUNTI", 12.5, (0.58, 0.84, 1.0, 1.0)),
            (GO_CARD_SCORE_VAL_ID, px + 68.0, card_y + 34.0, "0", 28.0, (0.34, 0.94, 1.0, 1.0)),
            (GO_CARD_BEST_LBL_ID, px + 257.0, card_y + 12.0, "RECORD", 12.5, (1.0, 0.82, 0.48, 1.0)),
            (GO_CARD_BEST_VAL_ID, px + 257.0, card_y + 34.0, "0", 28.0, (1.0, 0.84, 0.36, 1.0)),
            (GO_CARD_CELLS_LBL_ID, px + 446.0, card_y + 12.0, "CELLULE", 12.5, (0.58, 1.0, 0.78, 1.0)),
            (GO_CARD_CELLS_VAL_ID, px + 446.0, card_y + 34.0, "0", 28.0, (0.40, 1.0, 0.66, 1.0)),
            (GO_SUBHINT_ID, px + 96.0, py + 266.0, "Clicca un pulsante qui sotto oppure premi INVIO / R / ESC",
             14.0, (0.66, 0.78, 0.94, 1.0)),
            (GO_BTN_RESTART_TXT_ID, bx1 + 64.0, by1 + 7.0, "RICOMINCIA", 20.0, (1.0, 1.0, 1.0, 1.0)),
            (GO_BTN_EXIT_TXT_ID, bx2 + 87.0, by2 + 7.0, "ESCI", 20.0, (1.0, 1.0, 1.0, 1.0)),
        ]
        for tid, tx, ty, txt, sz, col in go_texts:
            _require(FText(tid, tx, ty, txt, FONT, sz, *col), f"go txt {tid}")
            self._reg_text(tid)
            _require(FTextSpace(tid, PBE_SPACE_HUD), "go txt space")
            _require(FTextMaterial(tid, PBE_MATERIAL_UNLIT), "go txt unlit")
            _require(FTextZ(tid, 210), "go txt z")
        _require(FTextExtrude(GO_TITLE_ID, 8.0, 3.0, 0.62, 0.42, 0.72), "go title extrude")

        self._set_gameover_visible(False)

    def _set_gameover_visible(self, show: bool) -> None:
        rect_ids = [
            GO_BACKDROP_ID, GO_PANEL_ID, GO_ACCENT_ID,
            GO_CARD_SCORE_ID, GO_CARD_BEST_ID, GO_CARD_CELLS_ID,
            GO_BTN_RESTART_ID, GO_BTN_EXIT_ID,
        ]
        text_ids = [
            GO_TITLE_ID, GO_REASON_ID,
            GO_CARD_SCORE_LBL_ID, GO_CARD_SCORE_VAL_ID,
            GO_CARD_BEST_LBL_ID, GO_CARD_BEST_VAL_ID,
            GO_CARD_CELLS_LBL_ID, GO_CARD_CELLS_VAL_ID,
            GO_SUBHINT_ID, GO_BTN_RESTART_TXT_ID, GO_BTN_EXIT_TXT_ID,
        ]
        if show:
            FRectShowBatch(rect_ids)
            FTextShowBatch(text_ids)
        else:
            FRectHideBatch(rect_ids)
            FTextHideBatch(text_ids)

    def _bind_colliders(self) -> None:
        _require(FRectCollider(CELL_ID, PLAYER_HITBOX_ID, lambda: self._on_pickup()), "cell collider")
        for wid in BORDER_IDS:
            FRectColliderStatic(wid, PLAYER_HITBOX_ID, lambda: self.trigger_game_over("Impatto contro il muro dell'arena"))
        for eid, name, *_rest in self.ENEMY_SPECS:
            FRectCollider(eid, PLAYER_HITBOX_ID, lambda n=name: self.trigger_game_over(f"Eliminato da {n}"))
        # I segmenti futuri sono nascosti fuori scena: non registrare ora i collider.
        # Il loro primo posizionamento sarebbe un teletrasporto e non un movimento reale.

        def _bounce_right():
            if self._resetting or self.game_over:
                return
            self.patrol_dir = 1
            FRectStopBatch([ENEMY_GREEN_ID, ENEMY_GREEN_HITBOX_ID], RECT_MOVE_X)
            FRectMovingBatch([ENEMY_GREEN_ID, ENEMY_GREEN_HITBOX_ID], RECT_MOVE_X, PATROL_SPEED)
            FRectExtrude(ENEMY_GREEN_ID, 30.0, 7.0, 0.48, 0.30, 1.0)

        def _bounce_left():
            if self._resetting or self.game_over:
                return
            self.patrol_dir = -1
            FRectStopBatch([ENEMY_GREEN_ID, ENEMY_GREEN_HITBOX_ID], RECT_MOVE_X)
            FRectMovingBatch([ENEMY_GREEN_ID, ENEMY_GREEN_HITBOX_ID], RECT_MOVE_X, -PATROL_SPEED)
            FRectExtrude(ENEMY_GREEN_ID, 25.0, -7.0, 0.58, 0.38, 0.88)

        FRectColliderStatic(PATROL_SENSOR_L, ENEMY_GREEN_HITBOX_ID, _bounce_right)
        FRectColliderStatic(PATROL_SENSOR_R, ENEMY_GREEN_HITBOX_ID, _bounce_left)

    def _bind_events(self) -> None:
        for k in (KEY_W, KEY_UP):
            self._event_ids.append(FNewKeyEvent(EVENT_PRESS, k, self.win, lambda: self.steer(0, -1)))
        for k in (KEY_S, KEY_DOWN):
            self._event_ids.append(FNewKeyEvent(EVENT_PRESS, k, self.win, lambda: self.steer(0, 1)))
        for k in (KEY_A, KEY_LEFT):
            self._event_ids.append(FNewKeyEvent(EVENT_PRESS, k, self.win, lambda: self.steer(-1, 0)))
        for k in (KEY_D, KEY_RIGHT):
            self._event_ids.append(FNewKeyEvent(EVENT_PRESS, k, self.win, lambda: self.steer(1, 0)))

        self._event_ids.append(FNewKeyEvent(EVENT_PRESS, KEY_SPACE, self.win, lambda: FDx12CameraShake(self.dx, 8.0, 0.28, 28.0)))
        self._event_ids.append(FNewKeyEvent(EVENT_PRESS, KEY_R, self.win, lambda: self.restart_game()))
        self._event_ids.append(
            FNewKeyEvent(EVENT_PRESS, KEY_RETURN, self.win, lambda: self.restart_game() if self.game_over else None)
        )
        self._event_ids.append(FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, self.win, lambda: FWindowClose(self.win)))

        self._event_ids.append(
            FNewWidgetMouseEvent(
                PBE_WORLD_RECT, GO_BTN_RESTART_ID, MOUSE_CLICK_PRESS, MOUSE_LEFT,
                lambda _x, _y: self.restart_game() if self.game_over else None,
            )
        )
        self._event_ids.append(
            FNewWidgetMouseEvent(
                PBE_WORLD_RECT, GO_BTN_EXIT_ID, MOUSE_CLICK_PRESS, MOUSE_LEFT,
                lambda _x, _y: FWindowClose(self.win) if self.game_over else None,
            )
        )
        self._event_ids.append(
            FNewWidgetMouseEnterEvent(
                PBE_WORLD_RECT, GO_BTN_RESTART_ID,
                lambda _x, _y: FRectColor(GO_BTN_RESTART_ID, 0.14, 0.78, 1.0, 1.0) if self.game_over else None,
            )
        )
        self._event_ids.append(
            FNewWidgetMouseLeaveEvent(
                PBE_WORLD_RECT, GO_BTN_RESTART_ID,
                lambda: FRectColor(GO_BTN_RESTART_ID, 0.06, 0.56, 0.84, 1.0),
            )
        )
        self._event_ids.append(
            FNewWidgetMouseEnterEvent(
                PBE_WORLD_RECT, GO_BTN_EXIT_ID,
                lambda _x, _y: FRectColor(GO_BTN_EXIT_ID, 0.86, 0.18, 0.28, 1.0) if self.game_over else None,
            )
        )
        self._event_ids.append(
            FNewWidgetMouseLeaveEvent(
                PBE_WORLD_RECT, GO_BTN_EXIT_ID,
                lambda: FRectColor(GO_BTN_EXIT_ID, 0.62, 0.11, 0.20, 1.0),
            )
        )

    def steer(self, dx: int, dy: int) -> None:
        if self.game_over or self._resetting:
            return
        # Impedisci inversione diretta dentro la coda (anche da fermo subito dopo il reset!)
        if dx == -self._facing[0] and dy == -self._facing[1]:
            return
        self.dir_vec = (dx, dy)
        self._facing = (dx, dy)
        FRectStopBatch([PLAYER_ID, PLAYER_HITBOX_ID], RECT_MOVE_X | RECT_MOVE_Y)
        if dx != 0:
            FRectMovingBatch([PLAYER_ID, PLAYER_HITBOX_ID], RECT_MOVE_X, dx * PLAYER_SPEED)
            FRectExtrude(PLAYER_ID, CHARACTER_DEPTH, CHARACTER_LEAN_X,
                         0.58, 0.38, 0.88)
        elif dy != 0:
            FRectMovingBatch([PLAYER_ID, PLAYER_HITBOX_ID], RECT_MOVE_Y, dy * PLAYER_SPEED)
            FRectExtrude(PLAYER_ID, CHARACTER_DEPTH, CHARACTER_LEAN_X,
                         0.58, 0.38, 0.88)
        if not self._hunter_started:
            self._hunter_started = True
            FRectFollow(ENEMY_AMBER_ID, PLAYER_ID, RECT_MOVE_X | RECT_MOVE_Y, HUNTER_SPEED)

    def _on_tail_collision(self, seg_idx: int) -> None:
        if self._resetting or self.game_over or self.dir_vec == (0, 0):
            return
        # Il primo segmento e' il collo immediatamente dietro la testa. La catena
        # nativa aggiorna i segmenti dopo il movimento della testa nel frame; una
        # svolta puo' quindi produrre un contatto transitorio testa-collo, che non
        # e' una collisione con il corpo. I segmenti successivi restano letali.
        if 0 < seg_idx < self.tail_len:
            self.trigger_game_over("Auto-collisione con la coda")

    def _restore_tile(self, col: int, row: int) -> None:
        if 0 <= col < COLS and 0 <= row < ROWS and (col, row) not in self.restored_tiles:
            self.restored_tiles.add((col, row))
            tid = FLOOR_START + row * COLS + col
            FRectColor(tid, 0.09, 0.30, 0.54, 1.0)
            FRectExtrude(tid, 3.8, 1.5, 0.66, 0.40, 0.72)

    def _sync_player_hitbox(self) -> None:
        """Re-align the collision rect after a pickup's native impact response."""
        dx, dy = self.dir_vec
        if dx == 0 and dy == 0:
            return
        rc, px, py, _, _ = FRectBounds(PLAYER_ID)
        if rc != PBE_OK:
            return
        _require(FRectStop(PLAYER_HITBOX_ID, RECT_MOVE_X | RECT_MOVE_Y), "stop player hitbox")
        _require(
            FRectMove(PLAYER_HITBOX_ID, px + HITBOX_PAD, py + HITBOX_PAD),
            "align player hitbox",
        )
        if dx:
            _require(FRectMoving(PLAYER_HITBOX_ID, RECT_MOVE_X, dx * PLAYER_SPEED),
                     "resume player hitbox X")
        else:
            _require(FRectMoving(PLAYER_HITBOX_ID, RECT_MOVE_Y, dy * PLAYER_SPEED),
                     "resume player hitbox Y")

    def _on_pickup(self) -> None:
        if self._resetting or self.game_over:
            return
        # La risposta dinamica può fermare la hitbox sul bordo della cellula
        # mentre il Rect visibile continua il suo tick. Riallinea e riavvia
        # solo la hitbox per mantenere coerenti testa, coda e collisioni.
        self._sync_player_hitbox()
        self.score += 100
        self.cells_collected += 1
        if self.score > self.best_score:
            self.best_score = self.score
        self._restore_tile(self.cell_col, self.cell_row)
        if self.tail_len < MAX_TAIL:
            ntid = TAIL_START + self.tail_len
            prev_tid = TAIL_START + self.tail_len - 1
            _, lx, ly, _, _ = FRectBounds(prev_tid)
            # Posiziona subito il nuovo segmento sulla coda prima di mostrarlo ed attaccarlo alla catena
            FRectMove(ntid, lx, ly)
            FRectShow(ntid)
            _require(FWorldChainAppend(WORLD_CHAIN_ID, ntid), "append tail")
            self.tail_len += 1
            # Snapshot del collider acquisito solo ora: la posizione iniziale a -5000
            # non deve diventare una falsa traiettoria swept attraverso la testa.
            _require(
                FRectCollider(ntid, PLAYER_HITBOX_ID,
                              lambda seg=self.tail_len - 1: self._on_tail_collision(seg)),
                f"tail collider {self.tail_len - 1}",
            )

        _, px, py, pw, ph = FRectBounds(PLAYER_ID)
        # La scelta avviene soltanto dopo un pickup, non nel loop per-frame:
        # raccogliamo poche bounds native e filtriamo la griglia in Python.
        # Nessuna cella deve apparire sopra la testa, la coda o un nemico.
        occupied = [(px, py, pw, ph)]
        for eid, *_rest in self.ENEMY_SPECS:
            rc, ex, ey, ew, eh = FRectBounds(eid)
            if rc == PBE_OK:
                occupied.append((ex, ey, ew, eh))
        for i in range(self.tail_len):
            rc, tx, ty, tw, th = FRectBounds(TAIL_START + i)
            if rc == PBE_OK:
                occupied.append((tx, ty, tw, th))

        cell_size = 38.0
        safety_margin = 12.0

        def cell_is_safe(col: int, row: int) -> bool:
            if (col, row) == (self.cell_col, self.cell_row):
                return False
            x = ARENA_X + col * TILE + 13.0
            y = ARENA_Y + row * TILE + 13.0
            for ox, oy, ow, oh in occupied:
                if (x - safety_margin < ox + ow and ox - safety_margin < x + cell_size
                        and y - safety_margin < oy + oh and oy - safety_margin < y + cell_size):
                    return False
            return True

        safe_candidates = [
            (c, r)
            for r in range(1, ROWS - 1)
            for c in range(1, COLS - 1)
            if cell_is_safe(c, r)
        ]
        _, pcx, pcy, _, _ = FRectBounds(PLAYER_ID)
        far_candidates = [
            (c, r) for c, r in safe_candidates
            if ((ARENA_X + c * TILE + 32.0 - (pcx + pw * 0.5)) ** 2
                + (ARENA_Y + r * TILE + 32.0 - (pcy + ph * 0.5)) ** 2) > 120.0 ** 2
        ]
        # Se la griglia è quasi piena, mantieni comunque le esclusioni di
        # sicurezza e rimuovi soltanto la distanza minima dalla testa.
        candidates = far_candidates or safe_candidates
        if not candidates:
            self.trigger_game_over("Arena completata: nessuna cella sicura")
            return
        nc, nr = self.rng.choice(candidates)
        nx = ARENA_X + nc * TILE + 13.0
        ny = ARENA_Y + nr * TILE + 13.0
        self.cell_col, self.cell_row = nc, nr
        FRectMove(CELL_ID, nx, ny)
        # Il nuovo spawn è un teletrasporto, non un movimento: azzera la storia swept.
        _require(FRectCollider(CELL_ID, PLAYER_HITBOX_ID,
                               lambda: self._on_pickup()), "refresh cell collider")
        self._refresh_hud_texts()
        FDx12CameraShake(self.dx, 5.0, 0.20, 28.0)

    def _refresh_hud_texts(self) -> None:
        FTextContent(HUD_SCORE_ID, f"PUNTI: {self.score}")
        FTextContent(HUD_LENGTH_ID, f"CODA: {self.tail_len}")
        FTextContent(HUD_BEST_ID, f"RECORD: {self.best_score}")

    def trigger_game_over(self, reason: str) -> None:
        if self._resetting or self.game_over:
            return
        self.game_over = True
        self.game_over_reason = reason
        if self.score > self.best_score:
            self.best_score = self.score

        FRectStopBatch([PLAYER_ID, PLAYER_HITBOX_ID, ENEMY_GREEN_ID, ENEMY_GREEN_HITBOX_ID], RECT_MOVE_X | RECT_MOVE_Y)
        FRectPathStop(ENEMY_AMBER_ID)
        FWorldOrbitStop(PBE_WORLD_RECT, ENEMY_RED_ID)
        FWorldOrbitStop(PBE_WORLD_RECT, ENEMY_VIOLET_ID)

        FDx12CameraShake(self.dx, 14.0, 0.35, 32.0)
        FDx12SetVignette(self.dx, 1, 0.72, 0.46, 0.52, 0.26, 0.02, 0.03)
        FTextContent(GO_REASON_ID, reason)
        FTextContent(GO_CARD_SCORE_VAL_ID, str(self.score))
        FTextContent(GO_CARD_BEST_VAL_ID, str(self.best_score))
        FTextContent(GO_CARD_CELLS_VAL_ID, str(self.cells_collected))
        self._refresh_hud_texts()
        self._set_gameover_visible(True)

    def restart_game(self, initial: bool = False) -> None:
        self._resetting = True
        try:
            self.game_over_reason = ""
            self.score = 0
            self.cells_collected = 0
            self.tail_len = INITIAL_TAIL
            self.dir_vec = (0, 0)
            self._facing = (1, 0)
            self._hunter_started = False
            self.patrol_dir = 1
            self._set_gameover_visible(False)

            FDx12SetVignette(self.dx, 1, 0.32, 0.66, 0.58, 0.012, 0.018, 0.05)
            FDx12CameraShakeStop(self.dx)

            # 1) Rimuove i collider della coda cresciuta prima di parcheggiare i segmenti.
            # I segmenti verranno registrati di nuovo soltanto al successivo pickup.
            inactive_tail_ids = [TAIL_START + i for i in range(INITIAL_TAIL, MAX_TAIL)]
            _require(
                FRectColliderStopBatch(inactive_tail_ids, [PLAYER_HITBOX_ID] * len(inactive_tail_ids)),
                "stop tail colliders",
            )

            # 2) Arresta tutti i movimenti nativi
            FRectStopBatch([PLAYER_ID, PLAYER_HITBOX_ID, ENEMY_GREEN_ID, ENEMY_GREEN_HITBOX_ID], RECT_MOVE_X | RECT_MOVE_Y)
            FRectPathStop(ENEMY_AMBER_ID)
            FWorldOrbitStop(PBE_WORLD_RECT, ENEMY_RED_ID)
            FWorldOrbitStop(PBE_WORLD_RECT, ENEMY_VIOLET_ID)

            # 3) Parcheggia la hitbox lontano per azzerare ogni stato collider residuo
            FRectMove(PLAYER_HITBOX_ID, -9000.0, -9000.0)

            # 4) Ricostruisci la coda iniziale pulita prima di riportare la hitbox in arena
            if not initial:
                FWorldChainRemove(WORLD_CHAIN_ID)
            FRectMove(PLAYER_ID, self.px0, self.py0)
            FRectExtrude(PLAYER_ID, CHARACTER_DEPTH, CHARACTER_LEAN_X,
                         0.58, 0.38, 0.88)

            initial_tail_ids = []
            for i in range(MAX_TAIL):
                tid = TAIL_START + i
                if i < INITIAL_TAIL:
                    FRectMove(tid, self.px0 - (i + 1) * 44.0, self.py0 + 3.0)
                    FRectShow(tid)
                    initial_tail_ids.append(tid)
                else:
                    FRectMove(tid, -5000.0, -5000.0)
                    FRectHide(tid)
            _require(FWorldChainCreate(WORLD_CHAIN_ID, PBE_WORLD_RECT, PLAYER_ID, initial_tail_ids, 44.0), "tail chain")

            # I quattro segmenti iniziali sono attivi: registra i collider solo
            # dopo averli portati nelle posizioni reali della coda. La registrazione
            # acquisisce uno snapshot pulito e non una traiettoria dal parcheggio.
            for i in range(INITIAL_TAIL):
                # Il segmento 0 e' il collo: testa e collo possono toccarsi durante
                # una svolta mentre la catena nativa si riallinea. Non e' un urto
                # contro il corpo, quindi non va registrato come collider letale.
                if i == 0:
                    continue
                tid = TAIL_START + i
                _require(
                    FRectCollider(tid, PLAYER_HITBOX_ID,
                                  lambda seg=i: self._on_tail_collision(seg)),
                    f"initial tail collider {i}",
                )

            # 5) Ripristina pavimento e cellula blu in zona libera
            self.restored_tiles.clear()
            floor_ids, floor_col = [], []
            for r in range(ROWS):
                for c in range(COLS):
                    floor_ids.append(FLOOR_START + r * COLS + c)
                    t = 0.064 if (r + c) % 2 == 0 else 0.079
                    floor_col.append((t, t + 0.020, t + 0.052, 1.0))
            FRectColorBatch(floor_ids, floor_col)
            FRectExtrudeBatch(floor_ids, [(2.4, 1.0, 0.76, 0.54, 0.32)])
            for c_i in range(2, 5):
                self._restore_tile(c_i, 4)

            self.cell_col, self.cell_row = 11, 2
            cx0 = ARENA_X + self.cell_col * TILE + 13.0
            cy0 = ARENA_Y + self.cell_row * TILE + 13.0
            FRectMove(CELL_ID, cx0, cy0)

            # 6) Riposiziona tutti e 4 i nemici in zone sicure lontano dallo spawn
            for eid, _name, ex, ey, _esz, *_rest in self.ENEMY_SPECS:
                FRectMove(eid, ex, ey)
            FRectMove(ENEMY_GREEN_HITBOX_ID, self.ENEMY_SPECS[3][2], self.ENEMY_SPECS[3][3])
            FRectExtrude(ENEMY_GREEN_ID, CHARACTER_DEPTH, CHARACTER_LEAN_X,
                         0.60, 0.38, 0.90)

            _require(FWorldOrbit(PBE_WORLD_RECT, ENEMY_RED_ID, PBE_WORLD_RECT, ANCHOR_RED_ID, 96.0, 1.55, 0.6), "red orbit")
            _require(FWorldOrbit(PBE_WORLD_RECT, ENEMY_VIOLET_ID, PBE_WORLD_RECT, ANCHOR_VIOLET_ID, 125.0, -1.35, 2.2), "violet orbit")
            _require(FRectMovingBatch([ENEMY_GREEN_ID, ENEMY_GREEN_HITBOX_ID], RECT_MOVE_X, PATROL_SPEED), "green patrol")

            # 7) Riporta infine la hitbox nella testa solo quando tutta la scena e' pulita
            FRectMove(PLAYER_HITBOX_ID, self.px0 + HITBOX_PAD, self.py0 + HITBOX_PAD)

            # Tutti gli spostamenti di reset sono teletrasporti: riallinea gli snapshot
            # dei collider, così non vengono interpretati come traiettorie reali.
            _require(FRectCollider(CELL_ID, PLAYER_HITBOX_ID,
                                   lambda: self._on_pickup()), "rebase cell collider")
            for wid in BORDER_IDS:
                _require(FRectColliderStatic(
                    wid, PLAYER_HITBOX_ID,
                    lambda: self.trigger_game_over("Impatto contro il muro dell'arena")),
                    f"rebase wall collider {wid}",
                )
            for eid, name, *_rest in self.ENEMY_SPECS:
                _require(FRectCollider(
                    eid, PLAYER_HITBOX_ID,
                    lambda n=name: self.trigger_game_over(f"Eliminato da {n}")),
                    f"rebase enemy collider {eid}",
                )

            FDx12CameraLookAt(self.dx, ARENA_X + ARENA_W * 0.5, ARENA_Y + ARENA_H * 0.5 - 12.0)
            self._refresh_hud_texts()
            self.game_over = False
        finally:
            self._resetting = False

    def pump_events_and_draw(self) -> None:
        FDx12Draw(self.dx)

    def screenshot(self) -> tuple[int, int, bytes]:
        for _ in range(3):
            FDx12Draw(self.dx)
        shot = FDx12Screenshot(self.dx)
        if not shot:
            raise RuntimeError("FDx12Screenshot fallita")
        return shot

    def run_loop(self) -> int:
        print("Neon Serpent 2.5D pronto: WASD/Frecce guida, R ricomincia, ESC esci.")
        FDx12Loop(self.dx)
        return 0

    def close(self) -> None:
        for ev in self._event_ids:
            if ev:
                FRemoveEvent(ev)
        self._event_ids.clear()
        if self.win:
            FRemoveWindowEvents(self.win)

        if self.dx:
            for sid in self._shadow_ids:
                FDx12ShadowBlockerRemove(self.dx, sid)
            for lid in self._light_ids:
                FDx12PointLightRemove(self.dx, lid)
            FDx12CameraParallaxClear(self.dx)
            FDx12SetYSort(self.dx, False)
        self._shadow_ids.clear()
        self._light_ids.clear()

        FWorldChainRemove(WORLD_CHAIN_ID)
        FWorldOrbitStop(PBE_WORLD_RECT, ENEMY_RED_ID)
        FWorldOrbitStop(PBE_WORLD_RECT, ENEMY_VIOLET_ID)

        if self._rect_ids:
            FRectRemoveBatch(self._rect_ids)
            self._rect_ids.clear()
        if self._text_ids:
            FTextRemoveBatch(self._text_ids)
            self._text_ids.clear()

        if self.dx:
            FDx12Free(self.dx)
            self.dx = None
        if self.win:
            FWindowClose(self.win)
            self.win = None


def main() -> int:
    parser = argparse.ArgumentParser(description="PyBitEngine Neon Serpent 2.5D")
    parser.add_argument("--screenshot", type=str, default=None, help="Salva screenshot gameplay 2.5D")
    parser.add_argument("--screenshot-gameover", type=str, default=None, help="Salva screenshot Game Over")
    args = parser.parse_args()

    headless = (args.screenshot is not None) or (args.screenshot_gameover is not None)
    game = Snake25DGame(visible=not headless, fps=0 if headless else 60)
    try:
        if args.screenshot_gameover:
            game.score = 300
            game.best_score = 500
            game.cells_collected = 3
            game.trigger_game_over("Eliminato da Virus Viola (Sentinel)")
            w, h, buf = game.screenshot()
            save_png_rgba(args.screenshot_gameover, w, h, buf)
            return 0
        if args.screenshot:
            w, h, buf = game.screenshot()
            save_png_rgba(args.screenshot, w, h, buf)
            return 0
        return game.run_loop()
    finally:
        game.close()


if __name__ == "__main__":
    raise SystemExit(main())
