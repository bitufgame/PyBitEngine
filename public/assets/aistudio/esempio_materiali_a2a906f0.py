"""Demo Materiali 2D (LIT / UNLIT) — Windows/DX12, senza asset esterni.

Tasti:
    SPAZIO      illuminazione on/off (spenta = rendering originale: LIT e UNLIT identici)
    M           riga bassa UNLIT <-> LIT (un solo batch nativo per famiglia)
    1 / 2 / 3   ambiente: notte, crepuscolo, giorno (ambiente 1 = scena invariata)
    ESC         esci

Cosa mostra:
    - Rect, Text, Sprite e GIF in due righe identiche: sopra LIT (default, riceve ambiente
      e luci), sotto UNLIT (conserva il proprio colore: insegne, HUD, oggetti emissivi);
    - la stessa semantica per tutte le famiglie: FRectMaterial / FTextMaterial /
      FSpriteMaterial; una GIF e' uno Sprite e usa FSpriteMaterial;
    - trasparenza corretta: il quadrato semitrasparente UNLIT sopra il LIT si fonde bene;
    - due luci (una fissa, una che orbita in C con PBE_WORLD): nessun ciclo Python per frame.

Lo stato iniziale e' costruito una volta con batch nativi.
"""
import tempfile
from pathlib import Path

from PyBitEngine.src import *

WIDTH, HEIGHT = 1120, 720
FONT = "Segoe UI"
AMBIENTS = {1: ("NOTTE", (0.30, 0.36, 0.60), 0.18),
            2: ("CREPUSCOLO", (0.85, 0.62, 0.55), 0.45),
            3: ("GIORNO", (1.0, 1.0, 1.0), 1.0)}

ROWS = (("LIT", 190, 0), ("UNLIT", 430, 1))       # (titolo, y, materiale iniziale)
RECT_BASE, TEXT_BASE, SPRITE_BASE, GIF_BASE = 1000, 300, 10, 20
CENTER_RECT, L_STATIC, L_ORBIT, ORBIT_RECT = 900, 1, 2, 901
STATUS_TEXT = 210
COL_X = (70, 300, 560, 820)                          # Rect, Text, Sprite, GIF


def _require(result, operation):
    if result is None or result < 0:
        raise RuntimeError(f"{operation} non riuscita: codice {result}")
    return result


def _write_gif(path):
    """GIF 1x1 a due frame (rosso, blu), 0.5 s l'uno: nessun file esterno."""
    head = b"GIF89a\x01\x00\x01\x00\x81\x00\x00" + bytes((255, 40, 40, 40, 90, 255, 0, 0, 0, 0, 0, 0))
    gce = b"!\xf9\x04\x00\x32\x00\x00\x00"
    desc = b",\x00\x00\x00\x00\x01\x00\x01\x00\x00"
    path.write_bytes(head + gce + desc + b"\x02\x02\x44\x01\x00" +
                     gce + desc + b"\x02\x02\x4c\x01\x00" + b";")


def _build_scene(gif_asset):
    tex = _require(FSpriteLoadRGBA(bytes((255, 170, 60, 255)), 1, 1), "FSpriteLoadRGBA")
    _require(FText(200, 40, 24, "Materiali 2D", FONT, 34, 0.95, 0.97, 1.0), "FText titolo")
    _require(FText(201, 40, 70, "LIT riceve ambiente e luci; UNLIT conserva il proprio colore",
                   FONT, 15, 0.70, 0.78, 0.88), "FText sottotitolo")
    _require(FRect(902, 0, 600, WIDTH, 120, 0.16, 0.18, 0.24), "FRect pannello")
    _require(FText(STATUS_TEXT, 40, 620, "", FONT, 16, 1.0, 1.0, 1.0), "FText stato")
    _require(FText(211, 40, 650, "SPAZIO on/off   M riga bassa LIT/UNLIT   1 2 3 ambiente   ESC esci",
                   FONT, 13, 0.85, 0.90, 1.0), "FText aiuto")
    for row, (title, y, _) in enumerate(ROWS):
        _require(FText(310 + row, 40, y - 34, title, FONT, 18, 1.0, 1.0, 1.0), "FText riga")
        _require(FRect(RECT_BASE + row, COL_X[0], y, 120, 120, 0.85, 0.35, 0.25), "FRect")
        _require(FText(TEXT_BASE + row, COL_X[1], y, "Luce", FONT, 72, 1.0, 1.0, 1.0), "FText")
        _require(FSpriteTex(SPRITE_BASE + row, COL_X[2], y, tex, 120, 120), "FSpriteTex")
        _require(FMediaGifSprite(GIF_BASE + row, gif_asset, COL_X[3], y, 120, 120), "FMediaGifSprite")
    # Trasparenza: quadrato UNLIT semitrasparente sopra un LIT opaco.
    _require(FRect(RECT_BASE + 2, 70, 330, 120, 60, 0.30, 0.80, 0.40), "FRect sotto")
    _require(FRect(RECT_BASE + 3, 130, 350, 120, 60, 1.00, 0.90, 0.20, 0.5), "FRect sopra")
    _require(FRectMaterial(RECT_BASE + 3, PBE_MATERIAL_UNLIT), "FRectMaterial semitrasparente")
    # Centro invisibile e luce orbitante: moto nativo PBE_WORLD.
    _require(FRect(CENTER_RECT, 556, 300, 8, 8, 0.0, 0.0, 0.0, 0.0), "FRect centro")
    _require(FRect(ORBIT_RECT, 0, 0, 14, 14, 1.0, 1.0, 1.0, 0.0), "FRect orbita")
    _require(FWorldOrbit(PBE_WORLD_RECT, ORBIT_RECT, PBE_WORLD_RECT, CENTER_RECT, 320, 0.8), "orbita")
    return tex


