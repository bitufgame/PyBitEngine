import { DifficultyLevel } from './roadmapData';

export type GameProjectId = 'game-easy-stars' | 'game-medium-labyrinth' | 'game-hard-shadows';

export interface GameProjectStep {
  number: string;
  title: string;
  goal: string;
  plainExplanation: string;
  conceptNote: string;
  codeTitle: string;
  code: string;
}

export interface GameProjectQuiz {
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  correctFeedback: string;
  wrongHint: string;
}

export interface GameProject {
  id: GameProjectId;
  order: 1 | 2 | 3;
  tierLabel: 'Facile' | 'Medio' | 'Difficile';
  difficultyLevel: DifficultyLevel;
  title: string;
  shortTitle: string;
  genre: string;
  summary: string;
  /** Exact Tutorial lesson index that must be completed before unlocking this game. */
  requiredLessonIndex: number;
  /** Optional previous game project that must also be completed first. */
  requiredGameId: GameProjectId | null;
  unlockReason: string;
  technologies: string[];
  apisPracticed: string[];
  fileName: string;
  steps: GameProjectStep[];
  completeCode: string;
  quiz: GameProjectQuiz;
}

export const GAME_PROJECTS: GameProject[] = [
  // ===========================================================================
  // GIOCO 1 · FACILE (2D ARCADE — Sbloccato dopo Lezione 07)
  // Usa SOLO funzioni insegnate nelle Lezioni 00–07 (zero Camera, zero Audio, zero 2.5D, zero Batch)
  // ===========================================================================
  {
    id: 'game-easy-stars',
    order: 1,
    tierLabel: 'Facile',
    difficultyLevel: 2,
    title: 'Gioco 1 (Facile): Raccogli le Stelle 2D',
    shortTitle: '1. Raccogli le Stelle (Facile)',
    genre: 'Arcade 2D puro',
    summary:
      'Il tuo primo vero gioco completo usando solo le fondamenta delle Lezioni 0–7: finestra Win32 a proporzioni fisse (PBE_FIXED), rettangoli, scritte centrate al pixel con FTextBounds e contatore C, input WASD fluido con flag degli assi, collisioni solide sui bordi e un nemico inseguitore.',
    requiredLessonIndex: 7,
    requiredGameId: null,
    unlockReason:
      'Mette in pratica Finestra, DirectX 12, Forme, Testi centrati, Tastiera, Movimento Fluido e Collisioni: tutto ciò che hai imparato fino alla Lezione 07, senza nessun concetto anticipato.',
    technologies: [
      'Finestra 1280×720 a proporzioni fisse (PBE_FIXED)',
      'ID ordinati a fasce + HUD sempre sopra il gioco',
      'Scritte centrate al pixel con FTextBounds + FTextMove',
      'Movimento WASD normalizzato in C (RECT_MOVE_X | RECT_MOVE_Y)',
      'Collisioni FRectCollider & Bordi Finestra con bitmask RECT_EDGE_*',
      'Contatore punteggio nativo C',
    ],
    apisPracticed: [
      'FWindow',
      'FDx12Init',
      'FDx12Loop',
      'FRect',
      'FRectRounded',
      'FRectZ',
      'FRectBounds',
      'FText',
      'FTextZ',
      'FTextBounds',
      'FTextMove',
      'FTextCounter',
      'FTextCounterAdd',
      'FNewKeyEvent',
      'FNewWindowEvent',
      'FRectMoving',
      'FRectStop',
      'FRectWindowCollider',
      'FRectCollider',
      'FRectFollow',
    ],
    fileName: 'gioco1_stelle_2d.py',
    steps: [
      {
        number: '01',
        title: 'Finestra fissa 1280×720, livelli Z e HUD centrato al pixel',
        goal: 'Creare la scena 2D con proporzioni bloccate, livelli Z espliciti e banner Game Over centrato.',
        plainExplanation:
          'Usiamo `PBE_FIXED` (Lezione 1) così la finestra `1280×720` non si deforma mai mentre impari le basi (dal Gioco 2 useremo la Camera per qualsiasi risoluzione!). Assegniamo un livello **Z esplicito** con `FRectZ` e `FTextZ` a ogni elemento (`-5` cornice, `5..15` stella/giocatore/nemico, `900` barra HUD, `920` scritte HUD, `950` pannello Game Over, `960` testo Game Over) così nessun oggetto può mai coprirne un altro, e centriamo al pixel il Game Over con `FTextBounds` + `FTextMove`.',
        conceptNote:
          'Impostare sempre `FRectZ` e `FTextZ` (sfondo < personaggi < pannello HUD < testi HUD) è la regola d’oro in DirectX 12: anche se hai 100 oggetti, l’ordine visivo è garantito al 100%!',
        codeTitle: 'Passo 1 · Finestra PBE_FIXED, livelli Z espliciti e HUD centrato',
        code: `from PyBitEngine import (
    FWindow, FDx12Init, FRect, FRectRounded, FRectZ, FRectHide,
    FText, FTextZ, FTextBounds, FTextMove, FTextCounter, FTextHide, PBE_FIXED,
)

WIN_W, WIN_H = 1280, 720
win = FWindow(None, "Gioco 1: Raccogli le Stelle 2D", 80, 60, WIN_W, WIN_H, PBE_FIXED)
dx  = FDx12Init(win, 0.05, 0.08, 0.14, 1.0)

PLAYER_ID, STAR_ID, ENEMY_ID = 1, 20, 30
HUD_BAR_ID, GAMEOVER_BG = 90, 905
SCORE_TXT, HELP_TXT, GAMEOVER_TXT, GAMEOVER_SUB = 900, 901, 902, 903

# Bordo luminoso sottile su Z = -5 (dietro i personaggi)
for bid, bx, by, bw, bh in (
    (10, 0,         0,         WIN_W, 4),
    (11, 0,         WIN_H - 4, WIN_W, 4),
    (12, 0,         0,         4, WIN_H),
    (13, WIN_W - 4, 0,         4, WIN_H),
):
    FRect(bid, bx, by, bw, bh, 0.24, 0.36, 0.56, 1.0)
    FRectZ(bid, -5)

# Giocatore azzurro, stella dorata e nemico rosso su Z = 5..15
FRectRounded(STAR_ID,   920, 240, 32, 32, 16.0, 1.00, 0.84, 0.20, 1.0); FRectZ(STAR_ID,   5)
FRectRounded(PLAYER_ID, 615, 360, 50, 50, 10.0, 0.22, 0.78, 0.98, 1.0); FRectZ(PLAYER_ID, 10)
FRectRounded(ENEMY_ID,  140, 160, 46, 46,  8.0, 0.96, 0.28, 0.38, 1.0); FRectZ(ENEMY_ID,  15)

# Barra HUD (Z = 900) e scritte HUD (Z = 920): sempre nitide sopra il gioco!
FRect(HUD_BAR_ID, 0, 0, WIN_W, 60, 0.04, 0.06, 0.11, 0.88); FRectZ(HUD_BAR_ID, 900)
FText(SCORE_TXT, 24, 14, "Stelle: 0", "Segoe UI", 26, 1.0, 1.0, 1.0); FTextZ(SCORE_TXT, 920)
FTextCounter(SCORE_TXT, "Stelle: {}", value=0)
FText(HELP_TXT, 220, 21, "WASD: Muovi · R: Ricomincia · ESC: Esci", "Segoe UI", 16, 0.72, 0.82, 0.94); FTextZ(HELP_TXT, 920)

# Pannello Game Over (Z = 950) e scritte centrate (Z = 960), nascosti all'avvio
FRectRounded(GAMEOVER_BG, 310, 270, 660, 180, 16.0, 0.04, 0.06, 0.12, 0.94); FRectZ(GAMEOVER_BG, 950)
FText(GAMEOVER_TXT, 0, 300, "GAME OVER!", "Segoe UI", 42, 1.0, 0.38, 0.45); FTextZ(GAMEOVER_TXT, 960)
FText(GAMEOVER_SUB, 0, 368, "Premi R per riprovare · ESC per uscire", "Segoe UI", 22, 0.85, 0.91, 1.0); FTextZ(GAMEOVER_SUB, 960)

for tid, ty in ((GAMEOVER_TXT, 300.0), (GAMEOVER_SUB, 368.0)):
    FTextMove(tid, 0.0, ty)
    rc, bx, _, tw, _ = FTextBounds(tid)
    if rc == 0:
        FTextMove(tid, (WIN_W - tw) * 0.5 - bx, ty)

FRectHide(GAMEOVER_BG)
FTextHide(GAMEOVER_TXT)
FTextHide(GAMEOVER_SUB)`,
      },
      {
        number: '02',
        title: 'Movimento WASD fluido in 8 direzioni + protezione Alt+Tab',
        goal: 'Spostare il giocatore a velocità costante con `FRectMoving` e i flag degli assi.',
        plainExplanation:
          'Teniamo un `set` dei tasti attualmente premuti. Ogni volta che premi o rilasci W, A, S o D, calcoliamo la direzione normalizzata con `math.hypot` (così in diagonale non vai più veloce!) e comandiamo il moto nativo in C con `FRectMoving`.',
        conceptNote:
          'Combiniamo i due flag `RECT_MOVE_X | RECT_MOVE_Y` con l’operatore `|` per fermare entrambi gli assi in un colpo solo, e svuotiamo `pressed` su `WINDOW_INACTIVE` se cambi finestra.',
        codeTitle: 'Passo 2 · Input WASD reattivo con flag combinati',
        code: `import math
from PyBitEngine import (
    FRectMoving, FRectStop, FRectBounds, FNewKeyEvent, FNewWindowEvent,
    EVENT_PRESS, EVENT_RELEASE, WINDOW_INACTIVE,
    KEY_W, KEY_A, KEY_S, KEY_D, RECT_MOVE_X, RECT_MOVE_Y,
)

PLAYER_SPEED = 360.0
RECT_MOVE_BOTH = RECT_MOVE_X | RECT_MOVE_Y
pressed = set()
game_over = False

def aggiorna_movimento():
    if game_over:
        FRectStop(PLAYER_ID, RECT_MOVE_BOTH)
        return
    dx_dir = (1 if KEY_D in pressed else 0) - (1 if KEY_A in pressed else 0)
    dy_dir = (1 if KEY_S in pressed else 0) - (1 if KEY_W in pressed else 0)
    rc, px, py, pw, ph = FRectBounds(PLAYER_ID)
    if rc == 0:
        if (dx_dir < 0 and px <= 5.0) or (dx_dir > 0 and px + pw >= WIN_W - 5.0):
            dx_dir = 0
        if (dy_dir < 0 and py <= 62.0) or (dy_dir > 0 and py + ph >= WIN_H - 5.0):
            dy_dir = 0
    if dx_dir == 0 and dy_dir == 0:
        FRectStop(PLAYER_ID, RECT_MOVE_BOTH)
        return
    lung = math.hypot(dx_dir, dy_dir)
    vx, vy = (dx_dir / lung) * PLAYER_SPEED, (dy_dir / lung) * PLAYER_SPEED
    FRectMoving(PLAYER_ID, RECT_MOVE_X, vx) if dx_dir else FRectStop(PLAYER_ID, RECT_MOVE_X)
    FRectMoving(PLAYER_ID, RECT_MOVE_Y, vy) if dy_dir else FRectStop(PLAYER_ID, RECT_MOVE_Y)

for tasto in (KEY_W, KEY_A, KEY_S, KEY_D):
    FNewKeyEvent(EVENT_PRESS,   tasto, win, lambda k=tasto: (pressed.add(k), aggiorna_movimento()))
    FNewKeyEvent(EVENT_RELEASE, tasto, win, lambda k=tasto: (pressed.discard(k), aggiorna_movimento()))

FNewWindowEvent(WINDOW_INACTIVE, win, lambda: (pressed.clear(), aggiorna_movimento()))`,
      },
      {
        number: '03',
        title: 'Collisioni pulite, spawn sicuro della stella e nemico progressivo',
        goal: 'Fermare l’asse giusto ai bordi finestra, raccogliere stelle senza inchiodare il giocatore e gestire Game Over + Restart.',
        plainExplanation:
          'Dentro `FRectWindowCollider` controlliamo la bitmask `edges` con `&` (`RECT_EDGE_LEFT`, `RIGHT`, `TOP`, `BOTTOM`) per fermare solo l’asse che tocca il bordo così continui a scivolare lungo i lati! E quando raccogli la stella, la spostiamo lontano dal giocatore e fuori dalla barra HUD, poi richiamiamo subito `aggiorna_movimento()` così il giocatore continua a correre fluido senza mai fermarsi dopo il tocco!',
        conceptNote:
          'Ricorda due regole d’oro di `FRectCollider`: (1) ogni ID sorgente ha 1 slot collider (quindi mettiamo `STAR_ID` e `ENEMY_ID` come primo argomento contro `PLAYER_ID` passando `color=PLAYER_COLOR`); (2) `FRectCollider` è solido e frena l’urto, quindi richiamare `aggiorna_movimento()` dopo aver spostato la stella mantiene la corsa sempre fluida!',
        codeTitle: 'Passo 3 · Bordi finestra con bitmask, spawn stella sicuro e riavvio con R',
        code: `import random
from PyBitEngine import (
    FRectWindowCollider, FRectCollider, FRectBounds, FRectMove, FRectFollow, FRectStop,
    FRectShow, FRectHide, FTextCounter, FTextCounterAdd, FTextShow, FTextHide,
    FNewKeyEvent, FWindowClose, FDx12Loop, FDx12Free, EVENT_PRESS, KEY_R, KEY_ESCAPE,
    RECT_MOVE_X, RECT_MOVE_Y, RECT_EDGE_LEFT, RECT_EDGE_RIGHT, RECT_EDGE_TOP, RECT_EDGE_BOTTOM,
)
RECT_MOVE_BOTH = RECT_MOVE_X | RECT_MOVE_Y

PLAYER_COLOR = (0.22, 0.78, 0.98, 1.0)
enemy_speed = 155.0

def on_bordo_finestra(edges):
    if edges & (RECT_EDGE_LEFT | RECT_EDGE_RIGHT):
        FRectStop(PLAYER_ID, RECT_MOVE_X)
    if edges & (RECT_EDGE_TOP | RECT_EDGE_BOTTOM):
        FRectStop(PLAYER_ID, RECT_MOVE_Y)

def on_barra_hud():
    # Impedisce al giocatore di scivolare dietro la barra HUD alta 60 px
    FRectStop(PLAYER_ID, RECT_MOVE_Y)
    rc, px, _, _, _ = FRectBounds(PLAYER_ID)
    if rc == 0:
        FRectMove(PLAYER_ID, px, 62.0)
    aggiorna_movimento()

FRectWindowCollider(PLAYER_ID, win, on_bordo_finestra)
FRectCollider(HUD_BAR_ID, PLAYER_ID, on_barra_hud, color=PLAYER_COLOR)

def sposta_stella_sicura():
    rc, px, py, _, _ = FRectBounds(PLAYER_ID)
    for _ in range(20):
        sx = random.uniform(48.0, WIN_W - 80.0)
        sy = random.uniform(86.0, WIN_H - 72.0)  # sempre sotto la barra HUD!
        if rc != 0 or math.hypot(sx - px, sy - py) > 180.0:
            FRectMove(STAR_ID, sx, sy)
            return
    FRectMove(STAR_ID, 920.0, 240.0)

def on_stella_presa():
    global enemy_speed
    if game_over:
        return
    FTextCounterAdd(SCORE_TXT, 1)
    enemy_speed = min(310.0, enemy_speed + 8.0)
    sposta_stella_sicura()
    FRectFollow(ENEMY_ID, PLAYER_ID, RECT_MOVE_BOTH, enemy_speed)
    aggiorna_movimento()  # riprende subito il moto WASD se il tasto è ancora premuto!

def on_colpito():
    global game_over
    if game_over:
        return
    game_over = True
    FRectStop(PLAYER_ID, RECT_MOVE_BOTH)
    FRectStop(ENEMY_ID, RECT_MOVE_BOTH)
    FRectShow(GAMEOVER_BG)
    FTextShow(GAMEOVER_TXT)
    FTextShow(GAMEOVER_SUB)

def ricomincia():
    global game_over, enemy_speed
    game_over = False
    enemy_speed = 155.0
    pressed.clear()
    FRectStop(PLAYER_ID, RECT_MOVE_BOTH)
    FRectStop(ENEMY_ID, RECT_MOVE_BOTH)
    FRectHide(GAMEOVER_BG)
    FTextHide(GAMEOVER_TXT)
    FTextHide(GAMEOVER_SUB)
    FTextCounter(SCORE_TXT, "Stelle: {}", value=0)
    FRectMove(PLAYER_ID, 615.0, 360.0)
    FRectMove(ENEMY_ID,  140.0, 160.0)
    sposta_stella_sicura()
    FRectFollow(ENEMY_ID, PLAYER_ID, RECT_MOVE_BOTH, enemy_speed)

FRectCollider(STAR_ID,  PLAYER_ID, on_stella_presa, color=PLAYER_COLOR)
FRectCollider(ENEMY_ID, PLAYER_ID, on_colpito,      color=PLAYER_COLOR)
FRectFollow(ENEMY_ID, PLAYER_ID, RECT_MOVE_BOTH, enemy_speed)

FNewKeyEvent(EVENT_PRESS, KEY_R,      win, ricomincia)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)`,
      },
    ],
    completeCode: `"""
GIOCO 1 (FACILE) — Raccogli le Stelle 2D
Tecnologie: Finestra PBE_FIXED 1280x720, Rettangoli, Testi centrati con FTextBounds,
            Contatore C, WASD + Flag assi, Collisioni solide & Bordi finestra.
Comandi: W A S D per muoverti · R per ricominciare · ESC per uscire.
"""
import math
import random
from PyBitEngine import (
    FWindow, FWindowClose, FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectRounded, FRectZ, FRectMove, FRectMoving, FRectStop, FRectFollow,
    FRectBounds, FRectShow, FRectHide, FRectWindowCollider, FRectCollider,
    FText, FTextZ, FTextBounds, FTextMove, FTextCounter, FTextCounterAdd, FTextShow, FTextHide,
    FNewKeyEvent, FNewWindowEvent,
    PBE_FIXED, EVENT_PRESS, EVENT_RELEASE, WINDOW_INACTIVE,
    KEY_W, KEY_A, KEY_S, KEY_D, KEY_R, KEY_ESCAPE,
    RECT_MOVE_X, RECT_MOVE_Y,
    RECT_EDGE_LEFT, RECT_EDGE_RIGHT, RECT_EDGE_TOP, RECT_EDGE_BOTTOM,
)

# 1. Finestra a proporzioni fisse (1280x720) e motore grafico DX12
WIN_W, WIN_H = 1280, 720
win = FWindow(None, "Gioco 1: Raccogli le Stelle 2D", 80, 60, WIN_W, WIN_H, PBE_FIXED)
dx  = FDx12Init(win, 0.05, 0.08, 0.14, 1.0)

# 2. ID ordinati a fasce
PLAYER_ID, STAR_ID, ENEMY_ID = 1, 20, 30
HUD_BAR_ID, GAMEOVER_BG = 90, 905
SCORE_TXT, HELP_TXT, GAMEOVER_TXT, GAMEOVER_SUB = 900, 901, 902, 903
PLAYER_COLOR   = (0.22, 0.78, 0.98, 1.0)
RECT_MOVE_BOTH = RECT_MOVE_X | RECT_MOVE_Y

# 3. Cornice sottile (Z = -5) + personaggi su Z = 5..15
for bid, bx, by, bw, bh in (
    (10, 0,         0,         WIN_W, 4),
    (11, 0,         WIN_H - 4, WIN_W, 4),
    (12, 0,         0,         4, WIN_H),
    (13, WIN_W - 4, 0,         4, WIN_H),
):
    FRect(bid, bx, by, bw, bh, 0.24, 0.36, 0.56, 1.0)
    FRectZ(bid, -5)

FRectRounded(STAR_ID,   920, 240, 32, 32, 16.0, 1.00, 0.84, 0.20, 1.0); FRectZ(STAR_ID,   5)
FRectRounded(PLAYER_ID, 615, 360, 50, 50, 10.0, 0.22, 0.78, 0.98, 1.0); FRectZ(PLAYER_ID, 10)
FRectRounded(ENEMY_ID,  140, 160, 46, 46,  8.0, 0.96, 0.28, 0.38, 1.0); FRectZ(ENEMY_ID,  15)

# 4. Barra HUD (Z = 900..920) e pannello Game Over (Z = 950..960)
FRect(HUD_BAR_ID, 0, 0, WIN_W, 60, 0.04, 0.06, 0.11, 0.88); FRectZ(HUD_BAR_ID, 900)
FText(SCORE_TXT, 24, 14, "Stelle: 0", "Segoe UI", 26, 1.0, 1.0, 1.0); FTextZ(SCORE_TXT, 920)
FTextCounter(SCORE_TXT, "Stelle: {}", value=0)
FText(HELP_TXT, 220, 21, "WASD: Muovi · R: Ricomincia · ESC: Esci", "Segoe UI", 16, 0.72, 0.82, 0.94); FTextZ(HELP_TXT, 920)

FRectRounded(GAMEOVER_BG, 310, 270, 660, 180, 16.0, 0.04, 0.06, 0.12, 0.94); FRectZ(GAMEOVER_BG, 950)
FText(GAMEOVER_TXT, 0, 300, "GAME OVER!", "Segoe UI", 42, 1.0, 0.38, 0.45); FTextZ(GAMEOVER_TXT, 960)
FText(GAMEOVER_SUB, 0, 368, "Premi R per riprovare · ESC per uscire", "Segoe UI", 22, 0.85, 0.91, 1.0); FTextZ(GAMEOVER_SUB, 960)

for tid, ty in ((GAMEOVER_TXT, 300.0), (GAMEOVER_SUB, 368.0)):
    FTextMove(tid, 0.0, ty)
    rc, bx, _, tw, _ = FTextBounds(tid)
    if rc == 0:
        FTextMove(tid, (WIN_W - tw) * 0.5 - bx, ty)

FRectHide(GAMEOVER_BG)
FTextHide(GAMEOVER_TXT)
FTextHide(GAMEOVER_SUB)

# 5. Stato di gioco e input WASD fluido
PLAYER_SPEED = 360.0
enemy_speed = 155.0
pressed = set()
game_over = False

def aggiorna_movimento():
    if game_over:
        FRectStop(PLAYER_ID, RECT_MOVE_BOTH)
        return
    dx_dir = (1 if KEY_D in pressed else 0) - (1 if KEY_A in pressed else 0)
    dy_dir = (1 if KEY_S in pressed else 0) - (1 if KEY_W in pressed else 0)
    rc, px, py, pw, ph = FRectBounds(PLAYER_ID)
    if rc == 0:
        if (dx_dir < 0 and px <= 5.0) or (dx_dir > 0 and px + pw >= WIN_W - 5.0):
            dx_dir = 0
        if (dy_dir < 0 and py <= 62.0) or (dy_dir > 0 and py + ph >= WIN_H - 5.0):
            dy_dir = 0
    if dx_dir == 0 and dy_dir == 0:
        FRectStop(PLAYER_ID, RECT_MOVE_BOTH)
        return
    lung = math.hypot(dx_dir, dy_dir)
    vx, vy = (dx_dir / lung) * PLAYER_SPEED, (dy_dir / lung) * PLAYER_SPEED
    FRectMoving(PLAYER_ID, RECT_MOVE_X, vx) if dx_dir else FRectStop(PLAYER_ID, RECT_MOVE_X)
    FRectMoving(PLAYER_ID, RECT_MOVE_Y, vy) if dy_dir else FRectStop(PLAYER_ID, RECT_MOVE_Y)

for tasto in (KEY_W, KEY_A, KEY_S, KEY_D):
    FNewKeyEvent(EVENT_PRESS,   tasto, win, lambda k=tasto: (pressed.add(k), aggiorna_movimento()))
    FNewKeyEvent(EVENT_RELEASE, tasto, win, lambda k=tasto: (pressed.discard(k), aggiorna_movimento()))

FNewWindowEvent(WINDOW_INACTIVE, win, lambda: (pressed.clear(), aggiorna_movimento()))

# 6. Collisioni solide, bordi finestra, barriera HUD e ciclo partita
def on_bordo_finestra(edges):
    if edges & (RECT_EDGE_LEFT | RECT_EDGE_RIGHT):
        FRectStop(PLAYER_ID, RECT_MOVE_X)
    if edges & (RECT_EDGE_TOP | RECT_EDGE_BOTTOM):
        FRectStop(PLAYER_ID, RECT_MOVE_Y)

def on_barra_hud():
    FRectStop(PLAYER_ID, RECT_MOVE_Y)
    rc, px, _, _, _ = FRectBounds(PLAYER_ID)
    if rc == 0:
        FRectMove(PLAYER_ID, px, 62.0)
    aggiorna_movimento()

FRectWindowCollider(PLAYER_ID, win, on_bordo_finestra)
FRectCollider(HUD_BAR_ID, PLAYER_ID, on_barra_hud, color=PLAYER_COLOR)

def sposta_stella_sicura():
    rc, px, py, _, _ = FRectBounds(PLAYER_ID)
    for _ in range(20):
        sx = random.uniform(48.0, WIN_W - 80.0)
        sy = random.uniform(86.0, WIN_H - 72.0)
        if rc != 0 or math.hypot(sx - px, sy - py) > 180.0:
            FRectMove(STAR_ID, sx, sy)
            return
    FRectMove(STAR_ID, 920.0, 240.0)

def on_stella_presa():
    global enemy_speed
    if game_over:
        return
    FTextCounterAdd(SCORE_TXT, 1)
    enemy_speed = min(310.0, enemy_speed + 8.0)
    sposta_stella_sicura()
    FRectFollow(ENEMY_ID, PLAYER_ID, RECT_MOVE_BOTH, enemy_speed)
    aggiorna_movimento()

def on_colpito():
    global game_over
    if game_over:
        return
    game_over = True
    FRectStop(PLAYER_ID, RECT_MOVE_BOTH)
    FRectStop(ENEMY_ID, RECT_MOVE_BOTH)
    FRectShow(GAMEOVER_BG)
    FTextShow(GAMEOVER_TXT)
    FTextShow(GAMEOVER_SUB)

def ricomincia():
    global game_over, enemy_speed
    game_over = False
    enemy_speed = 155.0
    pressed.clear()
    FRectStop(PLAYER_ID, RECT_MOVE_BOTH)
    FRectStop(ENEMY_ID, RECT_MOVE_BOTH)
    FRectHide(GAMEOVER_BG)
    FTextHide(GAMEOVER_TXT)
    FTextHide(GAMEOVER_SUB)
    FTextCounter(SCORE_TXT, "Stelle: {}", value=0)
    FRectMove(PLAYER_ID, 615.0, 360.0)
    FRectMove(ENEMY_ID,  140.0, 160.0)
    sposta_stella_sicura()
    FRectFollow(ENEMY_ID, PLAYER_ID, RECT_MOVE_BOTH, enemy_speed)

FRectCollider(STAR_ID,  PLAYER_ID, on_stella_presa, color=PLAYER_COLOR)
FRectCollider(ENEMY_ID, PLAYER_ID, on_colpito,      color=PLAYER_COLOR)
FRectFollow(ENEMY_ID, PLAYER_ID, RECT_MOVE_BOTH, enemy_speed)

FNewKeyEvent(EVENT_PRESS, KEY_R,      win, ricomincia)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)`,
    quiz: {
      question:
        'Nel Gioco 1, perché colleghiamo `STAR_ID` e `ENEMY_ID` come primo argomento in `FRectCollider(..., PLAYER_ID, ...)` con `color=PLAYER_COLOR` e richiamiamo `aggiorna_movimento()` quando prendiamo una stella?',
      options: [
        'Perché ogni ID sorgente possiede un solo slot collider (usando `PLAYER_ID` come sorgente la seconda registrazione sovrascriverebbe la prima), `color=` preserva il colore del giocatore e `aggiorna_movimento()` ripristina subito la corsa dopo l’urto',
        'Perché `FRectCollider` richiede che il primo argomento sia sempre un oggetto fermo o gestito da `FRectFollow`, altrimenti restituisce `-5` (`PBE_ERR_INVALID_ARG`)',
        'Perché passare `PLAYER_ID` come secondo argomento disattiva automaticamente la pausa su `WINDOW_INACTIVE` e mantiene la stella centrata',
      ],
      correctIndex: 0,
      correctFeedback:
        'Esatto! Gioco 1 completato! Ora sei pronto per proseguire fino alla Lezione 11 e sbloccare il Gioco 2 (Medio)!',
      wrongHint:
        'Rileggi il Passo 3 del Gioco 1: ogni ID sorgente ha 1 solo slot collider, `color=` mantiene visibile il bersaglio e `aggiorna_movimento()` evita di restare fermi dopo aver toccato la stella.',
    },
  },

  // ===========================================================================
  // GIOCO 2 · MEDIO (2D AVANZATO CON CAMERA, STATI, DT LOOP, LINEE LASER, AUDIO & MULTI-PC)
  // Sbloccato dopo Lezione 11 + Gioco 1. Usa SOLO funzioni delle Lezioni 00–11.
  // ===========================================================================
  {
    id: 'game-medium-labyrinth',
    order: 2,
    tierLabel: 'Medio',
    difficultyLevel: 2,
    title: 'Gioco 2 (Medio): Fuga dal Labirinto Neon',
    shortTitle: '2. Labirinto Neon (Medio)',
    genre: 'Top-Down Action 2D con Camera & Stati',
    summary:
      'Passa da un prototipo a un gioco strutturato vero: mappa più grande dello schermo (2000×1200) con Camera 2D che insegue il giocatore, HUD adattivo centrato su qualsiasi PC o Fullscreen F11, barriere laser pulsanti (`FLine`), Audio XAudio2, pausa e Game Loop controllato con `dt`.',
    requiredLessonIndex: 11,
    requiredGameId: 'game-easy-stars',
    unlockReason:
      'Integra tutte le tecnologie del Livello 2 (Camera 2D, WORLD vs HUD, Multi-PC Resize con testi centrati, Linee laser pulsanti, Audio XAudio2, Macchina a Stati e Game Loop controllato `dt`) apprese fino alla Lezione 11.',
    technologies: [
      'Game Loop controllato con dt (FDx12Alive/PollEvents/Draw)',
      'Macchina a Stati (MENU / PLAYING / PAUSED / GAME_OVER / WIN)',
      'Mappa 2000×1200 + Camera Follow & Camera Bounds',
      'Spazio WORLD vs HUD adattivo (scala + centratura su Resize/F11)',
      'Barriere Laser pulsanti con FLine + FLineHide/Show + FLineIntersectsRect',
      'Audio XAudio2 + Camera Shake + Fullscreen F11',
    ],
    apisPracticed: [
      'FDx12Alive',
      'FDx12PollEvents',
      'FDx12Draw',
      'FDx12CameraFollow',
      'FDx12CameraBounds',
      'FDx12CameraZoom',
      'FDx12CameraShake',
      'FRectSpace',
      'FRectZ',
      'FTextSpace',
      'FTextZ',
      'FTextBounds',
      'FTextMove',
      'FTextSize',
      'FRectBounds',
      'FLine',
      'FLineZ',
      'FLineColor',
      'FLineHide',
      'FLineShow',
      'FLineIntersectsRect',
      'FWorldIntersects',
      'FAudioInit',
      'FNewWinFlags',
    ],
    fileName: 'gioco2_labirinto_neon.py',
    steps: [
      {
        number: '01',
        title: 'Mappa 2000×1200, Camera 2D sicura, livelli Z e HUD adattivo',
        goal: 'Costruire un livello più grande della finestra con telecamera morbida, gerarchia Z esplicita e scritte HUD sempre centrate e leggibili su ogni monitor.',
        plainExplanation:
          'Nel Gioco 1 tutta la partita stava in `1280×720`. Ora creiamo un livello di `2000×1200` pixel con livelli **Z ordinati** (`-20` pavimento, `0` muri, `5..20` chiavi/laser/giocatore/droni, `900..960` pannelli e testi HUD). La telecamera segue l’eroe dentro `FDx12CameraBounds`, e dentro `on_resize(w, h)` aggiorniamo sia lo zoom della Camera (senza mai mostrare spazio vuoto fuori mappa!) sia la grandezza e centratura reale dei pannelli e delle scritte HUD usando `FTextSize`, `FTextBounds` e `FTextMove`.',
        conceptNote:
          'Ricorda: in `PBE_SPACE_HUD` le coordinate sono pixel reali della finestra e conviene sempre assegnare Z alti (`900` pannello, `920` testo; `950` popup, `960` testo popup) così l’HUD resta sempre nitido sopra il mondo anche in Fullscreen `F11`.',
        codeTitle: 'Passo 1 · Mondo 2000×1200, livelli Z, Camera 2D e HUD adattivo',
        code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12CameraFollow, FDx12CameraBounds, FDx12CameraZoom,
    FRect, FRectRounded, FRectSpace, FRectZ, FRectMove, FRectSize,
    FText, FTextSpace, FTextZ, FTextBounds, FTextMove, FTextSize, FTextCounter,
    FNewWindowEvent, PBE_WINDOWED, PBE_WORLD_RECT, PBE_SPACE_HUD, WINDOW_RESIZE,
)

MAP_W, MAP_H = 2000.0, 1200.0
PLAYER_ID = 1
HUD_BG, STATE_BG = 9010, 9011
SCORE_TXT, HELP_TXT, STATE_TXT = 9000, 9001, 9002

win = FWindow(None, "Gioco 2: Fuga dal Labirinto Neon", 80, 60, 1280, 720, PBE_WINDOWED)
dx  = FDx12Init(win, 0.03, 0.05, 0.09, 1.0)

# Pavimento su Z = -20 e muri perimetrali su Z = 0
FRect(99, 40, 40, MAP_W - 80, MAP_H - 80, 0.06, 0.09, 0.16, 1.0); FRectZ(99, -20)
for wid, wx, wy, ww, wh in (
    (100, 0, 0, MAP_W, 40),
    (101, 0, MAP_H - 40, MAP_W, 40),
    (102, 0, 0, 40, MAP_H),
    (103, MAP_W - 40, 0, 40, MAP_H),
):
    FRect(wid, wx, wy, ww, wh, 0.14, 0.20, 0.34, 1.0)
    FRectZ(wid, 0)

FRectRounded(PLAYER_ID, 140, 560, 44, 44, 10.0, 0.20, 0.84, 1.00, 1.0); FRectZ(PLAYER_ID, 15)

# Camera che insegue il giocatore restando sempre dentro la mappa
FDx12CameraFollow(dx, PBE_WORLD_RECT, PLAYER_ID, smooth=7.5)
FDx12CameraBounds(dx, True, 0.0, 0.0, MAP_W, MAP_H)

# Pannelli e testi HUD (PBE_SPACE_HUD) con Z = 900..960 sempre sopra il mondo!
FRect(HUD_BG, 0, 0, 1280, 74, 0.03, 0.05, 0.10, 0.86); FRectSpace(HUD_BG, PBE_SPACE_HUD); FRectZ(HUD_BG, 900)

FText(SCORE_TXT, 24, 12, "Chiavi: 0 / 5", "Segoe UI", 24, 1.0, 1.0, 1.0)
FTextSpace(SCORE_TXT, PBE_SPACE_HUD); FTextZ(SCORE_TXT, 920)
FTextCounter(SCORE_TXT, "Chiavi: {} / 5", value=0)

FText(HELP_TXT, 24, 44, "WASD: Muovi · P: Pausa · R: Reset · F11: Fullscreen · ESC: Esci", "Segoe UI", 14, 0.72, 0.82, 0.94)
FTextSpace(HELP_TXT, PBE_SPACE_HUD); FTextZ(HELP_TXT, 920)

FRectRounded(STATE_BG, 240, 290, 800, 120, 14.0, 0.03, 0.05, 0.11, 0.92)
FRectSpace(STATE_BG, PBE_SPACE_HUD); FRectZ(STATE_BG, 950)
FText(STATE_TXT, 0, 0, "LABIRINTO NEON — Premi INVIO per iniziare", "Segoe UI", 30, 0.38, 0.88, 1.0)
FTextSpace(STATE_TXT, PBE_SPACE_HUD); FTextZ(STATE_TXT, 960)

win_w, win_h, hud_scale = 1280, 720, 1.0

def centra_stato():
    FTextMove(STATE_TXT, 0.0, 0.0)
    rc, bx, by, tw, th = FTextBounds(STATE_TXT)
    if rc == 0:
        pad_x = 38.0 * hud_scale
        pad_y = 26.0 * hud_scale
        bw = min(win_w - 40.0, tw + pad_x * 2.0)
        bh = th + pad_y * 2.0
        FRectSize(STATE_BG, bw, bh)
        FRectMove(STATE_BG, (win_w - bw) * 0.5, (win_h - bh) * 0.5)
        FTextMove(STATE_TXT, (win_w - tw) * 0.5 - bx, (win_h - th) * 0.5 - by)

def on_resize(w, h):
    global win_w, win_h, hud_scale
    if w <= 0 or h <= 0:
        return
    win_w, win_h = w, h
    zoom = max(min(w / 1280.0, h / 720.0), w / MAP_W, h / MAP_H)
    FDx12CameraZoom(dx, zoom)
    hud_scale = max(0.65, min(w / 1280.0, h / 720.0))
    FRectSize(HUD_BG, float(w), 74.0 * hud_scale)
    FTextSize(SCORE_TXT, max(16.0, 24.0 * hud_scale))
    FTextMove(SCORE_TXT, 22.0 * hud_scale, 10.0 * hud_scale)
    FTextSize(HELP_TXT, max(12.0, 14.0 * hud_scale))
    FTextMove(HELP_TXT, 22.0 * hud_scale, 44.0 * hud_scale)
    FTextSize(STATE_TXT, max(18.0, 28.0 * hud_scale))
    centra_stato()

on_resize(1280, 720)
FNewWindowEvent(WINDOW_RESIZE, win, on_resize)`,
      },
      {
        number: '02',
        title: 'Barriere laser pulsanti (`FLine`), chiavi e Audio XAudio2',
        goal: 'Creare ostacoli laser con ciclo Acceso / Spento / Preavviso su Z = 10 e verificare le intersezioni solo quando il raggio è attivo.',
        plainExplanation:
          'Oltre ai muri e ai droni pattuglia, piazziamo 3 barriere laser vettoriali con `FLine` su `Z = 10` (`FLineZ`) che seguono un vero ritmo da gioco d’azione: 1.3s accese (rosse, letali), 0.75s spente (`FLineHide`, passaggio libero!) e 0.35s di preavviso giallo tenue (`FLineShow` + `FLineColor`) prima di riaccendersi! Così il giocatore legge il tempismo a colpo d’occhio.',
        conceptNote:
          '`FLineIntersectsRect(laser_id, px, py, pw, ph)` calcola in C la distanza esatta segmento↔rettangolo usando la posizione letta da `FRectBounds(PLAYER_ID)` — e lo controlliamo solo nella fase accesa del laser!',
        codeTitle: 'Passo 2 · Laser pulsanti su Z=10, chiavi su Z=5 e test di intersezione',
        code: `from PyBitEngine import (
    FLine, FLineZ, FLineColor, FLineHide, FLineShow, FLineIntersectsRect,
    FRectRounded, FRectZ, FAudioInit,
)

FAudioInit()

# 3 barriere laser su Z = 10 (sopra pavimento e muri)
LASERS = [
    (500, [(580.0, 100.0), (580.0, 520.0)]),
    (501, [(1040.0, 640.0), (1040.0, 1120.0)]),
    (502, [(1500.0, 100.0), (1500.0, 520.0)]),
]
for lid, pts in LASERS:
    FLine(lid, pts, width=8.0, color=(1.0, 0.20, 0.38, 1.0))
    FLineZ(lid, 10)

# 5 chiavi dorate su Z = 5 sparse nei 5 corridoi del labirinto
KEY_POS = [(180, 140), (560, 1020), (1020, 180), (1420, 1020), (1800, 180)]
KEY_IDS = [300 + i for i in range(len(KEY_POS))]
collected = set()

for kid, (kx, ky) in zip(KEY_IDS, KEY_POS):
    FRectRounded(kid, kx, ky, 30, 30, 15.0, 1.0, 0.86, 0.22, 1.0)
    FRectZ(kid, 5)`,
      },
      {
        number: '03',
        title: 'Macchina a Stati + Game Loop controllato con `dt`',
        goal: 'Gestire `MENU`, `PLAYING`, `PAUSED`, `WIN` e `GAME_OVER` con droni clampati, laser sincronizzati e reset completo.',
        plainExplanation:
          'Usiamo la vera architettura della Lezione 11: `while FDx12Alive():` legge gli eventi con `FDx12PollEvents(dx)`, calcola `dt = min(now - last_t, 0.05)`, fa scivolare il giocatore lungo i muri separando X e Y, muove e clampa i droni nei loro limiti, aggiorna il ciclo dei laser e disegna con `FDx12Draw(dx)`.',
        conceptNote:
          'Quando premi `R` per ricominciare, `reset_partita()` svuota anche `pressed`, riporta i droni alle loro posizioni iniziali e azzera il timer dei laser: nessun bug residuo tra una partita e l’altra!',
        codeTitle: 'Passo 3 · Loop controllato dt, pausa con P e Fullscreen F11',
        code: `import time
from PyBitEngine import (
    FDx12Alive, FDx12PollEvents, FDx12Draw, FDx12Free, FDx12CameraShake,
    FRectMove, FTextContent, FTextShow, FTextHide, FAudioShutdown,
    PBE_GAME_FULLSCREEN, EVENT_PRESS, KEY_ENTER, KEY_P, KEY_R, KEY_F11,
)

# Nel ciclo principale (estratto):
# while FDx12Alive():
#     if not FDx12PollEvents(dx):
#         break
#     now = time.perf_counter()
#     dt = min(now - last_t, 0.05)
#     last_t = now
#     if state == "PLAYING":
#         aggiorna_partita(dt)
#     FDx12Draw(dx)`,
      },
    ],
    completeCode: `"""
GIOCO 2 (MEDIO) — Fuga dal Labirinto Neon
Tecnologie: Game Loop dt, Macchina a Stati, Camera 2D + Bounds + Multi-PC,
            HUD adattivo centrato, Laser pulsanti FLine, FWorldIntersects, Audio XAudio2, Fullscreen F11.
Comandi: INVIO Avvia · WASD Muovi · P Pausa · R Ricomincia · F11 Fullscreen · ESC Esci.
"""
import math
import time
from PyBitEngine import (
    FWindow, FWindowClose, FNewWinFlags,
    FDx12Init, FDx12Alive, FDx12PollEvents, FDx12Draw, FDx12Free,
    FDx12CameraFollow, FDx12CameraBounds, FDx12CameraZoom, FDx12CameraShake,
    FRect, FRectRounded, FRectSpace, FRectZ, FRectMove, FRectSize, FRectBounds, FRectHide, FRectShow,
    FText, FTextSpace, FTextZ, FTextBounds, FTextMove, FTextSize, FTextContent,
    FTextShow, FTextHide, FTextCounter, FTextCounterAdd,
    FLine, FLineZ, FLineColor, FLineHide, FLineShow, FLineIntersectsRect,
    FNewKeyEvent, FNewWindowEvent, FWorldIntersects,
    FAudioInit, FAudioShutdown,
    PBE_WINDOWED, PBE_GAME_FULLSCREEN, PBE_WORLD_RECT, PBE_SPACE_HUD,
    EVENT_PRESS, EVENT_RELEASE, WINDOW_RESIZE, WINDOW_INACTIVE,
    KEY_W, KEY_A, KEY_S, KEY_D, KEY_ENTER, KEY_P, KEY_R, KEY_F11, KEY_ESCAPE,
)

# 1. Finestra, DirectX 12 e Audio
MAP_W, MAP_H = 2000.0, 1200.0
win = FWindow(None, "Gioco 2: Fuga dal Labirinto Neon", 80, 60, 1280, 720, PBE_WINDOWED)
dx  = FDx12Init(win, 0.03, 0.05, 0.09, 1.0)
FAudioInit()

# 2. ID a fasce (1=Player, 100+=Muri, 300+=Chiavi, 400+=Droni, 500+=Laser, 9000+=HUD)
PLAYER_ID = 1
HUD_BG, STATE_BG = 9010, 9011
SCORE_TXT, HELP_TXT, STATE_TXT = 9000, 9001, 9002

# Pavimento (Z = -20) + muri perimetrali e 4 pareti interne a zig-zag (Z = 0)
FRect(99, 40, 40, MAP_W - 80, MAP_H - 80, 0.06, 0.09, 0.16, 1.0)
FRectZ(99, -20)
WALLS = [
    (100, 0, 0, MAP_W, 40),
    (101, 0, MAP_H - 40, MAP_W, 40),
    (102, 0, 0, 40, MAP_H),
    (103, MAP_W - 40, 0, 40, MAP_H),
    (110, 360, 40, 44, 620),
    (111, 780, 520, 44, 640),
    (112, 1220, 40, 44, 640),
    (113, 1620, 500, 44, 660),
]
for wid, wx, wy, ww, wh in WALLS:
    FRect(wid, wx, wy, ww, wh, 0.15, 0.22, 0.36, 1.0)
    FRectZ(wid, 0)

# Giocatore (Z = 15) + 2 droni pattuglia (Z = 20) in corridoi liberi
px, py = 140.0, 560.0
PW, PH = 44.0, 44.0
FRectRounded(PLAYER_ID, px, py, PW, PH, 10.0, 0.20, 0.84, 1.00, 1.0)
FRectZ(PLAYER_ID, 15)

drones = [
    {"id": 400, "x": 640.0,  "y": 240.0, "start_y": 240.0, "vy": 220.0,  "start_vy": 220.0,  "min_y": 120.0, "max_y": 980.0},
    {"id": 401, "x": 1400.0, "y": 920.0, "start_y": 920.0, "vy": -250.0, "start_vy": -250.0, "min_y": 120.0, "max_y": 1020.0},
]
for d in drones:
    FRectRounded(d["id"], d["x"], d["y"], 42, 42, 8.0, 0.98, 0.32, 0.42, 1.0)
    FRectZ(d["id"], 20)

# 3 barriere laser vettoriali (FLine, Z = 10) che pulsano ON / OFF / PREAVVISO
LASERS = [
    (500, [(580.0, 100.0), (580.0, 520.0)]),
    (501, [(1040.0, 640.0), (1040.0, 1120.0)]),
    (502, [(1500.0, 100.0), (1500.0, 520.0)]),
]
for lid, pts in LASERS:
    FLine(lid, pts, width=8.0, color=(1.0, 0.20, 0.38, 1.0))
    FLineZ(lid, 10)

# 5 chiavi dorate da raccogliere (Z = 5)
KEY_POS = [(180, 140), (560, 1020), (1020, 180), (1420, 1020), (1800, 180)]
KEY_IDS = [300 + i for i in range(len(KEY_POS))]
for kid, (kx, ky) in zip(KEY_IDS, KEY_POS):
    FRectRounded(kid, kx, ky, 30, 30, 15.0, 1.0, 0.86, 0.22, 1.0)
    FRectZ(kid, 5)

# 3. Camera 2D + Pannelli e Testi HUD adattivi (Z = 900..960 sempre sopra il mondo!)
FDx12CameraFollow(dx, PBE_WORLD_RECT, PLAYER_ID, smooth=7.5)
FDx12CameraBounds(dx, True, 0.0, 0.0, MAP_W, MAP_H)

FRect(HUD_BG, 0, 0, 1280, 74, 0.03, 0.05, 0.10, 0.86)
FRectSpace(HUD_BG, PBE_SPACE_HUD)
FRectZ(HUD_BG, 900)

FText(SCORE_TXT, 24, 12, "Chiavi: 0 / 5", "Segoe UI", 24, 1.0, 1.0, 1.0)
FTextSpace(SCORE_TXT, PBE_SPACE_HUD)
FTextZ(SCORE_TXT, 920)
FTextCounter(SCORE_TXT, "Chiavi: {} / 5", value=0)

FText(HELP_TXT, 24, 44, "WASD: Muovi · P: Pausa · R: Reset · F11: Fullscreen · ESC: Esci", "Segoe UI", 14, 0.72, 0.82, 0.94)
FTextSpace(HELP_TXT, PBE_SPACE_HUD)
FTextZ(HELP_TXT, 920)

FRectRounded(STATE_BG, 240, 290, 800, 120, 14.0, 0.03, 0.05, 0.11, 0.92)
FRectSpace(STATE_BG, PBE_SPACE_HUD)
FRectZ(STATE_BG, 950)

FText(STATE_TXT, 0, 0, "LABIRINTO NEON — Premi INVIO per iniziare", "Segoe UI", 28, 0.38, 0.88, 1.0)
FTextSpace(STATE_TXT, PBE_SPACE_HUD)
FTextZ(STATE_TXT, 960)

win_w, win_h, hud_scale = 1280, 720, 1.0

def centra_stato():
    FTextMove(STATE_TXT, 0.0, 0.0)
    rc, bx, by, tw, th = FTextBounds(STATE_TXT)
    if rc == 0:
        pad_x = 38.0 * hud_scale
        pad_y = 26.0 * hud_scale
        bw = min(win_w - 40.0, tw + pad_x * 2.0)
        bh = th + pad_y * 2.0
        FRectSize(STATE_BG, bw, bh)
        FRectMove(STATE_BG, (win_w - bw) * 0.5, (win_h - bh) * 0.5)
        FTextMove(STATE_TXT, (win_w - tw) * 0.5 - bx, (win_h - th) * 0.5 - by)

def mostra_stato(messaggio):
    FTextContent(STATE_TXT, messaggio)
    centra_stato()
    FRectShow(STATE_BG)
    FTextShow(STATE_TXT)

def nascondi_stato():
    FRectHide(STATE_BG)
    FTextHide(STATE_TXT)

def on_resize(w, h):
    global win_w, win_h, hud_scale
    if w <= 0 or h <= 0:
        return
    win_w, win_h = w, h
    # Mantiene le proporzioni 16:9 senza mai mostrare spazio vuoto fuori dalla mappa 2000x1200
    zoom = max(min(w / 1280.0, h / 720.0), w / MAP_W, h / MAP_H)
    FDx12CameraZoom(dx, zoom)
    hud_scale = max(0.65, min(w / 1280.0, h / 720.0))
    FRectSize(HUD_BG, float(w), 74.0 * hud_scale)
    FTextSize(SCORE_TXT, max(16.0, 24.0 * hud_scale))
    FTextMove(SCORE_TXT, 22.0 * hud_scale, 10.0 * hud_scale)
    FTextSize(HELP_TXT, max(12.0, 14.0 * hud_scale))
    FTextMove(HELP_TXT, 22.0 * hud_scale, 44.0 * hud_scale)
    FTextSize(STATE_TXT, max(18.0, 28.0 * hud_scale))
    centra_stato()

on_resize(1280, 720)
FNewWindowEvent(WINDOW_RESIZE, win, on_resize)

# 4. Macchina a Stati e Input
state = "MENU"
pressed = set()
collected = set()
is_fullscreen = False
PLAYER_SPEED = 390.0
laser_timer = 0.0
laser_mode = "ON"

def aggiorna_laser(dt):
    global laser_timer, laser_mode
    laser_timer = (laser_timer + dt) % 2.4
    if laser_timer < 1.30:
        new_mode = "ON"
    elif laser_timer < 2.05:
        new_mode = "OFF"
    else:
        new_mode = "WARN"

    if new_mode != laser_mode:
        laser_mode = new_mode
        for lid, _ in LASERS:
            if laser_mode == "ON":
                FLineShow(lid)
                FLineColor(lid, 1.0, 0.20, 0.38, 1.0)
            elif laser_mode == "OFF":
                FLineHide(lid)
            else:
                FLineShow(lid)
                FLineColor(lid, 1.0, 0.82, 0.25, 0.55)

def reset_partita():
    global px, py, state, laser_timer, laser_mode
    px, py = 140.0, 560.0
    FRectMove(PLAYER_ID, px, py)
    pressed.clear()
    collected.clear()
    laser_timer = 0.0
    laser_mode = "ON"
    for lid, _ in LASERS:
        FLineShow(lid)
        FLineColor(lid, 1.0, 0.20, 0.38, 1.0)
    for d in drones:
        d["y"] = d["start_y"]
        d["vy"] = d["start_vy"]
        FRectMove(d["id"], d["x"], d["y"])
    for kid in KEY_IDS:
        FRectShow(kid)
    FTextCounter(SCORE_TXT, "Chiavi: {} / 5", value=0)
    nascondi_stato()
    state = "PLAYING"

def on_enter():
    if state in ("MENU", "GAME_OVER", "WIN"):
        reset_partita()

def on_pause():
    global state
    if state == "PLAYING":
        state = "PAUSED"
        mostra_stato("PAUSA — Premi P per continuare")
    elif state == "PAUSED":
        state = "PLAYING"
        nascondi_stato()

def toggle_fullscreen():
    global is_fullscreen
    is_fullscreen = not is_fullscreen
    FNewWinFlags(win, PBE_GAME_FULLSCREEN if is_fullscreen else PBE_WINDOWED)

for k in (KEY_W, KEY_A, KEY_S, KEY_D):
    FNewKeyEvent(EVENT_PRESS,   k, win, lambda key=k: pressed.add(key))
    FNewKeyEvent(EVENT_RELEASE, k, win, lambda key=k: pressed.discard(key))

FNewKeyEvent(EVENT_PRESS, KEY_ENTER,  win, on_enter)
FNewKeyEvent(EVENT_PRESS, KEY_P,      win, on_pause)
FNewKeyEvent(EVENT_PRESS, KEY_R,      win, reset_partita)
FNewKeyEvent(EVENT_PRESS, KEY_F11,    win, toggle_fullscreen)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))
FNewWindowEvent(WINDOW_INACTIVE, win, lambda: pressed.clear())

def tocca_muro(nx, ny):
    for _, wx, wy, ww, wh in WALLS:
        if nx < wx + ww and nx + PW > wx and ny < wy + wh and ny + PH > wy:
            return True
    return False

# 5. Game Loop controllato con dt
last_t = time.perf_counter()
while FDx12Alive():
    if not FDx12PollEvents(dx):
        break
    now = time.perf_counter()
    dt = min(now - last_t, 0.05)
    last_t = now

    if state == "PLAYING":
        mx = (1 if KEY_D in pressed else 0) - (1 if KEY_A in pressed else 0)
        my = (1 if KEY_S in pressed else 0) - (1 if KEY_W in pressed else 0)
        if mx != 0 or my != 0:
            ln = math.hypot(mx, my)
            nx = px + (mx / ln) * PLAYER_SPEED * dt
            ny = py + (my / ln) * PLAYER_SPEED * dt
            if not tocca_muro(nx, py):
                px = nx
            if not tocca_muro(px, ny):
                py = ny
            FRectMove(PLAYER_ID, px, py)

        # Aggiorna il ciclo dei 3 laser pulsanti
        aggiorna_laser(dt)

        # Muovi i droni pattuglia con clamp sicuro ai limiti
        for d in drones:
            d["y"] += d["vy"] * dt
            if d["y"] <= d["min_y"]:
                d["y"] = d["min_y"]
                d["vy"] = abs(d["vy"])
            elif d["y"] >= d["max_y"]:
                d["y"] = d["max_y"]
                d["vy"] = -abs(d["vy"])
            FRectMove(d["id"], d["x"], d["y"])
            if FWorldIntersects(PBE_WORLD_RECT, PLAYER_ID, PBE_WORLD_RECT, d["id"]):
                state = "GAME_OVER"
                FDx12CameraShake(dx, 14.0, 0.30, 26.0)
                mostra_stato("COLPITO DAL DRONE! Premi R o INVIO")
                break

        # Controlla intersezione con i 3 laser SOLO quando sono accesi
        if state == "PLAYING" and laser_mode == "ON":
            rc, bx, by, bw, bh = FRectBounds(PLAYER_ID)
            if rc == 0:
                for lid, _ in LASERS:
                    if FLineIntersectsRect(lid, bx, by, bw, bh):
                        state = "GAME_OVER"
                        FDx12CameraShake(dx, 16.0, 0.32, 28.0)
                        mostra_stato("LASER COLPITO! Premi R o INVIO")
                        break

        # Controlla raccolta chiavi
        if state == "PLAYING":
            for kid in KEY_IDS:
                if kid not in collected and FWorldIntersects(PBE_WORLD_RECT, PLAYER_ID, PBE_WORLD_RECT, kid):
                    collected.add(kid)
                    FRectHide(kid)
                    FTextCounterAdd(SCORE_TXT, 1)
            if len(collected) == len(KEY_IDS):
                state = "WIN"
                mostra_stato("VITTORIA! Tutte le chiavi raccolte! Premi R")

    FDx12Draw(dx)

FAudioShutdown()
FDx12Free(dx)`,
    quiz: {
      question:
        'Nel Gioco 2, perché aggiorniamo sia lo zoom della Camera sia la posizione/dimensione dei testi HUD (`FTextSize`, `FTextBounds`, `FTextMove`) dentro `WINDOW_RESIZE`?',
      options: [
        'Perché `FDx12CameraZoom` modifica solo l’asse X della finestra e richiede `FTextSize` per riallineare l’aspect ratio verticale',
        'Perché i testi creati con `FTextCounter` si azzerano al ridimensionamento se non vengono spostati dentro `WINDOW_RESIZE`',
        'Perché `FDx12CameraZoom` scala esclusivamente il mondo (`PBE_SPACE_WORLD`), mentre i testi in `PBE_SPACE_HUD` lavorano in pixel client reali e vanno riscalati e ricentrati al cambio risoluzione o F11',
      ],
      correctIndex: 2,
      correctFeedback:
        'Perfetto! Gioco 2 completato! Ora studia fino alla Lezione 17 per sbloccare il Gioco 3 (Difficile · 2.5D, Luci, Ombre, Riflessi & GPU Batch)!',
      wrongHint:
        'Ripensa alla differenza tra spazio mondo (`PBE_SPACE_WORLD`, scalato dalla Camera) e spazio schermo (`PBE_SPACE_HUD`, in pixel reali della finestra).',
    },
  },

  // ===========================================================================
  // GIOCO 3 · DIFFICILE (2.5D ATMOSFERICO, LUCI DINAMICHE, OMBRE PCF, RIFLESSI, BLOOM, ORBITE & BATCH)
  // Sbloccato dopo Lezione 17 + Gioco 2. Usa SOLO funzioni delle Lezioni 00–17.
  // ===========================================================================
  {
    id: 'game-hard-shadows',
    order: 3,
    tierLabel: 'Difficile',
    difficultyLevel: 4,
    title: 'Gioco 3 (Difficile): Guardiano delle Ombre 2.5D',
    shortTitle: '3. Guardiano 2.5D & Batch (Difficile)',
    genre: 'Arena 2.5D Atmosferica con Luci, Ombre & GPU Batch',
    summary:
      'Il progetto finale da sviluppatore completo: pavimento GPU Batch da 576 tessere su Z=-20 sotto Y-Sort, pilastri 2.5D che proiettano ombre morbide PCF nitide, torcia dinamica + faro caldo, vasca con riflesso planare sincronizzato al resize, Bloom + ACES, scudo orbitante (`FWorldOrbit`) e spettri che aggirano i pilastri.',
    requiredLessonIndex: 17,
    requiredGameId: 'game-medium-labyrinth',
    unlockReason:
      'Unisce tutta la potenza grafica e di calcolo della libreria fino alla Lezione 17: 2.5D, Z-Layer sotto Y-Sort, Materiali LIT/UNLIT, Luci, Ombre PCF, Riflessi, Bloom, Orbite e Batch C/GPU.',
    technologies: [
      'Pavimento GPU Batch (576 tessere) su Z=-20 con FRectZBatch',
      'Estrusione 2.5D prospettica (FRectExtrude / FTextExtrude) + Y-Sort',
      'Illuminazione HDR (PointLight + SpotLight + Materiali LIT/UNLIT)',
      'Ombre morbide PCF con ShadowBlockerAttach su pavimento LIT ad alto contrasto',
      'Vasca con Riflesso planare riallineato su Resize/F11 + Bloom + ACES',
      'Scudo orbitante in C (FWorldOrbit rad/s) + Spettri con sliding sui pilastri e i-frames',
    ],
    apisPracticed: [
      'FRectExtrude',
      'FTextExtrude',
      'FRectZ',
      'FRectZBatch',
      'FTextZ',
      'FDx12SetYSort',
      'FDx12SetLighting',
      'FDx12PointLight',
      'FDx12PointLightAttach',
      'FDx12SpotLight',
      'FRectMaterial',
      'FTextMaterial',
      'FDx12SetShadows',
      'FDx12ShadowBlockerAttach',
      'FDx12PlanarReflectionRect',
      'FDx12SetBloom',
      'FDx12SetToneMapping',
      'FWorldOrbit',
      'FPackIdRange',
      'FPackGrid',
      'FRectBatch',
    ],
    fileName: 'gioco3_guardiano_25d.py',
    steps: [
      {
        number: '01',
        title: 'Pavimento GPU Batch su Z = -20 + Pilastri 2.5D con Y-Sort',
        goal: 'Creare una griglia esatta 1280×720 con `FRectBatch` + `FRectZBatch` che non copra mai il giocatore o le ombre sotto Y-Sort.',
        plainExplanation:
          'Generiamo esattamente `32×18 = 576` piastrelle (`40×40 px`) da `(0, 0)` fino a `(1280, 720)` in una sola chiamata `FRectBatch` e — **passaggio fondamentale con `FDx12SetYSort(dx, True)`** — le spostiamo tutte sul piano `Z = -20` con `FRectZBatch(tile_ids, -20)`! Così il pavimento sta sempre sotto, i 4 pilastri e il giocatore vivono su `Z = 0` ordinati automaticamente per `Y`, e usiamo `lean_x` in pixel (`+8` a sinistra, `-8` a destra) per una vera prospettiva 2.5D.',
        conceptNote:
          'Con Y-Sort attivo, se lasci il pavimento a `Z = 0` (il default), le piastrelle in basso copriranno il giocatore e le ombre! `FRectZBatch(tile_ids, -20)` risolve il problema in una sola chiamata C.',
        codeTitle: 'Passo 1 · Griglia esatta 1280×720 su Z=-20 e pilastri 2.5D',
        code: `from PyBitEngine import (
    FDx12SetYSort, FPackIdRange, FPackGrid, FRectBatch, FRectZBatch,
    FRect, FRectRounded, FRectExtrude, FRectZ,
)

FDx12SetYSort(dx, True)

# 32 x 18 = 576 tessere esatte su 1280x720, spostate su Z = -20 (sempre dietro Y-Sort!)
tile_ids = FPackIdRange(5000, 576)
tile_xy  = FPackGrid(576, 0.0, 0.0, 40.0, 40.0, cols=32)
tile_pal = [(0.18, 0.23, 0.32, 1.0), (0.22, 0.28, 0.38, 1.0)]
FRectBatch(tile_ids, tile_xy, (38.0, 38.0), tile_pal)
FRectZBatch(tile_ids, -20)

# 4 pilastri simmetrici del tempio su Z = 0 con inclinazione prospettica 2.5D reale
PILLARS = [(100, 300, 190), (101, 916, 190), (102, 300, 440), (103, 916, 440)]
for pid, x0, y0 in PILLARS:
    FRectRounded(pid, x0, y0, 64, 64, 8.0, 0.34, 0.42, 0.56, 1.0)
    FRectZ(pid, 0)
    FRectExtrude(pid, height=34.0, lean_x=8.0 if x0 < 640 else -8.0, shade_front=0.62, shade_side=0.42, bevel=0.35)`,
      },
      {
        number: '02',
        title: 'Luci ad alto contrasto, Ombre PCF nitide, Vasca riflettente & Bloom',
        goal: 'Far risaltare le ombre dei pilastri sul pavimento, allineare il riflesso al resize e tenere l’HUD nitido e centrato.',
        plainExplanation:
          'Accendiamo le luci con `FDx12SetLighting(dx, True, 0.85, 0.90, 1.0, ambient=0.24)` (notte bluastra ben leggibile, così le ombre sul pavimento saltano subito all’occhio!), agganciamo la torcia azzurra al giocatore e i 4 Shadow Blocker ai pilastri. In più disegniamo una vasca d’acqua su `Z = -15` e registriamo `FDx12PlanarReflectionRect` **una sola volta in coordinate mondo** (`260, 560, 760, 108`): il renderer DirectX 12 trasforma automaticamente il riflesso con la Camera 2D anche quando ridimensioni o premi `F11`!',
        conceptNote:
          'Imposta sempre `PBE_MATERIAL_UNLIT` + `Z` alto (`900..960`) su pannelli e testi HUD, così non vengono mai scuriti dalle ombre né coperti dagli oggetti Y-Sort — e lascia `FDx12PlanarReflectionRect` in coordinate mondo senza moltiplicarlo a mano per `zoom`!',
        codeTitle: 'Passo 2 · Pipeline completa Luci + Ombre PCF + Riflesso + Bloom ACES',
        code: `from PyBitEngine import (
    FDx12SetLighting, FDx12PointLight, FDx12PointLightAttach, FDx12SpotLight,
    FDx12SetShadows, FDx12ShadowBlockerAttach, FDx12PlanarReflectionRect,
    FDx12SetBloom, FDx12SetToneMapping, FRect, FRectZ, FRectMaterial, FTextMaterial,
    PBE_WORLD_RECT, PBE_MATERIAL_UNLIT, PBE_TONEMAP_ACES,
)

# Vasca d'acqua visibile su Z = -15 (sotto entrambi i pilastri inferiori!)
FRect(90, 260.0, 560.0, 760.0, 108.0, 0.06, 0.14, 0.24, 0.88)
FRectZ(90, -15)

FDx12SetLighting(dx, True, 0.85, 0.90, 1.0, ambient=0.24)
FDx12PointLight(dx, 1, 616, 336, radius=460.0, falloff=1.6, r=0.42, g=0.88, b=1.0, intensity=2.2)
FDx12PointLightAttach(dx, 1, PBE_WORLD_RECT, PLAYER_ID)
FDx12SpotLight(dx, 2, 640, 50, radius=600.0, falloff=1.4, r=1.0, g=0.80, b=0.45, intensity=1.9, angle_deg=90.0, inner_deg=24.0, outer_deg=48.0)

FDx12SetShadows(dx, True, softness=8.0)
for idx, (pid, _, _) in enumerate(PILLARS, start=1):
    FDx12ShadowBlockerAttach(dx, idx, PBE_WORLD_RECT, pid)

# Il riflesso planare usa coordinate MONDO: la GPU lo scala già in automatico con la Camera 2D!
FDx12PlanarReflectionRect(dx, 1, 260.0, 560.0, 760.0, 108.0, opacity=0.48, fade_distance=200.0, blur=2.0)
FDx12SetBloom(dx, 1, threshold=0.82, intensity=0.85, radius=1.4, soft_knee=0.5)
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, exposure=1.10)`,
      },
      {
        number: '03',
        title: 'Scudo orbitante (`FWorldOrbit`), spettri che aggirano i pilastri e i-frames',
        goal: 'Far orbitare lo scudo in C, impedire agli spettri di attraversare i pilastri e aggiungere invincibilità breve dopo un colpo.',
        plainExplanation:
          'Con `FWorldOrbit(PBE_WORLD_RECT, SHIELD_ID, PBE_WORLD_RECT, PLAYER_ID, 78.0, 3.6)` il motore C fa ruotare lo scudo luminoso a `3.6 rad/s`! Ogni spettro respinto assegna `+1` al contatore `"Spettri respinti: {}"` e riappare sempre ad almeno `260 px` di distanza dal giocatore; inoltre gli spettri rispettano le collisioni contro i 4 pilastri e, se vieni colpito, hai `1.1s` di invincibilità lampeggiante (`i-frames`) così non perdi mai 3 vite in un colpo solo!',
        conceptNote:
          'Ricorda: `FWorldOrbit` usa **radianti al secondo** (`3.14 rad/s` ≈ mezzo giro al secondo, `6.28 rad/s` ≈ 1 giro completo al secondo).',
        codeTitle: 'Passo 3 · Scudo orbitante nativo C e combattimento nell’arena',
        code: `from PyBitEngine import FWorldOrbit, FWorldIntersects, FRectRounded, FRectMaterial, FRectZ, PBE_WORLD_RECT, PBE_MATERIAL_UNLIT

# Scudo luminoso che orbita attorno al giocatore a 3.6 radianti/s in C!
FRectRounded(SHIELD_ID, 694, 336, 24, 24, 12.0, 0.40, 1.0, 0.88, 1.0)
FRectZ(SHIELD_ID, 1)
FRectMaterial(SHIELD_ID, PBE_MATERIAL_UNLIT)
FWorldOrbit(PBE_WORLD_RECT, SHIELD_ID, PBE_WORLD_RECT, PLAYER_ID, 78.0, 3.6, phase=0.0)`,
      },
    ],
    completeCode: `"""
GIOCO 3 (DIFFICILE) — Guardiano delle Ombre 2.5D
Tecnologie: Pavimento GPU Batch su Z=-20 (FPackGrid + FRectBatch + FRectZBatch),
            Estrusione 2.5D prospettica + Y-Sort, Luci HDR Point + Spot, Ombre morbide PCF,
            Riflesso planare riallineato al resize, Bloom + ACES, Scudo orbitante (FWorldOrbit),
            HUD adattivo centrato, Collisioni pilastri anche per spettri e i-frames.
Comandi: WASD Muovi · R Ricomincia · F11 Fullscreen · ESC Esci.
"""
import math
import random
import time
from PyBitEngine import (
    FWindow, FWindowClose, FNewWinFlags,
    FDx12Init, FDx12Alive, FDx12PollEvents, FDx12Draw, FDx12Free,
    FDx12CameraZoom, FDx12CameraLookAt, FDx12CameraShake,
    FDx12SetYSort, FDx12SetLighting, FDx12PointLight, FDx12PointLightAttach, FDx12SpotLight,
    FDx12SetShadows, FDx12ShadowBlockerAttach, FDx12PlanarReflectionRect,
    FDx12SetBloom, FDx12SetToneMapping,
    FRect, FRectRounded, FRectSpace, FRectMove, FRectSize, FRectColor,
    FRectHide, FRectShow, FRectExtrude, FRectMaterial, FRectZ, FRectBatch, FRectZBatch,
    FText, FTextSpace, FTextBounds, FTextMove, FTextSize, FTextMaterial, FTextZ,
    FTextExtrude, FTextContent, FTextShow, FTextHide, FTextCounter, FTextCounterAdd,
    FNewKeyEvent, FNewWindowEvent, FWorldOrbit, FWorldIntersects,
    FPackIdRange, FPackGrid,
    PBE_WINDOWED, PBE_GAME_FULLSCREEN, PBE_WORLD_RECT, PBE_SPACE_HUD,
    PBE_MATERIAL_UNLIT, PBE_TONEMAP_ACES,
    EVENT_PRESS, EVENT_RELEASE, WINDOW_RESIZE, WINDOW_INACTIVE,
    KEY_W, KEY_A, KEY_S, KEY_D, KEY_R, KEY_F11, KEY_ESCAPE,
)

# 1. Finestra, DirectX 12 e Y-Sort 2.5D
DESIGN_W, DESIGN_H = 1280.0, 720.0
win = FWindow(None, "Gioco 3: Guardiano delle Ombre 2.5D", 80, 60, 1280, 720, PBE_WINDOWED)
dx  = FDx12Init(win, 0.03, 0.04, 0.08, 1.0)
FDx12SetYSort(dx, True)

# 2. ID ordinati a fasce
PLAYER_ID, SHIELD_ID, WATER_ID = 1, 2, 90
HUD_BG, GAMEOVER_BG = 9010, 9011
SCORE_TXT, LIVES_TXT, HELP_TXT, TITLE_TXT, GAMEOVER_TXT = 9000, 9001, 9004, 9002, 9003

# 3. Pavimento tempio esatto 1280x720 (32x18 = 576 tessere) su Z = -20 (sotto Y-Sort!)
tile_ids = FPackIdRange(5000, 576)
tile_xy  = FPackGrid(576, 0.0, 0.0, 40.0, 40.0, cols=32)
tile_pal = [(0.18, 0.23, 0.32, 1.0), (0.22, 0.28, 0.38, 1.0)]
FRectBatch(tile_ids, tile_xy, (38.0, 38.0), tile_pal)
FRectZBatch(tile_ids, -20)

# Cornice perimetrale del tempio (32 px) su Z = -10
ARENA_BORDERS = [
    (110, 0.0,    0.0,    1280.0, 32.0),
    (111, 0.0,    688.0,  1280.0, 32.0),
    (112, 0.0,    0.0,    32.0,   720.0),
    (113, 1248.0, 0.0,    32.0,   720.0),
]
for bid, bx, by, bw, bh in ARENA_BORDERS:
    FRect(bid, bx, by, bw, bh, 0.14, 0.18, 0.28, 1.0)
    FRectZ(bid, -10)

# Vasca d'acqua visibile su Z = -15 (ampia sotto entrambi i pilastri inferiori)
WATER_RECT = (260.0, 560.0, 760.0, 108.0)
FRect(WATER_ID, WATER_RECT[0], WATER_RECT[1], WATER_RECT[2], WATER_RECT[3], 0.06, 0.14, 0.24, 0.88)
FRectZ(WATER_ID, -15)

# 4. Pilastri 2.5D simmetrici su Z = 0 che bloccano la luce e proiettano ombre PCF
PILLARS = [(100, 300.0, 190.0), (101, 916.0, 190.0), (102, 300.0, 440.0), (103, 916.0, 440.0)]
for pid, x0, y0 in PILLARS:
    FRectRounded(pid, x0, y0, 64.0, 64.0, 8.0, 0.34, 0.42, 0.56, 1.0)
    FRectZ(pid, 0)
    FRectExtrude(pid, height=34.0, lean_x=8.0 if x0 < 640.0 else -8.0, shade_front=0.62, shade_side=0.42, bevel=0.35)

# Giocatore 2.5D + Scudo orbitante luminoso
px, py = 616.0, 336.0
PW, PH = 48.0, 48.0
PLAYER_COLOR = (0.24, 0.80, 1.0, 1.0)
FRectRounded(PLAYER_ID, px, py, PW, PH, 10.0, *PLAYER_COLOR)
FRectZ(PLAYER_ID, 0)
FRectExtrude(PLAYER_ID, height=18.0, lean_x=4.0, shade_front=0.65, shade_side=0.45, bevel=0.35)

FRectRounded(SHIELD_ID, px + 78.0, py, 24.0, 24.0, 12.0, 0.40, 1.0, 0.88, 1.0)
FRectZ(SHIELD_ID, 1)
FRectMaterial(SHIELD_ID, PBE_MATERIAL_UNLIT)
FWorldOrbit(PBE_WORLD_RECT, SHIELD_ID, PBE_WORLD_RECT, PLAYER_ID, 78.0, 3.6, phase=0.0)

def tocca_pilastro(nx, ny, w, h):
    for _, x0, y0 in PILLARS:
        if nx < x0 + 64.0 and nx + w > x0 and ny < y0 + 64.0 and ny + h > y0:
            return True
    return False

# 3 spettri che convergono verso il giocatore (spawn sempre lontano >= 260 px!)
SP_SIZE = 38.0
def spawn_edge(ref_x, ref_y):
    for _ in range(30):
        side = random.randint(0, 3)
        if side == 0:
            sx, sy = random.uniform(44.0, 1196.0), 42.0
        elif side == 1:
            sx, sy = random.uniform(44.0, 1196.0), 640.0
        elif side == 2:
            sx, sy = 42.0, random.uniform(44.0, 640.0)
        else:
            sx, sy = 1196.0, random.uniform(44.0, 640.0)
        if math.hypot(sx - ref_x, sy - ref_y) >= 260.0 and not tocca_pilastro(sx, sy, SP_SIZE, SP_SIZE):
            return sx, sy
    return 48.0, 48.0

specters = []
for i in range(3):
    sx, sy = spawn_edge(px, py)
    sid = 300 + i
    base_spd = 130.0 + i * 20.0
    FRectRounded(sid, sx, sy, SP_SIZE, SP_SIZE, 12.0, 1.0, 0.28, 0.44, 1.0)
    FRectZ(sid, 0)
    FRectExtrude(sid, height=14.0, lean_x=3.0, bevel=0.30)
    FRectMaterial(sid, PBE_MATERIAL_UNLIT)
    specters.append({"id": sid, "x": sx, "y": sy, "speed": base_spd, "base_speed": base_spd})

# 5. Luci HDR ad alto contrasto, Ombre PCF, Bloom e Tone Mapping ACES
FDx12SetLighting(dx, True, 0.85, 0.90, 1.0, ambient=0.24)
FDx12PointLight(dx, 1, px, py, radius=460.0, falloff=1.6, r=0.42, g=0.88, b=1.0, intensity=2.2)
FDx12PointLightAttach(dx, 1, PBE_WORLD_RECT, PLAYER_ID)
FDx12SpotLight(dx, 2, 640.0, 50.0, radius=600.0, falloff=1.4, r=1.0, g=0.80, b=0.45, intensity=1.9, angle_deg=90.0, inner_deg=24.0, outer_deg=48.0)

FDx12SetShadows(dx, True, softness=8.0)
for idx, (pid, _, _) in enumerate(PILLARS, start=1):
    FDx12ShadowBlockerAttach(dx, idx, PBE_WORLD_RECT, pid)

# Riflesso planare in coordinate MONDO (la GPU lo trasforma già in automatico con CameraZoom/LookAt!)
FDx12PlanarReflectionRect(dx, 1, WATER_RECT[0], WATER_RECT[1], WATER_RECT[2], WATER_RECT[3], opacity=0.48, fade_distance=200.0, blur=2.0)

FDx12SetBloom(dx, 1, threshold=0.82, intensity=0.85, radius=1.4, soft_knee=0.5)
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, exposure=1.10)

# 6. Titolo 2.5D centrato nel mondo + HUD UNLIT su Z = 900..960
FText(TITLE_TXT, 0.0, 44.0, "GUARDIANO DELLE OMBRE", "Segoe UI", 32.0, 0.92, 0.96, 1.0)
FTextMaterial(TITLE_TXT, PBE_MATERIAL_UNLIT)
FTextExtrude(TITLE_TXT, height=8.0, lean_x=4.0, bevel=0.35)
FTextZ(TITLE_TXT, -5)
rc_t, bx_t, _, tw_t, _ = FTextBounds(TITLE_TXT)
if rc_t == 0:
    FTextMove(TITLE_TXT, (DESIGN_W - tw_t) * 0.5 - bx_t, 44.0)

FRect(HUD_BG, 0.0, 0.0, 396.0, 92.0, 0.03, 0.05, 0.10, 0.84)
FRectSpace(HUD_BG, PBE_SPACE_HUD)
FRectMaterial(HUD_BG, PBE_MATERIAL_UNLIT)
FRectZ(HUD_BG, 900)

FText(SCORE_TXT, 18.0, 10.0, "Spettri respinti: 0", "Segoe UI", 22.0, 1.0, 1.0, 1.0)
FTextSpace(SCORE_TXT, PBE_SPACE_HUD)
FTextMaterial(SCORE_TXT, PBE_MATERIAL_UNLIT)
FTextZ(SCORE_TXT, 920)
FTextCounter(SCORE_TXT, "Spettri respinti: {}", value=0)

FText(LIVES_TXT, 18.0, 40.0, "Vite: 3", "Segoe UI", 18.0, 0.42, 0.96, 0.78)
FTextSpace(LIVES_TXT, PBE_SPACE_HUD)
FTextMaterial(LIVES_TXT, PBE_MATERIAL_UNLIT)
FTextZ(LIVES_TXT, 920)

FText(HELP_TXT, 18.0, 64.0, "WASD: Muovi · R: Reset · F11: Fullscreen · ESC: Esci", "Segoe UI", 13.0, 0.74, 0.84, 0.96)
FTextSpace(HELP_TXT, PBE_SPACE_HUD)
FTextMaterial(HELP_TXT, PBE_MATERIAL_UNLIT)
FTextZ(HELP_TXT, 920)

FRectRounded(GAMEOVER_BG, 300.0, 290.0, 680.0, 120.0, 14.0, 0.03, 0.05, 0.11, 0.94)
FRectSpace(GAMEOVER_BG, PBE_SPACE_HUD)
FRectMaterial(GAMEOVER_BG, PBE_MATERIAL_UNLIT)
FRectZ(GAMEOVER_BG, 950)
FRectHide(GAMEOVER_BG)

FText(GAMEOVER_TXT, 0.0, 0.0, "SCONFITTO! Premi R per ricominciare", "Segoe UI", 32.0, 1.0, 0.36, 0.46)
FTextSpace(GAMEOVER_TXT, PBE_SPACE_HUD)
FTextMaterial(GAMEOVER_TXT, PBE_MATERIAL_UNLIT)
FTextZ(GAMEOVER_TXT, 960)
FTextHide(GAMEOVER_TXT)

# 7. Scaling Multi-PC (Camera + HUD centrato al pixel!)
win_w, win_h, hud_scale = 1280, 720, 1.0

def centra_gameover():
    FTextMove(GAMEOVER_TXT, 0.0, 0.0)
    rc, bx, by, tw, th = FTextBounds(GAMEOVER_TXT)
    if rc == 0:
        pad_x = 38.0 * hud_scale
        pad_y = 26.0 * hud_scale
        bw = min(win_w - 40.0, tw + pad_x * 2.0)
        bh = th + pad_y * 2.0
        FRectSize(GAMEOVER_BG, bw, bh)
        FRectMove(GAMEOVER_BG, (win_w - bw) * 0.5, (win_h - bh) * 0.5)
        FTextMove(GAMEOVER_TXT, (win_w - tw) * 0.5 - bx, (win_h - th) * 0.5 - by)

def adatta_schermo(w, h):
    global win_w, win_h, hud_scale
    if w <= 0 or h <= 0:
        return
    win_w, win_h = w, h
    zoom = min(w / DESIGN_W, h / DESIGN_H)
    hud_scale = max(0.65, zoom)
    FDx12CameraZoom(dx, zoom)
    FDx12CameraLookAt(dx, DESIGN_W * 0.5, DESIGN_H * 0.5)

    # Aggiorna pannello HUD e testi in pixel reali (il riflesso planare segue già la Camera!)
    FRectSize(HUD_BG, 396.0 * hud_scale, 92.0 * hud_scale)
    FRectMove(HUD_BG, 10.0 * hud_scale, 10.0 * hud_scale)
    FTextSize(SCORE_TXT, max(15.0, 22.0 * hud_scale))
    FTextMove(SCORE_TXT, 22.0 * hud_scale, 16.0 * hud_scale)
    FTextSize(LIVES_TXT, max(14.0, 18.0 * hud_scale))
    FTextMove(LIVES_TXT, 22.0 * hud_scale, 46.0 * hud_scale)
    FTextSize(HELP_TXT, max(11.0, 13.0 * hud_scale))
    FTextMove(HELP_TXT, 22.0 * hud_scale, 72.0 * hud_scale)
    FTextSize(GAMEOVER_TXT, max(18.0, 30.0 * hud_scale))
    centra_gameover()

adatta_schermo(1280, 720)
FNewWindowEvent(WINDOW_RESIZE, win, adatta_schermo)

# 8. Input, reset completo e Game Loop controllato con dt
pressed = set()
lives = 3
invuln_timer = 0.0
game_over = False
is_fullscreen = False
PLAYER_SPEED = 370.0

def ricomincia():
    global px, py, lives, invuln_timer, game_over
    px, py = 616.0, 336.0
    lives = 3
    invuln_timer = 0.0
    game_over = False
    pressed.clear()
    FRectColor(PLAYER_ID, *PLAYER_COLOR)
    FRectMove(PLAYER_ID, px, py)
    FTextCounter(SCORE_TXT, "Spettri respinti: {}", value=0)
    FTextContent(LIVES_TXT, "Vite: 3")
    FRectHide(GAMEOVER_BG)
    FTextHide(GAMEOVER_TXT)
    for sp in specters:
        sp["speed"] = sp["base_speed"]
        sp["x"], sp["y"] = spawn_edge(px, py)
        FRectMove(sp["id"], sp["x"], sp["y"])

def toggle_fullscreen():
    global is_fullscreen
    is_fullscreen = not is_fullscreen
    FNewWinFlags(win, PBE_GAME_FULLSCREEN if is_fullscreen else PBE_WINDOWED)

for k in (KEY_W, KEY_A, KEY_S, KEY_D):
    FNewKeyEvent(EVENT_PRESS,   k, win, lambda key=k: pressed.add(key))
    FNewKeyEvent(EVENT_RELEASE, k, win, lambda key=k: pressed.discard(key))

FNewKeyEvent(EVENT_PRESS, KEY_R,      win, ricomincia)
FNewKeyEvent(EVENT_PRESS, KEY_F11,    win, toggle_fullscreen)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))
FNewWindowEvent(WINDOW_INACTIVE, win, lambda: pressed.clear())

last_t = time.perf_counter()
while FDx12Alive():
    if not FDx12PollEvents(dx):
        break
    now = time.perf_counter()
    dt = min(now - last_t, 0.05)
    last_t = now

    if not game_over:
        if invuln_timer > 0.0:
            invuln_timer = max(0.0, invuln_timer - dt)
            if invuln_timer == 0.0:
                FRectColor(PLAYER_ID, *PLAYER_COLOR)
            elif int(invuln_timer * 14) % 2 == 0:
                FRectColor(PLAYER_ID, 1.0, 0.95, 0.70, 1.0)
            else:
                FRectColor(PLAYER_ID, *PLAYER_COLOR)

        mx = (1 if KEY_D in pressed else 0) - (1 if KEY_A in pressed else 0)
        my = (1 if KEY_S in pressed else 0) - (1 if KEY_W in pressed else 0)
        if mx != 0 or my != 0:
            ln = math.hypot(mx, my)
            nx = max(36.0, min(1244.0 - PW, px + (mx / ln) * PLAYER_SPEED * dt))
            ny = max(36.0, min(684.0 - PH, py + (my / ln) * PLAYER_SPEED * dt))
            if not tocca_pilastro(nx, py, PW, PH):
                px = nx
            if not tocca_pilastro(px, ny, PW, PH):
                py = ny
            FRectMove(PLAYER_ID, px, py)

        for sp in specters:
            vx, vy = px - sp["x"], py - sp["y"]
            dist = max(1.0, math.hypot(vx, vy))
            snx = max(36.0, min(1244.0 - SP_SIZE, sp["x"] + (vx / dist) * sp["speed"] * dt))
            sny = max(36.0, min(684.0 - SP_SIZE, sp["y"] + (vy / dist) * sp["speed"] * dt))
            if not tocca_pilastro(snx, sp["y"], SP_SIZE, SP_SIZE):
                sp["x"] = snx
            if not tocca_pilastro(sp["x"], sny, SP_SIZE, SP_SIZE):
                sp["y"] = sny
            FRectMove(sp["id"], sp["x"], sp["y"])

            if FWorldIntersects(PBE_WORLD_RECT, SHIELD_ID, PBE_WORLD_RECT, sp["id"]):
                FTextCounterAdd(SCORE_TXT, 1)
                sp["x"], sp["y"] = spawn_edge(px, py)
                sp["speed"] = min(255.0, sp["speed"] + 4.0)
                FRectMove(sp["id"], sp["x"], sp["y"])
            elif invuln_timer <= 0.0 and FWorldIntersects(PBE_WORLD_RECT, PLAYER_ID, PBE_WORLD_RECT, sp["id"]):
                lives -= 1
                invuln_timer = 1.1
                FDx12CameraShake(dx, 16.0, 0.30, 26.0)
                FTextContent(LIVES_TXT, f"Vite: {lives}")
                sp["x"], sp["y"] = spawn_edge(px, py)
                FRectMove(sp["id"], sp["x"], sp["y"])
                if lives <= 0:
                    game_over = True
                    FRectColor(PLAYER_ID, *PLAYER_COLOR)
                    centra_gameover()
                    FRectShow(GAMEOVER_BG)
                    FTextShow(GAMEOVER_TXT)
                    break

    FDx12Draw(dx)

FDx12Free(dx)`,
    quiz: {
      question:
        'Nel Gioco 3, perché spostiamo il pavimento Batch su `Z = -20` con `FRectZBatch(tile_ids, -20)` e usiamo `PBE_MATERIAL_UNLIT` + `Z` alto sull’HUD?',
      options: [
        'Perché `FRectBatch` assegna di default `Z = +100` alle piastrelle e le renderebbe sempre davanti alla camera',
        'Perché con Y-Sort attivo un pavimento a `Z = 0` si mescolerebbe con giocatore e ombre, mentre `PBE_MATERIAL_UNLIT` + `Z` alto mantiene l’HUD nitido, non oscurato dalle luci e sempre in primo piano',
        'Perché `FDx12SetShadows` ignora automaticamente qualsiasi entità che abbia `Z = 0` e non sia marcata `UNLIT`',
      ],
      correctIndex: 1,
      correctFeedback:
        'Straordinario! Hai completato tutti e 3 i giochi progressivi e padroneggi l’intero ciclo da 2D base fino a 2.5D, luci, ombre PCF, riflessi, orbite e GPU Batch!',
      wrongHint:
        'Ricorda le due regole d’oro del Gioco 3: sotto Y-Sort il pavimento va sempre su un Z negativo (`-20`), e l’HUD deve restare `PBE_MATERIAL_UNLIT` su un Z alto sopra tutta la scena!',
    },
  },
];

export function getGameProjectById(id?: GameProjectId): GameProject {
  return GAME_PROJECTS.find((g) => g.id === id) ?? GAME_PROJECTS[0];
}

