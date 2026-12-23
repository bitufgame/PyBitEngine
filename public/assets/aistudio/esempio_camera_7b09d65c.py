"""Demo Camera 2D nativa — Windows/DX12, senza asset esterni.

Tasti:
    WASD / Frecce   sposta la camera nel mondo
    Rotella / Q E   zoom avanti / indietro
    Z / X           ruota la camera (- / +)
    F               attiva / disattiva inseguimento nativo C sul target orbitante
    SPAZIO          shake della camera (decadimento nativo QPC in C)
    R               reset camera a (0, 0, zoom 1.0, 0 deg)
    ESC             esci

Mouse:
    - Clicca i pulsanti HUD in alto a destra (RESET, FOLLOW, SHAKE): restano fissi sullo schermo.
    - Clicca il badge nel mondo ("CLICCA NEL MONDO") dopo pan/zoom/rotazione:
      hit-test automatico in coordinate mondo (C).

Zero cicli Python per frame: orbita, smooth follow, shake, luci, ombre,
riflessi planari e rendering girano interamente in C / DirectX 12.
"""

from PyBitEngine.src import *


WIDTH, HEIGHT = 1160, 740
FONT = "Segoe UI"
WORLD_W, WORLD_H = 2200.0, 1400.0

HERO_ANCHOR = 10
HERO_SPRITE = 11
CLICK_WORLD_RECT = 12
CLICK_WORLD_TEXT = 13

HUD_PANEL = 500
HUD_TITLE = 501
HUD_SUB = 502
HUD_STATUS = 503
HUD_BTN_RESET, HUD_LBL_RESET = 510, 511
HUD_BTN_FOLLOW, HUD_LBL_FOLLOW = 512, 513
HUD_BTN_SHAKE, HUD_LBL_SHAKE = 514, 515


def _require(result, label):
    if result is None or result < 0:
        raise RuntimeError(f"{label} non riuscito: codice {result}")
    return result


def _orb_rgba(size=48):
    px = bytearray(size * size * 4)
    c = (size - 1) * 0.5
    for y in range(size):
        for x in range(size):
            dx = (x - c) / c
            dy = (y - c) / c
            r = (dx * dx + dy * dy) ** 0.5
            a = max(0.0, min(1.0, (1.0 - r) * 3.5))
            core = max(0.0, 1.0 - r * 1.4)
            o = (y * size + x) * 4
            px[o:o + 4] = bytes((
                int(90 + 165 * core),
                int(190 + 65 * core),
                255,
                int(255 * a),
            ))
    return bytes(px), size


