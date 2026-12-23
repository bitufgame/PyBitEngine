from PyBitEngine.src import *

win = FWindow(None, "PyBitEngine - Nuove funzioni Rect", 0, 0, 900, 600,
              PBE_WINDOWED | PBE_NOPAINT)
dx12 = FDx12Init(win, 0.08, 0.09, 0.12, 1.0)
FDx12SetFps(dx12, 60)

# Rect che raggiunge la posizione iniziale del target.
FRect(1, 60, 80, 45, 45, 0.2, 0.8, 1.0)
FRect(2, 650, 400, 55, 55, 1.0, 0.3, 1.0)
FRectGoTo(1, 2, RECT_MOVE_X | RECT_MOVE_Y, 220.0)

def move_player_up():
    FRectMoving(2, RECT_MOVE_Y_ONLY, -240.0)

def move_player_down():
    FRectMoving(2, RECT_MOVE_Y_ONLY, 240.0)

def move_player_left():
    FRectMoving(2, RECT_MOVE_X_ONLY, -240.0)

def move_player_right():
    FRectMoving(2, RECT_MOVE_X_ONLY, 240.0)


FNewKeyEvent(EVENT_PRESS, KEY_UP, win, move_player_up)
FNewKeyEvent(EVENT_PRESS, KEY_DOWN, win, move_player_down)
FNewKeyEvent(EVENT_PRESS, KEY_LEFT, win, move_player_left)
FNewKeyEvent(EVENT_PRESS, KEY_RIGHT, win, move_player_right)

# Rect che continua a inseguire il target anche se questo viene spostato.
FRect(3, 100, 430, 40, 40, 0.3, 1.0, 1)

FRectFollow(3, 2, RECT_MOVE_X | RECT_MOVE_Y, 150.0)

# Movimento casuale nelle 8 direzioni, con velocita' diagonale normalizzata.
FRect(4, 420, 100, 50, 50, 1.0, 0.8, 1)
FRectRandomMove(4, RECT_MOVE_X | RECT_MOVE_Y, 130.0)

# Fade graduale: 0 = trasparente, 1 = opaco.
FRectTransparencyTo(4, 0.15, 0.35)

FDx12Loop(dx12)
FDx12Free(dx12)
