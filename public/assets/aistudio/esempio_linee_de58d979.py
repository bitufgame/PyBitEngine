"""Demo grafica DX12 della primitiva Line nativa (percorsi misti, stili, collisioni, luci, ombre e riflessi)."""

import math

from PyBitEngine.src import *


WIDTH, HEIGHT = 1160, 740
FONT = "Segoe UI"

LINE_HERO = 4001
LINE_LOOP = 4002
LINE_CAP_MITER = 4003
LINE_CAP_ROUND = 4004
LINE_CAP_SQUARE = 4005
LINE_DASHED = 4006
LINE_PROBE = 4007

SPRITE_RING = 500
TEXT_HOLE = 501

FLOOR_ID = 3000
FLOOR_REFLECTION_ID = 30
HUD_BG_ID = 3002
STATUS_TEXT_ID = 3104


def _require(result, label):
    if result is None or result < 0:
        raise RuntimeError(f"{label}: codice {result}")
    return result


def _require_bool(result, label):
    if result is None or result <= 0:
        raise RuntimeError(f"{label}: codice {result} (DX12: {Dx12LastError()})")
    return result


def _make_hollow_ring_rgba(size=128, outer_r=56.0, inner_r=31.0):
    buf = bytearray(size * size * 4)
    cx = (size - 1) * 0.5
    cy = (size - 1) * 0.5
    for y in range(size):
        for x in range(size):
            dx = x - cx
            dy = y - cy
            d = math.hypot(dx, dy)
            if inner_r <= d <= outer_r:
                edge = min(outer_r - d, d - inner_r)
                a = int(max(0.0, min(1.0, edge + 0.5)) * 255.0)
                idx = (y * size + x) * 4
                buf[idx] = 65
                buf[idx + 1] = 225
                buf[idx + 2] = 190
                buf[idx + 3] = a
    return bytes(buf), size, size


HERO_PATH_A = [
    ("M", 95.0, 295.0),
    ("Q", 185.0, 145.0, 295.0, 265.0),
    ("C", 365.0, 345.0, 445.0, 145.0, 545.0, 255.0),
    ("L", 645.0, 225.0),
]

HERO_PATH_B = [
    ("M", 95.0, 240.0),
    ("L", 215.0, 170.0),
    ("C", 295.0, 380.0, 435.0, 130.0, 540.0, 305.0),
    ("Q", 605.0, 195.0, 665.0, 245.0),
]


