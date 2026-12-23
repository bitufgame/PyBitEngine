"""Demo Spot Light 2D, Bloom HDR e Tone Mapping — Windows/DX12, senza asset esterni.

Tasti:
    B           attiva / disattiva Bloom HDR
    T           cicla Tone Mapping (ACES -> REINHARD -> NONE)
    Q / E       riduce / aumenta Exposure
    W / S       riduce / aumenta intensita' Bloom
    A / D       ruota il fascio dello Spot Light principale
    Z / X       stringe / allarga il cono dello Spot Light principale
    ESC         esci

Zero cicli Python per frame: orbite, luci HDR, ombre morbide, progressive bloom
e tone mapping ACES girano interamente in C / DirectX 12.
"""

from PyBitEngine.src import *


WIDTH, HEIGHT = 1160, 740
FONT = "Segoe UI"

ANCHOR_RECT = 10
DRONE_SPRITE = 11
STATUS_TEXT = 502

SPOT_MAIN = 1
SPOT_ORBIT_CYAN = 2
SPOT_ORBIT_MAG = 3
POINT_CORE = 4

TONEMAP_NAMES = {
    PBE_TONEMAP_NONE: "NONE (clipping)",
    PBE_TONEMAP_REINHARD: "REINHARD",
    PBE_TONEMAP_ACES: "ACES Filmic",
}


def _require(result, label):
    if result is None or result < 0:
        raise RuntimeError(f"{label} non riuscito: codice {result}")
    return result


def _drone_rgba(size=40):
    px = bytearray(size * size * 4)
    c = (size - 1) * 0.5
    for y in range(size):
        for x in range(size):
            dx = (x - c) / c
            dy = (y - c) / c
            d = (dx * dx + dy * dy) ** 0.5
            a = max(0.0, min(1.0, (1.0 - d) * 4.0))
            core = max(0.0, 1.0 - d * 1.3)
            o = (y * size + x) * 4
            px[o:o + 4] = bytes((
                int(180 + 75 * core),
                int(220 + 35 * core),
                255,
                int(255 * a),
            ))
    return bytes(px), size


