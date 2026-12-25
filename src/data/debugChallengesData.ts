export type DebugChallengeLevel = 'Base' | 'Intermedio' | 'Avanzato';

export interface DebugChallenge {
  id: string;
  title: string;
  level: DebugChallengeLevel;
  module: string;
  cSourceRef: string;
  guestFree: boolean;
  curated?: boolean;
  symptom: string;
  buggyCode: string;
  bugLineIndex: number; // 0-based line index in buggyCode
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  fixedCode: string;
  relatedApi: string;
}

/**
 * 28 curated real-C PyBitEngine debugging traps covering all 12 modules
 * (4 free for guests, 24 unlocked with Google; combined with the 1,420 per-API
 * generator in debugChallengeGenerator.ts for 1,448 total debug challenges!).
 */
export const DEBUG_CHALLENGES: DebugChallenge[] = [
  {
    id: 'dbg-orbit-radians',
    title: 'Satellite impazzito su FWorldOrbit',
    level: 'Base',
    module: 'PBE_WORLD',
    cSourceRef: 'pbe_world.c · world_orbit_step',
    guestFree: true,
    curated: true,
    symptom: 'Il satellite gira oltre 14 volte al secondo invece di fare un giro lento ogni 4 secondi.',
    buggyCode: `from PyBitEngine import FRect, FWorldOrbit, PBE_WORLD_RECT

FRect(10, 620.0, 340.0, 48.0, 48.0, 0.2, 0.7, 1.0, 1.0)
FRect(11, 700.0, 340.0, 18.0, 18.0, 1.0, 0.8, 0.2, 1.0)
# Vogliamo 90 gradi al secondo (1 giro ogni 4 secondi)
FWorldOrbit(PBE_WORLD_RECT, 11, PBE_WORLD_RECT, 10, 90.0, 90.0)`,
    bugLineIndex: 5,
    question: 'Qual è l’errore reale nella riga evidenziata?',
    options: [
      'Il raggio 90.0 supera il limite massimo di 64 pixel.',
      'La velocità di FWorldOrbit è in radianti/sec, non in gradi/sec: 90.0 fa 14.3 giri al secondo.',
      'Bisogna passare PBE_WIDGET_RECT al posto di PBE_WORLD_RECT.',
      'L’ID del satellite deve essere sempre minore dell’ID del bersaglio.',
    ],
    correctIndex: 1,
    explanation:
      'In pbe_world.c l’angolo viene avanzato con phase += speed * dt usando radianti (2π ≈ 6.283 rad = 360°). Passare 90.0 significa 90 rad/s! Converti sempre con math.radians(90.0) ≈ 1.57 rad/s.',
    fixedCode: `import math
from PyBitEngine import FRect, FWorldOrbit, PBE_WORLD_RECT

FRect(10, 620.0, 340.0, 48.0, 48.0, 0.2, 0.7, 1.0, 1.0)
FRect(11, 700.0, 340.0, 18.0, 18.0, 1.0, 0.8, 0.2, 1.0)
FWorldOrbit(PBE_WORLD_RECT, 11, PBE_WORLD_RECT, 10, 90.0, math.radians(90.0))`,
    relatedApi: 'FWorldOrbit',
  },
  {
    id: 'dbg-hud-dark-moves',
    title: 'Punteggio invisibile al buio e che scappa con la Camera',
    level: 'Base',
    module: 'PBE_TEXT',
    cSourceRef: 'pbe_dx12.c · scene_draw_hud',
    guestFree: true,
    curated: true,
    symptom: 'Quando il giocatore esplora la mappa buia con la torcia, la scritta "HP: 100" esce dallo schermo e diventa nera.',
    buggyCode: `from PyBitEngine import (
    FDx12SetLighting, FDx12CameraLookAt, FText,
)

FDx12SetLighting(dx, True, r=0.1, g=0.14, b=0.22, ambient=0.12)
FDx12CameraLookAt(dx, 920.0, 540.0)
FText(50, 24.0, 20.0, "HP: 100", "Segoe UI", 24, 1.0, 1.0, 1.0)`,
    bugLineIndex: 6,
    question: 'Cosa manca subito dopo FText per tenere il testo fisso sullo schermo e sempre luminoso?',
    options: [
      'Aumentare ambient a 1.0 dentro FDx12SetLighting.',
      'Chiamare FTextZ(50, -100) così il testo resta sotto la camera.',
      'Impostare FTextSpace(50, PBE_SPACE_HUD) e FTextMaterial(50, PBE_MATERIAL_UNLIT).',
      'Usare colori RGB 255, 255, 255 invece di 1.0, 1.0, 1.0.',
    ],
    correctIndex: 2,
    explanation:
      'Ogni testo nasce di default in PBE_SPACE_WORLD (segue la camera) e PBE_MATERIAL_LIT (si scurisce al buio). Aggiungendo FTextSpace(50, PBE_SPACE_HUD) e FTextMaterial(50, PBE_MATERIAL_UNLIT) resta ancorato allo schermo e sempre nitido.',
    fixedCode: `from PyBitEngine import (
    FDx12SetLighting, FDx12CameraLookAt,
    FText, FTextSpace, FTextMaterial, PBE_SPACE_HUD, PBE_MATERIAL_UNLIT,
)

FDx12SetLighting(dx, True, r=0.1, g=0.14, b=0.22, ambient=0.12)
FDx12CameraLookAt(dx, 920.0, 540.0)
FText(50, 24.0, 20.0, "HP: 100", "Segoe UI", 24, 1.0, 1.0, 1.0)
FTextSpace(50, PBE_SPACE_HUD)
FTextMaterial(50, PBE_MATERIAL_UNLIT)`,
    relatedApi: 'FTextSpace',
  },
  {
    id: 'dbg-rgb-255-blown',
    title: 'Rettangoli bianco accecante (RGB 0–255 invece di 0.0–1.0)',
    level: 'Base',
    module: 'PBE_RECT',
    cSourceRef: 'pbe_rect.c · RectCreate',
    guestFree: true,
    curated: true,
    symptom: 'Il cielo blu e il prato verde diventano entrambi bianco accecante appena avvii il gioco.',
    buggyCode: `from PyBitEngine import FRect

# Tentativo di disegnare un rettangolo azzurro #38BDF8
FRect(1, 100.0, 100.0, 160.0, 90.0, 56.0, 189.0, 248.0, 255.0)`,
    bugLineIndex: 3,
    question: 'Perché il rettangolo viene renderizzato completamente bianco?',
    options: [
      'DirectX 12 usa canali float normalizzati [0.0 .. 1.0], non [0 .. 255]: passare 56..255 satura ogni canale in HDR a bianco.',
      'L’ordine dei canali è BGR invece di RGB.',
      'Bisogna passare alpha=0.0 per vedere i colori.',
      'FRect supporta solo colori in bianco e nero senza FDx12SetToneMapping.',
    ],
    correctIndex: 0,
    explanation:
      'In tutto PyBitEngine i canali r, g, b, a sono float in [0.0, 1.0]. Valori maggiori di 1.0 vengono trattati come luminosità HDR (e saturano subito a bianco puro). Dividi sempre i valori 0–255 per 255.0.',
    fixedCode: `from PyBitEngine import FRect

FRect(1, 100.0, 100.0, 160.0, 90.0, 56 / 255.0, 189 / 255.0, 248 / 255.0, 1.0)`,
    relatedApi: 'FRect',
  },
  {
    id: 'dbg-init-order-not-init',
    title: 'FRect chiamato prima di FDx12Init (o dopo FDx12Free)',
    level: 'Base',
    module: 'PBE_WINDOW',
    cSourceRef: 'pbe_dx12.c · Dx12Init',
    guestFree: true,
    curated: true,
    symptom: 'La finestra si apre ma il renderer fallisce oppure la scena resta vuota con errori di stato.',
    buggyCode: `from PyBitEngine import FWindow, FDx12Init, FDx12Loop, FDx12Free, PBE_WINDOWED

dx = FDx12Init(None, 0.04, 0.06, 0.11, 1.0)
win = FWindow(None, "Gioco", 100, 80, 1280, 720, PBE_WINDOWED)
FDx12Loop(dx)
FDx12Free(dx)`,
    bugLineIndex: 2,
    question: 'Qual è l’errore fatale nell’ordine di inizializzazione?',
    options: [
      'FDx12Loop deve essere chiamato prima di FWindow.',
      'FDx12Init richiede un HWND valido restituito da FWindow: va creato prima win, poi dx = FDx12Init(win, ...).',
      'FWindow non accetta None come primo parametro.',
      'FDx12Free non va mai chiamato in Python.',
    ],
    correctIndex: 1,
    explanation:
      'DirectX 12 crea la SwapChain agganciandola all’handle HWND della finestra Win32. Devi sempre eseguire prima `win = FWindow(...)`, controllare che sia valido, e solo dopo chiamare `dx = FDx12Init(win, ...)`.',
    fixedCode: `from PyBitEngine import FWindow, FDx12Init, FDx12Loop, FDx12Free, PBE_WINDOWED

win = FWindow(None, "Gioco", 100, 80, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.04, 0.06, 0.11, 1.0)
FDx12Loop(dx)
FDx12Free(dx)`,
    relatedApi: 'FDx12Init',
  },
  {
    id: 'dbg-rect-moving-swapped',
    title: 'FRectMoving con argomenti invertiti',
    level: 'Base',
    module: 'PBE_RECT',
    cSourceRef: 'pbe_rect.c · RectMoving',
    guestFree: false,
    curated: true,
    symptom: 'Il giocatore non si muove sull’asse X oppure si muove nella direzione sbagliata quando premi D.',
    buggyCode: `from PyBitEngine import (
    FNewKeyEvent, FRectMoving, FRectStop,
    EVENT_PRESS, EVENT_RELEASE, KEY_D, RECT_MOVE_X,
)

FNewKeyEvent(EVENT_PRESS, KEY_D, win, lambda: FRectMoving(10, 320.0, RECT_MOVE_X))
FNewKeyEvent(EVENT_RELEASE, KEY_D, win, lambda: FRectStop(10, RECT_MOVE_X))`,
    bugLineIndex: 5,
    question: 'Qual è l’errore nella chiamata a FRectMoving?',
    options: [
      'Il secondo e il terzo argomento sono invertiti: la firma è FRectMoving(id, mask, speed).',
      'FRectMoving non funziona dentro una lambda.',
      'RECT_MOVE_X va passato come stringa "X".',
      'La velocità massima consentita è 100.0 pixel al secondo.',
    ],
    correctIndex: 0,
    explanation:
      'In PBE_RECT.py la firma esatta è FRectMoving(id, mask, speed): prima la maschera assi (RECT_MOVE_X o RECT_MOVE_Y), poi la velocità in pixel al secondo.',
    fixedCode: `from PyBitEngine import (
    FNewKeyEvent, FRectMoving, FRectStop,
    EVENT_PRESS, EVENT_RELEASE, KEY_D, RECT_MOVE_X,
)

FNewKeyEvent(EVENT_PRESS, KEY_D, win, lambda: FRectMoving(10, RECT_MOVE_X, 320.0))
FNewKeyEvent(EVENT_RELEASE, KEY_D, win, lambda: FRectStop(10, RECT_MOVE_X))`,
    relatedApi: 'FRectMoving',
  },
  {
    id: 'dbg-text-counter-placeholder',
    title: 'FTextCounter restituisce -5 (PBE_ERR_INVALID_ARG)',
    level: 'Base',
    module: 'PBE_TEXT',
    cSourceRef: 'pbe_text.c · TextCounter',
    guestFree: false,
    curated: true,
    symptom: 'Il contatore punteggio non si aggiorna mai e la chiamata iniziale ritorna -5.',
    buggyCode: `from PyBitEngine import FText, FTextCounter, FTextCounterAdd

FText(30, 24.0, 24.0, "Score: 0", "Segoe UI", 24, 1.0, 1.0, 1.0)
FTextCounter(30, "Score: ", value=0)
FTextCounterAdd(30, 10)`,
    bugLineIndex: 3,
    question: 'Perché FTextCounter fallisce con -5 (PBE_ERR_INVALID_ARG)?',
    options: [
      'Il font "Segoe UI" non supporta i numeri.',
      'Manca il segnaposto "{}" dentro la stringa di formato ("Score: {}").',
      'value non può partire da 0, deve partire da 1.',
      'FTextCounterAdd accetta solo numeri float.',
    ],
    correctIndex: 1,
    explanation:
      'pbe_text.c cerca esattamente una coppia di graffe "{}" nella stringa UTF-16 di formato per sapere dove scrivere il numero. Senza "{}", la funzione rifiuta il formato restituendo PBE_ERR_INVALID_ARG (-5).',
    fixedCode: `from PyBitEngine import FText, FTextCounter, FTextCounterAdd

FText(30, 24.0, 24.0, "Score: 0", "Segoe UI", 24, 1.0, 1.0, 1.0)
FTextCounter(30, "Score: {}", value=0)
FTextCounterAdd(30, 10)`,
    relatedApi: 'FTextCounter',
  },
  {
    id: 'dbg-extrude-fractional-lean',
    title: 'Estrusione 2.5D praticamente piatta (lean_x minuscolo)',
    level: 'Intermedio',
    module: 'PBE_RECT',
    cSourceRef: 'pbe_rect.c · RectExtrude',
    guestFree: false,
    curated: true,
    symptom: 'Il blocco sembra alzarsi in verticale senza alcun effetto prospettico obliquo.',
    buggyCode: `from PyBitEngine import FRect, FRectExtrude

FRect(10, 400.0, 260.0, 120.0, 90.0, 0.20, 0.72, 0.96, 1.0)
FRectExtrude(10, height=32.0, lean_x=0.35, shade_front=0.6, shade_side=0.4)`,
    bugLineIndex: 3,
    question: 'Perché lean_x=0.35 non produce inclinazione laterale visibile?',
    options: [
      'shade_side è troppo basso.',
      'height deve essere maggiore di 100.0.',
      'lean_x è uno spostamento in pixel (es. 12.0 o -14.0), non un rapporto 0..1.',
      'FRectExtrude funziona solo con FRectRounded.',
    ],
    correctIndex: 2,
    explanation:
      'In pbe_rect.c lean_x sposta direttamente la faccia superiore di N pixel lungo l’asse X: 0.35 è un terzo di un singolo pixel! Usa valori in pixel come 12.0 o -12.0.',
    fixedCode: `from PyBitEngine import FRect, FRectExtrude

FRect(10, 400.0, 260.0, 120.0, 90.0, 0.20, 0.72, 0.96, 1.0)
FRectExtrude(10, height=32.0, lean_x=12.0, shade_front=0.6, shade_side=0.4)`,
    relatedApi: 'FRectExtrude',
  },
  {
    id: 'dbg-collider-overwrite',
    title: 'La collisione con i muri smette di funzionare dopo aver aggiunto il nemico',
    level: 'Intermedio',
    module: 'PBE_RECT',
    cSourceRef: 'pbe_rect.c · rect_collider_register',
    guestFree: false,
    curated: true,
    symptom: 'Il giocatore si ferma sul nemico ma ora attraversa i bordi della finestra!',
    buggyCode: `from PyBitEngine import FRectWindowCollider, FRectCollider

PLAYER, ENEMY = 10, 20
FRectWindowCollider(PLAYER, win, on_edge)
FRectCollider(PLAYER, ENEMY, on_enemy)`,
    bugLineIndex: 4,
    question: 'Quale regola interna del motore C causa la perdita della prima collisione?',
    options: [
      'Ogni sorgente ha un singolo slot collider: passare PLAYER come primo argomento due volte sovrascrive FRectWindowCollider.',
      'FRectWindowCollider va sempre chiamato dopo FRectCollider.',
      'Non è possibile avere sia bordi finestra sia nemici nello stesso gioco.',
      'Gli ID 10 e 20 sono riservati al motore.',
    ],
    correctIndex: 0,
    explanation:
      'In pbe_rect.c lo slot collider è associato al primo ID (sorgente). Se registri PLAYER come sorgente su FRectWindowCollider e poi di nuovo su FRectCollider(PLAYER, ENEMY, ...), il secondo sovrascrive il primo! Inverti l’ordine in FRectCollider(ENEMY, PLAYER, on_enemy).',
    fixedCode: `from PyBitEngine import FRectWindowCollider, FRectCollider

PLAYER, ENEMY = 10, 20
FRectWindowCollider(PLAYER, win, on_edge)
FRectCollider(ENEMY, PLAYER, on_enemy)`,
    relatedApi: 'FRectCollider',
  },
  {
    id: 'dbg-mouse-event-const',
    title: 'Click del mouse ignorato con costante EVENT_PRESS',
    level: 'Base',
    module: 'PBE_EVENT',
    cSourceRef: 'pbe_event.c · EventMouseAdd',
    guestFree: false,
    curated: true,
    symptom: 'Il click sinistro non richiama mai la funzione on_click.',
    buggyCode: `from PyBitEngine import FNewMouseEvent, EVENT_PRESS

def on_click(x, y):
    print("Click:", x, y)

FNewMouseEvent(EVENT_PRESS, win, on_click)`,
    bugLineIndex: 5,
    question: 'Perché FNewMouseEvent rifiuta o ignora EVENT_PRESS?',
    options: [
      'on_click deve accettare 4 argomenti.',
      'win deve essere passato come primo argomento.',
      'FNewMouseEvent richiede costanti MOUSE_* (es. MOUSE_CLICK_PRESS o MOUSE_PRESS), non EVENT_PRESS della tastiera.',
      'I click del mouse funzionano solo con FNewWidgetMouseEvent.',
    ],
    correctIndex: 2,
    explanation:
      'EVENT_PRESS e EVENT_RELEASE appartengono ai tasti della tastiera (FNewKeyEvent). Per il mouse usa sempre le costanti MOUSE_CLICK_PRESS, MOUSE_CLICK_RELEASE, MOUSE_PRESS, MOUSE_RELEASE, ecc.',
    fixedCode: `from PyBitEngine import FNewMouseEvent, MOUSE_CLICK_PRESS

def on_click(x, y):
    print("Click:", x, y)

FNewMouseEvent(MOUSE_CLICK_PRESS, win, on_click)`,
    relatedApi: 'FNewMouseEvent',
  },
  {
    id: 'dbg-dx12-return-bool',
    title: 'Controllo errore invertito su una funzione DX12 Win32-BOOL',
    level: 'Intermedio',
    module: 'PBE_DX12',
    cSourceRef: 'pbe_dx12.c · Dx12SetLighting',
    guestFree: false,
    curated: true,
    symptom: 'Lo script stampa "Errore luci!" anche se le luci funzionano perfettamente sullo schermo.',
    buggyCode: `from PyBitEngine import FDx12SetLighting, PBE_OK

rc = FDx12SetLighting(dx, True, r=0.2, g=0.25, b=0.35, ambient=0.2)
if rc != PBE_OK:
    print("Errore luci!")`,
    bugLineIndex: 3,
    question: 'Perché il controllo rc != PBE_OK scatta anche quando va tutto bene?',
    options: [
      'FDx12SetLighting restituisce sempre None.',
      'Le funzioni Win32-BOOL di PBE_DX12 restituiscono 1 (True) = OK e 0 = errore, non PBE_OK (0)!',
      'Bisogna passare ambient=1.0 per ottenere PBE_OK.',
      'PBE_OK vale 1 in Python.',
    ],
    correctIndex: 1,
    explanation:
      'Mentre PBE_RECT/PBE_TEXT usano 0 = PBE_OK e <0 = errore, molte funzioni di configurazione in pbe_dx12.c usano la convenzione Win32 BOOL: 1 = riuscito, 0 = fallito. Controlla quindi `if not rc:`.',
    fixedCode: `from PyBitEngine import FDx12SetLighting

ok = FDx12SetLighting(dx, True, r=0.2, g=0.25, b=0.35, ambient=0.2)
if not ok:
    print("Errore luci!")`,
    relatedApi: 'FDx12SetLighting',
  },
  {
    id: 'dbg-ysort-floor-covers',
    title: 'Il pavimento copre il giocatore quando attivi Y-Sort',
    level: 'Intermedio',
    module: 'PBE_DX12',
    cSourceRef: 'pbe_dx12.c · scene_sort_ysort',
    guestFree: false,
    curated: true,
    symptom: 'Appena chiami FDx12SetYSort(dx, True), il giocatore sparisce dietro al pavimento.',
    buggyCode: `from PyBitEngine import FRect, FDx12SetYSort

# Pavimento 1280x720 (fondo a y = 720) e giocatore (fondo a y = 348)
FRect(1, 0.0, 0.0, 1280.0, 720.0, 0.14, 0.18, 0.25, 1.0)
FRect(10, 600.0, 300.0, 48.0, 48.0, 0.25, 0.85, 0.96, 1.0)
FDx12SetYSort(dx, True)`,
    bugLineIndex: 3,
    question: 'Perché il pavimento finisce disegnato DAVANTI al giocatore?',
    options: [
      'Con lo stesso Z (0), lo Y-Sort disegna davanti chi ha il bordo inferiore Y più grande (720 > 348): imposta FRectZ(1, -20) sul pavimento.',
      'Il pavimento deve avere un ID più grande di 10.',
      'FDx12SetYSort non supporta i rettangoli, solo gli sprite.',
      'Il colore alpha 1.0 blocca lo Y-Sort.',
    ],
    correctIndex: 0,
    explanation:
      'In pbe_dx12.c lo Y-Sort ordina prima per Z crescente e poi per bordo inferiore (y + h). Avendo entrambi Z=0, il pavimento (y+h = 720) viene disegnato sopra il giocatore (y+h = 348). Metti sempre il pavimento su uno Z negativo, es. FRectZ(1, -20).',
    fixedCode: `from PyBitEngine import FRect, FRectZ, FDx12SetYSort

FRect(1, 0.0, 0.0, 1280.0, 720.0, 0.14, 0.18, 0.25, 1.0)
FRectZ(1, -20)
FRect(10, 600.0, 300.0, 48.0, 48.0, 0.25, 0.85, 0.96, 1.0)
FDx12SetYSort(dx, True)`,
    relatedApi: 'FDx12SetYSort',
  },
  {
    id: 'dbg-line-gradient-tuples',
    title: 'FLineGradient rifiuta gli stop di colore',
    level: 'Intermedio',
    module: 'PBE_LINE',
    cSourceRef: 'pbe_line.c · LineGradient',
    guestFree: false,
    curated: true,
    symptom: 'FLineGradient solleva TypeError o fallisce quando provi a colorare un laser sfumato.',
    buggyCode: `from PyBitEngine import FLine, FLineGradient

FLine(1, [(100.0, 200.0), (700.0, 200.0)], 6.0, (1.0, 1.0, 1.0, 1.0))
FLineGradient(1, [(0.0, 0.1, 0.8, 1.0, 1.0), (1.0, 1.0, 0.2, 0.6, 1.0)])`,
    bugLineIndex: 3,
    question: 'Qual è il formato corretto richiesto da FLineGradient per ciascuno stop?',
    options: [
      'Una lista piatta di 10 float senza parentesi.',
      'Dizionari con chiavi "pos" e "hex".',
      'Stringhe CSS come "0% #00ccff".',
      'Tuple a 2 elementi (offset, (r, g, b, a)), ad esempio (0.0, (0.1, 0.8, 1.0, 1.0)).',
    ],
    correctIndex: 3,
    explanation:
      'In PBE_LINE.py ogni stop del gradiente è una coppia a 2 elementi: `(offset, (r, g, b, a))`, dove offset è un float tra 0.0 e 1.0 e il colore è una tupla RGBA separata.',
    fixedCode: `from PyBitEngine import FLine, FLineGradient

FLine(1, [(100.0, 200.0), (700.0, 200.0)], 6.0, (1.0, 1.0, 1.0, 1.0))
FLineGradient(1, [(0.0, (0.1, 0.8, 1.0, 1.0)), (1.0, (1.0, 0.2, 0.6, 1.0))])`,
    relatedApi: 'FLineGradient',
  },
  {
    id: 'dbg-planar-double-zoom',
    title: 'Riflesso planare spostato quando cambia lo zoom della Camera',
    level: 'Avanzato',
    module: 'PBE_DX12',
    cSourceRef: 'pbe_dx12.c · Dx12PlanarReflectionRect',
    guestFree: false,
    curated: true,
    symptom: 'Su monitor 4K (zoom 3x) la zona d’acqua riflessa finisce completamente fuori posto.',
    buggyCode: `from PyBitEngine import FDx12CameraZoom, FDx12PlanarReflectionRect

zoom = 3.0
FDx12CameraZoom(dx, zoom)
FDx12PlanarReflectionRect(dx, 1, 100.0 * zoom, 420.0 * zoom, 500.0 * zoom, 180.0 * zoom)`,
    bugLineIndex: 4,
    question: 'Perché moltiplicare il rettangolo di riflesso per zoom rompe la posizione?',
    options: [
      'FDx12PlanarReflectionRect usa già coordinate WORLD: DirectX 12 applica la trasformazione Camera automaticamente (moltiplicare per zoom raddoppia la scala!).',
      'FDx12PlanarReflectionRect accetta solo coordinate negative.',
      'Bisogna dividere per zoom invece di moltiplicare.',
      'I riflessi planari funzionano solo con zoom = 1.0.',
    ],
    correctIndex: 0,
    explanation:
      'In pbe_dx12.c i rettangoli di riflesso planare vengono trasformati dalla matrice Camera direttamente in GPU. Passa sempre le coordinate WORLD pure (100.0, 420.0, 500.0, 180.0) una sola volta.',
    fixedCode: `from PyBitEngine import FDx12CameraZoom, FDx12PlanarReflectionRect

FDx12CameraZoom(dx, 3.0)
FDx12PlanarReflectionRect(dx, 1, 100.0, 420.0, 500.0, 180.0)`,
    relatedApi: 'FDx12PlanarReflectionRect',
  },
  {
    id: 'dbg-runtime-reserve-limit',
    title: 'Micro-scatti e errore limite spawnando 80.000 particelle',
    level: 'Avanzato',
    module: 'PBE_RECT',
    cSourceRef: 'pbe_rect.c / pbe_dx12.c · SetLimit & Reserve',
    guestFree: false,
    curated: true,
    symptom: 'Durante il gioco la creazione dinamica di 80.000 particelle causa scatti di allocazione GPU.',
    buggyCode: `from PyBitEngine import FRect, FDx12Loop

# Creazione una alla volta senza pre-allocazione CPU/GPU
for i in range(80000):
    FRect(1000 + i, float(i % 1280), float((i // 1280) * 6), 4.0, 4.0, 0.2, 0.8, 1.0, 1.0)
FDx12Loop(dx)`,
    bugLineIndex: 3,
    question: 'Qual è il pattern pro più efficace introdotto nei sorgenti C per 80.000 rettangoli senza scatti?',
    options: [
      'Creare 80 finestre separate con FWindow.',
      'Abbassare gli FPS a 15 con time.sleep.',
      'Pre-allocare CPU e GPU prima del loop con FRectReserve + FDx12Reserve e popolare i rettangoli con le API Batch (FRectBatchRange / FRectBatchRangeXYFast).',
      'Chiamare FDx12Free(dx) prima di ogni 10.000 rettangoli.',
    ],
    correctIndex: 2,
    explanation:
      'FRectReserve pre-alloca le strutture SoA allineate a 64 byte (via VirtualAlloc ≥ 256 KB) e FDx12Reserve pre-alloca i buffer GPU DEFAULT/UPLOAD, eliminando le riallocazioni a cascata; FRectBatchRange* trasferisce poi tutti gli 80.000 elementi in un solo colpo C.',
    fixedCode: `from PyBitEngine import (
    FRectSetLimit, FRectReserve, FDx12Reserve, FDx12SetRectFormat,
    PBE_RECT_LIMIT_SLOTS, PBE_RECT_GPU_XY_RGBA8_SOA,
)

FRectSetLimit(PBE_RECT_LIMIT_SLOTS, 100000)
FRectReserve(slots=80000, colliders=0)
FDx12SetRectFormat(dx, PBE_RECT_GPU_XY_RGBA8_SOA)
FDx12Reserve(dx, rects=80000)`,
    relatedApi: 'FDx12Reserve',
  },
  {
    id: 'dbg-media-sprite-id-clash',
    title: 'GIF animata fallisce con -2 (ID condiviso con PBE_SPRITE)',
    level: 'Intermedio',
    module: 'PBE_MEDIA',
    cSourceRef: 'pbe_media.c / pbe_sprite.c · shared ID table',
    guestFree: false,
    curated: true,
    symptom: 'La GIF animata non appare e restituisce PBE_ERR_DUPLICATE_ID (-2), anche se è la prima GIF creata.',
    buggyCode: `from PyBitEngine import FSpriteTex, FMediaGifLoad, FMediaGifSprite

# Sprite del personaggio con ID 100 e GIF portale con lo stesso ID 100
gif_asset = FMediaGifLoad("portal.gif")
FSpriteTex(100, 200.0, 200.0, hero_tex, 64.0, 64.0)
FMediaGifSprite(100, gif_asset, 400.0, 200.0, 96.0, 96.0)`,
    bugLineIndex: 5,
    question: 'Perché FMediaGifSprite(100, ...) restituisce -2 (PBE_ERR_DUPLICATE_ID) se esiste una sola GIF?',
    options: [
      'Le GIF animate possono usare solo ID dispari.',
      'PBE_MEDIA appoggia i propri player sulla stessa tabella ID di PBE_SPRITE: l’ID 100 è già occupato dallo sprite!',
      'Bisogna chiamare FMediaGifUnload prima di FSpriteTex.',
      'Le dimensioni 96.0 x 96.0 non sono valide per le GIF.',
    ],
    correctIndex: 1,
    explanation:
      'In pbe_media.c ogni GIF animata aggiorna internamente uno slot sprite di pbe_sprite.dll con lo stesso ID. Riserva sempre intervalli di ID separati tra Sprite (es. 100–499) e GIF/Media (es. 500–699).',
    fixedCode: `from PyBitEngine import FSpriteTex, FMediaGifLoad, FMediaGifSprite

gif_asset = FMediaGifLoad("portal.gif")
FSpriteTex(100, 200.0, 200.0, hero_tex, 64.0, 64.0)
FMediaGifSprite(500, gif_asset, 400.0, 200.0, 96.0, 96.0)`,
    relatedApi: 'FMediaGifSprite',
  },
  {
    id: 'dbg-audio-missing-init',
    title: 'Audio muto senza FAudioInit',
    level: 'Base',
    module: 'PBE_AUDIO',
    cSourceRef: 'pbe_audio.c · AudioInit',
    guestFree: false,
    curated: true,
    symptom: 'FAudioLoadWav e FAudioStart restituiscono errore e non si sente alcun suono.',
    buggyCode: `from PyBitEngine import FAudioLoadWav, FAudioStart

track = FAudioLoadWav("jump.wav")
FAudioStart(track)`,
    bugLineIndex: 2,
    question: 'Quale chiamata obbligatoria manca prima di caricare e riprodurre l’audio?',
    options: [
      'FDx12SetLighting(dx, True) per attivare il mixer audio.',
      'FAudioReserve(tracks=1) sostituisce completamente FAudioInit.',
      'FAudioInit() per inizializzare il motore XAudio2 nativo prima di FAudioLoadWav/FAudioStart.',
      'FWindowClose(win) per sbloccare il device audio.',
    ],
    correctIndex: 2,
    explanation:
      'pbe_audio.c inizializza COM/XAudio2 e la mastering voice in FAudioInit(). Senza FAudioInit() all’avvio (e FAudioShutdown() in chiusura), le chiamate audio falliscono con PBE_ERR_NOT_INITIALIZED (-1).',
    fixedCode: `from PyBitEngine import FAudioInit, FAudioLoadWav, FAudioStart, FAudioShutdown

FAudioInit()
track = FAudioLoadWav("jump.wav")
FAudioStart(track)
# ... a fine programma: FAudioShutdown()`,
    relatedApi: 'FAudioInit',
  },
  {
    id: 'dbg-bloom-ldr-threshold',
    title: 'Bloom HDR invisibile sui rettangoli con colori standard',
    level: 'Intermedio',
    module: 'PBE_DX12',
    cSourceRef: 'pbe_dx12.c · PS_BloomPrefilter',
    guestFree: false,
    curated: true,
    symptom: 'Hai attivato FDx12SetBloom ma nessun neon brilla sullo schermo.',
    buggyCode: `from PyBitEngine import FRect, FRectMaterial, FDx12SetBloom, PBE_MATERIAL_UNLIT

FRect(10, 300.0, 240.0, 180.0, 24.0, 0.2, 0.8, 1.0, 1.0)
FRectMaterial(10, PBE_MATERIAL_UNLIT)
FDx12SetBloom(dx, True, threshold=1.2, intensity=0.8, radius=1.5)`,
    bugLineIndex: 4,
    question: 'Perché con threshold=1.2 il rettangolo azzurro (0.2, 0.8, 1.0) non produce alone Bloom?',
    options: [
      'PBE_MATERIAL_UNLIT disattiva sempre il Bloom.',
      'Il Bloom funziona solo su FLine e non su FRect.',
      'intensity deve essere almeno 10.0.',
      'La soglia threshold=1.2 lascia passare solo pixel con luminanza > 1.2 (servono colori HDR > 1.0 oppure threshold < 0.85 per colori standard <= 1.0).',
    ],
    correctIndex: 3,
    explanation:
      'Il pre-filtro Bloom estrae solo i pixel che superano `threshold`. Se i tuoi oggetti hanno canali RGB <= 1.0 e `threshold=1.2`, nulla supera la soglia! Usa `threshold=0.75` oppure colori emissivi HDR > 1.0 (es. 0.4, 1.6, 2.2) con ACES tone mapping.',
    fixedCode: `from PyBitEngine import FRect, FRectMaterial, FDx12SetBloom, PBE_MATERIAL_UNLIT

FRect(10, 300.0, 240.0, 180.0, 24.0, 0.2, 0.8, 1.0, 1.0)
FRectMaterial(10, PBE_MATERIAL_UNLIT)
FDx12SetBloom(dx, True, threshold=0.75, intensity=0.85, radius=1.5)`,
    relatedApi: 'FDx12SetBloom',
  },
  {
    id: 'dbg-sprite-normalmap-no-light',
    title: 'Normal Map dello Sprite senza effetto rilievo',
    level: 'Intermedio',
    module: 'PBE_SPRITE',
    cSourceRef: 'pbe_dx12.c · PS_Lighting_NormalMap',
    guestFree: false,
    curated: true,
    symptom: 'Hai caricato la normal map sullo sprite ma l’immagine appare completamente piatta.',
    buggyCode: `from PyBitEngine import FSpriteLoad, FSpriteTex, FSpriteNormalMapLoad, FSpriteNormalMap

tex = FSpriteLoad("stone.png")
nmap = FSpriteNormalMapLoad("stone_n.png")
FSpriteTex(10, 260.0, 200.0, tex, 128.0, 128.0)
FSpriteNormalMap(10, nmap)`,
    bugLineIndex: 5,
    question: 'Cosa serve attivare nel motore DX12 affinché la Normal Map reagisca alla luce?',
    options: [
      'Impostare FSpriteMaterial(10, PBE_MATERIAL_UNLIT).',
      'Attivare il sistema luci con FDx12SetLighting(dx, True, ...) e almeno una luce (FDx12PointLight o FDx12SpotLight).',
      'Scalare lo sprite a 512x512 pixel.',
      'Attivare FDx12SetVignette(dx, True).',
    ],
    correctIndex: 1,
    explanation:
      'Le normal map modulano il prodotto scalare `dot(N, L)` contro le luci dinamiche 2D/2.5D. Senza `FDx12SetLighting(dx, True, ...)` e almeno una Point/SpotLight (e mantenendo il materiale LIT), lo shader non esegue il pass di illuminazione.',
    fixedCode: `from PyBitEngine import (
    FSpriteLoad, FSpriteNormalMapLoad, FSpriteTex, FSpriteNormalMap,
    FDx12SetLighting, FDx12PointLight,
)

tex = FSpriteLoad("stone.png")
nmap = FSpriteNormalMapLoad("stone_n.png")
FSpriteTex(10, 260.0, 200.0, tex, 128.0, 128.0)
FSpriteNormalMap(10, nmap)
FDx12SetLighting(dx, True, r=0.15, g=0.18, b=0.25, ambient=0.22)
FDx12PointLight(dx, 1, 320.0, 220.0, radius=320.0, intensity=1.8)`,
    relatedApi: 'FSpriteNormalMap',
  },
  {
    id: 'dbg-max-keyword-args',
    title: 'TypeError passando keyword arguments a una funzione MAX diretta',
    level: 'Avanzato',
    module: 'PBE_RECT',
    cSourceRef: 'PBE_RECT.py · ctypes CFUNCTYPE',
    guestFree: false,
    curated: true,
    symptom: 'Python solleva TypeError: RectMove() takes no keyword arguments.',
    buggyCode: `from PyBitEngine import RectMove

# Puntatore diretto DLL (corsia MAX, senza prefisso F)
RectMove(id=10, x=320.0, y=180.0)`,
    bugLineIndex: 3,
    question: 'Perché RectMove rifiuta gli argomenti per nome (id=, x=, y=)?',
    options: [
      'RectMove non esiste nella libreria.',
      'Bisogna passare i nomi in maiuscolo (ID=, X=, Y=).',
      'Le funzioni MAX senza prefisso F sono puntatori ctypes diretti alla DLL C: accettano SOLO argomenti posizionali in ordine C ABI, senza default né keyword!',
      'I parametri x e y devono essere stringhe.',
    ],
    correctIndex: 2,
    explanation:
      'La corsia MAX espone direttamente il puntatore C della DLL (zero overhead Python), quindi ctypes accetta solo parametri posizionali esatti (`RectMove(10, 3, 320.0, 180.0)` con `mask=3` per X|Y). Se vuoi keyword arguments e default usa il wrapper NORMAL `FRectMove`.',
    fixedCode: `from PyBitEngine import RectMove

RectMove(10, 3, 320.0, 180.0)`,
    relatedApi: 'RectMove',
  },
  {
    id: 'dbg-pack-buffer-too-small',
    title: 'Mismatch lunghezza tra FPackIdRange e FPackGrid in un Batch',
    level: 'Avanzato',
    module: 'PBE_PACK',
    cSourceRef: 'pbe_pack.c · PackGrid / FRectMoveBatch',
    guestFree: false,
    curated: true,
    symptom: 'FRectMoveBatch sposta solo metà della griglia 10×10 o fallisce con errore argomento.',
    buggyCode: `from PyBitEngine import FPackIdRange, FPackGrid, FRectMoveBatch

# Griglia di 100 posizioni, ma abbiamo generato solo 50 ID!
ids = FPackIdRange(1000, 50)
xy = FPackGrid(100, 0.0, 0.0, 32.0, 32.0, 10)
FRectMoveBatch(ids, xy)`,
    bugLineIndex: 3,
    question: 'Cosa causa il mismatch o il troncamento della griglia in FRectMoveBatch?',
    options: [
      'FPackGrid supporta al massimo griglie 8×8.',
      'Lo spacing 32.0 deve essere un intero.',
      'Bisogna chiamare FPackGrid dentro il game loop ogni frame.',
      'FPackIdRange(1000, 50) genera solo 50 ID mentre FPackGrid(100, ...) genera 100 coordinate: le lunghezze dei buffer batch devono coincidere (100 e 100).',
    ],
    correctIndex: 3,
    explanation:
      'In PBE_PACK e nelle corsie Batch, `ids` e `xy` vengono letti in parallelo per indice (`0..count-1`). Se `ids` ha 50 elementi e `xy` ne ha 100, il batch si ferma a 50 o fallisce in validazione.',
    fixedCode: `from PyBitEngine import FPackIdRange, FPackGrid, FRectMoveBatch

ids = FPackIdRange(1000, 100)
xy = FPackGrid(100, 0.0, 0.0, 32.0, 32.0, 10)
FRectMoveBatch(ids, xy)`,
    relatedApi: 'FPackGrid',
  },
  {
    id: 'dbg-event-wrong-thread',
    title: 'FNewKeyEvent restituisce 0 con FEventLastError() == -6 (PBE_EV_WRONG_THREAD)',
    level: 'Intermedio',
    module: 'PBE_EVENT',
    cSourceRef: 'pbe_event.c · event_check_thread',
    guestFree: false,
    curated: true,
    symptom: 'Registrare un tasto da un thread secondario Python restituisce 0 e imposta FEventLastError() == -6.',
    buggyCode: `import threading
from PyBitEngine import FNewKeyEvent, EVENT_PRESS, KEY_SPACE

def worker():
    FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, on_jump)

threading.Thread(target=worker).start()`,
    bugLineIndex: 4,
    question: 'Perché pbe_event.c rifiuta la registrazione restituendo 0 con FEventLastError() == -6 (PBE_EV_WRONG_THREAD)?',
    options: [
      'KEY_SPACE è riservato al sistema operativo.',
      'Win32 lega la coda messaggi al thread proprietario della finestra: gli eventi vanno registrati solo dal thread principale che ha creato win.',
      'threading.Thread non è compatibile con Python 3.',
      'on_jump deve restituire True.',
    ],
    correctIndex: 1,
    explanation:
      'In Windows la finestra e la sua message queue appartengono esclusivamente al thread che ha chiamato FWindow. pbe_event.c verifica il Thread ID e, se non corrisponde, blocca la chiamata restituendo event_id 0 e registrando PBE_EV_WRONG_THREAD (-6) in FEventLastError().',
    fixedCode: `from PyBitEngine import FNewKeyEvent, EVENT_PRESS, KEY_SPACE

# Registra sempre nel thread principale (prima di FDx12Loop o dentro una callback)
FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, on_jump)`,
    relatedApi: 'FNewKeyEvent',
  },
  {
    id: 'dbg-window-transparent-flag',
    title: 'FWindowSetTransparentRects chiamato con 4 argomenti separati',
    level: 'Avanzato',
    module: 'PBE_WINDOW',
    cSourceRef: 'pbe_window.c · WindowSetTransparentRects',
    guestFree: false,
    curated: true,
    symptom: 'FWindowSetTransparentRects solleva TypeError quando provi a ritagliare un rettangolo trasparente sull’overlay.',
    buggyCode: `from PyBitEngine import FWindow, FWindowSetTransparentRects, PBE_WINDOWED

win = FWindow(None, "Overlay", 100, 100, 640, 360, PBE_WINDOWED)
FWindowSetTransparentRects(win, 50, 50, 250, 170)`,
    bugLineIndex: 3,
    question: 'Qual è la firma esatta di FWindowSetTransparentRects in PBE_WINDOW?',
    options: [
      'Accetta una sequenza di tuple Win32 RECT [(left, top, right, bottom), ...] come secondo argomento `rects`, non 4 numeri sparsi.',
      'Accetta solo l’handle dx invece di win.',
      'Richiede sempre almeno 16 rettangoli.',
      'Funziona solo dopo FWindowClose(win).',
    ],
    correctIndex: 0,
    explanation:
      'In PBE_WINDOW.py `FWindowSetTransparentRects(window, rects)` impacchetta una lista di tuple Win32 RECT `(left, top, right, bottom)` in un array C `RECT[]` passato a `WindowSetTransparentRects(hwnd, ptr, n)`. Passa sempre `[(50, 50, 250, 170)]`.',
    fixedCode: `from PyBitEngine import FWindow, FWindowSetTransparentRects, PBE_WINDOWED

win = FWindow(None, "Overlay", 100, 100, 640, 360, PBE_WINDOWED)
FWindowSetTransparentRects(win, [(50, 50, 250, 170)])`,
    relatedApi: 'FWindowSetTransparentRects',
  },
  {
    id: 'dbg-line-polyline-few-points',
    title: 'FLinePolyline restituisce -5 con un solo punto',
    level: 'Base',
    module: 'PBE_LINE',
    cSourceRef: 'pbe_line.c · LinePolyline',
    guestFree: false,
    curated: true,
    symptom: 'La scia del razzo genera PBE_ERR_INVALID_ARG (-5) al primo frame di gioco.',
    buggyCode: `from PyBitEngine import FLinePolyline

trail = [(320.0, 240.0)]  # Un solo punto appena nato!
FLinePolyline(10, trail, 4.0, (0.2, 0.9, 1.0, 1.0))`,
    bugLineIndex: 3,
    question: 'Perché FLinePolyline fallisce con -5 al primo frame?',
    options: [
      'Lo spessore 4.0 è troppo grande.',
      'trail deve essere una tupla invece di una lista.',
      'Una polilinea richiede almeno 2 punti [(x0, y0), (x1, y1)] per formare almeno un segmento.',
      'L’ID 10 non è consentito per le linee.',
    ],
    correctIndex: 2,
    explanation:
      'pbe_line.c valida che `point_count >= 2` prima di triangolare la strip GPU. Controlla sempre `if len(trail) >= 2:` prima di chiamare `FLinePolyline`.',
    fixedCode: `from PyBitEngine import FLinePolyline

trail = [(320.0, 240.0), (324.0, 240.0)]
if len(trail) >= 2:
    FLinePolyline(10, trail, 4.0, (0.2, 0.9, 1.0, 1.0))`,
    relatedApi: 'FLinePolyline',
  },
  {
    id: 'dbg-common-error-check',
    title: 'Confronto errato dei codici errore PBE_COMMON',
    level: 'Intermedio',
    module: 'PBE_COMMON',
    cSourceRef: 'PBE_COMMON.py · PBE_OK / PBE_ERR_*',
    guestFree: false,
    curated: true,
    symptom: 'Il tuo gestore errori tratta `FRect(1, ...)` riuscito (0) come se fosse fallito!',
    buggyCode: `from PyBitEngine import FRect

rc = FRect(1, 100.0, 100.0, 64.0, 64.0, 0.2, 0.8, 1.0, 1.0)
if not rc:
    print("Errore creazione rettangolo!")`,
    bugLineIndex: 3,
    question: 'Perché `if not rc:` scatta proprio quando FRect ha avuto successo?',
    options: [
      'In Python `0` è falsy! Poiché FRect usa la convenzione C `PBE_OK == 0`, `if not rc:` è True quando l’operazione riesce. Controlla `if rc != PBE_OK:` (o `rc < 0`).',
      'FRect restituisce sempre False.',
      'Bisogna convertire rc in stringa prima del controllo.',
      'FRect non restituisce mai alcun valore.',
    ],
    correctIndex: 0,
    explanation:
      'Questa è una delle trappole più classiche tra Python e C: `PBE_OK` vale `0`, che in Python è falsy (`not 0` è `True`). Usa sempre `if rc != PBE_OK:` (o `if rc < 0:`) per le API PBE C, e `if not ok:` solo per le API booleane/handle.',
    fixedCode: `from PyBitEngine import FRect, PBE_OK

rc = FRect(1, 100.0, 100.0, 64.0, 64.0, 0.2, 0.8, 1.0, 1.0)
if rc != PBE_OK:
    print("Errore creazione rettangolo:", rc)`,
    relatedApi: 'FRect',
  },
  {
    id: 'dbg-window-cursor-falsy-arrow',
    title: 'FWindowGetCursor(win) trattato come errore con PBE_CURSOR_ARROW (0)',
    level: 'Base',
    module: 'PBE_WINDOW',
    cSourceRef: 'pbe_window.c · WindowGetCursor',
    guestFree: false,
    curated: true,
    symptom: 'Il codice segnala "Finestra non valida!" ogni volta che il cursore è la freccia di sistema predefinita.',
    buggyCode: `from PyBitEngine import FWindowGetCursor

cur = FWindowGetCursor(win)
if not cur:
    print("Errore: finestra non valida!")`,
    bugLineIndex: 3,
    question: 'Perché `if not cur:` scatta anche quando `win` è perfettamente valida?',
    options: [
      'FWindowGetCursor restituisce sempre False prima di FDx12Loop.',
      'Bisogna passare dx al posto di win.',
      'FWindowGetCursor funziona solo dopo FWindowSetCursorFile.',
      'PBE_CURSOR_ARROW vale 0 (falsy in Python!): per controllare un errore devi usare `if cur is None:`, non `if not cur:`.',
    ],
    correctIndex: 3,
    explanation:
      'In PBE_WINDOW.py `PBE_CURSOR_ARROW` è definito come `0`, mentre `None` indica HWND non valido. Poiché `not 0` è `True`, controlla sempre `if cur is None:`.',
    fixedCode: `from PyBitEngine import FWindowGetCursor

cur = FWindowGetCursor(win)
if cur is None:
    print("Errore: finestra non valida!")`,
    relatedApi: 'FWindowGetCursor',
  },
  {
    id: 'dbg-window-cursor-win32-err',
    title: 'Controllo `< 0` su FWindowSetCursor che ignora gli errori Win32 (> 0)',
    level: 'Intermedio',
    module: 'PBE_WINDOW',
    cSourceRef: 'pbe_window.c · WindowSetCursor',
    guestFree: false,
    curated: true,
    symptom: 'Passando un ID cursore fuori range (es. 999) il tuo check `if err < 0:` non rileva l’errore.',
    buggyCode: `from PyBitEngine import FWindowSetCursor

err = FWindowSetCursor(win, 999)
if err < 0:
    print("Cursore non valido:", err)`,
    bugLineIndex: 3,
    question: 'Perché `if err < 0:` non scatta mai su FWindowSetCursor?',
    options: [
      'FWindowSetCursor accetta qualsiasi intero positivo senza limiti.',
      'FWindowSetCursor solleva sempre ValueError.',
      'Bisogna passare una stringa invece di una costante PBE_CURSOR_*.',
      'Le API di PBE_WINDOW restituiscono codici Win32 (`DWORD` >= 0): `0` è ERROR_SUCCESS e gli errori sono positivi (es. 87 o 1400), quindi controlla `if err != 0:`.',
    ],
    correctIndex: 3,
    explanation:
      'A differenza dei moduli grafica (`PBE_ERR_* < 0`), `pbe_window.c` restituisce codici Win32 `DWORD` senza segno: `0` significa successo, mentre `87` (`ERROR_INVALID_PARAMETER`) o `1400` (`ERROR_INVALID_WINDOW_HANDLE`) sono positivi. Usa sempre `if err != 0:`.',
    fixedCode: `from PyBitEngine import FWindowSetCursor, PBE_CURSOR_HAND

err = FWindowSetCursor(win, PBE_CURSOR_HAND)
if err != 0:
    print("Errore Win32 cursore:", err)`,
    relatedApi: 'FWindowSetCursor',
  },
  {
    id: 'dbg-widget-mouse-parallax-world',
    title: 'Hover disallineato con Camera/Parallasse usando FRectHitTest su coordinate client',
    level: 'Intermedio',
    module: 'PBE_EVENT',
    cSourceRef: 'pbe_event.c · EventWidgetHitTest / EventWidgetIsHovered',
    guestFree: false,
    curated: true,
    symptom: 'Quando la telecamera si sposta o il rettangolo è su un piano con parallasse Z, `FRectHitTest(btn, mx, my)` sbaglia il rilevamento del cursore.',
    buggyCode: `from PyBitEngine import FEventMousePos, FRectHitTest

mx, my = FEventMousePos()
if FRectHitTest(10, mx, my):
    print("Hover sul widget mondo!")`,
    bugLineIndex: 3,
    question: 'Quale API di `PBE_EVENT` esegue l’hit-test del cursore tenendo conto di HUD/WORLD, camera, zoom e parallasse Z?',
    options: [
      'FRectBounds(10) confrontato a mano con mx e my.',
      'FWindowGetCursor(win) == PBE_CURSOR_HAND.',
      'FWorldIntersects(PBE_WORLD_RECT, 10, PBE_WORLD_RECT, 10).',
      'FEventWidgetIsHovered(PBE_WIDGET_RECT, 10) oppure FEventWidgetHitTest(PBE_WIDGET_RECT, 10, mx, my).',
    ],
    correctIndex: 3,
    explanation:
      '`FRectHitTest` opera nello spazio locale dell’entità e non applica la camera o la parallasse Z del layer. Usa `FEventWidgetIsHovered(PBE_WIDGET_RECT, 10)` o `FEventWidgetHitTest(PBE_WIDGET_RECT, 10, mx, my)` (o le callback `FNewRectMouseEnterEvent`/`FNewRectMouseLeaveEvent`), che eseguono in C la proiezione inversa esatta.',
    fixedCode: `from PyBitEngine import FEventWidgetIsHovered, PBE_WIDGET_RECT

if FEventWidgetIsHovered(PBE_WIDGET_RECT, 10):
    print("Hover sul widget mondo!")`,
    relatedApi: 'FEventWidgetIsHovered',
  },
  {
    id: 'dbg-line-hittest-batch-bool',
    title: 'FLineHitTestBatch rifiuta un booleano o lunghezze x/y diverse',
    level: 'Intermedio',
    module: 'PBE_LINE',
    cSourceRef: 'PBE_LINE.py · FLineHitTestBatch',
    guestFree: false,
    curated: true,
    symptom: 'FLineHitTestBatch restituisce errore quando passi lunghezze incoerenti tra `x` e `y` oppure un flag booleano come coordinata.',
    buggyCode: `from PyBitEngine import FLineHitTestBatch

ids = [10, 11]
hits = FLineHitTestBatch(ids, [120.0, True], [200.0])`,
    bugLineIndex: 3,
    question: 'Quali due regole viola questa chiamata a `FLineHitTestBatch`?',
    options: [
      'ids può contenere al massimo una sola linea.',
      'FLineHitTestBatch non accetta il parametro y.',
      'Le coordinate devono essere stringhe formattate.',
      'In `FLineHitTestBatch(ids, x, y=None)`, `x` e `y` devono avere la stessa lunghezza di `ids` e non sono ammessi `bool` (rifiutati esplicitamente dal wrapper).',
    ],
    correctIndex: 3,
    explanation:
      'In `PBE_LINE.py` `FLineHitTestBatch(ids, x, y=None)` accetta o una lista di tuple `[(x0, y0), ...]` lunga quanto `ids`, oppure due liste `x` e `y` di pari lunghezza, e rifiuta esplicitamente i `bool` (che in Python sono sottoclasse di `int`).',
    fixedCode: `from PyBitEngine import FLineHitTestBatch

ids = [10, 11]
hits = FLineHitTestBatch(ids, [120.0, 240.0], [200.0, 220.0])`,
    relatedApi: 'FLineHitTestBatch',
  },
  {
    id: 'dbg-particle-missing-start',
    title: 'Emettitore PBE_PARTICLE creato ma 0 particelle visibili',
    level: 'Base',
    module: 'PBE_PARTICLE',
    cSourceRef: 'pbe_particle.c · ParticleEmitterStart / Burst',
    guestFree: true,
    curated: true,
    symptom: 'Hai creato e configurato un emettitore fuoco con `rate=200.0`, ma `FParticleCount()` resta sempre `0`.',
    buggyCode: `from PyBitEngine import FParticleEmitterCreate, FParticleEmitterConfig, FParticleEmitterColor

FParticleEmitterCreate(1, 640.0, 480.0, max_particles=1024)
FParticleEmitterConfig(1, cone_angle_deg=-90.0, cone_spread_deg=35.0, rate=200.0)
FParticleEmitterColor(1, (1.0, 0.7, 0.2, 1.0), (1.0, 0.1, 0.0, 0.0))`,
    bugLineIndex: 4,
    question: 'Quale chiamata manca per far emettere particelle a questo emettitore?',
    options: [
      'Manca `FParticleEmitterStart(1)` (per flusso continuo) oppure `FParticleEmitterBurst(1, count)` (per esplosione singola).',
      'Bisogna impostare `max_particles=0`.',
      'Bisogna chiamare `FRectShow(1)` dopo la creazione.',
      'Bisogna passare `rate=-200.0` per salire verso l’alto.',
    ],
    correctIndex: 0,
    explanation:
      'Ogni emettitore `PBE_PARTICLE` nasce fermo finché non avvii l’emissione continua con `FParticleEmitterStart(id)` o spari un’esplosione istantanea con `FParticleEmitterBurst(id, count)`.',
    fixedCode: `from PyBitEngine import FParticleEmitterCreate, FParticleEmitterConfig, FParticleEmitterColor, FParticleEmitterStart

FParticleEmitterCreate(1, 640.0, 480.0, max_particles=1024)
FParticleEmitterConfig(1, cone_angle_deg=-90.0, cone_spread_deg=35.0, rate=200.0)
FParticleEmitterColor(1, (1.0, 0.7, 0.2, 1.0), (1.0, 0.1, 0.0, 0.0))
FParticleEmitterStart(1)`,
    relatedApi: 'FParticleEmitterStart',
  },
  {
    id: 'dbg-dx12-cliprect-slot-zero',
    title: 'FDx12ClipRect sullo slot 0 ignorato nel ritaglio UI',
    level: 'Base',
    module: 'PBE_DX12',
    cSourceRef: 'pbe_dx12.c · Dx12ClipRect (slot 1..255)',
    guestFree: true,
    curated: true,
    symptom: 'Il testo esce fuori dal pannello scrollabile nonostante tu abbia chiamato `FDx12ClipRect(dx, 0, ...)` e `FTextClip(20, 0)`.',
    buggyCode: `from PyBitEngine import FDx12ClipRect, FTextClip

FDx12ClipRect(dx, 0, 100.0, 100.0, 360.0, 200.0)
FTextClip(20, 0)`,
    bugLineIndex: 2,
    question: 'Perché lo slot `0` non ritaglia il testo dentro il rettangolo `360x200`?',
    options: [
      'FDx12ClipRect funziona solo su `FRect`, mai su `FText`.',
      'Lo slot `0` significa sempre «nessun ritaglio»: gli slot scissor configurabili sono da `1` a `255` (`PBE_CLIP_RECT_MAX = 256`).',
      'Bisogna passare larghezza e altezza negative.',
      'Serve prima disattivare il Tone Mapping.',
    ],
    correctIndex: 1,
    explanation:
      'In DirectX 12 `clip_id == 0` è riservato per disattivare il ritaglio su un’entità. Usa sempre un `clip_id` tra `1` e `255` sia in `FDx12ClipRect` sia in `FTextClip`/`FRectClip`.',
    fixedCode: `from PyBitEngine import FDx12ClipRect, FTextClip

FDx12ClipRect(dx, 1, 100.0, 100.0, 360.0, 200.0)
FTextClip(20, 1)`,
    relatedApi: 'FDx12ClipRect',
  },
  {
    id: 'dbg-event-windowclose-none',
    title: 'FNewWindowCloseEvent chiude comunque la finestra',
    level: 'Intermedio',
    module: 'PBE_EVENT',
    cSourceRef: 'PBE_EVENT.py · FNewWindowCloseEvent',
    guestFree: false,
    curated: true,
    symptom: 'Premendo la X della finestra vuoi mostrare un popup di conferma senza uscire, ma la finestra si chiude subito lo stesso!',
    buggyCode: `from PyBitEngine import FNewWindowCloseEvent

def on_close_request():
    mostra_dialogo_salvataggio()

FNewWindowCloseEvent(win, on_close_request)`,
    bugLineIndex: 3,
    question: 'Perché la finestra si chiude invece di restare aperta sul dialogo di salvataggio?',
    options: [
      'FNewWindowCloseEvent non intercetta il pulsante X.',
      'Bisogna chiamare `FDx12Loop(dx)` di nuovo dentro `on_close_request`.',
      'La callback restituisce `None`: per annullare `WM_CLOSE` devi restituire esplicitamente `False`!',
      'Bisogna passare `KEY_ESCAPE` come secondo argomento.',
    ],
    correctIndex: 2,
    explanation:
      'In `FNewWindowCloseEvent`, il wrapper verifica se il valore ritornato è `False` per bloccare la chiusura della finestra; `None` o `True` lasciano procedere `WM_CLOSE`.',
    fixedCode: `from PyBitEngine import FNewWindowCloseEvent

def on_close_request():
    mostra_dialogo_salvataggio()
    return False

FNewWindowCloseEvent(win, on_close_request)`,
    relatedApi: 'FNewWindowCloseEvent',
  },
  {
    id: 'dbg-text-align-without-maxwidth',
    title: 'FTextSetAlign(CENTER) senza FTextSetMaxWidth',
    level: 'Base',
    module: 'PBE_TEXT',
    cSourceRef: 'pbe_text.c · TextSetAlign / TextSetMaxWidth',
    guestFree: false,
    curated: true,
    symptom: 'Hai impostato `PBE_TEXT_ALIGN_CENTER` sul titolo del pannello ma resta comunque allineato sul bordo sinistro.',
    buggyCode: `from PyBitEngine import FText, FTextSetAlign, PBE_TEXT_ALIGN_CENTER

FText(30, 100.0, 120.0, "MISSIONE COMPLETATA", "Segoe UI", 28.0, 1.0, 1.0, 1.0)
FTextSetAlign(30, PBE_TEXT_ALIGN_CENTER)`,
    bugLineIndex: 3,
    question: 'Cosa serve impostare affinché `PBE_TEXT_ALIGN_CENTER` centri effettivamente il testo?',
    options: [
      'Devi prima impostare una larghezza della casella con `FTextSetMaxWidth(30, larghezza_px)` (> 0).',
      'Devi raddoppiare la dimensione del font.',
      'Devi chiamare `FTextOutline` prima dell’allineamento.',
      'PBE_TEXT_ALIGN_CENTER funziona solo in modalità MAX.',
    ],
    correctIndex: 0,
    explanation:
      'L’allineamento orizzontale (`LEFT`/`CENTER`/`RIGHT`) posiziona le righe rispetto alla larghezza `max_width_px` del box: senza `FTextSetMaxWidth(id, width > 0)` non c’è una casella entro cui centrare.',
    fixedCode: `from PyBitEngine import FText, FTextSetMaxWidth, FTextSetAlign, PBE_TEXT_ALIGN_CENTER

FText(30, 100.0, 120.0, "MISSIONE COMPLETATA", "Segoe UI", 28.0, 1.0, 1.0, 1.0)
FTextSetMaxWidth(30, 420.0)
FTextSetAlign(30, PBE_TEXT_ALIGN_CENTER)`,
    relatedApi: 'FTextSetAlign',
  },
  {
    id: 'dbg-rect-collisionmask-asymmetric',
    title: 'CollisionMask asimmetrica che blocca tutte le collisioni',
    level: 'Intermedio',
    module: 'PBE_RECT',
    cSourceRef: 'pbe_rect.c · RectCollisionMask',
    guestFree: false,
    curated: true,
    symptom: 'Il proiettile (layer 4) dovrebbe colpire il nemico (layer 2), ma lo attraversa senza far scattare la callback.',
    buggyCode: `from PyBitEngine import FRectCollisionMask

LAYER_PLAYER = 1
LAYER_ENEMY  = 2
LAYER_BULLET = 4

FRectCollisionMask(50, LAYER_BULLET, LAYER_ENEMY)
FRectCollisionMask(60, LAYER_ENEMY, LAYER_PLAYER)  # Non include LAYER_BULLET!`,
    bugLineIndex: 7,
    question: 'Perché proiettile (50) e nemico (60) non collidono anche se il proiettile include `LAYER_ENEMY` nella sua mask?',
    options: [
      'I layer devono essere numeri negativi.',
      'Il test di collisione in C richiede che la mask combaci in entrambe le direzioni: `(layerA & maskB) != 0` E `(layerB & maskA) != 0`.',
      'FRectCollisionMask funziona solo con ID inferiori a 32.',
      'Bisogna passare `mask=0` sul nemico.',
    ],
    correctIndex: 1,
    explanation:
      'Poiché `LAYER_BULLET & mask_nemico` (`4 & 1`) vale `0`, il test simmetrico scarta la collisione. Includi `LAYER_PLAYER | LAYER_BULLET` nella mask del nemico!',
    fixedCode: `from PyBitEngine import FRectCollisionMask

LAYER_PLAYER = 1
LAYER_ENEMY  = 2
LAYER_BULLET = 4

FRectCollisionMask(50, LAYER_BULLET, LAYER_ENEMY)
FRectCollisionMask(60, LAYER_ENEMY, LAYER_PLAYER | LAYER_BULLET)`,
    relatedApi: 'FRectCollisionMask',
  },
  {
    id: 'dbg-world-raycast-zero-dir',
    title: 'FWorldRaycast restituisce None per type_mask o direzione errata',
    level: 'Intermedio',
    module: 'PBE_WORLD',
    cSourceRef: 'pbe_world.c · WorldRaycast',
    guestFree: false,
    curated: true,
    symptom: 'Il raggio laser punta verso uno sprite nemico ma `FWorldRaycast` ritorna sempre `None`.',
    buggyCode: `from PyBitEngine import FWorldRaycast, PBE_QUERY_RECT

# Il nemico è uno Sprite (FSprite), ma stiamo filtrando solo PBE_QUERY_RECT!
hit = FWorldRaycast(200.0, 360.0, 1.0, 0.0, 600.0, PBE_QUERY_RECT)`,
    bugLineIndex: 3,
    question: 'Perché il raycast ignora lo sprite nemico posto esattamente sul suo percorso?',
    options: [
      'FWorldRaycast non può colpire gli Sprite.',
      'max_dist deve essere al massimo 100.0.',
      'La direzione `(1.0, 0.0)` deve essere in gradi.',
      'Hai passato `PBE_QUERY_RECT` invece di includere `PBE_QUERY_SPRITE` (o `PBE_QUERY_ALL`) nella bitmask `type_mask`.',
    ],
    correctIndex: 3,
    explanation:
      '`FWorldRaycast` e `FWorldQuery*` filtrano i moduli tramite `type_mask`: se il bersaglio è uno Sprite devi includere `PBE_QUERY_SPRITE` (es. `PBE_QUERY_RECT | PBE_QUERY_SPRITE` o `PBE_QUERY_ALL`).',
    fixedCode: `from PyBitEngine import FWorldRaycast, PBE_QUERY_RECT, PBE_QUERY_SPRITE

hit = FWorldRaycast(200.0, 360.0, 1.0, 0.0, 600.0, PBE_QUERY_RECT | PBE_QUERY_SPRITE)`,
    relatedApi: 'FWorldRaycast',
  },
  {
    id: 'dbg-text-outline-sdf-range',
    title: 'FTextOutline fallisce con -5 passando uno spessore in pixel (2.0)',
    level: 'Intermedio',
    module: 'PBE_TEXT',
    cSourceRef: 'pbe_text.c · TextOutline',
    guestFree: false,
    curated: true,
    symptom: 'Il testo appare senza alcun contorno nero e `FTextOutline` restituisce `-5` (`PBE_ERR_INVALID_ARG`).',
    buggyCode: `from PyBitEngine import FText, FTextOutline

FText(20, 80.0, 80.0, "LIVELLO 1", "Segoe UI", 36.0, 1.0, 1.0, 1.0)
FTextOutline(20, 2.0, 0.0, 0.0, 0.0, 1.0)  # 2.0 > 0.45 -> PBE_ERR_INVALID_ARG!`,
    bugLineIndex: 3,
    question: 'Perché `FTextOutline(20, 2.0, ...)` viene rifiutata da `pbe_text.c` con errore `-5`?',
    options: [
      'In `pbe_text.c` il parametro `width` è un offset di soglia SDF validato rigorosamente in `[0.0, 0.45]` (non pixel!): `2.0` supera il limite e ritorna `PBE_ERR_INVALID_ARG`.',
      'Il colore nero `(0.0, 0.0, 0.0, 1.0)` non è ammesso per il contorno.',
      'FTextOutline richiede un font con dimensione superiore a 64 pixel.',
      'Devi chiamare `FTextOutline` prima di creare il testo con `FText`.',
    ],
    correctIndex: 0,
    explanation:
      'Lo shader SDF usa `PbeTextEffect.outline_width` come spostamento di soglia normalizzato in `[0.0, 0.45]`: un valore tra `0.10` e `0.22` produce un contorno nitido e valido!',
    fixedCode: `from PyBitEngine import FText, FTextOutline

FText(20, 80.0, 80.0, "LIVELLO 1", "Segoe UI", 36.0, 1.0, 1.0, 1.0)
FTextOutline(20, 0.16, 0.0, 0.0, 0.0, 1.0)`,
    relatedApi: 'FTextOutline',
  },
  {
    id: 'dbg-audio-pitch-out-of-range',
    title: 'FAudioSetPitch rifiuta 6.0 con PBE_ERR_INVALID_ARG (-5)',
    level: 'Intermedio',
    module: 'PBE_AUDIO',
    cSourceRef: 'pbe_audio.c · AudioSetPitch',
    guestFree: false,
    curated: true,
    symptom: 'Vuoi accelerare un effetto sonoro a 6x ma il pitch resta invariato e la funzione ritorna `-5`.',
    buggyCode: `from PyBitEngine import FAudioLoadWav, FAudioSetPitch

sfx = FAudioLoadWav("assets/beep.wav")
rc = FAudioSetPitch(sfx, 6.0)  # Fuori da [0.0625, 4.0]!`,
    bugLineIndex: 3,
    question: 'Perché `FAudioSetPitch(sfx, 6.0)` restituisce `PBE_ERR_INVALID_ARG (-5)`?',
    options: [
      'Il pitch accetta solo valori interi `1` o `2`.',
      'In `pbe_audio.c` il frequency ratio XAudio2 è vincolato tra `AUDIO_MIN_PITCH (0.0625)` e `AUDIO_MAX_PITCH (4.0)`: `6.0` supera il limite hardware configurato sulle SourceVoice.',
      'FAudioSetPitch funziona solo su file MP3 in streaming e non su WAV.',
      'Devi prima chiamare `FAudioShutdown()` per cambiare il pitch.',
    ],
    correctIndex: 1,
    explanation:
      'Tutte le `IXAudio2SourceVoice` vengono create con `MaxFrequencyRatio = AUDIO_MAX_PITCH (4.0f)` e validano `[0.0625, 4.0]` (-4/+2 ottave). Usa un valore in quell’intervallo (es. `2.0` o `3.5`).',
    fixedCode: `from PyBitEngine import FAudioLoadWav, FAudioSetPitch

sfx = FAudioLoadWav("assets/beep.wav")
rc = FAudioSetPitch(sfx, 2.5)`,
    relatedApi: 'FAudioSetPitch',
  },
  {
    id: 'dbg-dx12-recover-wrong-thread',
    title: 'FDx12Recover chiamato da un thread secondario fallisce con -5',
    level: 'Avanzato',
    module: 'PBE_DX12',
    cSourceRef: 'pbe_dx12.c · Dx12Recover',
    guestFree: false,
    curated: true,
    symptom: 'Un thread di monitoraggio in background rileva `FDx12IsDeviceLost(dx)` e chiama `FDx12Recover(dx)`, ma ottiene sempre `-5`.',
    buggyCode: `import threading
from PyBitEngine import FDx12IsDeviceLost, FDx12Recover

def watchdog(dx):
    if FDx12IsDeviceLost(dx):
        FDx12Recover(dx)  # Thread sbagliato!

threading.Thread(target=watchdog, args=(dx,), daemon=True).start()`,
    bugLineIndex: 5,
    question: 'Perché `FDx12Recover(dx)` restituisce `PBE_ERR_INVALID_ARG (-5)` quando eseguita dal thread watchdog?',
    options: [
      'FDx12Recover richiede di passare anche l’handle `win` come secondo argomento.',
      'Non è possibile fare recovery dopo un device lost su Windows 11.',
      'In `pbe_dx12.c` `Dx12Recover` verifica `GetCurrentThreadId() == d->window_thread` per ricreare in sicurezza swapchain e timer Win32 sullo stesso thread della finestra.',
      'Bisogna chiamare `FDx12Free(dx)` prima di `FDx12Recover(dx)`.',
    ],
    correctIndex: 2,
    explanation:
      'Il thread secondario non possiede il message pump dell’`HWND`: controlla `FDx12IsDeviceLost(dx)` e invoca `FDx12Recover(dx)` direttamente nel thread principale della finestra!',
    fixedCode: `from PyBitEngine import FDx12IsDeviceLost, FDx12Recover

def check_gpu_recovery(dx):
    if FDx12IsDeviceLost(dx):
        FDx12Recover(dx)`,
    relatedApi: 'FDx12Recover',
  },
  {
    id: 'dbg-scene-freetag-zero',
    title: 'FSceneFreeTag(0) non elimina nessun oggetto della scena',
    level: 'Base',
    module: 'PBE_COMMON',
    cSourceRef: 'pbe_particle.c / pbe_rect.c · FreeTag',
    guestFree: true,
    curated: true,
    symptom: 'Al cambio livello chiami `FSceneFreeTag(0)` sperando di ripulire tutti gli oggetti creati senza tag, ma lo schermo resta identico.',
    buggyCode: `from PyBitEngine import FSceneBeginTag, FSceneEndTag, FSceneFreeTag, FRect

FSceneBeginTag(0)
FRect(10, 100.0, 100.0, 80.0, 80.0, 0.2, 0.8, 1.0, 1.0)
FSceneEndTag()
FSceneFreeTag(0)  # tag == 0 viene ignorato in C!`,
    bugLineIndex: 5,
    question: 'Perché `FSceneFreeTag(0)` restituisce `0` e lascia intatti tutti gli oggetti?',
    options: [
      'Perché `FSceneFreeTag` elimina solo gli Sprite e non i Rect.',
      'Perché i tag validi devono essere stringhe come `"level1"`.',
      'Perché `FSceneEndTag()` cancella già automaticamente i tag.',
      'Perché nei moduli C (`if (!tag) return 0;`) il tag `0` è riservato agli oggetti permanenti non taggati: per liberare un livello devi usare un tag `>= 1` (o `FSceneClear(dx)` per svuotare tutto).',
    ],
    correctIndex: 3,
    explanation:
      'Il valore `0` identifica gli oggetti permanenti (come l’HUD globale) che non devono mai sparire durante i cambi livello: assegna sempre un ID intero positivo `1..65535` (es. `TAG_LEVEL_1 = 1`).',
    fixedCode: `from PyBitEngine import FSceneBeginTag, FSceneEndTag, FSceneFreeTag, FRect

TAG_LEVEL_1 = 1
FSceneBeginTag(TAG_LEVEL_1)
FRect(10, 100.0, 100.0, 80.0, 80.0, 0.2, 0.8, 1.0, 1.0)
FSceneEndTag()
FSceneFreeTag(TAG_LEVEL_1)`,
    relatedApi: 'FSceneFreeTag',
  },
];
