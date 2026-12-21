"""Demo visiva della vignettatura GPU — Windows/DX12, senza asset esterni.

Tasti:
    0       effetto spento
    1       preset Cinema
    2       preset Soft
    3       preset Notte blu
    SPAZIO  accendi/spegni mantenendo il preset
    R       ripristina Cinema
    ESC     chiudi

La scena e' generata una sola volta in Python. L'effetto resta un solo draw
fullscreen nativo, condiviso da Rect, Sprite, Text e GIF: nessun ciclo Python
per pixel durante il rendering e nessuna modifica alle API dei widget.
"""

import math
import random

from PyBitEngine.src import *


WIDTH = 1120
HEIGHT = 720
SCENE_HEIGHT = 480
FONT = "Segoe UI"

# name, intensity, radius, softness, RGB tint, description
PRESETS = {
    1: ("CINEMA", 0.78, 0.48, 0.72, (0.0, 0.0, 0.0),
        "Bordi marcati e centro luminoso"),
    2: ("SOFT", 0.38, 0.68, 0.62, (0.0, 0.0, 0.0),
        "Oscuramento leggero, adatto alle UI"),
    3: ("NOTTE BLU", 0.62, 0.50, 0.80, (0.015, 0.025, 0.08),
        "Vignettatura colorata, non solo nera"),
}

PILL_RECTS = {0: 20, 1: 21, 2: 22, 3: 23}
PILL_TEXTS = {0: 120, 1: 121, 2: 122, 3: 123}


def _require(result, operation):
    if result is None or result < 0:
        raise RuntimeError(f"{operation} non riuscita: codice {result}")
    return result


def _mix(a, b, amount):
    return tuple(round(x + (y - x) * amount) for x, y in zip(a, b))


def _landscape_rgba(width=WIDTH, height=SCENE_HEIGHT):
    """Tramonto RGBA generato con la sola libreria standard, una volta all'avvio."""
    pixels = bytearray(width * height * 4)
    far = [
        int(222 + 30 * math.sin(x * 0.008) + 17 * math.sin(x * 0.021 + 1.2))
        for x in range(width)
    ]
    near = [
        int(286 + 35 * math.sin(x * 0.006 + 2.0) + 23 * math.sin(x * 0.015))
        for x in range(width)
    ]

    sun_x, sun_y = 850, 104
    for y in range(height):
        if y < 330:
            base = _mix((17, 31, 65), (238, 133, 91), min(1.0, y / 330.0))
        else:
            base = _mix((30, 69, 94), (6, 17, 31), (y - 330) / 150.0)

        for x in range(width):
            color = base
            if y < 330:
                dx, dy = x - sun_x, y - sun_y
                if abs(dx) < 155 and abs(dy) < 155:
                    distance = math.sqrt(dx * dx + dy * dy)
                    if distance < 58:
                        color = _mix((255, 239, 176), (255, 177, 91), distance / 58.0)
                    elif distance < 155:
                        halo = (1.0 - (distance - 58.0) / 97.0) ** 2 * 0.34
                        color = _mix(color, (255, 177, 103), halo)

                if y >= far[x]:
                    color = _mix((57, 65, 94), (30, 40, 65), min(1.0, (y - far[x]) / 95.0))
                if y >= near[x]:
                    color = _mix((25, 39, 57), (10, 24, 35), min(1.0, (y - near[x]) / 75.0))
            elif y >= max(330, near[x]):
                # Riflesso spezzato in strisce: nessuna pretesa di riflessione fisica.
                reflection_width = 18 + (y - 330) * 0.48
                if abs(x - sun_x) < reflection_width and math.sin(y * 0.72 + x * 0.025) > 0.12:
                    strength = (1.0 - abs(x - sun_x) / reflection_width) * 0.42
                    color = _mix(color, (244, 158, 92), strength)

            if y > 450:
                color = _mix(color, (4, 12, 20), (y - 450) / 30.0)

            offset = (y * width + x) * 4
            pixels[offset:offset + 4] = bytes((*color, 255))

    # Stelle deterministiche solo nel cielo alto, lontane dalle montagne.
    rng = random.Random(12)
    for _ in range(72):
        x, y = rng.randrange(20, width - 20), rng.randrange(16, 155)
        if (x - sun_x) ** 2 + (y - sun_y) ** 2 < 170 ** 2:
            continue
        brightness = rng.randrange(135, 225)
        for sx, sy in ((x, y), (x + 1, y)) if rng.random() < 0.22 else ((x, y),):
            offset = (sy * width + sx) * 4
            pixels[offset:offset + 4] = bytes((brightness, brightness, 235, 255))
    return bytes(pixels)


