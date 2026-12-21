"""Demo DX12: ombre morbide e riflessi planari, senza asset esterni.

Tasti:
    SPAZIO       illuminazione on/off
    O            ombre on/off
    R            riflesso on/off
    FRECCIA      sposta la luce azzurra e le sue ombre
    M            sposta il prisma: l'occlusore lo segue automaticamente
    N            sposta e ruota lo Sprite con sagoma alpha automatica
    ESC          esci

Gli occlusori Rect seguono i bounds e lo Sprite ad anello genera contorni e foro
dal proprio alpha. Le tre superfici riflettenti sono locali; quella inclinata
segue il target mobile del pavimento senza riposizionamenti manuali del pannello.
"""

from PyBitEngine.src import *
import math as _math


WIDTH, HEIGHT = 1180, 760
FLOOR_Y = 512.0
FONT = "Segoe UI"
LIGHT_BLUE, LIGHT_AMBER = 1, 2
OCCLUDER_IDS = (1, 2, 3)
OBJECT_IDS = (2000, 2100, 2200)
REFLECTION_IDS = (51, 52, 53)
FLOOR_SURFACE_IDS = (1250, 1251, 1252)
ALPHA_SPRITE_ID = 2400
PRISM_PARTS = ((2100, 492, 242), (2101, 501, 251), (2102, 520, 278),
               (2103, 520, 301), (2104, 637, 242))


def _require(result, operation):
    if result is None or result < 0:
        raise RuntimeError(f"{operation} non riuscita: codice {result}")
    return result


def _mix(a, b, t):
    return tuple(round(x + (y - x) * t, 4) for x, y in zip(a, b))


def _alpha_ring_texture(size=96):
    pixels = bytearray(size * size * 4)
    center = (size - 1) * 0.5
    inner = size * 0.17
    for y in range(size):
        for x in range(size):
            dx, dy = x - center, y - center
            radius = _math.hypot(dx, dy)
            angle = _math.atan2(dy, dx)
            outer = size * (0.43 + 0.035 * _math.cos(6.0 * angle))
            coverage = max(0.0, min(1.0, min(outer - radius, radius - inner) + 0.5))
            offset = (y * size + x) * 4
            pixels[offset:offset + 4] = bytes((95, 220, 255, round(coverage * 255)))
    return pixels