def _build_scene():
    # Pavimento scuro a mattonelle lit + colonne occludenti + elementi neon unlit
    ids, xy, rgba = [], [], []
    tid = 100
    for row in range(6):
        for col in range(11):
            ids.append(tid)
            tid += 1
            xy.append((55.0 + col * 96.0, 110.0 + row * 94.0))
            v = 0.72 if (row + col) % 2 == 0 else 0.84
            rgba.append((v, v, v + 0.04, 1.0))
    _require(FRectBatch(ids, xy, [(86.0, 84.0)], rgba), "FRectBatch pavimento")

    # Colonne occludenti che proiettano ombre nette nei coni spot
    pillars = [
        (20, 410.0, 290.0, 48.0, 48.0),
        (21, 700.0, 270.0, 48.0, 48.0),
        (22, 550.0, 470.0, 56.0, 44.0),
        (23, 840.0, 450.0, 44.0, 56.0),
    ]
    for pid, px, py, pw, ph in pillars:
        _require(FRect(pid, px, py, pw, ph, 0.14, 0.16, 0.22, 1.0), f"pilastro {pid}")

    # Insegne e curve neon UNLIT per evidenziare la soglia e gli aloni Bloom
    _require(FRect(30, 60.0, 140.0, 18.0, 160.0, 0.15, 0.92, 1.0, 1.0), "barra neon ciano")
    _require(FRectMaterial(30, PBE_MATERIAL_UNLIT), "mat neon ciano")
    _require(FRect(31, 1082.0, 140.0, 18.0, 160.0, 1.0, 0.22, 0.65, 1.0), "barra neon magenta")
    _require(FRectMaterial(31, PBE_MATERIAL_UNLIT), "mat neon magenta")

    _require(FLine(40, [
        (110.0, 590.0), (360.0, 530.0), (580.0, 610.0), (820.0, 540.0), (1050.0, 595.0),
    ], width=8.0, color=(1.0, 0.68, 0.18, 1.0), cap=PBE_LINE_CAP_ROUND, join=PBE_LINE_JOIN_ROUND),
        "FLine arco neon")
    _require(FLineMaterial(40, PBE_MATERIAL_UNLIT), "mat arco neon")

    # Riflesso planare sul pavimento inferiore
    _require(FRect(32, 300.0, 608.0, 560.0, 64.0, 0.10, 0.14, 0.20, 1.0), "specchio floor")

    # Drone orbitante al centro con luce agganciata
    _require(FRect(ANCHOR_RECT, 575.0, 365.0, 10.0, 10.0, 1.0, 0.95, 0.7, 1.0), "ancora")
    rgba_orb, size = _drone_rgba()
    tex = _require(FSpriteLoadRGBA(rgba_orb, size, size), "FSpriteLoadRGBA drone")
    _require(FSpriteTex(DRONE_SPRITE, 0.0, 0.0, tex, size, size), "FSpriteTex drone")
    _require(FSpriteMaterial(DRONE_SPRITE, PBE_MATERIAL_UNLIT), "mat drone unlit")
    _require(FWorldOrbit(PBE_WORLD_SPRITE, DRONE_SPRITE, PBE_WORLD_RECT, ANCHOR_RECT, 180.0, 0.7), "orbita drone")

    # Header HUD fisso
    _require(FRect(500, 0.0, 0.0, float(WIDTH), 84.0, 0.04, 0.05, 0.08, 0.88), "pannello HUD")
    _require(FRectMaterial(500, PBE_MATERIAL_UNLIT), "mat HUD panel")
    _require(FRectSpace(500, PBE_SPACE_HUD), "space HUD panel")
    _require(FText(501, 28.0, 10.0, "Spot Light 2D  +  HDR Bloom  +  Tone Mapping", FONT, 24, 0.96, 0.98, 1.0), "titolo HUD")
    _require(FText(STATUS_TEXT, 28.0, 44.0, "", FONT, 14, 0.75, 0.92, 1.0), "stato HUD")
    _require(FText(503, 620.0, 48.0, "B bloom   T tonemap   Q/E exposure   W/S bloom   A/D angolo   Z/X cono",
                   FONT, 13, 0.68, 0.78, 0.90), "aiuto HUD")
    for tid_hud in (501, STATUS_TEXT, 503):
        _require(FTextMaterial(tid_hud, PBE_MATERIAL_UNLIT), "mat HUD txt")
        _require(FTextSpace(tid_hud, PBE_SPACE_HUD), "space HUD txt")


def _build_lighting(dx):
    _require(FDx12SetLighting(dx, 1, 0.36, 0.42, 0.58, 0.14), "lighting")
    _require(FDx12SetShadows(dx, 1, 4.0), "shadows")
    _require(FDx12SpotLightBatch(dx, [SPOT_MAIN, SPOT_ORBIT_CYAN, SPOT_ORBIT_MAG], [
        (580.0, 210.0, 460.0, 1.35, 1.0, 0.56, 0.16, 4.2, 90.0, 26.0, 50.0),
        (180.0, 380.0, 460.0, 1.50, 0.18, 0.85, 1.0, 2.8, 12.0, 22.0, 42.0),
        (980.0, 380.0, 460.0, 1.50, 1.0, 0.25, 0.72, 2.8, 168.0, 22.0, 42.0),
    ]), "spot batch")
    _require(FDx12PointLight(dx, POINT_CORE, 0.0, 0.0, 160.0, 1.7, 0.65, 0.92, 1.0, 2.5), "point drone")
    _require(FDx12PointLightAttach(dx, POINT_CORE, PBE_WORLD_SPRITE, DRONE_SPRITE), "attach drone")
    for sid, pid in ((1, 20), (2, 21), (3, 22), (4, 23)):
        _require(FDx12ShadowBlockerAttach(dx, sid, PBE_WORLD_RECT, pid), f"shadow {pid}")
    _require(FDx12PlanarReflectionAttach(dx, 1, PBE_WORLD_RECT, 32, 0.55, 130.0, 2.0, (0.80, 0.90, 1.0)),
             "riflesso pavimento")


