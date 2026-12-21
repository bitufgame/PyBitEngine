export type PlusBonusGameId =
  | 'plus-neon-breaker'
  | 'plus-orbit-survivor'
  | 'plus-torch-platformer';

export interface PlusBonusGameStep {
  title: string;
  summary: string;
  tip: string;
}

export interface PlusBonusGame {
  id: PlusBonusGameId;
  title: string;
  subtitle: string;
  genre: string;
  difficulty: 'Intermedio' | 'Intermedio+' | 'Avanzato';
  estimatedTime: string;
  fileName: string;
  summary: string;
  whatYouLearn: string[];
  steps: PlusBonusGameStep[];
  relatedApis: string[];
  completeCode: string;
}

export type PlusTrickCategory = 'grafica' | 'game-feel' | 'velocita';

export interface PlusGraphicsTrick {
  id: string;
  category: PlusTrickCategory;
  categoryLabel: string;
  title: string;
  tagline: string;
  impact: string;
  whyItWorks: string;
  checklist: string[];
  codeTitle: string;
  code: string;
  relatedApis: string[];
}

export type PlusDiagramKind =
  | 'coords-world-hud'
  | 'depth-z-ysort'
  | 'lanes-decision'
  | 'bitmasks-switches'
  | 'return-conventions';

export interface PlusSimplifiedRow {
  label: string;
  meaning: string;
  whenToUse: string;
}

export interface PlusSimplifiedGuide {
  id: string;
  diagramKind: PlusDiagramKind;
  kicker: string;
  title: string;
  summary: string;
  plainAnalogy: string;
  rows: PlusSimplifiedRow[];
  commonMistake: string;
  codeTitle: string;
  code: string;
  relatedApis: string[];
}

// ============================================================================
// 1. GIOCHI BONUS PLUS (3 giochi completi, pronti da eseguire e verificati AST)
// ============================================================================

