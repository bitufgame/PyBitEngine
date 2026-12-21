from PyBitEngine.src import *

win = FWindow(None, "PyBitEngine - Text + Rect", 0, 0, 1000, 640,
              PBE_WINDOWED | PBE_NOPAINT)
dx12 = FDx12Init(win, 0.07, 0.08, 0.11, 1.0)
FDx12SetFps(dx12, 60)

# --- ID dei testi -----------------------------------------------------------
T_TITLE, T_ALPHA, T_UNICODE, T_MONO = 1, 2, 3, 4    
T_MOVER, T_PLAYER, T_FOLLOW, T_GOTO, T_TARGET = 5, 6, 7, 8, 9
T_COLORING, T_FADE, T_SIZING, T_RANDOM = 10, 11, 12, 13
T_JUMP, T_COLOR, T_REMOVE, T_COUNTER, T_HELP = 14, 15, 16, 17, 18

# --- Rect: pannelli e un rettangolo mobile (convivono con i testi) ------------
FRect(1, 20, 20, 960, 80, 0.13, 0.15, 0.22)          # fascia del titolo
FRect(2, 20, 120, 470, 230, 0.10, 0.12, 0.17)        # pannello font/alpha/Unicode
FRect(3, 510, 120, 470, 230, 0.10, 0.12, 0.17)       # pannello animazioni
FRect(4, 20, 560, 960, 60, 0.13, 0.15, 0.22)         # fascia dei comandi
FRect(5, 30, 400, 40, 40, 0.95, 0.55, 0.15)          # Rect che scorre sotto i testi
FRectMoving(5, RECT_MOVE_X, 140.0)

# --- Font e dimensioni diverse, colori e trasparenze diverse ------------------
FText(T_TITLE, 40, 30, "PyBitEngine Text", "Segoe UI", 48, 1.0, 1.0, 1.0)
FText(T_ALPHA, 40, 135, "Arial 28 - alpha 0.5", "Arial", 28, 0.4, 0.8, 1.0, 0.5)
FText(T_UNICODE, 40, 185, "Unicode: àèìòù ß Ω≈π → 日本語 한국어", "Segoe UI", 22,
      1.0, 0.9, 0.5)
FText(T_MONO, 40, 230, "Consolas 20\nsu due righe\n(\\n va a capo)", "Consolas", 20,
      0.6, 1.0, 0.6)

# --- Movimento continuo -------------------------------------------------------
FText(T_MOVER, 40, 120, "scorro  ->", "Segoe UI", 24, 1.0, 0.6, 0.6)
FTextMoving(T_MOVER, TEXT_MOVE_X, 60.0)

# --- Follow e GoTo ------------------------------------------------------------
FText(T_PLAYER, 560, 180, "Player", "Segoe UI", 30, 0.3, 1.0, 0.5)
FText(T_FOLLOW, 520, 130, "Follow", "Segoe UI", 22, 0.5, 0.7, 1.0)
FTextFollow(T_FOLLOW, T_PLAYER, TEXT_MOVE_X | TEXT_MOVE_Y, 120.0)

FText(T_TARGET, 880, 300, "[target]", "Segoe UI", 20, 1.0, 1.0, 0.4)
FText(T_GOTO, 520, 300, "GoTo", "Segoe UI", 22, 1.0, 0.5, 0.9)
FTextGoTo(T_GOTO, T_TARGET, TEXT_MOVE_X | TEXT_MOVE_Y, 90.0)

def player_up():    FTextMoving(T_PLAYER, TEXT_MOVE_Y_ONLY, -220.0)
def player_down():  FTextMoving(T_PLAYER, TEXT_MOVE_Y_ONLY, 220.0)
def player_left():  FTextMoving(T_PLAYER, TEXT_MOVE_X_ONLY, -220.0)
def player_right(): FTextMoving(T_PLAYER, TEXT_MOVE_X_ONLY, 220.0)

# --- Colore ciclico, fade, ridimensionamento, movimento casuale ---------------
FText(T_COLORING, 700, 130, "Coloring", "Segoe UI", 28, 1.0, 0.0, 0.0)
FTextColoring(T_COLORING, 0.4, [(1, 0.2, 0.2), (1, 0.8, 0.2), (0.3, 1, 0.4),
                                (0.3, 0.6, 1), (0.8, 0.4, 1)])

FText(T_FADE, 880, 130, "Fade", "Segoe UI", 28, 1.0, 1.0, 1.0)
FTextTransparencyTo(T_FADE, 0.1, 0.4)