class HdrDemo:
    def __init__(self, dx):
        self.dx = dx
        self.bloom_on = True
        self.bloom_intensity = 0.85
        self.tonemap_mode = PBE_TONEMAP_ACES
        self.exposure = 1.05
        self.spot_angle = 90.0
        self.inner_deg = 26.0
        self.outer_deg = 50.0
        self.apply()

    def apply(self):
        FDx12SetBloom(self.dx, int(self.bloom_on), 0.78, self.bloom_intensity, 1.25, 0.5)
        FDx12SetToneMapping(self.dx, self.tonemap_mode, self.exposure)
        FDx12SpotLightDirection(self.dx, SPOT_MAIN, self.spot_angle)
        FDx12SpotLightCone(self.dx, SPOT_MAIN, self.inner_deg, self.outer_deg)
        btxt = f"ON ({self.bloom_intensity:.2f})" if self.bloom_on else "OFF"
        FTextContent(
            STATUS_TEXT,
            f"Bloom {btxt}   Tone {TONEMAP_NAMES[self.tonemap_mode]}   "
            f"Exp {self.exposure:.2f}   Spot {self.spot_angle:.0f} deg ({self.outer_deg:.0f}w)"
        )

    def toggle_bloom(self):
        self.bloom_on = not self.bloom_on
        self.apply()

    def cycle_tonemap(self):
        self.tonemap_mode = (self.tonemap_mode + 1) % 3
        self.apply()

    def step_exposure(self, delta):
        self.exposure = max(0.25, min(3.5, round(self.exposure + delta, 2)))
        self.apply()

    def step_bloom(self, delta):
        self.bloom_intensity = max(0.0, min(3.0, round(self.bloom_intensity + delta, 2)))
        self.apply()

    def step_angle(self, delta):
        self.spot_angle = (self.spot_angle + delta) % 360.0
        self.apply()

    def step_cone(self, delta):
        self.outer_deg = max(14.0, min(140.0, self.outer_deg + delta))
        self.inner_deg = max(4.0, self.outer_deg * 0.52)
        self.apply()


def main():
    window = FWindow(None, "PyBitEngine — Spot Light + HDR Bloom + Tone Mapping", 40, 40,
                     WIDTH, HEIGHT, PBE_WINDOWED | PBE_NOPAINT)
    if not window:
        raise RuntimeError("Impossibile creare la finestra")
    dx = None
    try:
        dx = FDx12Init(window, 0.04, 0.05, 0.08, 1.0)
        if not dx:
            raise RuntimeError("Impossibile inizializzare DirectX 12")
        FDx12SetFps(dx, 60)
        _build_scene()
        _build_lighting(dx)
        demo = HdrDemo(dx)

        FNewKeyEvent(EVENT_PRESS, KEY_B, window, demo.toggle_bloom)
        FNewKeyEvent(EVENT_PRESS, KEY_T, window, demo.cycle_tonemap)
        FNewKeyEvent(EVENT_PRESS, KEY_Q, window, lambda: demo.step_exposure(-0.15))
        FNewKeyEvent(EVENT_PRESS, KEY_E, window, lambda: demo.step_exposure(0.15))
        FNewKeyEvent(EVENT_PRESS, KEY_S, window, lambda: demo.step_bloom(-0.15))
        FNewKeyEvent(EVENT_PRESS, KEY_W, window, lambda: demo.step_bloom(0.15))
        FNewKeyEvent(EVENT_PRESS, KEY_A, window, lambda: demo.step_angle(-12.0))
        FNewKeyEvent(EVENT_PRESS, KEY_D, window, lambda: demo.step_angle(12.0))
        FNewKeyEvent(EVENT_PRESS, KEY_Z, window, lambda: demo.step_cone(-8.0))
        FNewKeyEvent(EVENT_PRESS, KEY_X, window, lambda: demo.step_cone(8.0))
        FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, window, lambda: FWindowClose(window))

        print("Demo HDR pronto: B bloom, T tonemap, Q/E exposure, W/S bloom intensity, A/D angolo, Z/X cono, ESC.")
        FDx12Loop(dx)
    finally:
        if dx:
            FDx12Free(dx)
        FWindowClose(window)


if __name__ == "__main__":
    main()