export const PLUS_BONUS_GAMES: PlusBonusGame[] = [
  {
    id: 'plus-neon-breaker',
    title: 'Neon Breaker',
    subtitle: 'Breakout arcade con combo, particelle pool, hit-stop e Bloom',
    genre: 'Arcade Breakout 2D',
    difficulty: 'Intermedio',
    estimatedTime: '5–7 min',
    fileName: 'plus_neon_breaker.py',
    summary:
      'Un Breakout moderno e reattivo costruito con solo rettangoli arrotondati, Bloom HDR e Vignette: 32 mattoni creati in una sola chiamata batch, rimbalzo angolato sulla racchetta, combo progressiva, micro hit-stop, camera shake e scintille riciclate a zero allocazioni.',
    whatYouLearn: [
      'Creare una griglia di 32 mattoni in un solo colpo con FRectRoundedBatch',
      'Rimbalzo controllabile sulla racchetta in base al punto di impatto',
      'Game Feel completo: hit-stop (35 ms), FDx12CameraShake e scintille in pool',
      'Stile neon pulito con FDx12SetToneMapping, FDx12SetBloom e FDx12SetVignette',
    ],
    steps: [
      {
        title: '1. Palette neon & Post-Processing in 4 righe',
        summary:
          'Impostiamo uno sfondo indaco scuro, attiviamo il Tone Mapping ACES, un Bloom selettivo con soglia 0.72 e una leggera Vignette sui bordi per dare subito profondità arcade senza usare nessuna texture.',
        tip: 'Usa colori con canali fino a 1.0–1.25 solo su palla e scintille: supereranno la soglia del Bloom brillando mentre lo sfondo resta nitido.',
      },
      {
        title: '2. Griglia di mattoni in 1 chiamata Batch',
        summary:
          'Invece di chiamare FRectRounded 32 volte, raccogliamo ID, coordinate, dimensioni, raggi e colori in liste e creiamo l’intero muro con FRectRoundedBatch.',
        tip: 'Quando un mattone viene distrutto, lo nascondiamo con FRectHide(bid) e lo riattiviamo con FRectShow(bid) al reset: zero creazioni/rimozioni nel loop.',
      },
      {
        title: '3. Fisica della palla + rimbalzo angolato',
        summary:
          'Quando la palla colpisce la racchetta, calcoliamo lo scostamento dal centro (da -1 a +1) per inclinare la traiettoria: così il giocatore può mirare con precisione agli angoli.',
        tip: 'Blocca sempre dt = min(now - last_t, 0.05) per evitare che la palla attraversi i mattoni se la finestra viene trascinata.',
      },
      {
        title: '4. Pool di 16 scintille & micro Hit-Stop',
        summary:
          'Ogni rottura attiva 4 scintille da un pool fisso di 16 rettangoli, applica un congelamento di 0.025 s (hit-stop) e scuote leggermente la camera.',
        tip: 'Riciclare gli stessi 16 ID mantiene il frame time costante e il codice facilissimo da azzerare con R.',
      },
    ],
    relatedApis: [
      'FRectRoundedBatch',
      'FDx12SetBloom',
      'FDx12SetVignette',
      'FDx12SetToneMapping',
      'FDx12CameraShake',
      'FTextCounter',
      'FTextContent',
    ],
    completeCode: `"""
GIOCO BONUS PLUS 1 — Neon Breaker (Breakout Arcade con Bloom & Combo)
Comandi: A/D oppure Frecce Sinistra/Destra per muovere · SPAZIO per lanciare · R per ricominciare · ESC per uscire.
"""
import math
import random
import time
from PyBitEngine import (
    FWindow, FWindowClose, FDx12Init, FDx12Alive, FDx12PollEvents, FDx12Draw, FDx12Free,
    FDx12SetToneMapping, FDx12SetBloom, FDx12SetVignette, FDx12CameraShake,
    FRect, FRectRounded, FRectRoundedBatch, FRectMove, FRectColor, FRectZ, FRectShow, FRectHide,
    FText, FTextZ, FTextBounds, FTextMove, FTextContent, FTextCounter, FTextCounterAdd, FTextShow, FTextHide,
    FNewKeyEvent, FNewWindowEvent,
    PBE_FIXED, PBE_TONEMAP_ACES, EVENT_PRESS, EVENT_RELEASE, WINDOW_INACTIVE,
    KEY_A, KEY_D, KEY_LEFT, KEY_RIGHT, KEY_SPACE, KEY_R, KEY_ESCAPE,
)

WIN_W, WIN_H = 1280, 720
win = FWindow(None, "PyBitEngine — Neon Breaker", 80, 60, WIN_W, WIN_H, PBE_FIXED)
dx = FDx12Init(win, 0.04, 0.06, 0.12, 1.0)

# Post-processing arcade: ACES + Bloom selettivo + Vignette morbida
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.05)
FDx12SetBloom(dx, 1, threshold=0.72, intensity=0.65, radius=1.25, soft_knee=0.45)
FDx12SetVignette(dx, 1, intensity=0.42, radius=0.62, softness=0.55)

# Fasce ID ordinate
PADDLE_ID, BALL_ID = 10, 11
HUD_BAR_ID, BANNER_BG = 900, 905
SCORE_TXT, COMBO_TXT, LIVES_TXT, BANNER_TXT = 910, 911, 912, 913
BRICK_FIRST_ID = 100
SPARK_FIRST_ID = 200
SPARK_COUNT = 16

# 1. Griglia 4x8 mattoni creata in UNA sola chiamata Batch
COLS, ROWS = 8, 4
BRICK_W, BRICK_H = 128.0, 32.0
GAP_X, GAP_Y = 14.0, 14.0
GRID_W = COLS * BRICK_W + (COLS - 1) * GAP_X
START_X = (WIN_W - GRID_W) * 0.5
START_Y = 96.0

ROW_COLORS = [
    (1.00, 0.34, 0.42, 1.0),  # Corallo
    (1.00, 0.68, 0.18, 1.0),  # Ambra
    (0.18, 0.86, 0.98, 1.0),  # Ciano
    (0.32, 0.92, 0.62, 1.0),  # Smeraldo
]

bricks = []
b_ids, b_xy, b_wh, b_rad, b_col = [], [], [], [], []
idx = 0
for row in range(ROWS):
    for col in range(COLS):
        bid = BRICK_FIRST_ID + idx
        bx = START_X + col * (BRICK_W + GAP_X)
        by = START_Y + row * (BRICK_H + GAP_Y)
        color = ROW_COLORS[row]
        bricks.append({"id": bid, "x": bx, "y": by, "alive": True, "color": color, "pts": (ROWS - row) * 10})
        b_ids.append(bid)
        b_xy.append((bx, by))
        b_wh.append((BRICK_W, BRICK_H))
        b_rad.append(8.0)
        b_col.append(color)
        idx += 1

FRectRoundedBatch(b_ids, b_xy, b_wh, b_rad, b_col)

# 2. Racchetta, Palla e Pool di 16 scintille riciclabili
PADDLE_W, PADDLE_H = 156.0, 20.0
PADDLE_Y = WIN_H - 64.0
BALL_SIZE = 18.0

FRectRounded(PADDLE_ID, (WIN_W - PADDLE_W) * 0.5, PADDLE_Y, PADDLE_W, PADDLE_H, 10.0, 0.24, 0.76, 1.00, 1.0)
FRectZ(PADDLE_ID, 20)
FRectRounded(BALL_ID, WIN_W * 0.5 - 9.0, PADDLE_Y - 26.0, BALL_SIZE, BALL_SIZE, 9.0, 1.0, 0.96, 0.80, 1.0)
FRectZ(BALL_ID, 25)

sparks = []
for i in range(SPARK_COUNT):
    sid = SPARK_FIRST_ID + i
    FRectRounded(sid, -100.0, -100.0, 8.0, 8.0, 4.0, 1.0, 0.85, 0.35, 1.0)
    FRectZ(sid, 15)
    FRectHide(sid)
    sparks.append({"id": sid, "x": 0.0, "y": 0.0, "vx": 0.0, "vy": 0.0, "life": 0.0})
spark_cursor = 0

# 3. Barra HUD e banner stato
FRect(HUD_BAR_ID, 0, 0, WIN_W, 56, 0.03, 0.05, 0.10, 0.90)
FRectZ(HUD_BAR_ID, 900)
FText(SCORE_TXT, 24, 14, "Punti: 0", "Segoe UI", 24, 1.0, 1.0, 1.0)
FTextZ(SCORE_TXT, 920)
FTextCounter(SCORE_TXT, "Punti: {}", value=0)

FText(COMBO_TXT, 260, 16, "Combo: x1", "Segoe UI", 20, 0.32, 0.88, 1.0)
FTextZ(COMBO_TXT, 920)
FText(LIVES_TXT, WIN_W - 190, 14, "Vite: 3", "Segoe UI", 24, 1.0, 0.78, 0.35)
FTextZ(LIVES_TXT, 920)

FRectRounded(BANNER_BG, 290, 290, 700, 130, 14.0, 0.04, 0.06, 0.13, 0.92)
FRectZ(BANNER_BG, 950)
FText(BANNER_TXT, 0, 336, "Premi SPAZIO per lanciare", "Segoe UI", 30, 0.95, 0.98, 1.0)
FTextZ(BANNER_TXT, 960)

def mostra_banner(msg):
    FTextContent(BANNER_TXT, msg)
    FTextMove(BANNER_TXT, 0.0, 336.0)
    rc, bx, _, tw, _ = FTextBounds(BANNER_TXT)
    if rc == 0:
        FTextMove(BANNER_TXT, (WIN_W - tw) * 0.5 - bx, 336.0)
    FRectShow(BANNER_BG)
    FTextShow(BANNER_TXT)

def nascondi_banner():
    FRectHide(BANNER_BG)
    FTextHide(BANNER_TXT)

def emetti_scintille(cx, cy, color):
    global spark_cursor
    for _ in range(4):
        sp = sparks[spark_cursor]
        spark_cursor = (spark_cursor + 1) % SPARK_COUNT
        ang = random.uniform(0.0, math.tau)
        spd = random.uniform(130.0, 320.0)
        sp["x"], sp["y"] = cx, cy
        sp["vx"], sp["vy"] = math.cos(ang) * spd, math.sin(ang) * spd
        sp["life"] = 0.28
        FRectColor(sp["id"], color[0], color[1], color[2], 1.0)
        FRectMove(sp["id"], cx, cy)
        FRectShow(sp["id"])

# 4. Stato di gioco e controlli
paddle_x = (WIN_W - PADDLE_W) * 0.5
ball_x, ball_y = WIN_W * 0.5 - BALL_SIZE * 0.5, PADDLE_Y - BALL_SIZE - 4.0
ball_vx, ball_vy = 0.0, 0.0
ball_speed = 510.0
combo = 1
lives = 3
alive_bricks = len(bricks)
state = "READY"  # READY | PLAYING | WIN | GAME_OVER
hitstop = 0.0
pressed = set()

def prepara_lancio():
    global ball_x, ball_y, ball_vx, ball_vy, combo, state
    combo = 1
    FTextContent(COMBO_TXT, "Combo: x1")
    ball_x = paddle_x + (PADDLE_W - BALL_SIZE) * 0.5
    ball_y = PADDLE_Y - BALL_SIZE - 4.0
    ball_vx, ball_vy = 0.0, 0.0
    FRectMove(BALL_ID, ball_x, ball_y)
    state = "READY"
    mostra_banner("Premi SPAZIO per lanciare la palla")

def lancia_palla():
    global ball_vx, ball_vy, state
    if state != "READY":
        return
    ang = random.uniform(-0.45, 0.45)
    ball_vx = math.sin(ang) * ball_speed
    ball_vy = -math.cos(ang) * ball_speed
    state = "PLAYING"
    nascondi_banner()

def reset_partita():
    global paddle_x, lives, alive_bricks, hitstop
    pressed.clear()
    hitstop = 0.0
    lives = 3
    alive_bricks = len(bricks)
    paddle_x = (WIN_W - PADDLE_W) * 0.5
    FRectMove(PADDLE_ID, paddle_x, PADDLE_Y)
    for b in bricks:
        b["alive"] = True
        FRectShow(b["id"])
    for sp in sparks:
        sp["life"] = 0.0
        FRectHide(sp["id"])
    FTextCounter(SCORE_TXT, "Punti: {}", value=0)
    FTextContent(LIVES_TXT, "Vite: 3")
    prepara_lancio()

for k in (KEY_A, KEY_D, KEY_LEFT, KEY_RIGHT):
    FNewKeyEvent(EVENT_PRESS, k, win, lambda key=k: pressed.add(key))
    FNewKeyEvent(EVENT_RELEASE, k, win, lambda key=k: pressed.discard(key))

FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, lancia_palla)
FNewKeyEvent(EVENT_PRESS, KEY_R, win, reset_partita)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))
FNewWindowEvent(WINDOW_INACTIVE, win, lambda: pressed.clear())

mostra_banner("Premi SPAZIO per lanciare la palla")

# 5. Game loop a passo controllato (dt)
last_t = time.perf_counter()
while FDx12Alive():
    if not FDx12PollEvents(dx):
        break
    now = time.perf_counter()
    dt = min(now - last_t, 0.05)
    last_t = now

    # Aggiorna scintille anche durante il breve hit-stop
    for sp in sparks:
        if sp["life"] > 0.0:
            sp["life"] -= dt
            if sp["life"] <= 0.0:
                FRectHide(sp["id"])
            else:
                sp["x"] += sp["vx"] * dt
                sp["y"] += sp["vy"] * dt
                FRectMove(sp["id"], sp["x"], sp["y"])

    if hitstop > 0.0:
        hitstop -= dt
        FDx12Draw(dx)
        continue

    if state in ("READY", "PLAYING"):
        move_dir = (1 if (KEY_D in pressed or KEY_RIGHT in pressed) else 0) - (
            1 if (KEY_A in pressed or KEY_LEFT in pressed) else 0
        )
        paddle_x = max(16.0, min(WIN_W - PADDLE_W - 16.0, paddle_x + move_dir * 690.0 * dt))
        FRectMove(PADDLE_ID, paddle_x, PADDLE_Y)

        if state == "READY":
            ball_x = paddle_x + (PADDLE_W - BALL_SIZE) * 0.5
            ball_y = PADDLE_Y - BALL_SIZE - 4.0
            FRectMove(BALL_ID, ball_x, ball_y)

    if state == "PLAYING":
        ball_x += ball_vx * dt
        ball_y += ball_vy * dt

        # Rimbalzo pareti laterali e soffitto sotto HUD
        if ball_x <= 0.0:
            ball_x = 0.0
            ball_vx = abs(ball_vx)
        elif ball_x + BALL_SIZE >= WIN_W:
            ball_x = WIN_W - BALL_SIZE
            ball_vx = -abs(ball_vx)
        if ball_y <= 56.0:
            ball_y = 56.0
            ball_vy = abs(ball_vy)

        # Rimbalzo angolato sulla racchetta
        if (
            ball_vy > 0.0
            and ball_x + BALL_SIZE > paddle_x
            and ball_x < paddle_x + PADDLE_W
            and ball_y + BALL_SIZE >= PADDLE_Y
            and ball_y <= PADDLE_Y + PADDLE_H
        ):
            offset = ((ball_x + BALL_SIZE * 0.5) - (paddle_x + PADDLE_W * 0.5)) / (PADDLE_W * 0.5)
            offset = max(-0.92, min(0.92, offset))
            ang = offset * 1.12
            spd = min(740.0, math.hypot(ball_vx, ball_vy) + 12.0)
            ball_vx = math.sin(ang) * spd
            ball_vy = -abs(math.cos(ang) * spd)
            ball_y = PADDLE_Y - BALL_SIZE - 1.0
            combo = 1
            FTextContent(COMBO_TXT, "Combo: x1")

        # Collisione con i mattoni
        for b in bricks:
            if not b["alive"]:
                continue
            if (
                ball_x + BALL_SIZE > b["x"]
                and ball_x < b["x"] + BRICK_W
                and ball_y + BALL_SIZE > b["y"]
                and ball_y < b["y"] + BRICK_H
            ):
                b["alive"] = False
                alive_bricks -= 1
                FRectHide(b["id"])
                FTextCounterAdd(SCORE_TXT, b["pts"] * combo)
                combo = min(8, combo + 1)
                FTextContent(COMBO_TXT, f"Combo: x{combo}")
                ball_vy = -ball_vy
                hitstop = 0.024
                FDx12CameraShake(dx, 6.0, 0.14, 28.0)
                emetti_scintille(b["x"] + BRICK_W * 0.5, b["y"] + BRICK_H * 0.5, b["color"])
                if alive_bricks == 0:
                    state = "WIN"
                    mostra_banner("VITTORIA! Tutti i mattoni distrutti · Premi R")
                break

        # Palla persa sul fondo
        if ball_y > WIN_H + 10.0:
            lives -= 1
            FTextContent(LIVES_TXT, f"Vite: {lives}")
            FDx12CameraShake(dx, 12.0, 0.25, 22.0)
            if lives <= 0:
                state = "GAME_OVER"
                mostra_banner("GAME OVER · Premi R per ricominciare")
            else:
                prepara_lancio()

        FRectMove(BALL_ID, ball_x, ball_y)

    FDx12Draw(dx)

FDx12Free(dx)`,
  },
  {
    id: 'plus-orbit-survivor',
    title: 'Orbit Survivor',
    subtitle: 'Arena top-down con scudi orbitanti C, scia energetica e mira col mouse',
    genre: 'Arena Survivor 2D',
    difficulty: 'Intermedio+',
    estimatedTime: '7–8 min',
    fileName: 'plus_orbit_survivor.py',
    summary:
      'Sopravvivi a ondate crescenti di droni in un’arena luminosa: 3 scudi dorati ruotano attorno alla tua nave direttamente nel motore C con FWorldOrbit, una scia di energia ti insegue con FWorldChainCreate, e spari verso il cursore convertendo le coordinate con FDx12ScreenToWorld.',
    whatYouLearn: [
      'Scudi difensivi orbitanti calcolati in C con FWorldOrbit (zero trigonometria in Python)',
      'Scia morbida multi-segmento con FWorldChainCreate',
      'Mira precisa del mouse nello spazio mondo con FNewMouseMoveEvent + FDx12ScreenToWorld',
      'Doppio Object Pool zero-GC per 24 proiettili e 12 droni nemici',
    ],
    steps: [
      {
        title: '1. Orbite difensive native con FWorldOrbit',
        summary:
          'Colleghiamo 3 scudi dorati intorno al giocatore passando fasi distanziate di 2π/3 (0, 2.09, 4.19 rad). Il motore C aggiorna le loro posizioni ogni frame e FRectBounds ci restituisce le coordinate esatte per distruggere i droni.',
        tip: 'Puoi variare la velocità orbitale o il raggio in tempo reale richiamando FWorldOrbit sullo stesso ID senza fermarlo prima.',
      },
      {
        title: '2. Scia energetica con FWorldChainCreate',
        summary:
          'Creiamo 5 nodi decrescenti collegati alla nave con FWorldChainCreate: mentre ti muovi con WASD, la scia curva in modo organico e naturale.',
        tip: 'Imposta Z leggermente inferiore alla nave (Z = 15 vs Z = 20) così la testa della nave resta sempre pulita in primo piano.',
      },
      {
        title: '3. Mira 360° con FDx12ScreenToWorld',
        summary:
          'FNewMouseMoveEvent ci fornisce la posizione del cursore in pixel schermo; FDx12ScreenToWorld la converte in coordinate mondo (controllando sempre che non sia None) così i proiettili volano esattamente dove punti.',
        tip: 'Con un pool circolare di 24 proiettili puoi sparare a raffica (auto-fire ogni 0.16 s) senza creare mai nuovi oggetti.',
      },
      {
        title: '4. Ondate progressive & i-frame dopo un colpo',
        summary:
          'I droni compaiono dai 4 bordi dell’arena accelerando man mano che il punteggio sale. Quando subisci un danno, hai 1 secondo di invulnerabilità con lampeggio e Camera Shake.',
        tip: 'Usare un timer di invulnerabilità impedisce morti istantanee ingiuste quando due droni arrivano insieme.',
      },
    ],
    relatedApis: [
      'FWorldOrbit',
      'FWorldChainCreate',
      'FDx12ScreenToWorld',
      'FNewMouseMoveEvent',
      'FRectBounds',
      'FDx12CameraShake',
      'FDx12SetBloom',
    ],
    completeCode: `"""
GIOCO BONUS PLUS 2 — Orbit Survivor (Arena con Orbite C, Scia & Mira Mouse)
Comandi: WASD per muoverti · Mouse per mirare (fuoco automatico) · R per ricominciare · ESC per uscire.
"""
import math
import random
import time
from PyBitEngine import (
    FWindow, FWindowClose, FDx12Init, FDx12Alive, FDx12PollEvents, FDx12Draw, FDx12Free,
    FDx12SetToneMapping, FDx12SetBloom, FDx12SetVignette, FDx12CameraShake, FDx12ScreenToWorld,
    FRect, FRectRounded, FRectMove, FRectColor, FRectBounds, FRectZ, FRectShow, FRectHide,
    FText, FTextZ, FTextBounds, FTextMove, FTextContent, FTextCounter, FTextCounterAdd, FTextShow, FTextHide,
    FWorldOrbit, FWorldChainCreate,
    FNewKeyEvent, FNewMouseMoveEvent, FNewWindowEvent,
    PBE_FIXED, PBE_TONEMAP_ACES, PBE_WORLD_RECT, EVENT_PRESS, EVENT_RELEASE, WINDOW_INACTIVE,
    KEY_W, KEY_A, KEY_S, KEY_D, KEY_R, KEY_ESCAPE,
)

WIN_W, WIN_H = 1280, 720
win = FWindow(None, "PyBitEngine — Orbit Survivor", 80, 60, WIN_W, WIN_H, PBE_FIXED)
dx = FDx12Init(win, 0.03, 0.05, 0.11, 1.0)

FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.05)
FDx12SetBloom(dx, 1, threshold=0.70, intensity=0.70, radius=1.30, soft_knee=0.45)
FDx12SetVignette(dx, 1, intensity=0.52, radius=0.58, softness=0.60)

# Fasce ID
PLAYER_ID = 10
TAIL_IDS = [20, 21, 22, 23, 24]
ORBIT_IDS = [30, 31, 32]
BULLET_FIRST_ID, BULLET_COUNT = 100, 24
ENEMY_FIRST_ID, ENEMY_COUNT = 200, 12
HUD_BAR_ID, BANNER_BG = 900, 905
SCORE_TXT, HP_TXT, BANNER_TXT = 910, 911, 912

PLAYER_SIZE = 34.0
ORBIT_SIZE = 18.0
BULLET_SIZE = 10.0
ENEMY_SIZE = 28.0

# 1. Nave giocatore + scia (FWorldChainCreate) + 3 scudi orbitanti (FWorldOrbit)
px, py = WIN_W * 0.5 - PLAYER_SIZE * 0.5, WIN_H * 0.5 - PLAYER_SIZE * 0.5
FRectRounded(PLAYER_ID, px, py, PLAYER_SIZE, PLAYER_SIZE, 9.0, 0.18, 0.88, 1.00, 1.0)
FRectZ(PLAYER_ID, 20)

for i, tid in enumerate(TAIL_IDS):
    sz = max(10.0, 24.0 - i * 3.0)
    alpha = max(0.25, 0.72 - i * 0.11)
    FRectRounded(tid, px, py, sz, sz, sz * 0.5, 0.22, 0.72, 1.00, alpha)
    FRectZ(tid, 15)
FWorldChainCreate(1, PBE_WORLD_RECT, PLAYER_ID, TAIL_IDS, 18.0)

for i, oid in enumerate(ORBIT_IDS):
    FRectRounded(oid, px, py, ORBIT_SIZE, ORBIT_SIZE, 9.0, 1.00, 0.82, 0.22, 1.0)
    FRectZ(oid, 22)
    FWorldOrbit(PBE_WORLD_RECT, oid, PBE_WORLD_RECT, PLAYER_ID, 86.0, 3.1, i * (math.tau / 3.0))

# 2. Pool proiettili e pool nemici
bullets = []
for i in range(BULLET_COUNT):
    bid = BULLET_FIRST_ID + i
    FRectRounded(bid, -100.0, -100.0, BULLET_SIZE, BULLET_SIZE, 5.0, 0.55, 0.96, 1.00, 1.0)
    FRectZ(bid, 18)
    FRectHide(bid)
    bullets.append({"id": bid, "x": 0.0, "y": 0.0, "vx": 0.0, "vy": 0.0, "active": False})
bullet_cursor = 0

enemies = []
for i in range(ENEMY_COUNT):
    eid = ENEMY_FIRST_ID + i
    FRectRounded(eid, -200.0, -200.0, ENEMY_SIZE, ENEMY_SIZE, 6.0, 1.00, 0.30, 0.38, 1.0)
    FRectZ(eid, 19)
    FRectHide(eid)
    enemies.append({"id": eid, "x": -200.0, "y": -200.0, "hp": 2, "active": False})

# 3. HUD & Banner
FRect(HUD_BAR_ID, 0, 0, WIN_W, 52, 0.03, 0.05, 0.10, 0.86)
FRectZ(HUD_BAR_ID, 900)
FText(SCORE_TXT, 24, 12, "Droni: 0", "Segoe UI", 24, 1.0, 1.0, 1.0)
FTextZ(SCORE_TXT, 920)
FTextCounter(SCORE_TXT, "Droni: {}", value=0)
FText(HP_TXT, WIN_W - 180, 12, "Scafo: 5", "Segoe UI", 24, 0.35, 0.96, 0.72)
FTextZ(HP_TXT, 920)

FRectRounded(BANNER_BG, 300, 290, 680, 130, 14.0, 0.04, 0.06, 0.13, 0.92)
FRectZ(BANNER_BG, 950)
FText(BANNER_TXT, 0, 336, "", "Segoe UI", 30, 1.0, 0.42, 0.48)
FTextZ(BANNER_TXT, 960)
FRectHide(BANNER_BG)
FTextHide(BANNER_TXT)

# 4. Stato, input tastiera e mira mouse
pressed = set()
mouse_x, mouse_y = WIN_W * 0.5 + 120.0, WIN_H * 0.5
hp = 5
kills = 0
invuln = 0.0
fire_cd = 0.0
spawn_cd = 0.7
game_over = False

def mostra_gameover(msg):
    FTextContent(BANNER_TXT, msg)
    FTextMove(BANNER_TXT, 0.0, 336.0)
    rc, bx, _, tw, _ = FTextBounds(BANNER_TXT)
    if rc == 0:
        FTextMove(BANNER_TXT, (WIN_W - tw) * 0.5 - bx, 336.0)
    FRectShow(BANNER_BG)
    FTextShow(BANNER_TXT)

def on_mouse_move(sx, sy):
    global mouse_x, mouse_y
    pos = FDx12ScreenToWorld(dx, sx, sy)
    if pos is not None:
        mouse_x, mouse_y = pos

def spara():
    global bullet_cursor
    cx = px + PLAYER_SIZE * 0.5
    cy = py + PLAYER_SIZE * 0.5
    dx_v = mouse_x - cx
    dy_v = mouse_y - cy
    dist = math.hypot(dx_v, dy_v)
    if dist < 1.0:
        dx_v, dy_v, dist = 1.0, 0.0, 1.0
    b = bullets[bullet_cursor]
    bullet_cursor = (bullet_cursor + 1) % BULLET_COUNT
    b["x"] = cx - BULLET_SIZE * 0.5
    b["y"] = cy - BULLET_SIZE * 0.5
    b["vx"] = (dx_v / dist) * 760.0
    b["vy"] = (dy_v / dist) * 760.0
    b["active"] = True
    FRectMove(b["id"], b["x"], b["y"])
    FRectShow(b["id"])

def spawn_nemico():
    for e in enemies:
        if not e["active"]:
            side = random.randint(0, 3)
            if side == 0:
                ex, ey = random.uniform(20.0, WIN_W - 40.0), 60.0
            elif side == 1:
                ex, ey = random.uniform(20.0, WIN_W - 40.0), WIN_H - 32.0
            elif side == 2:
                ex, ey = 12.0, random.uniform(70.0, WIN_H - 40.0)
            else:
                ex, ey = WIN_W - 40.0, random.uniform(70.0, WIN_H - 40.0)
            e["x"], e["y"] = ex, ey
            e["hp"] = 2
            e["active"] = True
            FRectColor(e["id"], 1.00, 0.30, 0.38, 1.0)
            FRectMove(e["id"], ex, ey)
            FRectShow(e["id"])
            return

def reset_partita():
    global px, py, hp, kills, invuln, fire_cd, spawn_cd, game_over
    pressed.clear()
    px, py = WIN_W * 0.5 - PLAYER_SIZE * 0.5, WIN_H * 0.5 - PLAYER_SIZE * 0.5
    hp, kills, invuln, fire_cd, spawn_cd = 5, 0, 0.0, 0.0, 0.6
    game_over = False
    FRectMove(PLAYER_ID, px, py)
    FRectColor(PLAYER_ID, 0.18, 0.88, 1.00, 1.0)
    for b in bullets:
        b["active"] = False
        FRectHide(b["id"])
    for e in enemies:
        e["active"] = False
        FRectHide(e["id"])
    FTextCounter(SCORE_TXT, "Droni: {}", value=0)
    FTextContent(HP_TXT, "Scafo: 5")
    FRectHide(BANNER_BG)
    FTextHide(BANNER_TXT)

for k in (KEY_W, KEY_A, KEY_S, KEY_D):
    FNewKeyEvent(EVENT_PRESS, k, win, lambda key=k: pressed.add(key))
    FNewKeyEvent(EVENT_RELEASE, k, win, lambda key=k: pressed.discard(key))

FNewMouseMoveEvent(on_mouse_move, win)
FNewKeyEvent(EVENT_PRESS, KEY_R, win, reset_partita)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))
FNewWindowEvent(WINDOW_INACTIVE, win, lambda: pressed.clear())

def aabb_hit(ax, ay, aw, ah, bx, by, bw, bh):
    return ax < bx + bw and ax + aw > bx and ay < by + bh and ay + ah > by

# 5. Game loop
last_t = time.perf_counter()
while FDx12Alive():
    if not FDx12PollEvents(dx):
        break
    now = time.perf_counter()
    dt = min(now - last_t, 0.05)
    last_t = now

    if not game_over:
        mx = (1 if KEY_D in pressed else 0) - (1 if KEY_A in pressed else 0)
        my = (1 if KEY_S in pressed else 0) - (1 if KEY_W in pressed else 0)
        if mx != 0 or my != 0:
            ln = math.hypot(mx, my)
            px = max(16.0, min(WIN_W - PLAYER_SIZE - 16.0, px + (mx / ln) * 350.0 * dt))
            py = max(62.0, min(WIN_H - PLAYER_SIZE - 16.0, py + (my / ln) * 350.0 * dt))
            FRectMove(PLAYER_ID, px, py)

        # Lampeggio invulnerabilità
        if invuln > 0.0:
            invuln = max(0.0, invuln - dt)
            blink = int(invuln * 18.0) % 2 == 0
            FRectColor(PLAYER_ID, 1.0 if blink else 0.18, 0.95 if blink else 0.88, 1.0, 1.0)

        # Fuoco automatico verso il cursore
        fire_cd -= dt
        if fire_cd <= 0.0:
            fire_cd = 0.17
            spara()

        # Ondate nemiche sempre più rapide
        spawn_cd -= dt
        if spawn_cd <= 0.0:
            spawn_cd = max(0.32, 0.95 - kills * 0.012)
            spawn_nemico()

        # Leggi le posizioni correnti dei 3 scudi orbitanti calcolati in C
        orbit_boxes = []
        for oid in ORBIT_IDS:
            rc, ox, oy, ow, oh = FRectBounds(oid)
            if rc == 0:
                orbit_boxes.append((ox, oy, ow, oh))

        # Muovi proiettili
        for b in bullets:
            if not b["active"]:
                continue
            b["x"] += b["vx"] * dt
            b["y"] += b["vy"] * dt
            if b["x"] < -20.0 or b["x"] > WIN_W + 20.0 or b["y"] < 46.0 or b["y"] > WIN_H + 20.0:
                b["active"] = False
                FRectHide(b["id"])
            else:
                FRectMove(b["id"], b["x"], b["y"])

        # Muovi droni e controlla impatti (proiettili, scudi orbitanti, nave)
        enemy_speed = min(260.0, 125.0 + kills * 2.5)
        for e in enemies:
            if not e["active"]:
                continue
            dx_e = (px + PLAYER_SIZE * 0.5) - (e["x"] + ENEMY_SIZE * 0.5)
            dy_e = (py + PLAYER_SIZE * 0.5) - (e["y"] + ENEMY_SIZE * 0.5)
            dist = max(1.0, math.hypot(dx_e, dy_e))
            e["x"] += (dx_e / dist) * enemy_speed * dt
            e["y"] += (dy_e / dist) * enemy_speed * dt
            FRectMove(e["id"], e["x"], e["y"])

            # Impatto con gli scudi orbitanti dorati
            destroyed = False
            for ox, oy, ow, oh in orbit_boxes:
                if aabb_hit(ox, oy, ow, oh, e["x"], e["y"], ENEMY_SIZE, ENEMY_SIZE):
                    destroyed = True
                    break

            # Impatto con i proiettili laser
            if not destroyed:
                for b in bullets:
                    if b["active"] and aabb_hit(b["x"], b["y"], BULLET_SIZE, BULLET_SIZE, e["x"], e["y"], ENEMY_SIZE, ENEMY_SIZE):
                        b["active"] = False
                        FRectHide(b["id"])
                        e["hp"] -= 1
                        if e["hp"] <= 0:
                            destroyed = True
                        else:
                            FRectColor(e["id"], 1.0, 0.85, 0.70, 1.0)
                        break

            if destroyed:
                e["active"] = False
                FRectHide(e["id"])
                kills += 1
                FTextCounterAdd(SCORE_TXT, 1)
                FDx12CameraShake(dx, 5.0, 0.12, 26.0)
                continue

            # Impatto sulla nave giocatore
            if invuln <= 0.0 and aabb_hit(px, py, PLAYER_SIZE, PLAYER_SIZE, e["x"], e["y"], ENEMY_SIZE, ENEMY_SIZE):
                e["active"] = False
                FRectHide(e["id"])
                hp -= 1
                invuln = 1.0
                FTextContent(HP_TXT, f"Scafo: {hp}")
                FDx12CameraShake(dx, 14.0, 0.28, 24.0)
                if hp <= 0:
                    game_over = True
                    mostra_gameover("SCAFO DISTRUTTO · Premi R per riprovare")

    FDx12Draw(dx)

FDx12Free(dx)`,
  },
  {
    id: 'plus-torch-platformer',
    title: 'Salto nella Torcia',
    subtitle: 'Platformer 2D con gravità, Coyote Time, Jump Buffer, luci e ombre reali',
    genre: 'Platformer 2D Atmosferico',
    difficulty: 'Avanzato',
    estimatedTime: '8–10 min',
    fileName: 'plus_torch_platformer.py',
    summary:
      'Un vero platformer 2D reattivo con due segreti da studio indie — Coyote Time e Jump Buffering — uniti all’illuminazione dinamica 2D di PyBitEngine: torcia calda attaccata al personaggio, ombre proiettate dalle piattaforme, cristalli auto-illuminati e parallasse in caverna.',
    whatYouLearn: [
      'Fisica platformer fluida: gravità, atterraggio pulito e salto a taglio variabile',
      'Coyote Time (0.11 s) e Jump Buffering (0.12 s) per salti mai frustranti',
      'Torcia 2D dinamica con FDx12PointLightAttach + ombre reali con FDx12ShadowBlocker',
      'Cristalli brillanti (PBE_MATERIAL_UNLIT) + sfondo caverna in parallasse con FDx12CameraParallax',
    ],
    steps: [
      {
        title: '1. Atmosfera Caverna: Luci, Ombre & Parallasse',
        summary:
          'Attiviamo FDx12SetLighting con ambiente blu-notte (0.24), aggiungiamo una luce calda attaccata all’eroe con FDx12PointLightAttach e trasformiamo ogni piattaforma in un ostacolo d’ombra con FDx12ShadowBlocker.',
        tip: 'I cristalli e i testi HUD usano PBE_MATERIAL_UNLIT e PBE_SPACE_HUD: così brillano sempre con il Bloom senza finire al buio.',
      },
      {
        title: '2. Coyote Time: 110 ms di grazia sul bordo',
        summary:
          'Quando lasci una piattaforma correndo, il timer coyote_timer resta > 0 per 0.11 secondi: se premi Salto un istante dopo aver lasciato il bordo, il salto parte lo stesso!',
        tip: 'È il trucco numero 1 di Celeste e Hollow Knight: il giocatore sente controlli “telepatici” anziché rigidi.',
      },
      {
        title: '3. Jump Buffering: pre-prenota il salto prima di toccare terra',
        summary:
          'Se premi SPAZIO 0.12 s prima di atterrare, jump_buffer memorizza l’intenzione e fa scattare il salto nel frame esatto in cui tocchi la piattaforma.',
        tip: 'Rilasciando SPAZIO a metà salita moltiplichiamo vy *= 0.48: ottieni sia salti corti di precisione sia salti alti tenendo premuto.',
      },
      {
        title: '4. Piattaforma mobile + Camera morbida con limiti',
        summary:
          'Una piattaforma centrale oscilla in orizzontale trasportando il personaggio, mentre FDx12CameraFollow e FDx12CameraBounds inquadrano la caverna in modo fluido.',
        tip: 'Quando la piattaforma si sposta, aggiungi il suo delta dx_plat alla posizione del giocatore se ci è sopra: non scivolerà mai via.',
      },
    ],
    relatedApis: [
      'FDx12SetLighting',
      'FDx12PointLight',
      'FDx12PointLightAttach',
      'FDx12SetShadows',
      'FDx12ShadowBlocker',
      'FRectMaterial',
      'FDx12CameraFollow',
      'FDx12CameraParallax',
    ],
    completeCode: `"""
GIOCO BONUS PLUS 3 — Salto nella Torcia (Platformer 2D + Coyote Time + Luci & Ombre)
Comandi: A/D o Frecce per correre · SPAZIO o W per saltare (salto variabile!) · R per ricominciare · ESC per uscire.
"""
import math
import time
from PyBitEngine import (
    FWindow, FWindowClose, FDx12Init, FDx12Alive, FDx12PollEvents, FDx12Draw, FDx12Free,
    FDx12SetLighting, FDx12PointLight, FDx12PointLightAttach, FDx12SetShadows, FDx12ShadowBlocker,
    FDx12SetToneMapping, FDx12SetBloom, FDx12SetVignette, FDx12CameraFollow, FDx12CameraBounds,
    FDx12CameraParallax, FDx12CameraShake,
    FRect, FRectRounded, FRectMove, FRectMaterial, FRectSpace, FRectZ, FRectShow, FRectHide,
    FText, FTextZ, FTextSpace, FTextBounds, FTextMove, FTextContent, FTextCounter, FTextCounterAdd, FTextShow, FTextHide,
    FNewKeyEvent, FNewWindowEvent,
    PBE_FIXED, PBE_TONEMAP_ACES, PBE_WORLD_RECT, PBE_SPACE_HUD, PBE_MATERIAL_UNLIT,
    EVENT_PRESS, EVENT_RELEASE, WINDOW_INACTIVE,
    KEY_W, KEY_A, KEY_D, KEY_LEFT, KEY_RIGHT, KEY_SPACE, KEY_R, KEY_ESCAPE,
)

WIN_W, WIN_H = 1280, 720
WORLD_W, WORLD_H = 2200.0, 900.0

win = FWindow(None, "PyBitEngine — Salto nella Torcia", 80, 60, WIN_W, WIN_H, PBE_FIXED)
dx = FDx12Init(win, 0.03, 0.04, 0.08, 1.0)

# 1. Pipeline luce 2D, ombre morbide, Bloom e Vignette
FDx12SetLighting(dx, 1, r=0.55, g=0.68, b=0.92, ambient=0.26)
FDx12SetShadows(dx, 1, softness=10.0)
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.05)
FDx12SetBloom(dx, 1, threshold=0.78, intensity=0.65, radius=1.2, soft_knee=0.5)
FDx12SetVignette(dx, 1, intensity=0.55, radius=0.58, softness=0.62)

# Sfondo roccioso in parallasse (Z -90..-60 si muove al 35% della camera)
FDx12CameraParallax(dx, -90, -60, 0.35, 0.25)
for idx, (rx, ry, rw, rh) in enumerate([
    (120, 160, 180, 560), (480, 90, 220, 630), (920, 140, 190, 580),
    (1340, 80, 240, 640), (1780, 150, 210, 570),
]):
    FRect(10 + idx, rx, ry, rw, rh, 0.08, 0.11, 0.18, 1.0)
    FRectZ(10 + idx, -75)

# 2. Personaggio + Torcia dinamica agganciata in C
PLAYER_ID = 50
PW, PH = 34.0, 46.0
px, py = 120.0, 540.0
vx, vy = 0.0, 0.0

FRectRounded(PLAYER_ID, px, py, PW, PH, 8.0, 0.28, 0.88, 1.00, 1.0)
FRectMaterial(PLAYER_ID, PBE_MATERIAL_UNLIT)
FRectZ(PLAYER_ID, 20)

# Luce calda della torcia che segue il giocatore automaticamente
FDx12PointLight(dx, 1, px, py, radius=390.0, falloff=1.7, r=1.00, g=0.72, b=0.34, intensity=2.1)
FDx12PointLightAttach(dx, 1, PBE_WORLD_RECT, PLAYER_ID, offset_x=17.0, offset_y=12.0)

# Camera morbida con limiti sul mondo
FDx12CameraFollow(dx, PBE_WORLD_RECT, PLAYER_ID, smooth=7.5, offset_x=0.0, offset_y=-40.0)
FDx12CameraBounds(dx, 1, 0.0, 0.0, WORLD_W, WORLD_H)

# 3. Piattaforme solide + Shadow Blocker (l'ultima è mobile!)
PLATFORMS = [
    {"id": 100, "x": 40.0,   "y": 640.0, "w": 380.0, "h": 44.0, "moving": False},
    {"id": 101, "x": 500.0,  "y": 560.0, "w": 220.0, "h": 34.0, "moving": False},
    {"id": 102, "x": 810.0,  "y": 480.0, "w": 190.0, "h": 30.0, "moving": True, "base_x": 810.0, "amp": 110.0},
    {"id": 103, "x": 1180.0, "y": 420.0, "w": 230.0, "h": 34.0, "moving": False},
    {"id": 104, "x": 1500.0, "y": 520.0, "w": 220.0, "h": 34.0, "moving": False},
    {"id": 105, "x": 1800.0, "y": 410.0, "w": 300.0, "h": 40.0, "moving": False},
]

for p in PLATFORMS:
    FRectRounded(p["id"], p["x"], p["y"], p["w"], p["h"], 6.0, 0.24, 0.29, 0.40, 1.0)
    FRectZ(p["id"], 10)
    if not p["moving"]:
        FDx12ShadowBlocker(dx, p["id"], p["x"], p["y"], p["w"], p["h"])

# 4. Cristalli smeraldo luminosi (PBE_MATERIAL_UNLIT + luce verde dedicata)
CRYSTALS = [
    {"id": 200, "x": 595.0,  "y": 508.0, "taken": False},
    {"id": 201, "x": 910.0,  "y": 426.0, "taken": False},
    {"id": 202, "x": 1280.0, "y": 366.0, "taken": False},
    {"id": 203, "x": 1595.0, "y": 466.0, "taken": False},
    {"id": 204, "x": 1930.0, "y": 354.0, "taken": False},
]
for i, c in enumerate(CRYSTALS):
    FRectRounded(c["id"], c["x"], c["y"], 22.0, 30.0, 7.0, 0.24, 1.00, 0.62, 1.0)
    FRectMaterial(c["id"], PBE_MATERIAL_UNLIT)
    FRectZ(c["id"], 18)
    FDx12PointLight(dx, 10 + i, c["x"] + 11.0, c["y"] + 15.0, radius=150.0, falloff=2.0, r=0.20, g=0.95, b=0.58, intensity=1.15)

# 5. HUD fisso sullo schermo (PBE_SPACE_HUD)
HUD_BG, BANNER_BG = 900, 905
SCORE_TXT, HINT_TXT, BANNER_TXT = 910, 911, 912

FRect(HUD_BG, 0, 0, WIN_W, 52, 0.03, 0.05, 0.10, 0.84)
FRectSpace(HUD_BG, PBE_SPACE_HUD)
FRectMaterial(HUD_BG, PBE_MATERIAL_UNLIT)
FRectZ(HUD_BG, 900)

FText(SCORE_TXT, 24, 12, "Cristalli: 0 / 5", "Segoe UI", 24, 0.40, 1.00, 0.72)
FTextSpace(SCORE_TXT, PBE_SPACE_HUD)
FTextZ(SCORE_TXT, 920)
FTextCounter(SCORE_TXT, "Cristalli: {} / 5", value=0)

FText(HINT_TXT, 300, 17, "A/D: Corri · SPAZIO: Salto variabile (Coyote + Buffer) · R: Reset", "Segoe UI", 16, 0.78, 0.85, 0.95)
FTextSpace(HINT_TXT, PBE_SPACE_HUD)
FTextZ(HINT_TXT, 920)

FRectRounded(BANNER_BG, 300, 290, 680, 125, 14.0, 0.04, 0.06, 0.13, 0.92)
FRectSpace(BANNER_BG, PBE_SPACE_HUD)
FRectMaterial(BANNER_BG, PBE_MATERIAL_UNLIT)
FRectZ(BANNER_BG, 950)
FText(BANNER_TXT, 0, 334, "", "Segoe UI", 30, 0.40, 1.00, 0.72)
FTextSpace(BANNER_TXT, PBE_SPACE_HUD)
FTextZ(BANNER_TXT, 960)
FRectHide(BANNER_BG)
FTextHide(BANNER_TXT)

# 6. Fisica platformer: gravità, Coyote Time (0.11s) e Jump Buffering (0.12s)
GRAVITY = 1580.0
JUMP_VEL = -650.0
MOVE_SPEED = 360.0
COYOTE_MAX = 0.11
BUFFER_MAX = 0.12

pressed = set()
on_ground = False
coyote_timer = 0.0
jump_buffer = 0.0
collected = 0
won = False
elapsed = 0.0

def mostra_banner(msg):
    FTextContent(BANNER_TXT, msg)
    FTextMove(BANNER_TXT, 0.0, 334.0)
    rc, bx, _, tw, _ = FTextBounds(BANNER_TXT)
    if rc == 0:
        FTextMove(BANNER_TXT, (WIN_W - tw) * 0.5 - bx, 334.0)
    FRectShow(BANNER_BG)
    FTextShow(BANNER_TXT)

def on_jump_press():
    global jump_buffer
    jump_buffer = BUFFER_MAX

def on_jump_release():
    global vy
    # Salto variabile: se rilasci presto mentre sali, smorza la spinta verticale
    if vy < -180.0:
        vy *= 0.48

def reset_livello():
    global px, py, vx, vy, on_ground, coyote_timer, jump_buffer, collected, won
    pressed.clear()
    px, py, vx, vy = 120.0, 540.0, 0.0, 0.0
    on_ground, coyote_timer, jump_buffer, collected, won = False, 0.0, 0.0, 0, False
    FRectMove(PLAYER_ID, px, py)
    for c in CRYSTALS:
        c["taken"] = False
        FRectShow(c["id"])
    FTextCounter(SCORE_TXT, "Cristalli: {} / 5", value=0)
    FRectHide(BANNER_BG)
    FTextHide(BANNER_TXT)

for k in (KEY_A, KEY_D, KEY_LEFT, KEY_RIGHT):
    FNewKeyEvent(EVENT_PRESS, k, win, lambda key=k: pressed.add(key))
    FNewKeyEvent(EVENT_RELEASE, k, win, lambda key=k: pressed.discard(key))
for jk in (KEY_SPACE, KEY_W):
    FNewKeyEvent(EVENT_PRESS, jk, win, on_jump_press)
    FNewKeyEvent(EVENT_RELEASE, jk, win, on_jump_release)

FNewKeyEvent(EVENT_PRESS, KEY_R, win, reset_livello)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))
FNewWindowEvent(WINDOW_INACTIVE, win, lambda: pressed.clear())

# 7. Game loop
last_t = time.perf_counter()
while FDx12Alive():
    if not FDx12PollEvents(dx):
        break
    now = time.perf_counter()
    dt = min(now - last_t, 0.05)
    last_t = now
    elapsed += dt

    # Aggiorna la piattaforma mobile e memorizza lo spostamento orizzontale
    moving_dx = 0.0
    for p in PLATFORMS:
        if p["moving"]:
            old_x = p["x"]
            p["x"] = p["base_x"] + math.sin(elapsed * 1.55) * p["amp"]
            moving_dx = p["x"] - old_x
            FRectMove(p["id"], p["x"], p["y"])

    if not won:
        move_dir = (1 if (KEY_D in pressed or KEY_RIGHT in pressed) else 0) - (
            1 if (KEY_A in pressed or KEY_LEFT in pressed) else 0
        )
        vx = move_dir * MOVE_SPEED
        vy = min(980.0, vy + GRAVITY * dt)

        # Aggiorna i timer Coyote Time e Jump Buffer
        coyote_timer = COYOTE_MAX if on_ground else max(0.0, coyote_timer - dt)
        jump_buffer = max(0.0, jump_buffer - dt)

        if jump_buffer > 0.0 and coyote_timer > 0.0:
            vy = JUMP_VEL
            on_ground = False
            coyote_timer = 0.0
            jump_buffer = 0.0

        prev_bottom = py + PH
        px = max(20.0, min(WORLD_W - PW - 20.0, px + vx * dt))
        py += vy * dt

        # Collisione dall'alto sulle piattaforme (atterraggio pulito)
        on_ground = False
        for p in PLATFORMS:
            if (
                vy >= 0.0
                and px + PW > p["x"] + 2.0
                and px < p["x"] + p["w"] - 2.0
                and prev_bottom <= p["y"] + 8.0
                and py + PH >= p["y"]
            ):
                py = p["y"] - PH
                vy = 0.0
                on_ground = True
                if p["moving"]:
                    px += moving_dx
                break

        # Caduta nel burrone -> respawn morbido
        if py > WORLD_H + 80.0:
            FDx12CameraShake(dx, 10.0, 0.22, 24.0)
            px, py, vx, vy = 120.0, 540.0, 0.0, 0.0

        FRectMove(PLAYER_ID, px, py)

        # Raccolta cristalli
        for c in CRYSTALS:
            if not c["taken"] and px < c["x"] + 22.0 and px + PW > c["x"] and py < c["y"] + 30.0 and py + PH > c["y"]:
                c["taken"] = True
                FRectHide(c["id"])
                collected += 1
                FTextCounterAdd(SCORE_TXT, 1)
                if collected == len(CRYSTALS):
                    won = True
                    mostra_banner("CAVERNA COMPLETATA! Premi R per rigiocare")

    FDx12Draw(dx)

FDx12Free(dx)`,
  },
];

