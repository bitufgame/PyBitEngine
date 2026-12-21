# SENZA pack: i dati li costruisce Python (liste, comprehension, colorsys, math).
# Fa esattamente la stessa cosa di esempio_con_pack.py.
import colorsys
import math
import time
from PyBitEngine.src import *

win = FWindow(None, "Batch Rect - SENZA pack", 0, 0, 900, 600,
              PBE_WINDOWED | PBE_NOPAINT)
dx12 = FDx12Init(win, 0.06, 0.07, 0.10, 1.0)
FDx12SetFps(dx12, 60)

COLS, ROWS = 40, 25
COUNT = COLS * ROWS                                            # 1000 Rect

# --- preparazione dati: tutto in Python, un elemento alla volta --------------
t0 = time.perf_counter()
IDS = PackIds(range(1, COUNT + 1))                             # lista -> array
POS = PackFloats([(10 + (i % COLS) * 22, 10 + (i // COLS) * 22)
                  for i in range(COUNT)])                      # griglia
PALETTE = PackColors([colorsys.hsv_to_rgb(k / 30, 0.8, 1.0)
                      for k in range(30)])                     # 30 colori
CIRCLE = PackFloats([(450 + 250 * math.cos(2 * math.pi * i / COUNT),
                      300 + 250 * math.sin(2 * math.pi * i / COUNT))
                     for i in range(COUNT)])                   # cerchio
t_prep = time.perf_counter() - t0

print("creati:", FRectBatch(IDS, POS, (18, 18), PALETTE))
print(f"preparazione dati SENZA pack: {t_prep * 1000:.2f} ms")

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
