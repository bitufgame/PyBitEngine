from PyBitEngine.src import *

win = FWindow(None, "PyBitEngine - Batch Rect", 0, 0, 900, 600,
              PBE_WINDOWED | PBE_NOPAINT)
dx12 = FDx12Init(win, 0.06, 0.07, 0.10, 1.0)
FDx12SetFps(dx12, 60)

COLS, ROWS = 40, 25
COUNT = COLS * ROWS                                   # 1000 Rect

# Tutti i pacchetti di dati li genera la DLL: nessun loop Python per elemento.
IDS = FPackIdRange(1, COUNT)                          # 1 ... 1000
POS = FPackGrid(COUNT, 10, 10, 22, 22, COLS)          # griglia 40 x 25
PALETTE = FPackRainbow(30, sat=0.8)                   # 30 colori

# 1000 Rect, una sola chiamata. Il Rect i prende il colore PALETTE[i % 30].
print("creati:", FRectBatch(IDS, POS, (18, 18), PALETTE))

def coloring():       # tutti cambiano colore, sfasati l'uno dall'altro
    FRectColoringBatch(IDS, 0.2, PALETTE, stagger=True)

def shake():          # ogni Rect sceglie una direzione casuale
    FRectColoringStopBatch(IDS)
    FRectRandomMoveBatch(IDS, RECT_MOVE_X | RECT_MOVE_Y, 40.0)

def fade():           # dissolvenza di gruppo
    FRectTransparencyToBatch(IDS, (0.15, 0.5))

def recolor():        # nuovi colori casuali per tutti, una chiamata
    FRectColorBatch(IDS, FPackRandomColors(30, lo=(0.2, 0.2, 0.2, 1), hi=(1, 1, 1, 1)))

def circle():         # tutti i Rect si dispongono su un cerchio
    FRectMoveBatch(IDS, FPackCircle(COUNT, 450, 300, 250, 250))

def reset():
    FRectPathStopBatch(IDS)
    FRectColoringStopBatch(IDS)
    FRectTransparencyBatch(IDS, 1.0)
    FRectMoveBatch(IDS, POS)

FNewKeyEvent(EVENT_PRESS, KEY_1, win, coloring)
FNewKeyEvent(EVENT_PRESS, KEY_2, win, shake)
FNewKeyEvent(EVENT_PRESS, KEY_3, win, fade)
FNewKeyEvent(EVENT_PRESS, KEY_4, win, recolor)
FNewKeyEvent(EVENT_PRESS, KEY_5, win, circle)
FNewKeyEvent(EVENT_PRESS, KEY_6, win, reset)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx12)
FDx12Free(dx12)