// ============================================================================
// 2. TRUCCHI GRAFICI & SVILUPPO RAPIDO (6 ricette pratiche verificate AST)
// ============================================================================

export const PLUS_GRAPHICS_TRICKS: PlusGraphicsTrick[] = [
  {
    id: 'trick-juice-triad',
    category: 'game-feel',
    categoryLabel: 'Game Feel',
    title: 'Impatto visivo da studio indie in 15 righe (Hit-Stop + Shake + Flash)',
    tagline: 'Trasforma una collisione piatta in un colpo che “si sente” fisicamente.',
    impact: '+100% soddisfazione nei colpi',
    whyItWorks:
      'Il cervello percepisce peso ed energia quando un impatto interrompe il moto per 25–40 ms (hit-stop), illumina il bersaglio di bianco puro per 1–2 frame (hit-flash) e scuote la camera con decadimento rapido. In PyBitEngine servono pochissime righe e zero shader.',
    checklist: [
      'Hit-stop breve: 0.025 s per colpi piccoli, 0.055 s per colpi critici (mai > 0.08 s).',
      'Hit-flash: porta il bersaglio a bianco (1.0, 1.0, 1.0) per 0.07 s e poi ripristina il colore.',
      'FDx12CameraShake: ampiezza bassa (5–12 px) ma frequenza alta (24–30 Hz) per un feedback secco.',
    ],
    codeTitle: 'Mini-modulo Juice riutilizzabile in qualsiasi gioco',
    code: `from PyBitEngine import FDx12CameraShake, FRectColor

hitstop_timer = 0.0
flash_timers = {}  # {rect_id: (tempo_rimasto, colore_originale)}

def registra_impatto(dx, rect_id, base_color, forte=False):
    global hitstop_timer
    hitstop_timer = 0.048 if forte else 0.024
    flash_timers[rect_id] = (0.075, base_color)
    FRectColor(rect_id, 1.0, 1.0, 1.0, 1.0)
    FDx12CameraShake(dx, 12.0 if forte else 5.5, 0.20 if forte else 0.12, 28.0)

def aggiorna_juice(dt):
    global hitstop_timer
    # Aggiorna i flash colore attivi
    for rid in list(flash_timers):
        rem, col = flash_timers[rid]
        rem -= dt
        if rem <= 0.0:
            FRectColor(rid, col[0], col[1], col[2], col[3])
            del flash_timers[rid]
        else:
            flash_timers[rid] = (rem, col)
    # Ritorna True se questo frame è congelato (salta la fisica, continua a disegnare!)
    if hitstop_timer > 0.0:
        hitstop_timer = max(0.0, hitstop_timer - dt)
        return True
    return False`,
    relatedApis: ['FDx12CameraShake', 'FRectColor'],
  },
  {
    id: 'trick-beautiful-without-artist',
    category: 'grafica',
    categoryLabel: 'Grafica & FX',
    title: 'Grafica bella senza disegnatore: Palette 3-Colori + Unlit + Bloom + Vignette',
    tagline: 'Come far sembrare rifinito un gioco fatto solo di rettangoli arrotondati.',
    impact: 'Estetica coerente in 60 secondi',
    whyItWorks:
      'I giochi 2D sembrano “grezzi” quando mischiano 10 colori saturi su sfondo nero puro (0, 0, 0). Usando uno sfondo blu-ardesia scuro, 1 colore per il giocatore, 1 per i pericoli e 1 per i premi — più ACES, Bloom selettivo e Vignette — ogni forma geometrica appare intenzionale ed elegante.',
    checklist: [
      'Mai sfondo nero assoluto (0, 0, 0): usa un blu-notte morbido come (0.04, 0.06, 0.12).',
      'Usa FRectRounded con raggio 6–12 px e un bordo sottile FRectBorder per dare definizione tattile.',
      'Con luci 2D attive, marca proiettili, cristalli e HUD con PBE_MATERIAL_UNLIT così brillano sempre.',
    ],
    codeTitle: 'Preset visivo “Neon Pulito” pronto da copiare',
    code: `from PyBitEngine import (
    FDx12SetToneMapping, FDx12SetBloom, FDx12SetVignette,
    FRectRounded, FRectBorder, FRectMaterial,
    PBE_TONEMAP_ACES, PBE_MATERIAL_UNLIT,
)

def applica_stile_neon(dx):
    # 1. ACES evita colori bruciati quando luci e bloom si sommano
    FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, exposure=1.05)
    # 2. Bloom solo sugli elementi luminosi (threshold ~0.75)
    FDx12SetBloom(dx, 1, threshold=0.75, intensity=0.62, radius=1.2, soft_knee=0.45)
    # 3. Vignette leggera: porta subito l'occhio al centro dell'azione
    FDx12SetVignette(dx, 1, intensity=0.45, radius=0.60, softness=0.58)

# Esempio di blocco stiloso senza sprite: corpo arrotondato + bordo luminoso
FRectRounded(10, 420, 280, 64, 64, 12.0, 0.16, 0.78, 1.00, 1.0)
FRectBorder(10, 2.5, (0.72, 0.95, 1.00, 1.0), filled=True)
FRectMaterial(10, PBE_MATERIAL_UNLIT)`,
    relatedApis: [
      'FDx12SetToneMapping',
      'FDx12SetBloom',
      'FDx12SetVignette',
      'FRectRounded',
      'FRectBorder',
      'FRectMaterial',
    ],
  },
  {
    id: 'trick-parallax-depth',
    category: 'grafica',
    categoryLabel: 'Grafica & FX',
    title: 'Profondità istantanea con Parallasse Multistrato in 3 righe',
    tagline: 'Dai vita a qualsiasi livello a scorrimento senza formule matematiche in Python.',
    impact: '3 piani di profondità automatici',
    whyItWorks:
      'FDx12CameraParallax sposta automaticamente intere fasce di Z-Order a velocità diverse rispetto alla Camera 2D. Lo sfondo lontano scorre lento (0.2×), le sagome intermedie a metà velocità (0.5×), mentre il gameplay resta a 1.0×.',
    checklist: [
      'Fascia Z -120..-90 (cielo/stelle/montagne): parallasse 0.20× e colori poco saturi.',
      'Fascia Z -89..-40 (colonne/alberi lontani): parallasse 0.50× e luminosità media.',
      'Fascia Z 0..100 (giocatore, nemici, piattaforme): parallasse 1.0× (default) e massimo contrasto.',
    ],
    codeTitle: 'Configurare 2 livelli di parallasse nativa sul motore C',
    code: `from PyBitEngine import FDx12CameraParallax, FRect, FRectZ

# Piano lontano (montagne/grattacieli): si muove al 20% della camera
FDx12CameraParallax(dx, -120, -90, 0.20, 0.15)
# Piano intermedio (pilastri/nuvole): si muove al 50% della camera
FDx12CameraParallax(dx, -89, -40, 0.50, 0.35)

# Oggetti nel piano lontano (Z = -100)
FRect(1, 150, 180, 240, 540, 0.07, 0.10, 0.17, 1.0)
FRectZ(1, -100)

# Oggetti nel piano intermedio (Z = -60)
FRect(2, 420, 260, 140, 460, 0.11, 0.15, 0.24, 1.0)
FRectZ(2, -60)`,
    relatedApis: ['FDx12CameraParallax', 'FDx12CameraFollow', 'FRectZ'],
  },
  {
    id: 'trick-fast-prototype-skeleton',
    category: 'velocita',
    categoryLabel: 'Velocità & UI',
    title: 'Prototipa 2× più veloce: Scheletro Stati + Pool + Reset Pulito',
    tagline: 'L’architettura minima che ti fa passare da idea a gioco giocabile in 10 minuti.',
    impact: 'Zero bug di reset e zero lag GC',
    whyItWorks:
      'Quasi tutti i blocchi dei principianti nascono dal mescolare creazione oggetti, input e game over. Separando gli ID a fasce (1–99 entità, 100–499 pool, 900+ HUD) e scrivendo subito una funzione reset_partita(), testare e iterare diventa velocissimo.',
    checklist: [
      'Crea TUTTI gli oggetti (anche i proiettili del pool) prima del loop, nascondendo quelli inattivi con FRectHide.',
      'Usa una stringa state chiara: "MENU", "PLAYING", "PAUSED", "GAME_OVER".',
      'In reset_partita() svuota sempre pressed.clear(): elimina il bug del personaggio che corre da solo dopo il restart.',
    ],
    codeTitle: 'Template “Pool Circolare” da 12 righe per proiettili o particelle',
    code: `from PyBitEngine import FRectRounded, FRectMove, FRectShow, FRectHide, FRectZ

def crea_pool_rettangoli(first_id, count, w, h, color, z=15):
    items = []
    for i in range(count):
        rid = first_id + i
        FRectRounded(rid, -200.0, -200.0, w, h, min(w, h) * 0.5, *color)
        FRectZ(rid, z)
        FRectHide(rid)
        items.append({"id": rid, "x": 0.0, "y": 0.0, "vx": 0.0, "vy": 0.0, "active": False})
    return items

def attiva_dal_pool(pool, x, y, vx, vy):
    for item in pool:
        if not item["active"]:
            item.update({"x": x, "y": y, "vx": vx, "vy": vy, "active": True})
            FRectMove(item["id"], x, y)
            FRectShow(item["id"])
            return item
    return None`,
    relatedApis: ['FRectRounded', 'FRectMove', 'FRectShow', 'FRectHide'],
  },
  {
    id: 'trick-native-ui-buttons',
    category: 'velocita',
    categoryLabel: 'Velocità & UI',
    title: 'Pulsanti & Menu professionali con Hover nativo C e centratura ottica',
    tagline: 'Nessun calcolo manuale di collisione mouse: lascia fare il hit-test al motore.',
    impact: 'Menu nitidi in 20 righe',
    whyItWorks:
      'FNewWidgetMouseEnterEvent, FNewWidgetMouseLeaveEvent e FNewWidgetMouseEvent gestiscono hover e clic direttamente sull’ID del pulsante. E sottraendo (bx, by) da FTextBounds centri l’etichetta al pixel esatto, compensando il margine interno del font.',
    checklist: [
      'Usa PBE_WIDGET_RECT (mai PBE_WORLD_RECT!) per gli eventi widget del mouse.',
      'Ricorda le arità delle callback: Enter riceve (x, y), Leave riceve 0 argomenti, Click riceve (x, y).',
      'Metti tutti i widget di menu in PBE_SPACE_HUD con Z >= 900 per isolarli dalla Camera 2D.',
    ],
    codeTitle: 'Helper crea_pulsante() con Hover, Click e testo centrato al pixel',
    code: `from PyBitEngine import (
    FRectRounded, FRectColor, FRectSpace, FRectZ,
    FText, FTextBounds, FTextMove, FTextSpace, FTextZ,
    FNewWidgetMouseEnterEvent, FNewWidgetMouseLeaveEvent, FNewWidgetMouseEvent,
    PBE_SPACE_HUD, PBE_WIDGET_RECT, MOUSE_CLICKED, MOUSE_LEFT,
)

def crea_pulsante(rect_id, text_id, x, y, w, h, label, on_click):
    base_col = (0.12, 0.24, 0.42, 1.0)
    hover_col = (0.18, 0.46, 0.78, 1.0)

    FRectRounded(rect_id, x, y, w, h, 10.0, *base_col)
    FRectSpace(rect_id, PBE_SPACE_HUD)
    FRectZ(rect_id, 910)

    FText(text_id, 0, 0, label, "Segoe UI", 22, 0.96, 0.98, 1.0)
    FTextSpace(text_id, PBE_SPACE_HUD)
    FTextZ(text_id, 920)
    rc, bx, by, tw, th = FTextBounds(text_id)
    if rc == 0:
        FTextMove(text_id, x + (w - tw) * 0.5 - bx, y + (h - th) * 0.5 - by)

    FNewWidgetMouseEnterEvent(PBE_WIDGET_RECT, rect_id, lambda mx, my: FRectColor(rect_id, *hover_col))
    FNewWidgetMouseLeaveEvent(PBE_WIDGET_RECT, rect_id, lambda: FRectColor(rect_id, *base_col))
    FNewWidgetMouseEvent(PBE_WIDGET_RECT, rect_id, MOUSE_CLICKED, MOUSE_LEFT, lambda mx, my: on_click())`,
    relatedApis: [
      'FNewWidgetMouseEnterEvent',
      'FNewWidgetMouseLeaveEvent',
      'FNewWidgetMouseEvent',
      'FTextBounds',
      'FRectSpace',
    ],
  },
  {
    id: 'trick-pixelart-vs-hd',
    category: 'grafica',
    categoryLabel: 'Grafica & FX',
    title: 'Pixel-Art nitidissima vs Stile HD Vettoriale (Zero sfocature su 4K)',
    tagline: 'Due righe decisive per evitare sprite impastati o pixel deformati.',
    impact: 'Immagine tagliente su ogni monitor',
    whyItWorks:
      'Di default la GPU usa filtro bilineare, perfetto per illustrazioni HD ma deleterio per la pixel-art (la sfoca). Attivando SPRITE_NEAREST via FSpriteFlags e scegliendo uno zoom camera intero (2.0× o 3.0×), ogni pixel resta un quadrato perfetto.',
    checklist: [
      'Per Pixel-Art: imposta FSpriteFlags(id, SPRITE_NEAREST, SPRITE_NEAREST) subito dopo FSprite.',
      'Usa zoom interi (FDx12CameraZoom(dx, 2.0) o 3.0) per evitare righe di pixel di larghezza irregolare.',
      'Per Stile HD moderno: usa FRectRounded + FText (rendering nitido SDF) + sprite ad alta risoluzione senza SPRITE_NEAREST.',
    ],
    codeTitle: 'Attivare Pixel-Art nitida e Flip orizzontale sullo stesso sprite',
    code: `from PyBitEngine import (
    FSprite, FSpriteFlags, FDx12CameraZoom,
    SPRITE_NEAREST, SPRITE_FLIP_X,
)

# Carica uno sprite 16x16 disegnato a 64x64 (scala intera 4x)
FSprite(10, 200.0, 200.0, "hero_16x16.png", 64.0, 64.0)

# Attiva il campionamento Nearest-Neighbor (zero sfocatura bilineare!)
FSpriteFlags(10, SPRITE_NEAREST, SPRITE_NEAREST)

# Quando l'eroe si gira a sinistra: aggiorna solo il bit FLIP_X senza toccare NEAREST
FSpriteFlags(10, SPRITE_FLIP_X, SPRITE_FLIP_X)

# Zoom intero della camera per mantenere pixel quadrati perfetti
FDx12CameraZoom(dx, 2.0)`,
    relatedApis: ['FSprite', 'FSpriteFlags', 'FDx12CameraZoom', 'FRectRounded'],
  },
];