def _build_scene():
    # Griglia mondo ampia (2200x1400) creata in un solo batch nativo
    tile_ids, tile_xy, tile_rgba = [], [], []
    tid = 100
    cols, rows = 10, 6
    for r in range(rows):
        for c in range(cols):
            tile_ids.append(tid)
            tid += 1
            tile_xy.append((120.0 + c * 200.0, 140.0 + r * 200.0))
            shade = 0.22 if (r + c) % 2 == 0 else 0.30
            tile_rgba.append((shade, shade + 0.03, shade + 0.08, 1.0))
    _require(FRectBatch(tile_ids, tile_xy, [(150.0, 150.0)], tile_rgba), "FRectBatch griglia mondo")

    # Zone caratteristiche ai quattro angoli del mondo
    _require(FRect(20, 620.0, 440.0, 260.0, 140.0, 0.16, 0.20, 0.28, 1.0), "zona centrale")
    _require(FRect(21, 1540.0, 880.0, 320.0, 220.0, 0.24, 0.16, 0.20, 1.0), "zona sud-est")
    _require(FRect(22, 1600.0, 740.0, 220.0, 48.0, 0.15, 0.72, 1.0, 1.0), "insegna riflessa")
    _require(FRectMaterial(22, PBE_MATERIAL_UNLIT), "material insegna")
    _require(FRect(23, 730.0, 485.0, 42.0, 42.0, 0.18, 0.18, 0.24, 1.0), "blocco ombra 1")
    _require(FRect(24, 1660.0, 960.0, 46.0, 46.0, 0.18, 0.18, 0.24, 1.0), "blocco ombra 2")

    # Percorso curvo in coordinate mondo con Line nativa DX12
    _require(FLine(30, [
        (240.0, 320.0), (580.0, 160.0), (960.0, 520.0),
        (1340.0, 300.0), (1760.0, 700.0),
    ], width=10.0, color=(1.0, 0.62, 0.18, 0.95), cap=PBE_LINE_CAP_ROUND, join=PBE_LINE_JOIN_ROUND),
        "FLine percorso mondo")
    _require(FLine(31, [(140.0, 1180.0), (900.0, 960.0), (1950.0, 1180.0)],
                   width=6.0, color=(0.35, 0.92, 0.65, 0.90)), "FLine sud")

    # Badge interattivo in coordinate mondo (cliccabile sotto zoom/pan/rotazione)
    _require(FRect(CLICK_WORLD_RECT, 420.0, 320.0, 190.0, 56.0, 0.12, 0.62, 0.36, 1.0), "badge mondo")
    _require(FRectMaterial(CLICK_WORLD_RECT, PBE_MATERIAL_UNLIT), "badge mondo unlit")
    _require(FText(CLICK_WORLD_TEXT, 434.0, 336.0, "CLICCA NEL MONDO", FONT, 16, 1.0, 1.0, 1.0), "testo badge mondo")
    _require(FTextMaterial(CLICK_WORLD_TEXT, PBE_MATERIAL_UNLIT), "testo badge unlit")

    # Etichette mondo
    _require(FText(40, 1612.0, 752.0, "RIFLESSO MONDO", FONT, 18, 1.0, 1.0, 1.0), "testo insegna")
    _require(FTextMaterial(40, PBE_MATERIAL_UNLIT), "testo insegna unlit")
    _require(FText(41, 1520.0, 220.0, "ANGOLO NORD-EST (2000, 220)", FONT, 18, 0.95, 0.85, 0.55), "label NE")

    # Sprite orbitante al centro del mondo (seguibile dalla camera)
    _require(FRect(HERO_ANCHOR, 900.0, 580.0, 10.0, 10.0, 1.0, 0.9, 0.4, 1.0), "ancora orbita")
    rgba, size = _orb_rgba()
    tex = _require(FSpriteLoadRGBA(rgba, size, size), "FSpriteLoadRGBA orb")
    _require(FSpriteTex(HERO_SPRITE, 900.0, 580.0, tex, size, size), "FSpriteTex hero")
    _require(FWorldOrbit(PBE_WORLD_SPRITE, HERO_SPRITE, PBE_WORLD_RECT, HERO_ANCHOR, 240.0, 0.75), "orbita hero")

    # Interfaccia HUD fissa sullo schermo (PBE_SPACE_HUD)
    _require(FRect(HUD_PANEL, 0.0, 0.0, float(WIDTH), 78.0, 0.07, 0.09, 0.13, 0.86), "pannello HUD")
    _require(FText(HUD_TITLE, 24.0, 10.0, "Camera 2D Nativa", FONT, 24, 0.96, 0.98, 1.0), "titolo HUD")
    _require(FText(HUD_SUB, 24.0, 44.0,
                   "WASD/Frecce pan   Rotella/Q/E zoom   Z/X ruota   F follow   SPAZIO shake   R reset",
                   FONT, 13, 0.72, 0.80, 0.90), "sottotitolo HUD")
    _require(FText(HUD_STATUS, 760.0, 48.0, "", FONT, 13, 0.65, 0.95, 0.75), "stato HUD")

    buttons = [
        (HUD_BTN_RESET, HUD_LBL_RESET, 760.0, "RESET", (0.24, 0.30, 0.44, 1.0)),
        (HUD_BTN_FOLLOW, HUD_LBL_FOLLOW, 880.0, "FOLLOW", (0.18, 0.48, 0.36, 1.0)),
        (HUD_BTN_SHAKE, HUD_LBL_SHAKE, 1000.0, "SHAKE", (0.58, 0.28, 0.22, 1.0)),
    ]
    for bid, lid, bx, label, col in buttons:
        _require(FRect(bid, bx, 12.0, 104.0, 30.0, *col), f"bottone {label}")
        _require(FText(lid, bx + 20.0, 18.0, label, FONT, 14, 1.0, 1.0, 1.0), f"label {label}")
        _require(FRectMaterial(bid, PBE_MATERIAL_UNLIT), f"mat {label}")
        _require(FTextMaterial(lid, PBE_MATERIAL_UNLIT), f"mat lbl {label}")
        _require(FRectSpace(bid, PBE_SPACE_HUD), f"hud {label}")
        _require(FTextSpace(lid, PBE_SPACE_HUD), f"hud lbl {label}")

    for rid in (HUD_PANEL,):
        _require(FRectMaterial(rid, PBE_MATERIAL_UNLIT), "mat HUD panel")
        _require(FRectSpace(rid, PBE_SPACE_HUD), "space HUD panel")
    for tid_hud in (HUD_TITLE, HUD_SUB, HUD_STATUS):
        _require(FTextMaterial(tid_hud, PBE_MATERIAL_UNLIT), "mat HUD text")
        _require(FTextSpace(tid_hud, PBE_SPACE_HUD), "space HUD text")


