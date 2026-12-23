"""Demo Point Light 2D — Windows/DX12, senza asset esterni.

Tasti:
    SPAZIO      illuminazione on/off (spenta = rendering originale identico)
    1 / 2 / 3   ambiente: notte, crepuscolo, giorno (ambiente 1 = scena invariata)
    SU / GIU    intensita' della luce rossa
    H           nascondi/mostra la lanterna (la sua luce si spegne con lei)
    ESC         esci

Cosa mostra:
    - una luce blu che illumina piu' quadrati;
    - una luce rossa con intensita' regolabile (anche oltre 1);
    - luci agganciate a uno Sprite, a un Rect e a un Text che orbitano (PBE_WORLD):
      le seguono in C a ogni frame, nessun ciclo Python durante il gioco;
    - piu' luci sovrapposte che si sommano (accumulo HDR sulla GPU).

La scena viene costruita una sola volta con batch nativi. Le luci illuminano
tutta la scena: Rect, Text, Sprite, GIF e sfondo (anche il pannello in basso).
"""

from PyBitEngine.src import *


WIDTH, HEIGHT = 1120, 720
FONT = "Segoe UI"
AMBIENTS = {1: ("NOTTE", (0.30, 0.36, 0.60), 0.18),
            2: ("CREPUSCOLO", (0.85, 0.62, 0.55), 0.45),
            3: ("GIORNO", (1.0, 1.0, 1.0), 1.0)}

L_BLUE, L_RED, L_LANTERN, L_ORB, L_TITLE, L_PANEL = 1, 2, 3, 4, 5, 6
CENTER_RECT, ORB_RECT, LANTERN_SPRITE, TITLE_TEXT = 900, 901, 1, 200


def _require(result, operation):
    if result is None or result < 0:
        raise RuntimeError(f"{operation} non riuscita: codice {result}")
    return result


def _lantern_rgba(size=36):
    """Piccola lanterna RGBA generata una volta: cerchio caldo con bordo morbido."""
    px = bytearray(size * size * 4)
    c = (size - 1) / 2.0
    for y in range(size):
        for x in range(size):
            d = ((x - c) ** 2 + (y - c) ** 2) ** 0.5 / c
            a = max(0.0, min(1.0, (1.0 - d) * 4.0))
            o = (y * size + x) * 4
            px[o:o + 4] = bytes((255, int(220 - 60 * d), int(140 - 80 * d), int(255 * a)))
    return bytes(px), size


def _build_scene():
    # Griglia di quadrati in UN batch nativo: posizioni generate una volta.
    ids, xy = [], []
    for row in range(5):
        for col in range(12):
            ids.append(1000 + row * 12 + col)
            xy.append((70 + col * 84, 150 + row * 84))
    _require(FRectBatch(ids, xy, [(56, 56)], [(0.86, 0.86, 0.88, 1.0)]), "FRectBatch griglia")

    _require(FText(TITLE_TEXT, 0, 0, "PyBitEngine", FONT, 30, 1.0, 1.0, 1.0), "FText titolo")
    _require(FText(201, 40, 24, "Point Light 2D", FONT, 34, 0.95, 0.97, 1.0), "FText header")
    _require(FText(202, 40, 70, "Luci HDR sulla GPU, agganciabili a Rect, Text, Sprite e GIF",
                   FONT, 15, 0.70, 0.78, 0.88), "FText sottotitolo")
    _require(FRect(902, 0, 600, WIDTH, 120, 0.16, 0.18, 0.24), "FRect pannello")
    _require(FText(210, 40, 620, "", FONT, 16, 1.0, 1.0, 1.0), "FText stato")
    _require(FText(211, 40, 650,
                   "SPAZIO on/off   1 2 3 ambiente   SU/GIU luce rossa   H lanterna   ESC esci",
                   FONT, 13, 0.85, 0.90, 1.0), "FText aiuto")

    # Centro invisibile per le orbite e oggetti che orbitano: moto nativo PBE_WORLD.
    _require(FRect(CENTER_RECT, 556, 356, 8, 8, 0.0, 0.0, 0.0, 0.0), "FRect centro")
    _require(FRect(ORB_RECT, 0, 0, 22, 22, 0.95, 0.95, 1.0), "FRect orbita")
    rgba, size = _lantern_rgba()
    tex = _require(FSpriteLoadRGBA(rgba, size, size), "FSpriteLoadRGBA lanterna")
    _require(FSpriteTex(LANTERN_SPRITE, 0, 0, tex, size, size), "FSpriteTex lanterna")
    _require(FWorldOrbit(PBE_WORLD_SPRITE, LANTERN_SPRITE, PBE_WORLD_RECT, CENTER_RECT, 230, 0.9), "orbita lanterna")
    _require(FWorldOrbit(PBE_WORLD_RECT, ORB_RECT, PBE_WORLD_RECT, CENTER_RECT, 150, -1.4), "orbita Rect")
    _require(FWorldOrbit(PBE_WORLD_TEXT, TITLE_TEXT, PBE_WORLD_RECT, CENTER_RECT, 320, 0.35, 3.1), "orbita Text")