// ============================================================================
// 3. GUIDE SEMPLIFICATE & ESPANSIONI (5 punti chiave spiegati con semplicità)
// ============================================================================

export const PLUS_SIMPLIFIED_GUIDES: PlusSimplifiedGuide[] = [
  {
    id: 'guide-coords-world-hud',
    diagramKind: 'coords-world-hud',
    kicker: 'Fondamenta Visive · 2 minuti',
    title: 'Coordinate Spiegate Semplici: Finestra, Mondo, Camera 2D e HUD',
    summary:
      'Molti si confondono quando muovono la Camera e spariscono punteggio o pulsanti, oppure quando i clic del mouse non colpiscono il bersaglio. Ecco il modello mentale definitivo.',
    plainAnalogy:
      'Immagina di filmare un tavolo gigante con uno smartphone: gli oggetti sul tavolo sono nello spazio WORLD (se muovi il telefono, li vedi scorrere). L’icona della batteria e il tasto REC sul vetro del telefono sono nello spazio HUD (restano sempre fermi nell’angolo, ovunque punti la telecamera).',
    rows: [
      {
        label: 'PBE_SPACE_WORLD (default)',
        meaning: 'Coordinate dentro la mappa di gioco; seguono posizione, zoom e shake della Camera 2D.',
        whenToUse: 'Giocatore, nemici, muri, alberi, proiettili, particelle, luci e ombre.',
      },
      {
        label: 'PBE_SPACE_HUD',
        meaning: 'Coordinate fisse in pixel reali della finestra (0,0 = angolo in alto a sinistra).',
        whenToUse: 'Punteggio, barra vita, minimappa, pulsanti menu, schermate Pausa e Game Over.',
      },
      {
        label: 'FDx12ScreenToWorld(dx, sx, sy)',
        meaning: 'Traduce un punto cliccato sul vetro dello schermo nella posizione reale sul tavolo di gioco.',
        whenToUse: 'Mira col mouse, clic su unità in RTS, piazzamento torri o trascinamento di oggetti nel mondo.',
      },
    ],
    commonMistake:
      'Dimenticare FTextSpace(id, PBE_SPACE_HUD) sul punteggio quando attivi FDx12CameraFollow: appena il giocatore cammina, il punteggio resta indietro fuori schermo!',
    codeTitle: 'Separare Mondo e HUD + convertire il cursore in 10 righe',
    code: `from PyBitEngine import (
    FRect, FRectSpace, FText, FTextSpace, FDx12ScreenToWorld,
    PBE_SPACE_WORLD, PBE_SPACE_HUD,
)

# 1. Oggetto nel mondo: si muove quando la Camera si sposta o fa zoom
FRect(10, 600.0, 350.0, 48.0, 48.0, 0.2, 0.8, 1.0, 1.0)
FRectSpace(10, PBE_SPACE_WORLD)

# 2. Punteggio nell'HUD: resta sempre inchiodato a (24, 16) sullo schermo
FText(900, 24.0, 16.0, "Punti: 0", "Segoe UI", 24, 1.0, 1.0, 1.0)
FTextSpace(900, PBE_SPACE_HUD)

# 3. Converti un clic del mouse (screen_x, screen_y) in coordinate mondo sicure
pos = FDx12ScreenToWorld(dx, 640.0, 360.0)
if pos is not None:
    world_x, world_y = pos`,
    relatedApis: ['FRectSpace', 'FTextSpace', 'FDx12ScreenToWorld', 'FDx12WorldToScreen', 'FDx12CameraFollow'],
  },
  {
    id: 'guide-depth-z-ysort',
    diagramKind: 'depth-z-ysort',
    kicker: 'Profondità 2D & 2.5D · 2 minuti',
    title: 'Z-Order, Y-Sort ed Estrusione 2.5D spiegati come fogli trasparenti',
    summary:
      'Capire perché un personaggio finisce dietro il pavimento o perché un muro 2.5D sembra piatto diventa facilissimo se visualizzi come DX12 impila i livelli.',
    plainAnalogy:
      'Pensa ai fogli lucidi da disegno: ogni numero Z è l’altezza del foglio nella pila (Z = -20 sta sotto tutto, Z = 900 sta sopra tutto). Quando attivi Y-Sort, invece, i personaggi sullo stesso foglio si ordinano da soli per piede più in basso — proprio come nella realtà, chi è più vicino al bordo inferiore copre chi è dietro!',
    rows: [
      {
        label: 'Z-Order (FRectZ / FTextZ)',
        meaning: 'Ordine esplicito di disegno: numeri più piccoli stanno dietro, numeri più grandi stanno davanti.',
        whenToUse: 'Sempre! Tieni fasce fisse: Sfondo (-100..-20), Gioco (0..100), HUD (900..999).',
      },
      {
        label: 'Y-Sort (FDx12SetYSort)',
        meaning: 'Ordina automaticamente gli oggetti in base alla loro coordinata Y (chi sta più in basso copre chi sta più in alto).',
        whenToUse: 'Giochi top-down/RPG/2.5D dove puoi camminare davanti e dietro alberi, pilastri o muri.',
      },
      {
        label: 'Estrusione 2.5D (FRectExtrude)',
        meaning: 'Alza un rettangolo verso l’alto creando faccia superiore, parete frontale e inclinazione laterale lean_x in pixel.',
        whenToUse: 'Muri, casse, colonne e palazzi isometrici/top-down senza modellazione 3D.',
      },
    ],
    commonMistake:
      'Usare valori frazionari come lean_x=0.35 in FRectExtrude pensando che sia un rapporto: in PyBitEngine lean_x è espresso in PIXEL REALI (es. 12.0 o -18.0)! E con Y-Sort attivo, metti sempre il pavimento a Z negativo (es. -20).',
    codeTitle: 'Pavimento sicuro + muro 2.5D estruso con Y-Sort attivo',
    code: `from PyBitEngine import FDx12SetYSort, FRect, FRectZ, FRectExtrude

# Attiva Y-Sort per il 2.5D top-down
FDx12SetYSort(dx, True)

# Il pavimento va SEMPRE su Z negativo così non copre mai il giocatore
FRect(1, 0.0, 0.0, 1280.0, 720.0, 0.09, 0.12, 0.18, 1.0)
FRectZ(1, -20)

# Pilastro 2.5D: altezza 42 px, inclinazione laterale 14 px reali
FRect(20, 540.0, 320.0, 72.0, 56.0, 0.34, 0.42, 0.56, 1.0)
FRectZ(20, 10)
FRectExtrude(20, height=42.0, lean_x=14.0, shade_front=0.62, shade_side=0.45)`,
    relatedApis: ['FRectZ', 'FTextZ', 'FDx12SetYSort', 'FRectExtrude'],
  },
  {
    id: 'guide-lanes-decision',
    diagramKind: 'lanes-decision',
    kicker: 'Performance Senza Paura · 2 minuti',
    title: 'Scegliere la Corsia Giusta: NORMAL, NORMAL·BATCH, MAX e Borrow*',
    summary:
      'Nel catalogo vedi 1.280 funzioni divise in corsie, ma NON devi impararle tutte! Ecco una regola d’oro semplicissima per sapere subito quale usare.',
    plainAnalogy:
      'Spostare 10 oggetti con NORMAL è come mandare 10 messaggi brevi. Spostarne 1.000 con NORMAL·BATCH è come spedire un unico pacco con 1.000 righe dentro. MAX e Borrow* sono il nastro trasportatore industriale direttamente nella memoria C per 50.000+ particelle.',
    rows: [
      {
        label: 'NORMAL (es. FRect, FRectMove)',
        meaning: 'Funzioni Python comodissime con controlli automatici sui tipi e zero puntatori.',
        whenToUse: 'Il 90% del tuo gioco: giocatore, nemici, HUD, menu, fino a ~200 oggetti mossi ogni frame.',
      },
      {
        label: 'NORMAL·BATCH (es. FRectBatch, FRectMoveBatch)',
        meaning: 'Accetta liste Python di ID e coordinate e le invia tutte insieme in una sola chiamata C.',
        whenToUse: 'Griglie di mattoni, mappe a tile, 200–3.000 proiettili o particelle.',
      },
      {
        label: 'MAX / Borrow* (es. RectMove, *Borrow)',
        meaning: 'Binding diretto ctypes C senza wrapper e senza copie di memoria.',
        whenToUse: 'Solo se stai facendo simulazioni estreme (5.000–100.000 oggetti) con NumPy/buffer C.',
      },
    ],
    commonMistake:
      'Partire subito con MAX o ctypes pensando che NORMAL sia lento: in PyBitEngine anche NORMAL gira su DirectX 12 nativo in C e regge facilmente giochi 2D/2.5D completi a 144+ FPS!',
    codeTitle: 'Aggiornare 100 stelle in UNA sola chiamata NORMAL·BATCH',
    code: `from PyBitEngine import FRectBatch, FRectMoveBatch

# 1. Crea 100 stelle in un unico passaggio verso il motore C
ids = [500 + i for i in range(100)]
xy = [(float((i * 73) % 1260), float((i * 41) % 700)) for i in range(100)]
wh = [(4.0, 4.0)] * 100
colors = [(0.82, 0.90, 1.0, 0.85)] * 100
FRectBatch(ids, xy, wh, colors)

# 2. Nel loop: aggiorna tutte le 100 posizioni in 1 sola chiamata
nuove_xy = [((x - 1.5) % 1280.0, y) for (x, y) in xy]
FRectMoveBatch(ids, nuove_xy)`,
    relatedApis: ['FRect', 'FRectBatch', 'FRectMoveBatch', 'FRectRoundedBatch'],
  },
  {
    id: 'guide-bitmasks-flags',
    diagramKind: 'bitmasks-switches',
    kicker: 'Trucco Python/C · 2 minuti',
    title: 'Bitmask & Flag (| e &) spiegati come interruttori della luce',
    summary:
      'Espressioni come RECT_MOVE_X | RECT_MOVE_Y o edges & RECT_EDGE_LEFT spaventano chi inizia, ma sono solo un modo furbo di accendere più opzioni in un solo numero.',
    plainAnalogy:
      'Immagina una pulsantiera con 4 interruttori: [SINISTRA] [DESTRA] [ALTO] [BASSO]. L’operatore | (“OR”) vuol dire “accendi insieme questi interruttori”. L’operatore & (“AND”) vuol dire “controlla se questo interruttore è acceso”. Fine della matematica!',
    rows: [
      {
        label: 'A | B  (“accendi insieme”)',
        meaning: 'Combina due o più flag in un unico parametro.',
        whenToUse: 'RECT_MOVE_X | RECT_MOVE_Y per muovere su entrambi gli assi, oppure SPRITE_FLIP_X | SPRITE_NEAREST.',
      },
      {
        label: 'valore & FLAG  (“è acceso?”)',
        meaning: 'Restituisce diverso da 0 (vero in Python) se quel singolo flag è attivo dentro valore.',
        whenToUse: 'Nel callback di FRectWindowCollider per sapere quali bordi hai toccato (anche due angoli insieme!).',
      },
      {
        label: 'Attenzione a == vs &',
        meaning: 'Con edges == RECT_EDGE_LEFT fallisci se tocchi l’angolo in alto a sinistra; con edges & RECT_EDGE_LEFT funziona sempre!',
        whenToUse: 'Usa sempre & per testare bitmask che possono contenere più flag contemporanei.',
      },
    ],
    commonMistake:
      'Scrivere if edges == RECT_EDGE_LEFT: dentro il collider della finestra. Se il giocatore va nell’angolo in alto a sinistra, edges vale LEFT | TOP e l’uguaglianza == diventa False!',
    codeTitle: 'Usare | per combinare e & per leggere i bordi della finestra',
    code: `from PyBitEngine import (
    FRectMoving, FRectStop, FRectWindowCollider,
    RECT_MOVE_X, RECT_MOVE_Y,
    RECT_EDGE_LEFT, RECT_EDGE_RIGHT, RECT_EDGE_TOP, RECT_EDGE_BOTTOM,
)

# Combina X e Y con | ("accendi insieme")
ASSI_ENTRAMBI = RECT_MOVE_X | RECT_MOVE_Y
FRectMoving(10, ASSI_ENTRAMBI, 240.0)

def on_bordo_finestra(edges):
    # Controlla ogni bordo con & ("questo interruttore è acceso?")
    if edges & (RECT_EDGE_LEFT | RECT_EDGE_RIGHT):
        FRectStop(10, RECT_MOVE_X)
    if edges & (RECT_EDGE_TOP | RECT_EDGE_BOTTOM):
        FRectStop(10, RECT_MOVE_Y)

FRectWindowCollider(10, win, on_bordo_finestra)`,
    relatedApis: ['FRectMoving', 'FRectStop', 'FRectWindowCollider', 'FSpriteFlags'],
  },
  {
    id: 'guide-return-conventions',
    diagramKind: 'return-conventions',
    kicker: 'Salva-Debug · 2 minuti',
    title: 'I 4 Valori di Ritorno C di PyBitEngine (Guida Salva-Debug)',
    summary:
      'Perché FRect() restituisce 0 quando riesce mentre FDx12SetBloom() restituisce 1? Conoscere queste 4 famiglie ti evita ore di debug inutile.',
    plainAnalogy:
      'PyBitEngine unisce librerie native diverse: i moduli del motore usano lo stile C standard (“0 = nessun errore”), le impostazioni DirectX 12 usano lo stile Win32 BOOL (“1 = riuscito, 0 = fallito”), e le query di lettura restituiscono direttamente valori Python comodi (bool o tuple).',
    rows: [
      {
        label: 'PBE_OK == 0  (errore < 0)',
        meaning: '0 significa successo; numeri negativi indicano PBE_ERR_*.',
        whenToUse: 'FRect*, FText*, FSprite*, FLine*, FWorld*, FDx12PointLight* e tutte le funzioni *Bounds (rc == 0).',
      },
      {
        label: 'DX12 Win32-BOOL (1 = OK, 0 = FAIL)',
        meaning: '1 significa riuscito, 0 significa fallito (come i BOOL di Windows).',
        whenToUse: 'FDx12SetBloom, FDx12SetVignette, FDx12SetToneMapping, FDx12CameraFollow, FDx12CameraShake.',
      },
      {
        label: 'Win32 ERROR_SUCCESS == 0',
        meaning: '0 significa successo, codice Win32 positivo in caso di errore.',
        whenToUse: 'FWindowClose e funzioni di stato finestra in PBE_WINDOW.',
      },
      {
        label: 'Python bool / tupla / None',
        meaning: 'True/False oppure coppia (x, y) o None se il contesto non è valido.',
        whenToUse: 'FDx12Alive(), FDx12PollEvents(), FWorldIntersects(), FDx12ScreenToWorld().',
      },
    ],
    commonMistake:
      'Scrivere if FDx12SetBloom(dx, 1) == PBE_OK: — è l’opposto! FDx12SetBloom ritorna 1 quando riesce, quindi il controllo corretto è if FDx12SetBloom(dx, 1): oppure == 1.',
    codeTitle: 'Controllare correttamente i 4 stili di ritorno nello stesso script',
    code: `from PyBitEngine import (
    PBE_OK, FRect, FRectBounds, FDx12SetBloom, FDx12ScreenToWorld, FWorldIntersects, PBE_WORLD_RECT,
)

# 1. Stile PBE_OK (0 = successo)
if FRect(10, 100, 100, 50, 50, 0.2, 0.8, 1.0, 1.0) == PBE_OK:
    rc, x, y, w, h = FRectBounds(10)
    if rc == PBE_OK:
        centro_x = x + w * 0.5

# 2. Stile DX12 BOOL (1 = successo, 0 = fallimento)
if FDx12SetBloom(dx, 1, threshold=0.80, intensity=0.60):
    bloom_attivo = True

# 3. Stile Python bool / tupla-o-None
toccati = FWorldIntersects(PBE_WORLD_RECT, 10, PBE_WORLD_RECT, 20)
coord = FDx12ScreenToWorld(dx, 320.0, 180.0)
if coord is not None:
    wx, wy = coord`,
    relatedApis: ['FRect', 'FRectBounds', 'FDx12SetBloom', 'FDx12ScreenToWorld', 'FWorldIntersects'],
  },
];