def _build_lights(dx):
    _require(FDx12PointLightBatch(dx, [L_STATIC, L_ORBIT], [
        (300, 330, 330, 1.6, 0.25, 0.45, 1.0, 1.6),      # blu fissa
        (0, 0, 300, 1.8, 1.0, 0.75, 0.40, 2.0),          # calda: segue il Rect orbitante
    ]), "FDx12PointLightBatch")
    _require(FDx12PointLightAttach(dx, L_ORBIT, PBE_WORLD_RECT, ORBIT_RECT), "aggancio luce")


class MaterialDemo:
    def __init__(self, dx):
        self.dx, self.enabled, self.ambient, self.bottom = dx, True, 1, PBE_MATERIAL_UNLIT

    def apply(self):
        name, color, level = AMBIENTS[self.ambient]
        if FDx12SetLighting(self.dx, int(self.enabled), *color, level) != 1:
            raise RuntimeError(f"Dx12SetLighting non riuscita: HRESULT {Dx12LastError()}")
        state = "ON" if self.enabled else "OFF (rendering originale)"
        row = "UNLIT" if self.bottom == PBE_MATERIAL_UNLIT else "LIT"
        FTextContent(STATUS_TEXT, f"Illuminazione {state}   ambiente {name} {level:.2f}   riga bassa {row}")

    def apply_bottom(self):
        # Un batch per famiglia sulla riga bassa (indice 1): GIF e Sprite condividono l'enum Sprite.
        _require(FRectMaterialBatch([RECT_BASE + 1], [self.bottom]), "RectMaterialBatch")
        _require(FTextMaterialBatch([TEXT_BASE + 1], [self.bottom]), "TextMaterialBatch")
        _require(FSpriteMaterialBatch([SPRITE_BASE + 1, GIF_BASE + 1], [self.bottom]), "SpriteMaterialBatch")
        self.apply()

    def toggle(self):
        self.enabled = not self.enabled
        self.apply()

    def set_ambient(self, key):
        self.ambient = key
        self.apply()

    def toggle_bottom(self):
        self.bottom = PBE_MATERIAL_LIT if self.bottom == PBE_MATERIAL_UNLIT else PBE_MATERIAL_UNLIT
        self.apply_bottom()


def main():
    window = FWindow(None, "PyBitEngine — Materiali 2D", 40, 40, WIDTH, HEIGHT, PBE_WINDOWED | PBE_NOPAINT)
    if not window:
        raise RuntimeError("Impossibile creare la finestra")
    dx = None
    try:
        dx = FDx12Init(window, 0.42, 0.44, 0.50, 1.0)
        if not dx:
            raise RuntimeError("Impossibile inizializzare DirectX 12")
        FDx12SetFps(dx, 60)
        with tempfile.TemporaryDirectory() as tmp:
            gif = Path(tmp) / "demo.gif"
            _write_gif(gif)
            asset = _require(FMediaGifLoad(gif), "FMediaGifLoad")
            _build_scene(asset)
            _build_lights(dx)
            demo = MaterialDemo(dx)
            demo.apply_bottom()
            FNewKeyEvent(EVENT_PRESS, KEY_SPACE, window, demo.toggle)
            FNewKeyEvent(EVENT_PRESS, KEY_M, window, demo.toggle_bottom)
            for key, value in ((KEY_1, 1), (KEY_2, 2), (KEY_3, 3)):
                FNewKeyEvent(EVENT_PRESS, key, window, lambda v=value: demo.set_ambient(v))
            FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, window, lambda: FWindowClose(window))
            print("Demo pronta: SPAZIO on/off, M riga bassa LIT/UNLIT, 1/2/3 ambiente, ESC.")
            FDx12Loop(dx)
    finally:
        if dx:
            FDx12Free(dx)
        FWindowClose(window)


if __name__ == "__main__":
    main()

# MAX equivalente (stesso archivio nativo, nessun wrapper, enum uint32 in un buffer ctypes):
#   RectMaterialRange(first_id, count, materials, nmaterials)    # enum ciclico, un passaggio nativo
#   TextMaterialBatch(ids, count, materials, nmaterials)
#   SpriteMaterialBatch(ids, count, materials, nmaterials)       # Sprite e GIF