def _build_lighting(dx):
    _require(FDx12SetLighting(dx, 1, 0.72, 0.78, 0.92, 0.22), "lighting")
    _require(FDx12SetShadows(dx, 1, 5.0), "shadows")
    _require(FDx12PointLightBatch(dx, [1, 2, 3], [
        (0.0, 0.0, 340.0, 1.8, 0.45, 0.88, 1.0, 2.2),
        (690.0, 505.0, 340.0, 1.7, 1.0, 0.74, 0.35, 1.9),
        (1620.0, 960.0, 420.0, 1.6, 0.95, 0.42, 0.72, 2.1),
    ]), "point lights")
    _require(FDx12PointLightAttach(dx, 1, PBE_WORLD_SPRITE, HERO_SPRITE), "luce hero")
    _require(FDx12ShadowBlockerAttach(dx, 1, PBE_WORLD_RECT, 23), "ombra 1")
    _require(FDx12ShadowBlockerAttach(dx, 2, PBE_WORLD_RECT, 24), "ombra 2")
    _require(FDx12PlanarReflectionRect(
        dx, 1, 1560.0, 810.0, 300.0, 120.0, 0.65, 140.0, 2.0, (0.78, 0.92, 1.0)
    ), "riflesso planare")


class CameraDemo:
    def __init__(self, dx):
        self.dx = dx
        self.follow = True
        self.zoom = 1.0
        self.rot = 0.0
        self.world_hits = 0
        FDx12CameraBounds(dx, 1, 0.0, 0.0, WORLD_W, WORLD_H)
        FDx12CameraFollow(dx, PBE_WORLD_SPRITE, HERO_SPRITE, 6.0, 0.0, 0.0)
        self.sync_hud()

    def sync_hud(self):
        cam = FDx12CameraGet(self.dx) or (0.0, 0.0, 1.0, 0.0)
        self.zoom = cam[2]
        self.rot = cam[3]
        mode = "FOLLOW ON" if self.follow else "LIBERA"
        FTextContent(HUD_STATUS, f"{mode}   zoom {self.zoom:.2f}x   rot {self.rot:.0f} deg   click {self.world_hits}")

    def pan(self, dx_px, dy_px):
        if self.follow:
            self.follow = False
            FDx12CameraFollowStop(self.dx)
        FDx12CameraMove(self.dx, dx_px / max(self.zoom, 0.1), dy_px / max(self.zoom, 0.1))
        self.sync_hud()

    def zoom_mul(self, factor):
        self.zoom = max(0.35, min(3.5, round(self.zoom * factor, 3)))
        FDx12CameraZoom(self.dx, self.zoom)
        self.sync_hud()

    def rotate_step(self, delta):
        self.rot = (self.rot + delta) % 360.0
        FDx12CameraRotation(self.dx, self.rot)
        self.sync_hud()

    def toggle_follow(self):
        self.follow = not self.follow
        if self.follow:
            FDx12CameraFollow(self.dx, PBE_WORLD_SPRITE, HERO_SPRITE, 6.0, 0.0, 0.0)
        else:
            FDx12CameraFollowStop(self.dx)
        self.sync_hud()

    def shake(self):
        FDx12CameraShake(self.dx, 24.0, 0.45, 28.0)

    def reset(self):
        self.follow = False
        FDx12CameraFollowStop(self.dx)
        FDx12CameraShakeStop(self.dx)
        FDx12CameraReset(self.dx)
        FDx12CameraLookAt(self.dx, 640.0, 420.0)
        self.sync_hud()

    def world_clicked(self, x, y):
        self.world_hits += 1
        col = (0.82, 0.35, 0.14, 1.0) if (self.world_hits % 2) else (0.12, 0.62, 0.36, 1.0)
        FRectColor(CLICK_WORLD_RECT, *col)
        self.sync_hud()