def _build_scene():
    # Header e controlli sono Rect/Text; il paesaggio e' uno Sprite senza file esterni.
    _require(FRect(1, 0, 116, WIDTH, 2, 0.15, 0.65, 0.72, 0.45), "FRect divisore")
    _require(FRect(2, 48, 30, 5, 66, 0.20, 0.85, 0.79), "FRect accento")
    _require(FRect(3, 48, 607, WIDTH - 96, 1, 0.55, 0.67, 0.78, 0.22), "FRect stato")

    _require(FText(100, 72, 25, "Vignettatura GPU", FONT, 35, 0.94, 0.97, 1.0), "FText titolo")
    _require(FText(101, 72, 72, "Un solo effetto globale su tutta la scena", FONT, 16,
                   0.55, 0.67, 0.78), "FText sottotitolo")
    _require(FText(102, 830, 31, "PYBITENGINE / DX12", FONT, 14,
                   0.35, 0.85, 0.80), "FText motore")
    _require(FText(103, 830, 60, "RECT + SPRITE + TEXT + GIF", FONT, 12,
                   0.52, 0.62, 0.73), "FText moduli")

    texture = _require(
        FSpriteLoadRGBA(_landscape_rgba(), WIDTH, SCENE_HEIGHT),
        "FSpriteLoadRGBA paesaggio",
    )
    _require(FSpriteTex(1, 0, 118, texture, WIDTH, SCENE_HEIGHT), "FSpriteTex paesaggio")

    _require(FText(110, 48, 616, "", FONT, 16, 0.90, 0.94, 1.0), "FText stato")
    _require(FText(111, 48, 640, "", FONT, 12, 0.48, 0.59, 0.70), "FText parametri")

    labels = {0: "0  OFF", 1: "1  CINEMA", 2: "2  SOFT", 3: "3  NOTTE BLU"}
    widths = {0: 82, 1: 150, 2: 132, 3: 180}
    x = 48
    for key in (0, 1, 2, 3):
        _require(FRectRounded(PILL_RECTS[key], x, 667, widths[key], 34, 9,
                              0.10, 0.14, 0.21, 0.95), "FRectRounded preset")
        _require(FText(PILL_TEXTS[key], x + 14, 675, labels[key], FONT, 12,
                       0.61, 0.69, 0.79), "FText preset")
        x += widths[key] + 10

    _require(FText(130, 728, 675, "SPAZIO  on/off     R  reset     ESC  esci", FONT, 12,
                   0.53, 0.63, 0.73), "FText aiuto")


class VignetteDemo:
    def __init__(self, dx):
        self.dx = dx
        self.preset = 1
        self.enabled = True

    def apply(self, preset=None, enabled=None):
        if preset is not None:
            self.preset = preset
        if enabled is not None:
            self.enabled = bool(enabled)

        name, intensity, radius, softness, tint, description = PRESETS[self.preset]
        result = FDx12SetVignette(
            self.dx, int(self.enabled), intensity, radius, softness, *tint
        )
        if result != 1:
            raise RuntimeError(f"Dx12SetVignette non riuscita: HRESULT {Dx12LastError()}")

        state = f"{name}  /  {description}" if self.enabled else f"OFF  /  preset {name} mantenuto"
        FTextContent(110, state)
        FTextContent(
            111,
            f"intensita' {intensity:.2f}     raggio {radius:.2f}     "
            f"morbidezza {softness:.2f}     tinta RGB {tint[0]:.3f} {tint[1]:.3f} {tint[2]:.3f}",
        )
        for key in (0, 1, 2, 3):
            active = (key == self.preset and self.enabled) or (key == 0 and not self.enabled)
            FRectColor(PILL_RECTS[key],
                       *(0.12, 0.52, 0.55, 1.0) if active else (0.10, 0.14, 0.21, 0.95))
            FTextColor(PILL_TEXTS[key],
                       *(0.95, 1.0, 1.0, 1.0) if active else (0.61, 0.69, 0.79, 1.0))

    def toggle(self):
        self.apply(enabled=not self.enabled)


def main():
    window = FWindow(None, "PyBitEngine — demo vignettatura GPU", 40, 40,
                     WIDTH, HEIGHT, PBE_WINDOWED | PBE_NOPAINT)
    if not window:
        raise RuntimeError("Impossibile creare la finestra")

    dx = None
    try:
        dx = FDx12Init(window, 0.025, 0.040, 0.070, 1.0)
        if not dx:
            raise RuntimeError("Impossibile inizializzare DirectX 12")
        FDx12SetFps(dx, 60)
        _build_scene()

        demo = VignetteDemo(dx)
        demo.apply()
        FNewKeyEvent(EVENT_PRESS, KEY_0, window, lambda: demo.apply(enabled=False))
        FNewKeyEvent(EVENT_PRESS, KEY_1, window, lambda: demo.apply(1, True))
        FNewKeyEvent(EVENT_PRESS, KEY_2, window, lambda: demo.apply(2, True))
        FNewKeyEvent(EVENT_PRESS, KEY_3, window, lambda: demo.apply(3, True))
        FNewKeyEvent(EVENT_PRESS, KEY_SPACE, window, demo.toggle)
        FNewKeyEvent(EVENT_PRESS, KEY_R, window, lambda: demo.apply(1, True))
        FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, window, lambda: FWindowClose(window))

        print("Demo pronta: 0/1/2/3 cambia preset, SPAZIO confronta on/off, ESC chiude.")
        FDx12Loop(dx)
    finally:
        if dx:
            FDx12Free(dx)
        FWindowClose(window)


if __name__ == "__main__":
    main()

# MAX equivalente, stesso effetto e stessi parametri, senza wrapper NORMAL:
# Dx12SetVignette(dx, 1, 0.78, 0.48, 0.72, 0.0, 0.0, 0.0)