FText(T_SIZING, 700, 220, "Sizing", "Segoe UI", 18, 0.9, 0.9, 1.0)

FText(T_RANDOM, 760, 260, "random", "Segoe UI", 20, 0.8, 1.0, 0.8)
FTextRandomMove(T_RANDOM, TEXT_MOVE_X | TEXT_MOVE_Y, 40.0)

# --- Modifiche istantanee e rimozione tramite ID ------------------------------
FText(T_JUMP, 40, 330, "Teletrasporto (1)", "Segoe UI", 20, 0.9, 0.9, 0.9)
FText(T_COLOR, 250, 330, "Colore (2)", "Segoe UI", 20, 0.9, 0.9, 0.9)
FText(T_REMOVE, 40, 360, "Rimuovi me (3)", "Segoe UI", 20, 1.0, 0.5, 0.5)
FText(T_COUNTER, 300, 360, "contatore: 0", "Consolas", 20, 0.8, 0.8, 1.0)
FText(T_HELP, 40, 575, "Frecce: Player   1-7: modifiche   8-9: batch   ESC: esci", "Segoe UI", 22,
      0.75, 0.8, 0.9)

# Sequenze gestite lato Python: un indice che gira sulle posizioni / sui colori.
JUMPS = [(40, 330), (400, 330), (40, 450), (400, 450)]
COLORS = [(1, 0.3, 0.3), (0.3, 1, 0.3), (0.3, 0.5, 1), (1, 1, 0.3)]
FTextCounter(T_COUNTER, "contatore: {}", 0)
_jump_i = _color_i = 0

def do_jump():
    global _jump_i
    _jump_i = (_jump_i + 1) % len(JUMPS)
    FTextMove(T_JUMP, *JUMPS[_jump_i])

def do_color():
    global _color_i
    _color_i = (_color_i + 1) % len(COLORS)
    FTextColor(T_COLOR, *COLORS[_color_i])

# --- BATCH: 120 testi con UNA chiamata, 30 colori ciclici ---------------------
# Ogni pacchetto di dati lo genera la DLL (nessun loop Python per elemento).
B_COUNT = 120
B_IDS = FPackIdRange(100, B_COUNT)                          # 100, 101, ... 219
B_POS = FPackGrid(B_COUNT, 40, 470, 24, 26, cols=40)        # griglia 40 colonne
RAINBOW = FPackRainbow(30, sat=0.85)                        # 30 tinte HSV
FTextBatch(B_IDS, B_POS, "#", "Consolas", 20, RAINBOW)      # "#" per tutti

def do_batch_coloring():      # tutti i 120 testi cambiano colore, sfasati
    FTextColoringBatch(B_IDS, 0.15, RAINBOW, stagger=True)

def do_batch_shake():         # movimento casuale per tutto il gruppo
    FTextRandomMoveBatch(B_IDS, TEXT_MOVE_X | TEXT_MOVE_Y, 25.0)

def do_remove():
    FTextRemove(T_REMOVE)

def do_sizing_start(): FTextSizing(T_SIZING, 10.0)
def do_sizing_stop():  FTextSizingStop(T_SIZING)
def do_big_title():    FTextSize(T_TITLE, 64)

def do_counter(): FTextCounterAdd(T_COUNTER, 1)

def close_window():
    FWindowClose(win)

FNewKeyEvent(EVENT_PRESS, KEY_UP, win, player_up)
FNewKeyEvent(EVENT_PRESS, KEY_DOWN, win, player_down)
FNewKeyEvent(EVENT_PRESS, KEY_LEFT, win, player_left)
FNewKeyEvent(EVENT_PRESS, KEY_RIGHT, win, player_right)
FNewKeyEvent(EVENT_PRESS, KEY_1, win, do_jump)
FNewKeyEvent(EVENT_PRESS, KEY_2, win, do_color)
FNewKeyEvent(EVENT_PRESS, KEY_3, win, do_remove)
FNewKeyEvent(EVENT_PRESS, KEY_4, win, do_sizing_start)
FNewKeyEvent(EVENT_PRESS, KEY_5, win, do_sizing_stop)
FNewKeyEvent(EVENT_PRESS, KEY_6, win, do_big_title)
FNewKeyEvent(EVENT_PRESS, KEY_7, win, do_counter)
FNewKeyEvent(EVENT_PRESS, KEY_8, win, do_batch_coloring)
FNewKeyEvent(EVENT_PRESS, KEY_9, win, do_batch_shake)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, close_window)

FDx12Loop(dx12)
FDx12Free(dx12)