def main():
    window = FWindow(None, "PyBitEngine — Camera 2D Nativa", 40, 40,
                     WIDTH, HEIGHT, PBE_WINDOWED | PBE_NOPAINT)
    if not window:
        raise RuntimeError("Impossibile creare la finestra")
    dx = None
    try:
        dx = FDx12Init(window, 0.08, 0.10, 0.14, 1.0)
        if not dx:
            raise RuntimeError("Impossibile inizializzare DirectX 12")
        FDx12SetFps(dx, 60)
        _build_scene()
        _build_lighting(dx)
        demo = CameraDemo(dx)

        for k, px, py in (
            (KEY_W, 0.0, -45.0), (KEY_UP, 0.0, -45.0),
            (KEY_S, 0.0, 45.0), (KEY_DOWN, 0.0, 45.0),
            (KEY_A, -45.0, 0.0), (KEY_LEFT, -45.0, 0.0),
            (KEY_D, 45.0, 0.0), (KEY_RIGHT, 45.0, 0.0),
        ):
            FNewKeyEvent(EVENT_PRESS, k, window, lambda dx_=px, dy_=py: demo.pan(dx_, dy_))

        FNewKeyEvent(EVENT_PRESS, KEY_Q, window, lambda: demo.zoom_mul(0.88))
        FNewKeyEvent(EVENT_PRESS, KEY_E, window, lambda: demo.zoom_mul(1.14))
        FNewKeyEvent(EVENT_PRESS, KEY_Z, window, lambda: demo.rotate_step(-10.0))
        FNewKeyEvent(EVENT_PRESS, KEY_X, window, lambda: demo.rotate_step(10.0))
        FNewKeyEvent(EVENT_PRESS, KEY_F, window, demo.toggle_follow)
        FNewKeyEvent(EVENT_PRESS, KEY_SPACE, window, demo.shake)
        FNewKeyEvent(EVENT_PRESS, KEY_R, window, demo.reset)
        FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, window, lambda: FWindowClose(window))
        FNewMouseWheelEvent(lambda delta, x, y: demo.zoom_mul(1.10 if delta > 0 else 0.90), window)

        FNewWidgetMouseEvent(PBE_WIDGET_RECT, HUD_BTN_RESET, MOUSE_CLICKED, MOUSE_LEFT, lambda x, y: demo.reset())
        FNewWidgetMouseEvent(PBE_WIDGET_RECT, HUD_BTN_FOLLOW, MOUSE_CLICKED, MOUSE_LEFT, lambda x, y: demo.toggle_follow())
        FNewWidgetMouseEvent(PBE_WIDGET_RECT, HUD_BTN_SHAKE, MOUSE_CLICKED, MOUSE_LEFT, lambda x, y: demo.shake())
        FNewWidgetMouseEvent(PBE_WIDGET_RECT, CLICK_WORLD_RECT, MOUSE_CLICKED, MOUSE_LEFT, demo.world_clicked)

        print("Demo Camera 2D pronta: WASD/Frecce pan, Rotella/Q/E zoom, Z/X ruota, F follow, SPAZIO shake, R reset.")
        FDx12Loop(dx)
    finally:
        if dx:
            FDx12Free(dx)
        FWindowClose(window)


if __name__ == "__main__":
    main()
