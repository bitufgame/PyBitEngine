# CON pack: i dati li genera la DLL (nessun loop Python per elemento).
# Fa esattamente la stessa cosa di esempio_senza_pack.py.
import time
from PyBitEngine.src import *

win = FWindow(None, "Batch Rect - CON pack", 0, 0, 900, 600,
              PBE_WINDOWED | PBE_NOPAINT)
dx12 = FDx12Init(win, 0.06, 0.07, 0.10, 1.0)
FDx12SetFps(dx12, 60)

COLS, ROWS = 40, 25
COUNT = COLS * ROWS                                            # 1000 Rect

# --- preparazione dati: una chiamata nativa per pacchetto ---------------------
t0 = time.perf_counter()
IDS = FPackIdRange(1, COUNT)                                   # 1 ... 1000
POS = FPackGrid(COUNT, 10, 10, 22, 22, COLS)                   # griglia
PALETTE = FPackRainbow(30, sat=0.8)                            # 30 colori
CIRCLE = FPackCircle(COUNT, 450, 300, 250)                     # cerchio
t_prep = time.perf_counter() - t0

print("creati:", FRectBatch(IDS, POS, (18, 18), PALETTE))
print(f"preparazione dati CON pack: {t_prep * 1000:.2f} ms")

def coloring():
    FRectColoringBatch(IDS, 0.2, PALETTE, stagger=True)

def circle():
    FRectMoveBatch(IDS, CIRCLE)

def shake():
    FRectColoringStopBatch(IDS)
    FRectRandomMoveBatch(IDS, RECT_MOVE_X | RECT_MOVE_Y, 40.0)

def reset():
    FRectPathStopBatch(IDS)
    FRectColoringStopBatch(IDS)
    FRectMoveBatch(IDS, POS)
    FRectColorBatch(IDS, PALETTE)

FNewKeyEvent(EVENT_PRESS, KEY_1, win, coloring)
FNewKeyEvent(EVENT_PRESS, KEY_2, win, circle)
FNewKeyEvent(EVENT_PRESS, KEY_3, win, shake)
FNewKeyEvent(EVENT_PRESS, KEY_4, win, reset)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx12)
FDx12Free(dx12)