class LineDemo:
    def __init__(self, dx, ring_tex_id: int):
        self.dx = dx
        self.ring_tex_id = ring_tex_id
        self.path_alt = False
        self.rotation = 0.0
        self.wide = False
        self.non_uniform = False
        self.dashed = False
        self.gradient_on = True
        self.style_index = 0
        self.shadows = True
        self.reflection = True
        self.light_x = 340.0
        self.light_y = 145.0
        self.probe_mode = 0  # 0: nel foro dell'anello, 1: tocca il bordo anello, 2: dentro la 'O'
        self.collider_hits = 0

    def _style_label(self):
        names = ("ROUND+ROUND", "SQUARE+BEVEL", "BUTT+MITER")
        return names[self.style_index % len(names)]

    def update_status(self):
        hit_ring = FLineIntersectsWidget(LINE_PROBE, PBE_WORLD_SPRITE, SPRITE_RING)
        hit_text = FLineIntersectsWidget(LINE_PROBE, PBE_WORLD_TEXT, TEXT_HOLE)
        state_str = "COLLISIONE Bordo!" if (hit_ring or hit_text) else "LIBERO (nel foro)"
        msg = (
            f"Path={'B' if self.path_alt else 'A'} | Rot={self.rotation:.0f}deg | "
            f"Scale={'1.35x0.62' if self.non_uniform else '1.0x1.0'} | "
            f"Stile={self._style_label()} | Probe={state_str} (eventi={self.collider_hits})"
        )
        FTextContent(STATUS_TEXT_ID, msg)
        if hit_ring or hit_text:
            FLineColor(LINE_PROBE, (1.0, 0.35, 0.30, 1.0))
        else:
            FLineColor(LINE_PROBE, (0.35, 0.96, 0.55, 1.0))

    def apply_lighting(self):
        if FDx12SetLighting(self.dx, 1, 0.65, 0.75, 0.95, 0.22) != 1:
            raise RuntimeError(f"illuminazione DX12: HRESULT {Dx12LastError()}")
        if FDx12SetShadows(self.dx, int(self.shadows), 10.0) != 1:
            raise RuntimeError(f"ombre DX12: HRESULT {Dx12LastError()}")

    def toggle_path(self):
        self.path_alt = not self.path_alt
        _require(
            FLineSetPath(LINE_HERO, HERO_PATH_B if self.path_alt else HERO_PATH_A),
            "modifica path",
        )
        if self.non_uniform:
            _require(FLineScale(LINE_HERO, 1.35, 0.62), "reapply scale")
        if self.rotation:
            _require(FLineRotation(LINE_HERO, self.rotation), "reapply rot")
        self.update_status()

    def rotate_hero(self):
        self.rotation = 18.0 if self.rotation == 0.0 else 0.0
        _require(FLineRotation(LINE_HERO, self.rotation), "rotazione hero")
        self.update_status()

    def toggle_non_uniform_scale(self):
        self.non_uniform = not self.non_uniform
        sx, sy = (1.35, 0.62) if self.non_uniform else (1.0, 1.0)
        _require(FLineScale(LINE_HERO, sx, sy), "scala non uniforme")
        self.update_status()

    def change_width(self):
        self.wide = not self.wide
        _require(FLineWidth(LINE_HERO, 28.0 if self.wide else 18.0), "spessore linea")

    def cycle_style(self):
        self.style_index = (self.style_index + 1) % 3
        styles = (
            (PBE_LINE_CAP_ROUND, PBE_LINE_JOIN_ROUND, 4.0),
            (PBE_LINE_CAP_SQUARE, PBE_LINE_JOIN_BEVEL, 4.0),
            (PBE_LINE_CAP_BUTT, PBE_LINE_JOIN_MITER, 6.0),
        )
        cap, join, miter = styles[self.style_index]
        _require(FLineStyle(LINE_HERO, cap, join, miter), "stile cap/join")
        self.update_status()

    def toggle_dash(self):
        self.dashed = not self.dashed
        if self.dashed:
            _require(FLineDash(LINE_HERO, (34.0, 22.0, 12.0, 22.0), offset=4.0), "dash on")
        else:
            _require(FLineDashClear(LINE_HERO), "dash off")

    def toggle_gradient(self):
        self.gradient_on = not self.gradient_on
        if self.gradient_on:
            _require(
                FLineGradient(LINE_HERO, [
                    (0.0, (0.18, 0.85, 1.0, 1.0)),
                    (0.5, (0.95, 0.35, 0.92, 1.0)),
                    (1.0, (1.0, 0.78, 0.25, 1.0)),
                ]),
                "gradiente on",
            )
        else:
            _require(FLineColor(LINE_HERO, (0.28, 0.82, 1.0, 1.0)), "gradiente off")

    def cycle_probe(self):
        self.probe_mode = (self.probe_mode + 1) % 3
        if self.probe_mode == 0:
            # Sotto-sonda esattamente dentro il foro trasparente dello Sprite anello (centro ~855, 315)
            _require(FLineSetPoints(LINE_PROBE, ((840.0, 310.0), (870.0, 320.0))), "probe foro")
        elif self.probe_mode == 1:
            # Attraversa il bordo solido dell'anello
            _require(FLineSetPoints(LINE_PROBE, ((840.0, 315.0), (928.0, 315.0))), "probe bordo")
        else:
            # Dentro il foro della lettera 'O' gigante (centro ~1025, 315)
            _require(FLineSetPoints(LINE_PROBE, ((1014.0, 310.0), (1034.0, 320.0))), "probe O")
        self.update_status()

    def toggle_shadows(self):
        self.shadows = not self.shadows
        self.apply_lighting()

    def toggle_reflection(self):
        self.reflection = not self.reflection
        if self.reflection:
            _require_bool(
                FDx12PlanarReflectionAttach(
                    self.dx, FLOOR_REFLECTION_ID, PBE_WORLD_RECT, FLOOR_ID,
                    opacity=0.52, fade_distance=240.0, blur=4.0, tint=(0.74, 0.88, 1.0),
                ),
                "attivazione riflesso",
            )
        else:
            _require(FDx12PlanarReflectionRemove(self.dx, FLOOR_REFLECTION_ID), "rimozione riflesso")

    def move_light(self, dx_step: float, dy_step: float = 0.0):
        self.light_x = min(WIDTH - 50.0, max(50.0, self.light_x + dx_step))
        self.light_y = min(410.0, max(60.0, self.light_y + dy_step))
        _require(FDx12PointLightMove(self.dx, 1, self.light_x, self.light_y), "spostamento luce")

    def on_probe_hit(self, line_id: int, kind: int, target_id: int):
        self.collider_hits += 1