def _build_scene():
    # Fondo sfumato a bande sottili; tutto generato una volta con un batch.
    ids, xy, wh, colors = [], [], [], []
    top, bottom = (0.035, 0.052, 0.105, 1.0), (0.105, 0.145, 0.215, 1.0)
    for row in range(96):
        ids.append(1000 + row)
        xy.append((0, row * 8))
        wh.append((WIDTH, 8))
        colors.append(_mix(top, bottom, row / 95.0))
    _require(FRectBatch(ids, xy, wh, colors), "FRectBatch sfondo")

    # Trama discreta sul piano riflettente sotto y=FLOOR_Y.
    floor_ids, floor_xy, floor_wh, floor_colors = [], [], [], []
    for row, y in enumerate((548, 586, 624, 662, 700, 738)):
        floor_ids.append(1200 + row)
        floor_xy.append((58, y))
        floor_wh.append((WIDTH - 116, 1))
        floor_colors.append((0.23, 0.34, 0.48, 0.26))
    for col, x in enumerate(range(120, WIDTH, 160)):
        floor_ids.append(1220 + col)
        floor_xy.append((x, 530))
        floor_wh.append((1, HEIGHT - 530))
        floor_colors.append((0.20, 0.31, 0.44, 0.18))
    _require(FRectBatch(floor_ids, floor_xy, floor_wh, floor_colors), "FRectBatch piano")

    # Tre pannelli riflettenti locali, ognuno con il proprio bordo del piano.
    for ident, x, width, tint in (
        (FLOOR_SURFACE_IDS[0], 218, 210, (0.10, 0.18, 0.30)),
        (FLOOR_SURFACE_IDS[1], 460, 238, (0.12, 0.19, 0.33)),
        (FLOOR_SURFACE_IDS[2], 780, 208, (0.09, 0.22, 0.29)),
    ):
        _require(FRect(ident, x, int(FLOOR_Y) + 2, width, 218,
                       *tint, 0.90), "pannello riflettente")

    # Fascia luminosa che segna l'orizzonte del riflesso.
    _require(FRect(1300, 0, int(FLOOR_Y), WIDTH, 2, 0.32, 0.69, 0.96, 0.85), "linea piano")

    # Scultura a sinistra: faccia, bordo e dettaglio in vetro color corallo.
    _require(FRect(2000, 250, 333, 142, 177, 0.80, 0.24, 0.35), "scultura corallo")
    _require(FRect(2001, 258, 341, 7, 160, 1.0, 0.61, 0.51, 0.88), "bordo corallo")
    _require(FRect(2002, 280, 356, 92, 3, 1.0, 0.77, 0.67, 0.45), "riflesso corallo")
    _require(FRect(2003, 280, 371, 72, 5, 0.97, 0.47, 0.47, 0.62), "dettaglio corallo")

    # Prisma centrale: pannello profondo e lama speculare sottile.
    _require(FRectRounded(2100, 492, 242, 174, 268, 22, 0.22, 0.31, 0.61), "prisma")
    _require(FRect(2101, 501, 251, 8, 250, 0.44, 0.83, 1.0, 0.95), "lama prisma")
    _require(FRect(2102, 520, 278, 117, 3, 0.69, 0.82, 1.0, 0.46), "riga prisma")
    _require(FRect(2103, 520, 301, 86, 5, 0.38, 0.68, 0.96, 0.68), "dettaglio prisma")
    _require(FRect(2104, 637, 242, 29, 268, 0.12, 0.18, 0.39, 0.78), "fianco prisma")

    # Coppia geometrica a destra, con un corpo e una testa luminosa.
    _require(FRect(2200, 804, 300, 137, 210, 0.13, 0.58, 0.63), "scultura teal")
    _require(FRect(2201, 812, 308, 6, 193, 0.53, 0.98, 0.92, 0.88), "bordo teal")
    _require(FRect(2202, 830, 326, 90, 4, 0.65, 1.0, 0.92, 0.44), "riga teal")
    _require(FRect(2203, 843, 349, 66, 5, 0.32, 0.86, 0.87, 0.68), "dettaglio teal")

    # Titoli e guide restano leggibili sopra la scena; la linea del piano li separa.
    _require(FText(2300, 48, 35, "PYBITENGINE  /  LIGHT LAB", FONT, 14,
                   0.37, 0.78, 1.0), "FText eyebrow")
    _require(FText(2301, 48, 61, "Ombre morbide  +  riflessi", FONT, 32,
                   0.92, 0.96, 1.0), "FText titolo")
    _require(FText(2302, 50, 108, "DX12 deferred lighting  |  sagome poligonali  |  pannelli orientabili",
                   FONT, 15, 0.57, 0.68, 0.83), "FText descrizione")
    _require(FText(2303, 50, 697, "SPAZIO luce   O ombre   R riflesso   FRECCE luce   M prisma/pannello   N Sprite alpha   ESC",
                   FONT, 14, 0.70, 0.82, 0.96), "FText comandi")
    _require(FText(2304, 50, 726, "Sagoma alpha con foro automatica; M sposta il target mobile del pannello inclinato.",
                   FONT, 12, 0.40, 0.53, 0.68), "FText nota")
    for ident in range(2300, 2305):
        _require(FTextMaterial(ident, PBE_MATERIAL_UNLIT), "testo HUD UNLIT")

    alpha_texture = _require(FSpriteLoadRGBA(_alpha_ring_texture(), 96, 96),
                             "texture alpha per demo")
    _require(FSpriteTex(ALPHA_SPRITE_ID, 680, 163, alpha_texture, 96, 96,
                        color=(0.55, 0.90, 1.0, 1.0)), "Sprite alpha")
    _require(FSpriteRotation(ALPHA_SPRITE_ID, 12), "rotazione Sprite alpha")


def _build_lights(dx):
    _require(FDx12PointLightBatch(dx, (LIGHT_BLUE, LIGHT_AMBER), [
        (180, 205, 720, 1.25, 0.17, 0.43, 1.0, 2.8),
        (1000, 205, 720, 1.25, 1.0, 0.34, 0.12, 2.8),
    ]), "luci demo")
    for blocker_id, object_id in zip(OCCLUDER_IDS, OBJECT_IDS):
        _require(FDx12ShadowBlockerAttach(dx, blocker_id, PBE_WORLD_RECT, object_id),
                 "occlusore agganciato")
    _require(FDx12ShadowBlockerAttach(dx, 4, PBE_WORLD_SPRITE, ALPHA_SPRITE_ID),
             "sagoma alpha Sprite automatica")