def _build_lights(dx):
    # Record: x, y, radius, falloff, r, g, b, intensity — creati in UNA chiamata.
    _require(FDx12PointLightBatch(dx, [L_BLUE, L_RED, L_LANTERN, L_ORB, L_TITLE, L_PANEL], [
        (300, 300, 300, 1.6, 0.25, 0.45, 1.0, 1.6),   # blu: illumina piu' quadrati
        (860, 330, 240, 2.0, 1.0, 0.18, 0.12, 1.5),   # rossa: intensita' regolabile
        (0, 0, 210, 2.2, 1.0, 0.78, 0.45, 2.2),       # segue lo Sprite
        (0, 0, 140, 1.8, 0.75, 1.0, 0.85, 1.2),       # segue il Rect
        (0, 0, 170, 2.0, 0.55, 1.0, 0.55, 1.0),       # segue il Text
        (560, 760, 700, 1.4, 1.0, 1.0, 1.0, 0.9),     # pannello in basso leggibile
    ]), "FDx12PointLightBatch")
    _require(FDx12PointLightAttach(dx, L_LANTERN, PBE_WORLD_SPRITE, LANTERN_SPRITE), "aggancio Sprite")
    _require(FDx12PointLightAttach(dx, L_ORB, PBE_WORLD_RECT, ORB_RECT), "aggancio Rect")
    _require(FDx12PointLightAttach(dx, L_TITLE, PBE_WORLD_TEXT, TITLE_TEXT), "aggancio Text")


class LightDemo:
    def __init__(self, dx):
        self.dx = dx
        self.enabled = True
        self.ambient = 1
        self.red = 1.5
        self.lantern_hidden = False

    def apply(self):
        name, color, level = AMBIENTS[self.ambient]
        if FDx12SetLighting(self.dx, int(self.enabled), *color, level) != 1:
            raise RuntimeError(f"Dx12SetLighting non riuscita: HRESULT {Dx12LastError()}")
        _require(FDx12PointLightIntensity(self.dx, L_RED, self.red), "intensita' rossa")
        state = "ON" if self.enabled else "OFF (rendering originale)"
        FTextContent(210, f"Illuminazione {state}   ambiente {name} {level:.2f}   "
                          f"luce rossa {self.red:.2f}   luci {FDx12PointLightCount(self.dx)}")

    def set_ambient(self, key):
        self.ambient = key
        self.apply()

    def toggle(self):
        self.enabled = not self.enabled
        self.apply()

    def red_step(self, delta):
        self.red = max(0.0, min(8.0, round(self.red + delta, 2)))
        self.apply()

    def toggle_lantern(self):
        self.lantern_hidden = not self.lantern_hidden
        (FSpriteHide if self.lantern_hidden else FSpriteShow)(LANTERN_SPRITE)


def main():
    window = FWindow(None, "PyBitEngine — Point Light 2D", 40, 40,
                     WIDTH, HEIGHT, PBE_WINDOWED | PBE_NOPAINT)
    if not window:
        raise RuntimeError("Impossibile creare la finestra")
    dx = None
    try:
        dx = FDx12Init(window, 0.42, 0.44, 0.50, 1.0)
        if not dx:
            raise RuntimeError("Impossibile inizializzare DirectX 12")
        FDx12SetFps(dx, 60)
        _build_scene()
        _build_lights(dx)
        demo = LightDemo(dx)
        demo.apply()
        FNewKeyEvent(EVENT_PRESS, KEY_SPACE, window, demo.toggle)
        for key, value in ((KEY_1, 1), (KEY_2, 2), (KEY_3, 3)):
            FNewKeyEvent(EVENT_PRESS, key, window, lambda v=value: demo.set_ambient(v))
        FNewKeyEvent(EVENT_PRESS, KEY_UP, window, lambda: demo.red_step(0.25))
        FNewKeyEvent(EVENT_PRESS, KEY_DOWN, window, lambda: demo.red_step(-0.25))
        FNewKeyEvent(EVENT_PRESS, KEY_H, window, demo.toggle_lantern)
        FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, window, lambda: FWindowClose(window))
        print("Demo pronta: SPAZIO on/off, 1/2/3 ambiente, SU/GIU luce rossa, H lanterna, ESC.")
        FDx12Loop(dx)
    finally:
        if dx:
            FDx12Free(dx)
        FWindowClose(window)


if __name__ == "__main__":
    main()

# MAX equivalente (stesso archivio nativo, nessun wrapper):
#   Dx12SetLighting(dx, 1, 0.30, 0.36, 0.60, 0.18)
#   Dx12PointLightBatchRange(dx, 1, count, records)        # records = NewFloats(8 * count)
#   Dx12PointLightDataBatchRange(dx, 1, count, PBE_DATA_POSITION, xy)   # un passaggio per frame
#   Dx12PointLightAttachBatch(dx, ids, count, PBE_WORLD_SPRITE, sprite_ids, None)