def build_demo_scene(dx):
    colors = []
    top, bottom = (0.025, 0.045, 0.09, 1.0), (0.10, 0.14, 0.21, 1.0)
    for row in range(93):
        t = row / 92.0
        colors.append(tuple(round(a + (b - a) * t, 4) for a, b in zip(top, bottom)))
    _require(FRectBatch(
        list(range(1000, 1093)),
        [(0, row * 8) for row in range(93)],
        [(WIDTH, 8)] * 93,
        colors,
    ), "sfondo")

    _require(FRect(FLOOR_ID, 0, 445, WIDTH, 295, 0.065, 0.095, 0.15, 1.0), "pavimento")
    _require(FRect(3001, 0, 443, WIDTH, 3, 0.28, 0.68, 0.98, 0.90), "bordo pavimento")
    _require(FRect(HUD_BG_ID, 34, 650, WIDTH - 68, 72, 0.03, 0.05, 0.09, 0.85), "hud bg")
    _require(FRectMaterial(HUD_BG_ID, PBE_MATERIAL_UNLIT), "hud bg unlit")

    _require(FText(3100, 38, 22, "PYBITENGINE  /  NATIVE DX12 LINE ENGINE", FONT, 13,
                   0.38, 0.78, 1.0), "sopratitolo")
    _require(FText(3101, 38, 44, "Percorsi misti, Stili, Trasformazioni, Collisioni Alpha e Ombre", FONT, 24,
                   0.94, 0.97, 1.0), "titolo")
    _require(FText(
        3103, 46, 658,
        "P percorso  |  SPAZIO ruota  |  S scala non-unif  |  A spessore  |  C stile  |  D tratteggio  |  G gradiente  |  H sonda  |  O ombre  |  R riflesso",
        FONT, 13, 0.76, 0.86, 0.96,
    ), "comandi")
    _require(FText(STATUS_TEXT_ID, 46, 686, "", FONT, 15, 0.98, 0.88, 0.42), "stato")
    for tid in (3100, 3101, 3103, STATUS_TEXT_ID):
        _require(FTextMaterial(tid, PBE_MATERIAL_UNLIT), "testo unlit")

    # Hero editable curved mixed path with gradient, attached shadow & point light
    _require(FLine(
        LINE_HERO, HERO_PATH_A, width=18.0, color=(1.0, 1.0, 1.0, 1.0),
        cap=PBE_LINE_CAP_ROUND, join=PBE_LINE_JOIN_ROUND,
    ), "hero line")
    _require(FLineGradient(LINE_HERO, [
        (0.0, (0.18, 0.85, 1.0, 1.0)),
        (0.5, (0.95, 0.35, 0.92, 1.0)),
        (1.0, (1.0, 0.78, 0.25, 1.0)),
    ]), "hero gradient")
    _require(FLineMaterial(LINE_HERO, PBE_MATERIAL_LIT), "hero lit")

    # Closed dashed loop above the floor
    _require(FLine(
        LINE_LOOP, ((130.0, 395.0), (245.0, 355.0), (350.0, 395.0), (245.0, 428.0)),
        width=10.0, color=(0.32, 0.92, 0.78, 1.0),
        cap=PBE_LINE_CAP_ROUND, join=PBE_LINE_JOIN_MITER, closed=True,
    ), "loop line")
    _require(FLineDash(LINE_LOOP, (18.0, 10.0)), "loop dash")
    _require(FLineMaterial(LINE_LOOP, PBE_MATERIAL_LIT), "loop lit")

    # Caps & Joins showcase corners at top-right (M+L+L per angoli netti)
    _require(FLinePath(
        LINE_CAP_MITER,
        [("M", 745.0, 128.0), ("L", 795.0, 72.0), ("L", 835.0, 145.0)],
        width=15.0, color=(1.0, 0.65, 0.25, 1.0),
        cap=PBE_LINE_CAP_BUTT, join=PBE_LINE_JOIN_MITER, miter_limit=6.0,
    ), "butt+miter")
    _require(FLinePath(
        LINE_CAP_ROUND,
        [("M", 875.0, 128.0), ("L", 925.0, 72.0), ("L", 965.0, 145.0)],
        width=15.0, color=(0.45, 0.82, 1.0, 1.0),
        cap=PBE_LINE_CAP_ROUND, join=PBE_LINE_JOIN_ROUND,
    ), "round+round")
    _require(FLinePath(
        LINE_CAP_SQUARE,
        [("M", 1005.0, 128.0), ("L", 1055.0, 72.0), ("L", 1095.0, 145.0)],
        width=15.0, color=(0.90, 0.50, 1.0, 1.0),
        cap=PBE_LINE_CAP_SQUARE, join=PBE_LINE_JOIN_BEVEL,
    ), "square+bevel")

    # Hollow Sprite ring (>16 contour vertices + hole) & giant 'O' Text glyph for alpha collision demo
    ring_bytes, rw, rh = _make_hollow_ring_rgba()
    ring_tex = _require(FSpriteLoadRGBA(ring_bytes, rw, rh), "ring tex")
    _require(FSpriteTex(SPRITE_RING, 791.0, 251.0, ring_tex, rw, rh, (1.0, 1.0, 1.0, 1.0)), "ring sprite")
    _require(FSpriteMaterial(SPRITE_RING, PBE_MATERIAL_LIT), "ring lit")
    _require(FText(TEXT_HOLE, 975.0, 238.0, "O", FONT, 128, 0.95, 0.90, 0.45), "testo O")
    _require(FTextMaterial(TEXT_HOLE, PBE_MATERIAL_LIT), "testo O lit")

    _require(FLine(
        LINE_PROBE, ((840.0, 310.0), (870.0, 320.0)),
        width=10.0, color=(0.35, 0.96, 0.55, 1.0), z=5,
        cap=PBE_LINE_CAP_ROUND,
    ), "probe line")
    _require(FLineMaterial(LINE_PROBE, PBE_MATERIAL_UNLIT), "probe unlit")

    # Reflection & Lights & Line shadows
    _require_bool(FDx12PlanarReflectionAttach(
        dx, FLOOR_REFLECTION_ID, PBE_WORLD_RECT, FLOOR_ID,
        opacity=0.52, fade_distance=240.0, blur=4.0, tint=(0.74, 0.88, 1.0),
    ), "riflesso pavimento")
    _require(FDx12PointLightBatch(dx, (1, 2), [
        (340.0, 145.0, 680.0, 1.3, 0.35, 0.72, 1.0, 2.2),
        (920.0, 220.0, 520.0, 1.5, 1.0, 0.55, 0.32, 1.8),
    ]), "luci")
    _require(FDx12LineShadowAttach(dx, LINE_HERO, 41, 96), "ombra linea hero")
    _require(FDx12PointLight(dx, 3, 0.0, 0.0, 280.0, 1.6, 0.85, 0.55, 1.0, 1.15), "luce mobile 3")
    _require(FDx12LineLightAttach(dx, 3, LINE_HERO, (0.0, -24.0)), "aggancia luce 3 a hero")

    demo = LineDemo(dx, ring_tex)
    demo.apply_lighting()
    _require(FLineWidgetCollider(LINE_PROBE, PBE_WORLD_SPRITE, SPRITE_RING, demo.on_probe_hit), "collider ring")
    _require(FLineWidgetCollider(LINE_PROBE, PBE_WORLD_TEXT, TEXT_HOLE, demo.on_probe_hit), "collider O")
    demo.update_status()
    return demo