class ShadowReflectionDemo:
    def __init__(self, dx):
        self.dx = dx
        self.lighting = True
        self.shadows = True
        self.reflection = True
        self.light_x = 180.0
        self.light_y = 205.0
        self.center_x = 492.0
        self.alpha_x = 680.0
        self.alpha_rotation = 12.0

    def apply(self):
        if FDx12SetLighting(self.dx, int(self.lighting), 0.58, 0.72, 1.0, 0.18) != 1:
            raise RuntimeError(f"Dx12SetLighting: HRESULT {Dx12LastError()}")
        if FDx12SetShadows(self.dx, int(self.shadows), softness=13.0) != 1:
            raise RuntimeError(f"Dx12SetShadows: HRESULT {Dx12LastError()}")

    def set_reflection(self, enabled):
        self.reflection = bool(enabled)
        for index, reflection_id in enumerate(REFLECTION_IDS):
            if self.reflection and index == 1:
                result = FDx12PlanarReflectionPanelAttach(
                    self.dx, reflection_id, PBE_WORLD_RECT, FLOOR_SURFACE_IDS[1],
                    (0.0, 0.0), (1.0, 0.18), 205,
                    opacity=0.66, fade_distance=206.0, blur=5.0,
                    tint=(0.76, 0.89, 1.0))
                if result != 1:
                    raise RuntimeError(f"pannello inclinato: HRESULT {Dx12LastError()}")
            elif self.reflection:
                surface_id = FLOOR_SURFACE_IDS[index]
                result = FDx12PlanarReflectionAttach(
                    self.dx, reflection_id, PBE_WORLD_RECT, surface_id,
                    opacity=0.66, fade_distance=206.0, blur=5.0,
                    tint=(0.76, 0.89, 1.0))
                if result != 1:
                    raise RuntimeError(f"superficie riflettente: HRESULT {Dx12LastError()}")
            else:
                _require(FDx12PlanarReflectionRemove(self.dx, reflection_id),
                         "rimozione riflesso")

    def move_light(self, dx, dy):
        self.light_x = min(WIDTH - 50.0, max(50.0, self.light_x + dx))
        self.light_y = min(FLOOR_Y - 70.0, max(150.0, self.light_y + dy))
        _require(FDx12PointLightMove(self.dx, LIGHT_BLUE, self.light_x, self.light_y),
                 "spostamento luce")

    def toggle_lighting(self):
        self.lighting = not self.lighting
        self.apply()

    def toggle_shadows(self):
        self.shadows = not self.shadows
        self.apply()

    def toggle_reflection(self):
        self.set_reflection(not self.reflection)

    def move_center_object(self):
        new_x = 560.0 if self.center_x < 530.0 else 492.0
        delta = new_x - self.center_x
        for object_id, original_x, original_y in PRISM_PARTS:
            _require(FRectMove(object_id, original_x + delta, original_y),
                     "movimento prisma")
        _require(FRectMove(FLOOR_SURFACE_IDS[1], 460 + delta, int(FLOOR_Y) + 2),
                 "movimento pannello riflettente agganciato")
        self.center_x = new_x

    def move_alpha_sprite(self):
        self.alpha_x = 755.0 if self.alpha_x < 720.0 else 680.0
        self.alpha_rotation = 57.0 if self.alpha_rotation < 30.0 else 12.0
        _require(FSpriteMove(ALPHA_SPRITE_ID, x=self.alpha_x), "movimento Sprite alpha")
        _require(FSpriteRotation(ALPHA_SPRITE_ID, self.alpha_rotation),
                 "rotazione Sprite alpha")


def main():
    window = FWindow(None, "PyBitEngine — Ombre morbide e riflessi 2D", 40, 35,
                     WIDTH, HEIGHT, PBE_WINDOWED | PBE_NOPAINT)
    if not window:
        raise RuntimeError("Impossibile creare la finestra")
    dx = None
    try:
        dx = FDx12Init(window, 0.035, 0.052, 0.105, 1.0)
        if not dx:
            raise RuntimeError("Impossibile inizializzare DirectX 12")
        FDx12SetFps(dx, 60)
        _build_scene()
        _build_lights(dx)
        demo = ShadowReflectionDemo(dx)
        demo.apply()
        demo.set_reflection(True)
        FNewKeyEvent(EVENT_PRESS, KEY_SPACE, window, demo.toggle_lighting)
        FNewKeyEvent(EVENT_PRESS, KEY_O, window, demo.toggle_shadows)
        FNewKeyEvent(EVENT_PRESS, KEY_R, window, demo.toggle_reflection)
        FNewKeyEvent(EVENT_PRESS, KEY_LEFT, window, lambda: demo.move_light(-24, 0))
        FNewKeyEvent(EVENT_PRESS, KEY_RIGHT, window, lambda: demo.move_light(24, 0))
        FNewKeyEvent(EVENT_PRESS, KEY_UP, window, lambda: demo.move_light(0, -18))
        FNewKeyEvent(EVENT_PRESS, KEY_DOWN, window, lambda: demo.move_light(0, 18))
        FNewKeyEvent(EVENT_PRESS, KEY_M, window, demo.move_center_object)
        FNewKeyEvent(EVENT_PRESS, KEY_N, window, demo.move_alpha_sprite)
        FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, window, lambda: FWindowClose(window))
        print("Demo pronta: SPAZIO luce, O ombre, R riflesso orientato, frecce luce, M prisma/pannello, N Sprite alpha, ESC.")
        FDx12Loop(dx)
    finally:
        if dx:
            FDx12Free(dx)
        FWindowClose(window)


if __name__ == "__main__":
    main()