def main():
    window = FWindow(None, "PyBitEngine — Native DX12 Line Lab", 60, 35,
                     WIDTH, HEIGHT, PBE_WINDOWED | PBE_NOPAINT)
    if not window:
        raise RuntimeError("Impossibile creare la finestra")
    dx = FDx12Init(window, 0.025, 0.045, 0.09, 1.0)
    if not dx:
        FWindowClose(window)
        raise RuntimeError("Impossibile inizializzare DirectX 12")
    demo = None
    try:
        FDx12SetFps(dx, 60)
        demo = build_demo_scene(dx)
        FNewKeyEvent(EVENT_PRESS, KEY_P, window, demo.toggle_path)
        FNewKeyEvent(EVENT_PRESS, KEY_SPACE, window, demo.rotate_hero)
        FNewKeyEvent(EVENT_PRESS, KEY_S, window, demo.toggle_non_uniform_scale)
        FNewKeyEvent(EVENT_PRESS, KEY_A, window, demo.change_width)
        FNewKeyEvent(EVENT_PRESS, KEY_C, window, demo.cycle_style)
        FNewKeyEvent(EVENT_PRESS, KEY_D, window, demo.toggle_dash)
        FNewKeyEvent(EVENT_PRESS, KEY_G, window, demo.toggle_gradient)
        FNewKeyEvent(EVENT_PRESS, KEY_H, window, demo.cycle_probe)
        FNewKeyEvent(EVENT_PRESS, KEY_O, window, demo.toggle_shadows)
        FNewKeyEvent(EVENT_PRESS, KEY_R, window, demo.toggle_reflection)
        FNewKeyEvent(EVENT_PRESS, KEY_LEFT, window, lambda: demo.move_light(-28.0))
        FNewKeyEvent(EVENT_PRESS, KEY_RIGHT, window, lambda: demo.move_light(28.0))
        FNewKeyEvent(EVENT_PRESS, KEY_UP, window, lambda: demo.move_light(0.0, -24.0))
        FNewKeyEvent(EVENT_PRESS, KEY_DOWN, window, lambda: demo.move_light(0.0, 24.0))
        FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, window, lambda: FWindowClose(window))
        print(
            "Line Lab DX12 pronta: premi P (path), SPAZIO (ruota), S (scala), A (spessore), "
            "C (stile), D (dash), G (gradiente), H (sonda alpha), O (ombre), R (riflessi), "
            "Frecce (muovi luce), ESC (esci)."
        )
        FDx12Loop(dx)
    finally:
        FDx12Free(dx)
        FWindowClose(window)


if __name__ == "__main__":
    main()
