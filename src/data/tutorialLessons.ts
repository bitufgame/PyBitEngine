import { DifficultyLevel } from './roadmapData';

export type TutorialBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered?: boolean; items: string[] }
  | { type: 'code'; label: string; code: string }
  | { type: 'callout'; tone: 'info' | 'warn'; title: string; text: string }
  | {
      type: 'compare';
      items: Array<{ title: string; text: string }>;
    };

export interface TutorialLesson {
  id: string;
  index: number;
  level: DifficultyLevel;
  title: string;
  short: string;
  summary: string;
  prerequisiteText: string;
  introducedFunctions: string[];
  relatedModules: string[];
  blocks: TutorialBlock[];
}

export const TUTORIAL_LESSONS: TutorialLesson[] = [
  // =========================================================================
  // LIVELLO 1 · BASE (Lezioni 00 – 04)
  // =========================================================================
  {
    id: 'inizio',
    index: 0,
    level: 1,
    title: '0. Come funziona un gioco in PyBitEngine',
    short: 'Come funziona',
    summary:
      'Tutto quello che ti serve prima della prima riga di codice: nessuna esperienza precedente nei videogiochi richiesta, basta conoscere le basi di Python.',
    prerequisiteText:
      'Solo Python base (variabili, numeri, stringhe, liste, if, for e funzioni def).',
    introducedFunctions: [],
    relatedModules: ['PBE_WINDOW', 'PBE_DX12'],
    blocks: [
      { type: 'heading', text: 'La grande differenza rispetto ai normali script Python' },
      {
        type: 'paragraph',
        text: 'Uno script Python normale parte dall’alto, fa un calcolo e si chiude subito. Un videogioco invece resta aperto, ascolta tastiera e mouse in tempo reale e ridisegna lo schermo **60 o più volte al secondo** (ogni immagine disegnata si chiama **frame**, o fotogramma).',
      },
      {
        type: 'paragraph',
        text: 'Con PyBitEngine il lavoro pesante di disegno lo fa il motore grafico nativo: tu comandi cosa c’è nella scena usando semplici funzioni Python, e il gioco rimane fluido anche con centinaia di oggetti, luci e suoni.',
      },
      { type: 'heading', text: 'I 4 passi di ogni progetto vero' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Apri una **finestra** su Windows scegliendo titolo, dimensione e stile.',
          'Accendi lo **schermo grafico** dentro quella finestra con un colore di sfondo.',
          'Crei gli **oggetti del gioco** (giocatore, muri, immagini, scritte, audio) e colleghi i comandi da tastiera e mouse.',
          'Avvii il **ciclo del motore** (automatico per giochi semplici, oppure controllato frame per frame quando aggiungi regole, timer, nemici e punteggi — lo impareremo nella Lezione 11!).',
        ],
      },
      { type: 'heading', text: 'Tre parole chiave che useremo in tutto il corso' },
      {
        type: 'list',
        items: [
          '**ID di un oggetto**: è un numero intero scelto da te (es. `1` per il giocatore, `100` per un muro, `900` per il punteggio). Ogni volta che vuoi spostare, colorare o nascondere quell’oggetto, passi lo stesso numero ID.',
          '**Flag (interruttori con nome)**: è una parola in maiuscolo (come `PBE_WINDOWED` o `SPRITE_FLIP_X`) che accende o spegne un’opzione. Impareremo a usarli e combinarli con `|` e `&` un passo alla volta, senza nulla da imparare a memoria.',
          '**Funzioni `F*`**: tutte le funzioni principali iniziano con la lettera `F` (`FWindow`, `FRect`, `FSprite`, `FText`). Sono chiare, sicure e bastano per costruire giochi completi. Le varianti esperte per 100.000+ oggetti le vedremo solo alla fine del corso.',
          '**Valori di ritorno (come sapere se ha funzionato)**: i moduli di scena (`PBE_RECT`, `PBE_TEXT`, `PBE_SPRITE`, `PBE_LINE`, `PBE_AUDIO`, `PBE_MEDIA`, `PBE_WORLD`) restituiscono **`0` (`PBE_OK`) = tutto ok** e numeri negativi per errore; **`PBE_DX12`** invece usa **`1` = ok / `0` = errore**; **`PBE_WINDOW`** usa **`0` = ok / `> 0` = errore Windows**; le domande (`*Exists`, `*HitTest`) restituiscono **`True` / `False`**.',
        ],
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Da zero a esperto, una lezione alla volta',
        text: 'Questo percorso in 21 lezioni copre tutti i 13 moduli della libreria (incluso il nuovo motore particellare nativo PBE_PARTICLE, Tilemap, Raycast, Audio Pro e Video) e ti guida passo passo fino alla costruzione di giochi veri. Passa alla Lezione 1 per iniziare!',
      },
    ],
  },
  {
    id: 'finestra',
    index: 1,
    level: 1,
    title: '1. Apri la tua prima finestra e capisci i Flag',
    short: 'Finestra · Flag',
    summary:
      'Crea la tua prima finestra su Windows scegliendo titolo, posizione e dimensioni, e scopri come funzionano i flag per personalizzarne lo stile.',
    prerequisiteText: 'Lezione 0 (Come funziona un gioco).',
    introducedFunctions: [
      'FWindow',
      'FNewWinTitle',
      'FNewWinSize',
      'FNewWinPos',
      'FNewWinFlags',
      'FWindowSetCursor',
      'FWindowSetCursorFile',
      'FWindowGetCursor',
      'FWindowResetCursor',
      'FWindowClose',
    ],
    relatedModules: ['PBE_WINDOW'],
    blocks: [
      { type: 'heading', text: 'Come si misurano le posizioni sullo schermo' },
      {
        type: 'paragraph',
        text: 'In grafica 2D lo schermo è come un foglio a quadretti misurato in **pixel**: il punto `(0, 0)` è nell’angolo **in alto a sinistra**. Aumentando `x` vai verso destra; aumentando `y` vai verso il **basso** (il contrario dei grafici di matematica!).',
      },
      { type: 'heading', text: 'Creare la tua prima finestra' },
      {
        type: 'code',
        label: 'Python · Passo 1: la finestra',
        code: `from PyBitEngine import FWindow, FWindowClose, PBE_WINDOWED

window = FWindow(
    None,                 # finestra padre: None per la principale
    "Il mio primo gioco", # titolo nella barra in alto
    80, 60,               # posizione (x, y) sullo schermo in pixel
    960, 540,             # larghezza e altezza dell'area interna
    PBE_WINDOWED          # flag di stile: finestra classica
)
if not window:
    raise RuntimeError("Creazione finestra non riuscita")`,
      },
      {
        type: 'paragraph',
        text: 'La variabile `window` salva il riferimento alla finestra appena creata: tienila da parte, perché la passeremo al motore grafico nella Lezione 2.',
      },
      { type: 'heading', text: 'Cos’è un flag e come funzionano i flag della finestra' },
      {
        type: 'paragraph',
        text: 'L’ultimo argomento di `FWindow` si chiama **`flags`**. Un **flag** funziona come un **interruttore acceso/spento** con un nome chiaro: dice a Windows come comportarsi. PyBitEngine ti offre **4 preset pronti** (pacchetti di interruttori già combinati):',
      },
      {
        type: 'list',
        items: [
          '`PBE_WINDOWED`: finestra classica ridimensionabile con barra del titolo, centrata e con area interna esatta (consigliata per iniziare).',
          '`PBE_FIXED`: finestra con barra del titolo, ma il giocatore non può trascinarne i bordi per ridimensionarla.',
          '`PBE_BORDERLESS`: finestra pulita senza cornice né barra del titolo.',
          '`PBE_GAME_FULLSCREEN`: gioco a tutto schermo sul monitor corrente.',
        ],
      },
      { type: 'heading', text: 'Combinare più flag insieme con il simbolo |' },
      {
        type: 'paragraph',
        text: 'Se vuoi un preset **E IN PIÙ** un comportamento extra (ad esempio nascondere la freccetta del mouse), unisci i flag con il simbolo **`|`** (barra verticale, su tastiera italiana `Shift + \\`). Leggilo mentalmente come **"e anche"**:',
      },
      {
        type: 'list',
        items: [
          '`PBE_CENTER`: centra automaticamente la finestra sullo schermo.',
          '`PBE_CLIENTSIZE`: fa sì che `w` e `h` siano esattamente lo spazio interno di gioco (senza i bordi di Windows).',
          '`PBE_HIDECURSOR`: nasconde il cursore del mouse dentro la finestra (comodo se disegni un tuo mirino).',
          '`WS_EX_TOPMOST`: mantiene la finestra sempre davanti alle altre.',
        ],
      },
      {
        type: 'code',
        label: 'Python · Combinare flag e modificare la finestra aperta',
        code: `from PyBitEngine import (
    FWindow, FNewWinTitle, FNewWinSize, FNewWinPos, FNewWinFlags,
    PBE_WINDOWED, PBE_HIDECURSOR, PBE_GAME_FULLSCREEN,
)

# Preset classico + interruttore extra per nascondere il cursore
window = FWindow(
    None, "Menu", 0, 0, 960, 540, PBE_WINDOWED | PBE_HIDECURSOR
)

# Puoi aggiornare titolo, posizione, dimensione o flag mentre gira:
FNewWinTitle(window, "Livello 1")
FNewWinPos(window, 120, 80)
FNewWinSize(window, 1280, 720)
FNewWinFlags(window, PBE_GAME_FULLSCREEN)`,
      },
      { type: 'heading', text: 'Cambiare il cursore del mouse sulla finestra (`PBE_CURSOR_*`)' },
      {
        type: 'paragraph',
        text: 'Quando il giocatore passa su un pulsante, mira un bersaglio o attende un caricamento, puoi cambiare subito la freccetta del mouse con `FWindowSetCursor(window, preset)` usando una costante `PBE_CURSOR_*` (es. `PBE_CURSOR_HAND`, `PBE_CURSOR_CROSS`, `PBE_CURSOR_IBEAM`, `PBE_CURSOR_WAIT`, `PBE_CURSOR_NONE`) oppure un nome comodo come `"hand"` o `"cross"`. Per un cursore personalizzato usa `FWindowSetCursorFile(window, "assets/mirino.cur")`, e per tornare alla freccia standard chiama `FWindowResetCursor(window)`.',
      },
      {
        type: 'code',
        label: 'Python · Cursore di sistema, file .cur/.ani e lettura sicura',
        code: `from PyBitEngine import (
    FWindowSetCursor, FWindowSetCursorFile, FWindowGetCursor, FWindowResetCursor,
    PBE_CURSOR_HAND, PBE_CURSOR_ARROW,
)

# Cambia in manina cliccabile (accetta costante PBE_CURSOR_* o stringa "hand")
FWindowSetCursor(window, PBE_CURSOR_HAND)

# Carica un cursore personalizzato .cur o .ani (con fallback automatico)
FWindowSetCursorFile(window, "assets/mirino.cur")

# Leggi il cursore attivo: confronta SEMPRE con "is None" (perché PBE_CURSOR_ARROW vale 0!)
cur = FWindowGetCursor(window)
if cur is not None and cur != PBE_CURSOR_ARROW:
    FWindowResetCursor(window)`,
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Attenzione: PBE_CURSOR_ARROW vale 0 — usa sempre "is None"!',
        text: 'In Python lo `0` è considerato falso in `if not cur:`. Siccome la freccia standard `PBE_CURSOR_ARROW` vale `0`, scrivi **sempre** `if cur is None:` per controllare se `FWindowGetCursor(window)` ha fallito, e `if err != 0:` per i codici di `FWindowSetCursor` (`0` = tutto ok su `PBE_WINDOW`).',
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Se esegui solo questo codice la finestra si chiude subito',
        text: 'È del tutto normale! Senza il motore acceso (Lezione 2), Python esegue l’ultima riga e chiude il programma. Ricorderemo il simbolo `|` anche nelle prossime lezioni per immagini, movimento e collisioni!',
      },
    ],
  },
  {
    id: 'renderer',
    index: 2,
    level: 1,
    title: '2. Accendi lo schermo grafico, sfondo, FPS e VSync',
    short: 'Schermo · FPS',
    summary:
      'Collega il motore grafico alla finestra creata nella Lezione 1, scegli il colore di sfondo, controlla fluidità (FPS e VSync) e tieni aperto il gioco.',
    prerequisiteText: 'Lezione 1 (Apri la tua prima finestra).',
    introducedFunctions: [
      'FDx12Init',
      'FDx12Color',
      'FDx12SetFps',
      'FDx12SetVSync',
      'FDx12Loop',
      'FDx12Free',
    ],
    relatedModules: ['PBE_DX12'],
    blocks: [
      { type: 'heading', text: 'Il tuo primo programma completo che resta aperto' },
      {
        type: 'paragraph',
        text: 'Nella Lezione 1 abbiamo creato la finestra. Ora ci accendiamo dentro il **motore grafico** con `FDx12Init`, regoliamo il ritmo dei fotogrammi con `FDx12SetFps` / `FDx12SetVSync` e avviamo il gioco con `FDx12Loop`. Questo script puoi già provarlo subito!',
      },
      {
        type: 'code',
        label: 'Python · Programma eseguibile completo',
        code: `from PyBitEngine import (
    FWindow, FWindowClose, PBE_WINDOWED,
    FDx12Init, FDx12Color, FDx12SetFps, FDx12SetVSync,
    FDx12Loop, FDx12Free, PBE_VSYNC_ON,
)

window = FWindow(None, "Il mio gioco", 80, 60, 960, 540, PBE_WINDOWED)
if not window:
    raise RuntimeError("Creazione finestra non riuscita")

# Accende lo schermo grafico con sfondo blu notte (r, g, b, opacità)
renderer = FDx12Init(window, 0.05, 0.07, 0.12, 1.0)
if not renderer:
    FWindowClose(window)
    raise RuntimeError("Avvio schermo grafico non riuscito")

# Sincronizza col monitor (niente strappi) e limita a 60 FPS
FDx12SetVSync(renderer, PBE_VSYNC_ON)
FDx12SetFps(renderer, 60)

# Puoi cambiare colore allo sfondo in qualsiasi momento:
FDx12Color(renderer, 0.07, 0.10, 0.18, 1.0)

# Mantiene il gioco aperto finché l'utente non chiude la finestra
FDx12Loop(renderer)
FDx12Free(renderer)`,
      },
      { type: 'heading', text: 'Come funzionano i colori (da 0.0 a 1.0) e il VSync' },
      {
        type: 'list',
        items: [
          '**Colori RGBA**: quattro numeri tra `0.0` (spento) e `1.0` (massimo) per rosso (`r`), verde (`g`), blu (`b`) e opacità (`a`). Se conosci un colore in scala `0..255`, ti basta dividerlo per `255.0` (es. `128 / 255.0` ≈ `0.5`).',
          '**VSync (`PBE_VSYNC_ON` / `PBE_VSYNC_OFF`)**: con `PBE_VSYNC_ON` i fotogrammi si allineano al monitor evitando tagli orizzontali nell’immagine; con `PBE_VSYNC_OFF` puoi spingere al massimo gli FPS.',
          '**Limite FPS (`FDx12SetFps`)**: impostare `60` o `120` evita che la scheda video lavori al 100% inutilmente su un gioco 2D leggero.',
        ],
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Metti sempre gli oggetti PRIMA di FDx12Loop(renderer)',
        text: '`FDx12Loop(renderer)` resta attivo finché il giocatore non chiude la finestra. Tutto ciò che vuoi far apparire all’avvio va creato **dopo `FDx12Init` e prima di `FDx12Loop`**. Quando la finestra si chiude, `FDx12Free(renderer)` libera pulitamente la scheda video.',
      },
    ],
  },
  {
    id: 'rect',
    index: 3,
    level: 1,
    title: '3. Disegna forme, stili e leggi la loro posizione (Rect)',
    short: 'Forme (Rect)',
    summary:
      'Crea rettangoli per personaggi, muri, barre vita e pulsanti; impara a modificarli, arrotondarli, aggiungere bordi e leggerne posizione e dimensioni.',
    prerequisiteText: 'Lezione 2 (Accendi lo schermo grafico).',
    introducedFunctions: [
      'FRect',
      'FRectRounded',
      'FRectMove',
      'FRectSize',
      'FRectScale',
      'FRectBounds',
      'FRectColor',
      'FRectCornerRadius',
      'FRectBorder',
      'FRectZ',
      'FRectShow',
      'FRectHide',
      'FRectExists',
      'FRectRemove',
    ],
    relatedModules: ['PBE_RECT'],
    blocks: [
      { type: 'heading', text: 'Creare, modificare e ordinare i livelli (Z) di un rettangolo' },
      {
        type: 'paragraph',
        text: 'Il rettangolo (`FRect`) è il mattone base di quasi ogni gioco 2D: ci costruisci piattaforme, muri, pulsanti, barre dell’energia e prototipi rapidi del giocatore. Gli assegni un **ID** (meglio salvarlo in una costante leggibile come `PLAYER = 1`), posizione `(x, y)`, dimensioni `(w, h)` e colore `(r, g, b, a)`. Con **`FRectZ(id, z)`** decidi subito chi sta dietro e chi sta davanti: valori negativi (es. `-20`) stanno sullo sfondo, `0..50` sono il piano di gioco e `900+` stanno sopra tutto per l’HUD!',
      },
      {
        type: 'code',
        label: 'Python · Forme, livelli Z, bordi, angoli e visibilità',
        code: `from PyBitEngine import (
    FRect, FRectRounded, FRectMove, FRectSize, FRectScale, FRectColor,
    FRectCornerRadius, FRectBorder, FRectZ, FRectHide, FRectShow, FRectRemove,
)

PLAYER = 1
WALL = 2

# ID, x, y, larghezza, altezza, r, g, b, opacità
FRect(PLAYER, 120, 100, 64, 64, 0.18, 0.72, 0.95, 1.0)
FRect(WALL, 320, 180, 220, 28, 0.35, 0.42, 0.55, 1.0)

# Ordine di disegno Z: numeri più alti stanno DAVANTI (es. giocatore sopra i muri/sfondi)
FRectZ(WALL, 0)
FRectZ(PLAYER, 10)

# Sposta, ridimensiona, scala (es. 1.2x) o cambia colore usando lo stesso ID
FRectMove(PLAYER, x=180, y=100)
FRectSize(PLAYER, w=72, h=72)
FRectScale(PLAYER, 1.15)
FRectColor(PLAYER, r=1.0, g=0.35, b=0.2)

# Stile curato senza immagini: angoli arrotondati (o subito con FRectRounded) e bordo
FRectCornerRadius(PLAYER, 14.0)
FRectRounded(3, 560, 100, 120, 44, 12.0, 0.20, 0.78, 0.56, 1.0)
FRectBorder(PLAYER, 3.0, color=(1.0, 1.0, 1.0, 1.0))

# Nascondere temporaneamente (es. menu o pausa) oppure eliminare del tutto:
FRectHide(WALL)
FRectShow(WALL)
FRectRemove(WALL)`,
      },
      { type: 'heading', text: 'Leggere dov’è un oggetto adesso (FRectBounds e FRectExists)' },
      {
        type: 'paragraph',
        text: 'In un gioco vero ti servirà spesso sapere **dove si trova il giocatore in questo istante** (per far partire un proiettile dal suo centro, o per controllare se un nemico esiste ancora). Usa `FRectExists(id)` e `FRectBounds(id)`: quest’ultima restituisce 5 valori `(rc, x, y, w, h)` dove `rc == PBE_OK` conferma che la lettura è riuscita.',
      },
      {
        type: 'code',
        label: 'Python · Controllare se esiste e leggerne i limiti',
        code: `from PyBitEngine import FRectExists, FRectBounds, PBE_OK

if FRectExists(PLAYER):
    rc, x, y, w, h = FRectBounds(PLAYER)
    if rc == PBE_OK:
        centro_x = x + w / 2
        centro_y = y + h / 2`,
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Dove vanno queste righe? + Prima regola per le prestazioni',
        text: 'Crea gli oggetti iniziali **dopo `FDx12Init(...)` e prima di `FDx12Loop(renderer)`**. Buona abitudine fin dal Livello 1: **non ricreare mai lo stesso rettangolo a ogni fotogramma** — crealo una volta sola all’avvio e aggiornalo con `FRectMove`, `FRectSize` o `FRectColor`!',
      },
    ],
  },
  {
    id: 'testo-sprite',
    index: 4,
    level: 1,
    title: '4. Scritte, Sprite, Sprite Sheet, Flag e Linee',
    short: 'Testi · Sprite · Linee',
    summary:
      'Mostra punteggi con FText, carica immagini PNG/JPG e Sprite Sheet con FSpriteCrop, usa i flag degli Sprite (flip e pixel art) e disegna linee stilizzate con FLine.',
    prerequisiteText: 'Lezione 3 (Disegna forme).',
    introducedFunctions: [
      'FText',
      'FTextContent',
      'FTextMove',
      'FTextSize',
      'FTextBounds',
      'FTextZ',
      'FTextShow',
      'FTextHide',
      'FTextCounter',
      'FTextCounterAdd',
      'FSpriteLoad',
      'FSprite',
      'FSpriteTex',
      'FSpriteSize',
      'FSpriteZ',
      'FSpriteFlags',
      'FSpriteCrop',
      'FSpriteSetTex',
      'FSpriteUnload',
      'FLine',
      'FLineColor',
      'FLineZ',
      'FLineHide',
      'FLineShow',
      'FLineDash',
      'FLineGradient',
    ],
    relatedModules: ['PBE_TEXT', 'PBE_SPRITE', 'PBE_LINE'],
    blocks: [
      { type: 'heading', text: 'Scritte, centratura precisa, livello Z e contatori' },
      {
        type: 'code',
        label: 'Python · Testo, centratura con FTextBounds, livello Z e contatore automatico',
        code: `from PyBitEngine import (
    FText, FTextContent, FTextMove, FTextSize, FTextBounds, FTextZ,
    FTextHide, FTextShow, FTextCounter, FTextCounterAdd,
)

# ID, x, y, testo, font Windows, grandezza, r, g, b
FText(20, 32, 24, "Ciao, gioco!", "Segoe UI", 32, 1.0, 1.0, 1.0)
FTextContent(20, "Premi un tasto per iniziare")
FTextSize(20, 28)
FTextZ(20, 920)  # Z alto = scritta sempre DAVANTI a pannelli e personaggi!

# Vuoi centrare una scritta al pixel esatto? Leggi la sua larghezza con FTextBounds:
rc, tx, ty, tw, th = FTextBounds(20)
if rc == 0:
    FTextMove(20, (1280.0 - tw) * 0.5, 320.0)

# Come per i rettangoli, puoi nascondere e mostrare una scritta al volo (es. Game Over):
FTextHide(20)
FTextShow(20)

# Per punteggi che cambiano spesso, il contatore aggiorna {} da solo:
FText(21, 32, 72, "Punti: 0", "Segoe UI", 26, 0.95, 0.85, 0.30)
FTextZ(21, 920)
FTextCounter(21, "Punti: {}", value=0)
FTextCounterAdd(21, 10)  # sullo schermo ora appare "Punti: 10"`,
      },
      { type: 'heading', text: 'Immagini (Sprite): `FSprite` diretto vs `FSpriteLoad` + `FSpriteTex` e Sprite Sheet' },
      {
        type: 'paragraph',
        text: 'Ci sono **due modi** per disegnare un’immagine e distinguerli subito ti evita un errore molto comune: per un’immagine singola puoi usare direttamente `FSprite(id, x, y, "assets/sfondo.png")`. Se invece vuoi **riutilizzare la stessa immagine per molti oggetti** (es. 50 monete, 20 nemici o uno **Sprite Sheet** a griglia), caricala **una volta sola** con `tex = FSpriteLoad("assets/hero_sheet.png")` e crea gli sprite passando l’ID numerico `tex` a **`FSpriteTex(id, x, y, tex)`**! Poi con `FSpriteCrop(id, x, y, w, h)` ritagli il singolo fotogramma in pixel e con `FSpriteSetTex` cambi immagine al volo.',
      },
      {
        type: 'code',
        label: 'Python · FSprite diretto vs FSpriteLoad + FSpriteTex e Sprite Sheet',
        code: `from PyBitEngine import (
    FSprite, FSpriteLoad, FSpriteTex, FSpriteSize, FSpriteZ, FSpriteCrop, FSpriteSetTex, FSpriteUnload,
)

# Modo A (rapido, 1 immagine unica): passi direttamente il percorso del file PNG
FSprite(29, 0, 0, "assets/sky.png", 1280, 720)
FSpriteZ(29, -100)

# Modo B (consigliato per personaggi, nemici e Sprite Sheet): carichi 1 volta, disegni con FSpriteTex
sheet = FSpriteLoad("assets/hero_sheet.png")
alt_tex = FSpriteLoad("assets/hero_hurt.png")
if sheet < 0:
    raise RuntimeError("Immagine non trovata: controlla il percorso")

FSpriteTex(30, 180, 120, sheet)
FSpriteSize(30, w=96, h=96)
FSpriteZ(30, 10)  # sopra sfondi (Z < 0) e sotto l'HUD (Z >= 900)

# Mostra solo il 2° fotogramma 32x32 dello Sprite Sheet (a partire da x=32, y=0)
FSpriteCrop(30, 32.0, 0.0, 32.0, 32.0)

# E se vuoi cambiare immagine (es. quando il giocatore viene colpito):
if alt_tex >= 0:
    FSpriteSetTex(30, alt_tex)

# Solo alla chiusura del gioco, libera le texture non più usate:
FSpriteUnload(sheet)`,
      },
      { type: 'heading', text: 'Flag degli Sprite (FSpriteFlags): specchiare e pixel art' },
      {
        type: 'paragraph',
        text: 'Come i flag della finestra nella Lezione 1, gli Sprite hanno **3 flag** combinabili con `|`: `SPRITE_FLIP_X` (specchia in orizzontale, così il personaggio guarda a sinistra senza disegnare un secondo PNG), `SPRITE_FLIP_Y` (capovolge in verticale) e `SPRITE_NEAREST` (mantiene i pixel netti senza sfocatura, perfetto per la **pixel art**).',
      },
      {
        type: 'paragraph',
        text: 'In **`FSpriteFlags(id, mask, flags)`**, **`mask`** dice «su quali interruttori voglio intervenire» (gli altri non cambiano!), e **`flags`** dice «quali di questi voglio ACCESI — metti `0` per spegnerli».',
      },
      {
        type: 'code',
        label: 'Python · Usare FSpriteFlags passo passo',
        code: `from PyBitEngine import FSpriteFlags, SPRITE_FLIP_X, SPRITE_NEAREST

# 1. Accende la pixel art nitida (tocca solo SPRITE_NEAREST)
FSpriteFlags(30, SPRITE_NEAREST, SPRITE_NEAREST)

# 2. Gira il personaggio a sinistra (SPRITE_NEAREST resta acceso!)
FSpriteFlags(30, SPRITE_FLIP_X, SPRITE_FLIP_X)

# 3. Torna verso destra (tocca solo SPRITE_FLIP_X e lo spegne con 0)
FSpriteFlags(30, SPRITE_FLIP_X, 0)

# 4. Accendi entrambi insieme con | (esattamente come nella Lezione 1):
both = SPRITE_FLIP_X | SPRITE_NEAREST
FSpriteFlags(30, both, both)`,
      },
      { type: 'heading', text: 'Linee vettoriali, opzioni `keyword-only`, tratteggi e laser sfumati (`FLine`)' },
      {
        type: 'paragraph',
        text: 'Con `FLine` passi una lista Python di punti `(x, y)`: 2 punti disegnano un segmento dritto, 3 o 4 punti una curva morbida, più di 4 punti una spezzata. Nota importante sulla firma: le opzioni di stile `cap=`, `join=`, `miter_limit=`, `tolerance=` e `closed=` vengono dopo `*` (**keyword-only**), quindi vanno scritte **sempre per nome** (es. `cap=PBE_LINE_CAP_ROUND`, `closed=True`). Puoi anche impostare il livello con `FLineZ`, renderla tratteggiata con `FLineDash` o sfumata con `FLineGradient`!',
      },
      {
        type: 'code',
        label: 'Python · Linea con stile keyword-only, sfumatura laser, livello Z e tratteggio',
        code: `from PyBitEngine import (
    FLine, FLineColor, FLineZ, FLineHide, FLineShow, FLineDash, FLineGradient,
    PBE_LINE_CAP_ROUND, PBE_LINE_JOIN_ROUND,
)

# Linea base da (80, 320) a (380, 320), spessa 6 px (cap/join/closed sempre per nome!)
FLine(
    40, [(80, 320), (380, 320)], width=6.0, color=(0.2, 0.9, 1.0, 1.0),
    cap=PBE_LINE_CAP_ROUND, join=PBE_LINE_JOIN_ROUND, closed=False,
)
FLineZ(40, 10)  # sempre visibile sopra pavimenti (Z < 0)

# Puoi cambiare colore o spegnere/riaccendere un laser al volo:
FLineColor(40, 1.0, 0.25, 0.38, 1.0)
FLineHide(40)
FLineShow(40)

# Sfumatura dall'inizio (0.0) alla fine (1.0): ciano -> magenta
FLineGradient(40, [(0.0, (0.2, 0.95, 1.0, 1.0)), (1.0, (1.0, 0.25, 0.75, 1.0))])

# Linea tratteggiata (12 px pieni, 6 px vuoti) per traiettorie o mirini:
FLine(41, [(80, 360), (380, 360)], width=3.0, color=(1.0, 1.0, 1.0, 0.8))
FLineDash(41, [12.0, 6.0], offset=0.0)`,
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Buona abitudine per le prestazioni (Livello 1)',
        text: 'Quando molti nemici o monete usano la stessa immagine, chiama **`FSpriteLoad` una sola volta all’avvio** e disegnali con `FSpriteTex` (così l’immagine entra in memoria video una volta sola!). Per punteggi e timer numerici preferisci `FTextCounter` + `FTextCounterAdd` al posto di ricostruire stringhe continuamente.',
      },
    ],
  },

  // =========================================================================
  // LIVELLO 2 · INTERMEDIO (Lezioni 05 – 12)
  // =========================================================================
  {
    id: 'input',
    index: 5,
    level: 2,
    title: '5. Tastiera, mouse, hover pulsanti ed eventi finestra',
    short: 'Tastiera · Mouse',
    summary:
      'Collega le tue funzioni Python a tastiera, clic, movimento/rotella del mouse, effetto hover sui pulsanti dei menu e ridimensionamento della finestra.',
    prerequisiteText:
      'Lezione 4 (Scritte, Sprite e Linee) — benvenuto nel Livello 2 (Intermedio)!',
    introducedFunctions: [
      'FNewKeyEvent',
      'FNewMouseEvent',
      'FNewMouseMoveEvent',
      'FNewMouseWheelEvent',
      'FNewWidgetMouseEvent',
      'FNewWidgetMouseEnterEvent',
      'FNewWidgetMouseLeaveEvent',
      'FNewRectMouseEvent',
      'FNewRectMouseEnterEvent',
      'FNewRectMouseLeaveEvent',
      'FEventMousePos',
      'FEventWidgetIsHovered',
      'FEventWidgetHitTest',
      'FNewWindowEvent',
      'FRemoveEvent',
      'FRemoveWindowEvents',
    ],
    relatedModules: ['PBE_EVENT'],
    blocks: [
      { type: 'heading', text: 'Cos’è una funzione callback (spiegato semplice)' },
      {
        type: 'paragraph',
        text: 'Finora abbiamo disegnato scene ferme. Per farle reagire usiamo una **callback**: è una normalissima funzione Python (`def ...:`) che **non chiami tu subito**, ma consegni a PyBitEngine dicendogli: «quando il giocatore preme questo tasto o passa col mouse su questo pulsante, esegui tu questa funzione».',
      },
      { type: 'heading', text: 'I flag degli eventi: quando scatta la tua funzione' },
      {
        type: 'list',
        items: [
          '**Tastiera**: `EVENT_PRESS` (appena premi), `EVENT_RELEASE` (appena lasci andare), `EVENT_REPEAT` (mentre tieni premuto), `EVENT_CLICKED` (pressione + rilascio).',
          '**Mouse**: `MOUSE_CLICKED`, `MOUSE_PRESS`, `MOUSE_RELEASE`, `MOUSE_DRAG_DROP` insieme al tasto `MOUSE_LEFT`, `MOUSE_RIGHT` o `MOUSE_MIDDLE`.',
          '**Finestra**: `WINDOW_RESIZE` (l’utente allarga o stringe la finestra: la callback riceve `(w, h)`), `WINDOW_ACTIVE` e `WINDOW_INACTIVE` (utili per mettere in pausa automatica il gioco se l’utente cambia finestra!).',
        ],
      },
      { type: 'heading', text: 'Tastiera, mouse, rotellina ed eventi finestra' },
      {
        type: 'code',
        label: 'Python · Tastiera, puntatore, rotellina e resize finestra',
        code: `from PyBitEngine import (
    FNewKeyEvent, FNewMouseEvent, FNewMouseMoveEvent, FNewMouseWheelEvent,
    FNewWindowEvent, FRemoveEvent, FWindowClose,
    EVENT_PRESS, KEY_ESCAPE, MOUSE_CLICKED, MOUSE_LEFT, WINDOW_RESIZE,
)

def esci():
    FWindowClose(window)

def clic_finestra(x, y):
    print("Clic sinistro a:", x, y)

def muovi_mouse(x, y):
    pass  # es. sposta un mirino personalizzato a (x, y)

def rotellina(x, y, delta):
    print("Rotellina mouse:", delta)  # positivo = su, negativo = giù

def ridimensiona(w, h):
    print("Nuova dimensione finestra:", w, h)

ev_esc = FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, window, esci)
FNewMouseEvent(MOUSE_CLICKED, window, MOUSE_LEFT, clic_finestra)
FNewMouseMoveEvent(muovi_mouse, window)
FNewMouseWheelEvent(rotellina, window)
FNewWindowEvent(WINDOW_RESIZE, window, ridimensiona)

# Se un giorno vuoi disattivare un evento registrato:
FRemoveEvent(ev_esc)`,
      },
      { type: 'heading', text: 'Pulsanti di menu con Hover, Cursore Mano e Scorciatoie Tipizzate' },
      {
        type: 'paragraph',
        text: 'Quando passi col mouse sopra un pulsante («GIOCA», «ESCI»), puoi illuminarlo e trasformare il puntatore in una manina (`PBE_CURSOR_HAND`). Oltre alla forma generica `FNewWidgetMouse*Event(PBE_WIDGET_RECT, id, ...)`, PyBitEngine offre le **scorciatoie tipizzate** ancora più corte per ogni tipo (`FNewRectMouseEnterEvent`, `FNewRectMouseLeaveEvent`, `FNewRectMouseEvent`, e analoghe per `Sprite`, `Text`, `Line` e `MediaGif`)!',
      },
      {
        type: 'code',
        label: 'Python · Pulsante interattivo con Hover, Cursore Mano e Polling istantaneo',
        code: `from PyBitEngine import (
    FNewRectMouseEvent, FNewRectMouseEnterEvent, FNewRectMouseLeaveEvent,
    FNewWidgetMouseEvent, FNewWidgetMouseEnterEvent, FNewWidgetMouseLeaveEvent,
    FEventMousePos, FEventWidgetIsHovered, FEventWidgetHitTest,
    FWindowSetCursor, FWindowResetCursor, FRemoveWindowEvents,
    FRectColor, MOUSE_CLICKED, MOUSE_LEFT, PBE_WIDGET_RECT, PBE_CURSOR_HAND,
)

BTN_PLAY = 10

def hover_entra(x, y):
    FRectColor(BTN_PLAY, 0.25, 0.65, 1.0, 1.0)
    FWindowSetCursor(window, PBE_CURSOR_HAND)  # manina cliccabile!

def hover_esce():
    FRectColor(BTN_PLAY, 0.15, 0.45, 0.85, 1.0)
    FWindowResetCursor(window)                 # torna alla freccia

def avvia_partita(x, y):
    print("Partita avviata!")

# Forma breve consigliata per i Rect (niente PBE_WIDGET_RECT ripetuto):
FNewRectMouseEnterEvent(BTN_PLAY, hover_entra)
FNewRectMouseLeaveEvent(BTN_PLAY, hover_esce)
FNewRectMouseEvent(BTN_PLAY, MOUSE_CLICKED, MOUSE_LEFT, avvia_partita)

# Equivale esattamente alla forma generica valida per qualsiasi tipo widget:
# FNewWidgetMouseEnterEvent(PBE_WIDGET_RECT, BTN_PLAY, hover_entra)
# FNewWidgetMouseLeaveEvent(PBE_WIDGET_RECT, BTN_PLAY, hover_esce)
# FNewWidgetMouseEvent(PBE_WIDGET_RECT, BTN_PLAY, MOUSE_CLICKED, MOUSE_LEFT, avvia_partita)

# Polling istantaneo nel game loop (senza dover salvare variabili globali!):
pos = FEventMousePos(window)
if pos is not None:
    mx, my = pos
    if FEventWidgetHitTest(PBE_WIDGET_RECT, BTN_PLAY, mx, my, window):
        pass  # il punto (mx, my) cade dentro il pulsante (compensa camera e parallasse!)
if FEventWidgetIsHovered(PBE_WIDGET_RECT, BTN_PLAY, window):
    pass  # True se il mouse è attualmente sopra BTN_PLAY

# Alla chiusura o al cambio schermata, rimuovi tutti gli eventi della finestra in 1 colpo:
# FRemoveWindowEvents(window)`,
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Tre errori classici da evitare con gli eventi',
        text: '1) Scrivi sempre il nome della funzione **senza `()`** (es. `esci`, NON `esci()`, altrimenti viene eseguita subito!). 2) Registra gli eventi prima del loop. 3) Se tieni un `set` di tasti premuti per camminare, svuotalo su `WINDOW_INACTIVE` così il personaggio non resta bloccato in corsa se premi `Alt+Tab`!',
      },
    ],
  },
  {
    id: 'movimento',
    index: 6,
    level: 2,
    title: '6. Movimento fluido, animazioni native e flag degli assi',
    short: 'Movimento · Assi',
    summary:
      'Unisci i tasti della Lezione 5 al movimento fluido in pixel al secondo usando i flag degli assi, e scopri inseguimenti, pattugliamenti casuali e cicli di colore.',
    prerequisiteText: 'Lezione 5 (Tastiera e mouse).',
    introducedFunctions: [
      'FRectMoving',
      'FRectStop',
      'FRectGoTo',
      'FRectFollow',
      'FRectRandomMove',
      'FRectColoring',
      'FRectTransparencyTo',
      'FRectSizing',
    ],
    relatedModules: ['PBE_RECT', 'PBE_SPRITE', 'PBE_TEXT', 'PBE_LINE'],
    blocks: [
      { type: 'heading', text: 'Muovere il giocatore con i tasti (Premi -> Parti, Rilascia -> Fermati)' },
      {
        type: 'paragraph',
        text: 'Quando premi un tasto dici all’oggetto **"muoviti a 220 pixel al secondo"** con `FRectMoving`, e quando rilasci il tasto lo fermi con `FRectStop`. Il motore aggiorna la posizione in modo fluidissimo indipendentemente dagli FPS del PC!',
      },
      { type: 'heading', text: 'I flag degli assi: X, Y oppure entrambi con |' },
      {
        type: 'paragraph',
        text: 'Esattamente come i flag della finestra e degli Sprite, scegli l’asse con `RECT_MOVE_X` (destra/sinistra) e `RECT_MOVE_Y` (su/giù). Se vuoi agire su **entrambi gli assi insieme**, li unisci con **`|`**: `RECT_MOVE_X | RECT_MOVE_Y`.',
      },
      {
        type: 'code',
        label: 'Python · Controllo fluido con i tasti D e A',
        code: `from PyBitEngine import (
    FNewKeyEvent, EVENT_PRESS, EVENT_RELEASE, KEY_D, KEY_A,
    FRectMoving, FRectStop, RECT_MOVE_X,
)

# Velocità positiva = destra; negativa = sinistra
def vai_destra():
    FRectMoving(PLAYER, RECT_MOVE_X, 220)

def vai_sinistra():
    FRectMoving(PLAYER, RECT_MOVE_X, -220)

def ferma_orizzontale():
    FRectStop(PLAYER, RECT_MOVE_X)

FNewKeyEvent(EVENT_PRESS, KEY_D, window, vai_destra)
FNewKeyEvent(EVENT_RELEASE, KEY_D, window, ferma_orizzontale)
FNewKeyEvent(EVENT_PRESS, KEY_A, window, vai_sinistra)
FNewKeyEvent(EVENT_RELEASE, KEY_A, window, ferma_orizzontale)`,
      },
      { type: 'heading', text: 'Inseguimenti, nemici vaganti, pulsazioni colore e dissolvenze' },
      {
        type: 'code',
        label: 'Python · Animazioni native senza cicli manuali',
        code: `from PyBitEngine import (
    FRectGoTo, FRectFollow, FRectRandomMove, FRectColoring,
    FRectTransparencyTo, FRectSizing, RECT_MOVE_X, RECT_MOVE_Y,
)

# Va verso TARGET in X e Y a 180 px/s e si ferma appena arrivato
FRectGoTo(PLAYER, TARGET, RECT_MOVE_X | RECT_MOVE_Y, 180)

# Un nemico insegue continuamente PLAYER
FRectFollow(ENEMY, PLAYER, RECT_MOVE_X | RECT_MOVE_Y, 120)

# Una lucciola o nemico si muove in direzioni casuali a 90 px/s
FRectRandomMove(FIREFLY, RECT_MOVE_X | RECT_MOVE_Y, 90)

# Fa lampeggiare un power-up alternando due colori ogni 0.35 secondi
FRectColoring(COIN, 0.35, [(1.0, 0.85, 0.15, 1.0), (1.0, 0.55, 0.10, 1.0)])

# Sfuma la trasparenza fino a 0.25, o allarga/restringe in px/s
FRectTransparencyTo(PLAYER, 0.25, 0.8)
FRectSizing(PLAYER, w=30, h=30)`,
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Valgono per tutti gli oggetti!',
        text: 'Le stesse identiche funzioni e gli stessi flag assi esistono anche per le immagini (`FSpriteMoving` con `SPRITE_MOVE_X | SPRITE_MOVE_Y`), i testi (`FTextMoving`), le GIF (`FMediaGifMoving`) e le linee (`FLineMoving`).',
      },
    ],
  },
  {
    id: 'collisioni',
    index: 7,
    level: 2,
    title: '7. Collisioni: muri solidi, tocchi, bordi e laser',
    short: 'Collisioni · Bordi',
    summary:
      'Rileva quando il giocatore raccoglie una moneta, urta un muro, tocca un bordo della finestra (leggendo i flag con &) o attraversa un raggio laser.',
    prerequisiteText: 'Lezione 6 (Movimento fluido).',
    introducedFunctions: [
      'FRectCollider',
      'FRectColliderStatic',
      'FRectColliderStop',
      'FRectHitTest',
      'FRectWindowCollider',
      'FNewRectWindowEvent',
      'FWorldIntersects',
      'FLineIntersectsRect',
    ],
    relatedModules: ['PBE_RECT', 'PBE_EVENT', 'PBE_WORLD', 'PBE_LINE'],
    blocks: [
      { type: 'heading', text: 'Trigger (monete) vs ostacoli fissi (muri)' },
      {
        type: 'paragraph',
        text: 'Con `FRectCollider` rilevi il contatto tra due rettangoli e fai scattare una tua funzione (es. raccogliere una moneta o subire un colpo). Con `FRectColliderStatic` registri un ostacolo fisso come un muro o un pavimento. **Regola fondamentale**: ogni ID passato come **primo argomento** (sorgente) possiede **1 solo slot collider attivo** — quindi per moneta e muro usa due sorgenti diverse (`COIN` verso `PLAYER` e `PLAYER` verso `WALL`)!',
      },
      {
        type: 'code',
        label: 'Python · Contatti tra rettangoli (1 slot per sorgente) e disattivazione',
        code: `from PyBitEngine import (
    FRectCollider, FRectColliderStatic, FRectColliderStop, FRectStop,
)

def raccogli_moneta():
    print("Moneta raccolta!")

def urto_muro():
    FRectStop(PLAYER)  # ferma il giocatore contro il muro

# Regola dello slot: usa sorgenti distinte (COIN e PLAYER) così non si sovrascrivono!
# Passa color=(...) per tenere visibile il secondo oggetto; color=None = hitbox invisibile.
FRectCollider(COIN, PLAYER, raccogli_moneta, color=(0.22, 0.78, 0.98, 1.0))
FRectColliderStatic(PLAYER, WALL, urto_muro, color=(0.35, 0.42, 0.55, 1.0))

# Disattiva la collisione quando non serve più (es. moneta raccolta):
FRectColliderStop(COIN, PLAYER)`,
      },
      { type: 'heading', text: 'Flag dei bordi della finestra (e come leggere un flag con &)' },
      {
        type: 'paragraph',
        text: 'Vuoi impedire al giocatore di uscire dallo schermo o far rimbalzare una pallina sui bordi? Con `FNewRectWindowEvent` combini con `|` due flag: **quando** avvisarti (`RECT_WINDOW_TOUCH` appena tocca il bordo, oppure `RECT_WINDOW_EXIT` se esce del tutto) e **se vuoi sapere quale bordo** (`RECT_WINDOW_WITH_INFO` oppure `RECT_WINDOW_NO_INFO`).',
      },
      {
        type: 'paragraph',
        text: 'Con `RECT_WINDOW_WITH_INFO`, la tua funzione riceve `edges`, che contiene i flag dei bordi toccati (`RECT_EDGE_LEFT`, `RECT_EDGE_RIGHT`, `RECT_EDGE_TOP`, `RECT_EDGE_BOTTOM`). Per chiedere «il bordo sinistro o destro è acceso?» usi il gemello di `|`, cioè l’operatore **`&`**:',
      },
      {
        type: 'code',
        label: 'Python · Controllare quale bordo della finestra è stato toccato',
        code: `from PyBitEngine import (
    FNewRectWindowEvent, FRectWindowCollider, FRectStop,
    RECT_WINDOW_TOUCH, RECT_WINDOW_WITH_INFO,
    RECT_EDGE_LEFT, RECT_EDGE_RIGHT, RECT_MOVE_X,
)

def tocca_bordo(edges):
    # L'operatore & chiede: questo singolo flag è acceso dentro edges?
    if edges & RECT_EDGE_LEFT or edges & RECT_EDGE_RIGHT:
        FRectStop(PLAYER, RECT_MOVE_X)

mask = RECT_WINDOW_TOUCH | RECT_WINDOW_WITH_INFO
FNewRectWindowEvent(mask, PLAYER, tocca_bordo)

# Scorciatoia rapida se vuoi solo una callback diretta quando il Rect tocca i bordi:
FRectWindowCollider(PLAYER, win, tocca_bordo)`,
      },
      { type: 'heading', text: 'Controlli istantanei: mouse, tipi diversi e laser' },
      {
        type: 'list',
        items: [
          '`FRectHitTest(id, x, y)`: restituisce `True` se il punto `(x, y)` (es. il cursore del mouse) è dentro quel rettangolo.',
          '`FWorldIntersects(PBE_WORLD_RECT, PLAYER, PBE_WORLD_SPRITE, 30)`: restituisce `True` se due oggetti **anche di tipo diverso** (es. Rettangolo vs Sprite) si stanno toccando ora.',
          '`FLineIntersectsRect(40, x, y, w, h)`: restituisce `True` se una linea/laser (ID `40`) taglia il rettangolo `(x, y, w, h)` — perfetto per trappole laser o linee di vista dei nemici!',
        ],
      },
    ],
  },
  {
    id: 'gif-audio',
    index: 8,
    level: 2,
    title: '8. GIF animate, musica ed effetti sonori completi',
    short: 'GIF · Audio',
    summary:
      'Controlla animazioni GIF (velocità, pausa, fotogramma, flag) e gestisci tutta la colonna sonora di un gioco vero: musica in loop, pausa, ripresa ed effetti sovrapposti.',
    prerequisiteText:
      'Lezione 7 (Collisioni) — ora hai già sbloccato anche il Gioco 1 (Facile) nella sezione Guide & 3 Giochi!',
    introducedFunctions: [
      'FMediaGifLoad',
      'FMediaGifSprite',
      'FMediaGifFlags',
      'FMediaGifPause',
      'FMediaGifResume',
      'FMediaGifSetSpeed',
      'FMediaGifSetFrame',
      'FAudioInit',
      'FAudioLoadWav',
      'FAudioLoadMp3',
      'FAudioStart',
      'FAudioPlayOneShot',
      'FAudioPause',
      'FAudioResume',
      'FAudioStop',
      'FAudioIsPlaying',
      'FAudioSetVolume',
      'FAudioSetPan',
      'FAudioUnload',
      'FAudioShutdown',
    ],
    relatedModules: ['PBE_MEDIA', 'PBE_AUDIO'],
    blocks: [
      { type: 'heading', text: 'GIF animate con controllo completo della riproduzione' },
      {
        type: 'paragraph',
        text: 'Se hai una GIF animata (una fiamma, una moneta che gira o un personaggio), la carichi con `FMediaGifLoad` e la piazzi sullo schermo con `FMediaGifSprite`. Puoi mettere in pausa l’animazione quando il gioco è in pausa (`FMediaGifPause` / `FMediaGifResume`), accelerarla o rallentarla (`FMediaGifSetSpeed`), saltare a un fotogramma preciso (`FMediaGifSetFrame`) e usare gli **stessi flag della Lezione 4** con `FMediaGifFlags`!',
      },
      {
        type: 'code',
        label: 'Python · GIF animata + controlli di riproduzione e flag',
        code: `from PyBitEngine import (
    FMediaGifLoad, FMediaGifSprite, FMediaGifFlags,
    FMediaGifPause, FMediaGifResume, FMediaGifSetSpeed, FMediaGifSetFrame,
    SPRITE_NEAREST,
)

gif_asset = FMediaGifLoad("assets/coin.gif")
if gif_asset >= 0:
    FMediaGifSprite(50, gif_asset, 240, 140, w=64, h=64, speed=1.0)
    FMediaGifFlags(50, SPRITE_NEAREST, SPRITE_NEAREST)
    FMediaGifSetSpeed(50, 1.5)  # 1.5x più veloce
    FMediaGifPause(50)          # congela (es. gioco in pausa)
    FMediaGifSetFrame(50, 0)    # torna al primo fotogramma
    FMediaGifResume(50)         # riparte`,
      },
      { type: 'heading', text: 'Colonna sonora completa: musica, pausa ed effetti sovrapposti' },
      {
        type: 'code',
        label: 'Python · Gestione audio completa per un gioco vero',
        code: `from PyBitEngine import (
    FAudioInit, FAudioLoadMp3, FAudioLoadWav,
    FAudioStart, FAudioPlayOneShot, FAudioPause, FAudioResume,
    FAudioStop, FAudioIsPlaying, FAudioSetVolume, FAudioSetPan,
    FAudioUnload, FAudioShutdown,
)

# 1. Accendi il sistema audio una sola volta all'avvio
FAudioInit()

# 2. Musica di sottofondo in loop continuo (MP3 o WAV)
music = FAudioLoadMp3("assets/music.mp3")
FAudioSetVolume(music, 0.5)   # 0.0 (muto) .. 1.0 (massimo)
FAudioStart(music, loop=True)

# 3. Controlli utili durante il menu Pausa o Game Over:
if FAudioIsPlaying(music):
    FAudioPause(music)
FAudioResume(music)

# 4. Effetto sonoro breve (suona anche più volte sovrapposte!)
shot = FAudioLoadWav("assets/shot.wav")
FAudioSetPan(shot, -0.25)     # -1.0 sinistra, 0.0 centro, +1.0 destra
FAudioPlayOneShot(shot, volume=0.8)

# 5. Alla chiusura del gioco: ferma, scarica e spegni l'audio
FAudioStop(music)
FAudioUnload(music)
FAudioUnload(shot)
FAudioShutdown()`,
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Regola d’oro per l’audio nei giochi',
        text: 'Usa `FAudioStart(..., loop=True)` per la musica di sottofondo, e `FAudioPlayOneShot(...)` per suoni brevi (salti, spari, monete raccolte una dopo l’altra) così non si troncano mai a vicenda!',
      },
    ],
  },
  {
    id: 'camera-hud',
    index: 9,
    level: 2,
    title: '9. Camera 2D, limiti mappa e HUD fisso',
    short: 'Camera · HUD',
    summary:
      'Esplora mappe più grandi della finestra con la telecamera, bloccala dentro i confini del livello con FDx12CameraBounds e tieni punteggio e vite inchiodati sullo schermo.',
    prerequisiteText: 'Lezione 8 (GIF e Audio).',
    introducedFunctions: [
      'FDx12CameraFollow',
      'FDx12CameraBounds',
      'FDx12CameraZoom',
      'FDx12CameraShake',
      'FDx12ScreenToWorld',
      'FDx12WorldToScreen',
      'FRectSpace',
      'FTextSpace',
    ],
    relatedModules: ['PBE_DX12', 'PBE_RECT', 'PBE_TEXT'],
    blocks: [
      { type: 'heading', text: 'La regola d’oro: Mondo di gioco vs Interfaccia (HUD)' },
      {
        type: 'paragraph',
        text: 'Appena crei una mappa più grande della finestra e fai seguire il giocatore dalla telecamera (`FDx12CameraFollow`), devi sempre separare **ciò che scorre con la mappa** da **ciò che resta fisso sullo schermo** (punteggio, cuori, barra vita, minimappa):',
      },
      {
        type: 'compare',
        items: [
          {
            title: 'PBE_SPACE_WORLD (Mondo)',
            text: 'L’oggetto fa parte del livello: scorre quando la telecamera si sposta e si ingrandisce con lo zoom. Ideale per giocatore, muri, nemici e pavimenti.',
          },
          {
            title: 'PBE_SPACE_HUD (Schermo fisso)',
            text: 'L’oggetto resta inchiodato alle coordinate della finestra ignorando telecamera e zoom. Ideale per punteggio, cuori, pulsanti e menu.',
          },
        ],
      },
      { type: 'heading', text: 'Telecamera morbida, confini della mappa e coordinate mouse' },
      {
        type: 'paragraph',
        text: 'Un trucco fondamentale dei giochi 2D professionisti è **`FDx12CameraBounds`**: impedisce alla telecamera di oltrepassare i bordi del tuo livello (es. `0..2400` in X e `0..1400` in Y), così il giocatore non vede mai lo sfondo vuoto fuori mappa!',
      },
      {
        type: 'code',
        label: 'Python · Camera 2D, Bounds, Zoom, Shake e conversione coordinate',
        code: `from PyBitEngine import (
    FDx12CameraFollow, FDx12CameraBounds, FDx12CameraZoom, FDx12CameraShake,
    FDx12ScreenToWorld, FDx12WorldToScreen,
    FRectSpace, FTextSpace, PBE_WORLD_RECT, PBE_SPACE_WORLD, PBE_SPACE_HUD,
)

# Il giocatore vive nella mappa; il punteggio (ID 21) resta fisso in HUD
FRectSpace(PLAYER, PBE_SPACE_WORLD)
FTextSpace(21, PBE_SPACE_HUD)

# Segue PLAYER in modo fluido, restando dentro una mappa 2400x1400
FDx12CameraFollow(renderer, PBE_WORLD_RECT, PLAYER, smooth=8.0)
FDx12CameraBounds(renderer, True, 0.0, 0.0, 2400.0, 1400.0)
FDx12CameraZoom(renderer, 1.25)

# Scossa breve su un colpo o esplosione
FDx12CameraShake(renderer, amplitude=10.0, duration=0.25)

# Da clic del mouse (schermo) -> punto nella mappa (es. dove sparare):
wx, wy = FDx12ScreenToWorld(renderer, 400.0, 260.0)
# E viceversa, da posizione nel mondo -> pixel sullo schermo (es. fumetto HUD):
sx, sy = FDx12WorldToScreen(renderer, wx, wy)`,
      },
    ],
  },
  {
    id: 'proporzioni-multipc',
    index: 10,
    level: 2,
    title: '10. Proporzioni su qualsiasi PC: risoluzione virtuale, 16:9 / 21:9 e HUD adattivo',
    short: 'Proporzioni · Multi-PC',
    summary:
      'Fai in modo che il tuo gioco si veda proporzionato e nitido su ogni schermo — portatili 1366×768, monitor 16:9, ultrawide 21:9 e schermi 4K — senza mai schiacciare o tagliare nulla.',
    prerequisiteText: 'Lezione 9 (Camera 2D e HUD fisso).',
    introducedFunctions: [
      'FDx12CameraLookAt',
      'FDx12CameraZoom',
      'FDx12ScreenToWorld',
      'FNewWindowEvent',
      'FRectSpace',
      'FTextSpace',
    ],
    relatedModules: ['PBE_DX12', 'PBE_EVENT', 'PBE_RECT', 'PBE_TEXT'],
    blocks: [
      { type: 'heading', text: 'Il problema classico: «Sul mio PC funziona, su quello di un amico è tagliato!»' },
      {
        type: 'paragraph',
        text: 'Molti principianti posizionano muri e pulsanti usando i pixel fissi del proprio schermo (es. `1920×1080`). Appena qualcun altro apre il gioco su un portatile `1366×768` o ridimensiona la finestra, metà arena esce fuori schermo! La soluzione usata in tutti i giochi moderni è semplicissima: **scegli una sola risoluzione virtuale di progetto** (consigliata **`1280×720`**) per costruire tutto il livello, e lascia alla **Camera 2D** il compito di scalare il mondo in automatico su qualunque monitor.',
      },
      { type: 'heading', text: 'Le 3 strategie di proporzione (scegli quella giusta per il tuo genere)' },
      {
        type: 'compare',
        items: [
          {
            title: 'Fit Uniforme (Consigliato)',
            text: '`zoom = min(w / 1280.0, h / 720.0)` — Garantisce che l’intera area sicura `1280×720` sia **sempre 100% visibile** senza deformare le proporzioni su 16:9, 21:9 e 4:3.',
          },
          {
            title: 'Altezza Fissa (Ultrawide 21:9)',
            text: '`zoom = h / 720.0` — Mantiene sempre la stessa altezza verticale visibile e sfrutta tutto lo spazio extra ai lati sui monitor larghi (ottimo per platform, RPG e shooter).',
          },
        ],
      },
      {
        type: 'paragraph',
        text: 'Se invece stai creando un gioco in **pixel-art** (es. base `480×270`), usa lo **zoom a numeri interi**: `zoom = float(max(1, int(min(w / 480.0, h / 270.0))))` insieme al flag `SPRITE_NEAREST` visto nella Lezione 4, così ogni pixel rimane quadrato e nitidissimo.',
      },
      { type: 'heading', text: 'Le 3 regole pratiche per proporzioni perfette e HUD leggibile' },
      {
        type: 'list',
        ordered: true,
        items: [
          '**Ascolta `WINDOW_RESIZE` con `FNewWindowEvent`**: ogni volta che il giocatore ridimensiona la finestra o passa a schermo intero, ricalcola subito `zoom` con `FDx12CameraZoom` e centra la camera su `(640, 360)` con `FDx12CameraLookAt` (se non stai già seguendo il giocatore).',
          '**Ancora l’HUD ai bordi reali della finestra (`w`, `h`)**: gli elementi in `PBE_SPACE_HUD` ignorano lo zoom della camera! Calcola un `hud_scale = max(0.75, min(w / 1280.0, h / 720.0))` e riposiziona testi e barre vita con margini proporzionali (`margin = 20 * hud_scale`, angolo destro `w - margin - larghezza`).',
          '**Converti sempre i clic del mouse con `FDx12ScreenToWorld`**: il mouse restituisce pixel reali della finestra. Passandoli dentro `FDx12ScreenToWorld(dx, mx, my)` ottieni sempre la coordinata esatta dentro il tuo mondo `1280×720`, indipendentemente da zoom, monitor 4K o DPI Windows!',
        ],
      },
      {
        type: 'code',
        label: 'Python · Adattamento automatico Multi-PC su WINDOW_RESIZE + HUD + Mouse',
        code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FDx12CameraZoom, FDx12CameraLookAt, FDx12ScreenToWorld,
    FRect, FRectMove, FRectSpace, FRectZ, FText, FTextMove, FTextSize, FTextSpace, FTextZ,
    FNewWindowEvent, FNewMouseEvent, FNewKeyEvent, FWindowClose,
    PBE_WINDOWED, PBE_SPACE_WORLD, PBE_SPACE_HUD,
    WINDOW_RESIZE, MOUSE_PRESS, MOUSE_LEFT, EVENT_PRESS, KEY_ESCAPE,
)

BASE_W, BASE_H = 1280.0, 720.0

win = FWindow(None, "Proporzioni Multi-PC", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.05, 0.07, 0.12, 1.0)

# Mondo progettato SEMPRE in coordinate fisse 1280x720 (sfondo esteso di +/-300 px per 21:9!)
FRect(1, -300, -300, BASE_W + 600, BASE_H + 600, 0.07, 0.10, 0.17, 1.0); FRectZ(1, -20)
FRect(2, 0, 0, BASE_W, BASE_H, 0.11, 0.15, 0.24, 1.0); FRectZ(2, -10)
FRect(10, 600, 320, 80, 80, 0.22, 0.78, 0.98, 1.0); FRectZ(10, 10)
for rid in (1, 2, 10):
    FRectSpace(rid, PBE_SPACE_WORLD)

# HUD ancorato agli angoli reali della finestra (Z = 920 sempre sopra il mondo)
FText(90, 24, 20, "Punti: 0", "Segoe UI", 26, 1.0, 0.92, 0.35); FTextZ(90, 920)
FText(91, 960, 20, "Vita: 100%", "Segoe UI", 26, 0.45, 0.95, 0.65); FTextZ(91, 920)
FTextSpace(90, PBE_SPACE_HUD)
FTextSpace(91, PBE_SPACE_HUD)

def adatta_schermo(w, h):
    if w <= 0 or h <= 0:
        return
    # Strategia Fit Uniforme: tutta l'arena 1280x720 entra sempre senza tagli!
    zoom = min(w / BASE_W, h / BASE_H)
    FDx12CameraZoom(dx, zoom)
    FDx12CameraLookAt(dx, BASE_W * 0.5, BASE_H * 0.5)

    # Scala e ri-ancora l'HUD in base alle dimensioni reali della finestra
    hud_scale = max(0.75, min(zoom, 2.0))
    margin = 22.0 * hud_scale
    font_px = max(16.0, 26.0 * hud_scale)
    FTextSize(90, font_px)
    FTextSize(91, font_px)
    FTextMove(90, margin, margin)
    FTextMove(91, w - margin - 150.0 * hud_scale, margin)

def on_click(mx, my):
    wx, wy = FDx12ScreenToWorld(dx, mx, my)
    FRectMove(10, wx - 40.0, wy - 40.0)

adatta_schermo(1280, 720)
FNewWindowEvent(WINDOW_RESIZE, win, adatta_schermo)
FNewMouseEvent(MOUSE_PRESS, win, MOUSE_LEFT, on_click)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)`,
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Trucco da professionisti per monitor ultrawide 21:9',
        text: 'Estendi sempre il pavimento o lo sfondo di circa **±300 pixel** oltre l’area sicura `1280×720` (come nel `FRect(1, -300, -300, ...)` qui sopra): così su monitor larghi 21:9 o 4:3 non si vedranno mai bordi vuoti indesiderati!',
      },
    ],
  },
  {
    id: 'gioco-vero',
    index: 11,
    level: 2,
    title: '11. Come si costruisce un gioco vero: Architettura, Stati, Cartelle e Salvataggi',
    short: 'Gioco Vero · Stati',
    summary:
      'Organizza un gioco completo come un vero sviluppatore: struttura pulita delle cartelle, fasce ID ordinate, stati (Menu, Gioco, Pausa, Game Over), Game Loop con delta time e salvataggi JSON.',
    prerequisiteText: 'Lezioni 0–10 (hai già tutta la base grafica, input e proporzioni!).',
    introducedFunctions: ['FDx12Alive', 'FDx12PollEvents', 'FDx12Draw'],
    relatedModules: ['PBE_DX12', 'PBE_EVENT', 'PBE_RECT', 'PBE_TEXT'],
    blocks: [
      { type: 'heading', text: 'Quando basta FDx12Loop e quando serve il Game Loop controllato' },
      {
        type: 'compare',
        items: [
          {
            title: 'FDx12Loop(renderer) — Automatico',
            text: 'Perfetto per prototipi, menu e giochi basati solo su eventi (`FNewKeyEvent`) e animazioni native (`FRectMoving`, `FRectCollider`). Scrivi pochissimo codice.',
          },
          {
            title: 'FDx12PollEvents + FDx12Draw — Controllato',
            text: 'Indispensabile per **giochi veri** con timer, cooldown degli spari, gravità/salto, ondate di nemici, IA personalizzata e cambio schermate in tempo reale!',
          },
        ],
      },
      { type: 'heading', text: 'Le 4 regole d’oro per progettare un gioco vero e pulito' },
      {
        type: 'list',
        ordered: true,
        items: [
          '**Organizza gli ID per fasce numeriche**: non inventare numeri a caso! Usa costanti chiare: `PLAYER = 1`, muri `100..199`, monete `200..299`, proiettili `1000..1999`, nemici `2000..2999`, testi HUD `900..999`. Così non sovrascrivi mai un oggetto per errore.',
          '**Usa una variabile di Stato (`state`)**: un gioco vero ha sempre stati ben separati (`"MENU"`, `"PLAYING"`, `"PAUSED"`, `"GAME_OVER"`). Quando cambi stato, mostri o nascondi i gruppi di oggetti e fermi i movimenti/suoni.',
          '**Moltiplica sempre velocità e timer per `dt` (delta time)**: `dt` è quanti secondi sono passati dall’ultimo fotogramma (es. `0.016` a 60 FPS). Scrivere `x += velocita * dt` con `dt = min(now - last, 0.05)` garantisce la **stessa velocità** su monitor a 60 Hz e 240 Hz e impedisce salti assurdi se trascini la finestra!',
          '**Separa il progetto in cartelle pulite**: tieni `main.py` (avvio e loop), una cartella `src/` (es. `player.py`, `levels.py`, `save_data.py`), `assets/` (PNG, GIF, WAV, MP3) e `saves/` (record e impostazioni in JSON).',
        ],
      },
      { type: 'heading', text: 'Scheletro reale di un gioco completo con Stati, Pausa, Timer e Salvataggio Record JSON' },
      {
        type: 'code',
        label: 'Python · Architettura completa con Stati, Delta Time e Record salvato in JSON',
        code: `import json
import time
from pathlib import Path
from PyBitEngine import (
    FWindow, FWindowClose, PBE_WINDOWED,
    FDx12Init, FDx12SetFps, FDx12Alive, FDx12PollEvents, FDx12Draw, FDx12Free,
    FRect, FRectMove, FRectHide, FRectShow,
    FText, FTextContent, FTextHide, FTextShow,
    FNewKeyEvent, EVENT_PRESS, EVENT_RELEASE,
    KEY_A, KEY_D, KEY_SPACE, KEY_P, KEY_R, KEY_ESCAPE,
)

# 1. Fasce ID ordinate e percorso salvataggio sicuro
PLAYER = 1
HUD_SCORE = 900
HUD_MSG = 901
SAVE_FILE = Path("saves/highscore.json")

def carica_record():
    if SAVE_FILE.exists():
        try:
            data = json.loads(SAVE_FILE.read_text(encoding="utf-8"))
            return int(data.get("best_score", 0))
        except (ValueError, OSError):
            return 0
    return 0

def salva_record(best_score):
    SAVE_FILE.parent.mkdir(parents=True, exist_ok=True)
    SAVE_FILE.write_text(json.dumps({"best_score": int(best_score)}, indent=2), encoding="utf-8")

win = FWindow(None, "Arcade Starter", 80, 60, 960, 540, PBE_WINDOWED)
dx = FDx12Init(win, 0.05, 0.07, 0.12, 1.0)
FDx12SetFps(dx, 60)

# 2. Stato del gioco in un dizionario pulito
game = {
    "state": "MENU",      # "MENU" | "PLAYING" | "PAUSED" | "GAME_OVER"
    "px": 450.0,
    "dir_x": 0,
    "score": 0,
    "best": carica_record(),
    "spawn_timer": 0.0,
}

FRect(PLAYER, game["px"], 440, 56, 56, 0.2, 0.78, 1.0, 1.0)
FRectHide(PLAYER)
FText(HUD_SCORE, 24, 20, f"Punti: 0  |  Record: {game['best']}", "Segoe UI", 24, 1.0, 0.9, 0.3)
FText(
    HUD_MSG, 240, 230, "Premi SPAZIO per iniziare", "Segoe UI", 30, 1.0, 1.0, 1.0
)

def aggiorna_hud():
    FTextContent(HUD_SCORE, f"Punti: {game['score']}  |  Record: {game['best']}")

def inizia_o_riavvia():
    game["state"] = "PLAYING"
    game["px"] = 450.0
    game["score"] = 0
    game["spawn_timer"] = 0.0
    FRectMove(PLAYER, game["px"], 440)
    FRectShow(PLAYER)
    aggiorna_hud()
    FTextHide(HUD_MSG)

def premi_spazio():
    if game["state"] in ("MENU", "GAME_OVER"):
        inizia_o_riavvia()

def toggle_pausa():
    if game["state"] == "PLAYING":
        game["state"] = "PAUSED"
        FTextContent(HUD_MSG, "PAUSA - Premi P per continuare")
        FTextShow(HUD_MSG)
    elif game["state"] == "PAUSED":
        game["state"] = "PLAYING"
        FTextHide(HUD_MSG)

def destra_giu(): game["dir_x"] = 1
def sinistra_giu(): game["dir_x"] = -1
def ferma_x(): game["dir_x"] = 0
def esci(): FWindowClose(win)

FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, premi_spazio)
FNewKeyEvent(EVENT_PRESS, KEY_P, win, toggle_pausa)
FNewKeyEvent(EVENT_PRESS, KEY_R, win, inizia_o_riavvia)
FNewKeyEvent(EVENT_PRESS, KEY_D, win, destra_giu)
FNewKeyEvent(EVENT_RELEASE, KEY_D, win, ferma_x)
FNewKeyEvent(EVENT_PRESS, KEY_A, win, sinistra_giu)
FNewKeyEvent(EVENT_RELEASE, KEY_A, win, ferma_x)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, esci)

# 3. Game Loop controllato frame per frame con delta time (dt)
last = time.perf_counter()
while FDx12Alive() and FDx12PollEvents(dx):
    now = time.perf_counter()
    dt = min(now - last, 0.05)  # protegge da salti se trascini la finestra
    last = now

    if game["state"] == "PLAYING":
        nuova_x = game["px"] + game["dir_x"] * 320.0 * dt
        game["px"] = max(20.0, min(884.0, nuova_x))
        FRectMove(PLAYER, game["px"], 440)

        game["spawn_timer"] += dt
        if game["spawn_timer"] >= 1.0:
            game["spawn_timer"] -= 1.0
            game["score"] += 10
            if game["score"] > game["best"]:
                game["best"] = game["score"]
                salva_record(game["best"])
            aggiorna_hud()

    FDx12Draw(dx)

FDx12Free(dx)`,
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Gioco 2 (Medio) pronto allo sblocco!',
        text: 'Con questa lezione hai tutte le basi di architettura e salvataggio. Se hai già completato Gioco 1 (Facile), completando questa verifica sblocchi subito il **Gioco 2 (Medio)**!',
      },
    ],
  },
  {
    id: 'game-feel-pooling',
    index: 12,
    level: 2,
    title: '12. Game Feel («Juice»), Object Pooling e Prestazioni 2D',
    short: 'Game Feel · Pooling',
    summary:
      'Scopri i segreti che rendono un gioco davvero divertente e reattivo (camera shake, hitstop, coyote time, i-frames) e impara l’Object Pooling per mantenere 60–240 FPS rock-solid.',
    prerequisiteText: 'Lezione 11 (Architettura di un gioco vero e Game Loop).',
    introducedFunctions: [
      'FDx12CameraShake',
      'FRectHide',
      'FRectShow',
      'FRectMove',
      'FRectColor',
      'FTextCounterAdd',
    ],
    relatedModules: ['PBE_DX12', 'PBE_RECT', 'PBE_TEXT'],
    blocks: [
      { type: 'heading', text: 'Cos’è il «Game Feel» (o Juice) e perché fa la differenza?' },
      {
        type: 'paragraph',
        text: 'Due giochi possono avere le stesse identiche regole, ma uno sembra rigido e noioso mentre l’altro ti incolla allo schermo. Il segreto si chiama **Game Feel** (o «Juice»): una serie di piccoli feedback fisici, visivi e sonori che reagiscono istantaneamente a ogni azione del giocatore:',
      },
      {
        type: 'list',
        items: [
          '**Screen Shake (`FDx12CameraShake`)**: una breve vibrazione della telecamera (`amplitude=8.0, duration=0.16`) quando colpisci un nemico, subisci un danno o fai un’esplosione trasmette subito peso e impatto.',
          '**Hitstop (micro-pausa d’impatto)**: congelare la logica di gioco per `0.04` – `0.06` secondi nell’istante esatto di un colpo critico (mentre la camera trema!) fa sembrare ogni attacco potentissimo — trucco usato in quasi tutti i giochi d’azione famosi.',
          '**Coyote Time & Input Buffering (per i salti nei platform)**: concedi `0.10` secondi di grazia per saltare anche appena usciti dal bordo di una piattaforma (**Coyote Time**), e ricorda la pressione del tasto salto `0.10` secondi prima di toccare terra (**Jump Buffer**) così il salto parte appena atterri.',
          '**Invincibilità temporanea (i-frames) e Flash colore**: dopo un danno, concedi `0.8` secondi di invulnerabilità alternando il colore del giocatore con `FRectColor` (bianco/normale), così il giocatore non perde 3 vite nello stesso decimo di secondo!',
        ],
      },
      { type: 'heading', text: 'Prestazioni Livello 2: Object Pooling (zero creazioni durante il gioco!)' },
      {
        type: 'paragraph',
        text: 'Se nel tuo sparatutto o survival crei un nuovo proiettile con `FRect(...)` e lo distruggi con `FRectRemove(...)` decine di volte al secondo, costringi motore e memoria a lavorare continuamente. La tecnica usata dai professionisti è l’**Object Pooling**: all’avvio del livello crei in anticipo un «magazzino» fisso (es. **40 proiettili**, ID `1000..1039`) e li tieni nascosti con `FRectHide`. Quando spari, peschi il primo slot libero, lo piazzi con `FRectMove` e lo mostri con `FRectShow`. Quando esce dallo schermo o colpisce un bersaglio, lo rimetti in magazzino con `FRectHide`!',
      },
      {
        type: 'code',
        label: 'Python · Object Pool di proiettili + Hitstop + Camera Shake + Distanza veloce',
        code: `from PyBitEngine import (
    FRect, FRectMove, FRectHide, FRectShow, FRectColor,
    FDx12CameraShake, FTextCounterAdd,
)

# 1. Pre-alloca una volta sola all'avvio 40 proiettili nascosti (ID 1000..1039)
POOL_START = 1000
POOL_SIZE = 40
bullets = []
for i in range(POOL_SIZE):
    bid = POOL_START + i
    FRect(bid, -100.0, -100.0, 12.0, 6.0, 1.0, 0.90, 0.25, 1.0)
    FRectHide(bid)
    bullets.append({"id": bid, "active": False, "x": 0.0, "y": 0.0, "vx": 0.0})

hitstop_timer = 0.0
invuln_timer = 0.0

def spara_dal_pool(start_x, start_y, speed_x=720.0):
    """Riutilizza il primo proiettile libero: zero allocazioni durante la partita!"""
    for b in bullets:
        if not b["active"]:
            b["active"] = True
            b["x"] = start_x
            b["y"] = start_y
            b["vx"] = speed_x
            FRectMove(b["id"], start_x, start_y)
            FRectShow(b["id"])
            return True
    return False

def colpo_a_segno(dx, score_id, bullet, enemy_x, enemy_y):
    """Feedback d'impatto: Hitstop + Camera Shake + Contatore nativo veloce."""
    global hitstop_timer
    bullet["active"] = False
    FRectHide(bullet["id"])
    hitstop_timer = 0.045                            # 45 ms di impatto secco
    FDx12CameraShake(dx, amplitude=9.0, duration=0.18)
    FTextCounterAdd(score_id, 50)

def aggiorna_frame(dx, dt, player_id, enemy_x, enemy_y, score_id):
    global hitstop_timer, invuln_timer

    # Durante l'hitstop congeliamo la simulazione per dare peso al colpo
    if hitstop_timer > 0.0:
        hitstop_timer = max(0.0, hitstop_timer - dt)
        return

    # Lampeggio invincibilità (i-frames) dopo aver subito un danno
    if invuln_timer > 0.0:
        invuln_timer = max(0.0, invuln_timer - dt)
        lampeggia = int(invuln_timer * 18) % 2 == 0
        if lampeggia:
            FRectColor(player_id, 1.0, 1.0, 1.0, 1.0)
        else:
            FRectColor(player_id, 0.22, 0.78, 0.98, 1.0)

    # Aggiorna solo i proiettili attivi + collisione con distanza al quadrato (zero sqrt!)
    hit_radius_sq = 28.0 * 28.0
    for b in bullets:
        if not b["active"]:
            continue
        b["x"] += b["vx"] * dt
        if b["x"] > 1320.0:
            b["active"] = False
            FRectHide(b["id"])
            continue
        FRectMove(b["id"], b["x"], b["y"])

        ddx = b["x"] - enemy_x
        ddy = b["y"] - enemy_y
        if ddx * ddx + ddy * ddy <= hit_radius_sq:
            colpo_a_segno(dx, score_id, b, enemy_x, enemy_y)`,
      },
      {
        type: 'compare',
        items: [
          {
            title: '3 Abitudini Veloci (Livello 2)',
            text: '1) **Object Pooling** per proiettili/particelle. 2) **Distanza al quadrato** (`dx*dx + dy*dy <= r*r`) al posto di `math.sqrt`. 3) **Contatori nativi** (`FTextCounterAdd`) al posto di ricreare testo ogni frame.',
          },
          {
            title: 'Cosa succede nel Livello 3 e 4?',
            text: 'Con queste abitudini i giochi 2D girano già fluidissimi fino a centinaia di oggetti! Più avanti, nel Livello 4, vedrai come spingerti fino a **10.000–100.000+ oggetti** in blocco sulla GPU.',
          },
        ],
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Hai completato tutto il Livello 2 (Intermedio)!',
        text: 'Ora sai progettare giochi 2D completi, proporzionati su qualsiasi PC, con salvataggi, Game Feel e ottime prestazioni! Dalla Lezione 13 entri nel **Livello 3 (Avanzato)** per trasformare la grafica in 2.5D con profondità, parallasse, luci, ombre e riflessi sull’acqua.',
      },
    ],
  },

  // =========================================================================
  // LIVELLO 3 · AVANZATO (Lezioni 13 – 16)
  // =========================================================================
  {
    id: 'profondita-25d',
    index: 13,
    level: 3,
    title: '13. Profondità Z, Y-Sort (RPG), rilievo 2.5D e Parallasse',
    short: '2.5D · Parallasse',
    summary:
      'Dai profondità da gioco professionale alla tua scena 2D: ordine Z, Y-Sort automatico per RPG top-down, estrusione 2.5D, strati di parallasse e percorsi curvi.',
    prerequisiteText:
      'Lezione 12 (Game Feel, Object Pooling & Prestazioni 2D) — benvenuto nel Livello 3 (Avanzato)!',
    introducedFunctions: [
      'FRectZ',
      'FTextZ',
      'FRectRotation',
      'FRectExtrude',
      'FTextExtrude',
      'FDx12SetYSort',
      'FDx12CameraParallax',
      'FLinePath',
    ],
    relatedModules: ['PBE_DX12', 'PBE_RECT', 'PBE_TEXT', 'PBE_LINE'],
    blocks: [
      { type: 'heading', text: 'Chi sta davanti e chi sta dietro: Z-Order e Y-Sort' },
      {
        type: 'paragraph',
        text: 'Ogni oggetto ha una profondità intera **Z** (`FRectZ`, `FTextZ`): numeri più bassi vengono disegnati dietro (es. `-20` per pavimenti e sfondi), numeri più alti davanti (es. `0` per il piano di gioco, `900+` per l’HUD).',
      },
      {
        type: 'paragraph',
        text: 'Nei giochi top-down (tipo RPG o avventure viste dall’alto), quando cammini **sopra** un albero devi sparire dietro la chioma, mentre quando cammini **sotto** devi passarci davanti! Invece di ricalcolare a mano gli Z ogni frame, accendi **`FDx12SetYSort(renderer, True)`**: il motore ordina automaticamente gli oggetti sullo stesso piano Z in base alla loro altezza `y`! **Regola d’oro:** metti sempre i pavimenti su un `Z` negativo (es. `-20`), altrimenti con Y-Sort attivo il pavimento coprirà il giocatore!',
      },
      { type: 'heading', text: 'Rilievo 2.5D (Extrude) e Parallasse multistrato' },
      {
        type: 'list',
        items: [
          '**Estrusione 2.5D (`FRectExtrude`, `FTextExtrude`)**: aggiunge spessore (`height` in pixel) e inclinazione prospettica (`lean_x` in pixel) a muri, palazzi e titoli senza alcun modello 3D!',
          '**Parallasse (`FDx12CameraParallax`)**: fa scorrere i piani lontani più lentamente della telecamera (es. nuvole e montagne con `fx=0.35`, sfondo medio con `fx=0.65`, livello giocabile a `1.0`). Dà subito la sensazione di profondità dei veri giochi indie 2D!',
          '**Percorsi curvi (`FLinePath`)**: ti permette di disegnare tracciati con curve Bézier morbide usando comandi di segmento (`PBE_LINE_SEG_MOVE`, `PBE_LINE_SEG_QUAD`, `PBE_LINE_SEG_CUBIC`).',
        ],
      },
      {
        type: 'code',
        label: 'Python · Z-Order, Y-Sort, Estrusione 2.5D, Parallasse e Curve',
        code: `from PyBitEngine import (
    FRectZ, FTextZ, FRectRotation, FRectExtrude, FTextExtrude,
    FDx12SetYSort, FDx12CameraParallax, FLinePath,
    PBE_LINE_SEG_MOVE, PBE_LINE_SEG_QUAD,
)

# Sfondo lontano dietro tutto (Z = -20) con parallasse lenta al 35%
FRectZ(MOUNTAINS, -20)
FDx12CameraParallax(renderer, z_min=-30, z_max=-10, fx=0.35, fy=0.20)

# Ordine automatico per altezza Y negli RPG top-down
FDx12SetYSort(renderer, True)

# Spessore 2.5D su muri e titoli (Z alto sui testi HUD così non vengono mai coperti!)
FRectZ(WALL, 0)
FRectRotation(WALL, 8.0)
FRectExtrude(WALL, height=28.0, lean_x=8.0)
FTextExtrude(20, height=10.0, lean_x=4.0)
FTextZ(20, 100)

# Curva morbida con FLinePath (es. sentiero o arco di salto)
FLinePath(
    42,
    [(PBE_LINE_SEG_MOVE, 60, 400), (PBE_LINE_SEG_QUAD, 240, 180, 420, 400)],
    width=5.0,
    color=(0.4, 0.9, 1.0, 1.0),
)`,
      },
    ],
  },
  {
    id: 'luci-ombre',
    index: 14,
    level: 3,
    title: '14. Luci dinamiche, torce, Normal Map e ombre sagomate',
    short: 'Luci · Ombre',
    summary:
      'Impara la catena obbligatoria dell’illuminazione dinamica: luce ambiente, lampade attaccate al giocatore, torce direzionali, Normal Map sugli Sprite e ombre morbide.',
    prerequisiteText: 'Lezione 13 (Profondità 2.5D).',
    introducedFunctions: [
      'FDx12SetLighting',
      'FDx12PointLight',
      'FDx12PointLightAttach',
      'FDx12SpotLight',
      'FRectMaterial',
      'FTextMaterial',
      'FSpriteMaterial',
      'FSpriteNormalMapLoad',
      'FSpriteNormalMap',
      'FDx12SetShadows',
      'FDx12ShadowBlockerAttach',
      'FDx12ShadowBlockerAlphaAttach',
    ],
    relatedModules: ['PBE_DX12', 'PBE_RECT', 'PBE_TEXT', 'PBE_SPRITE'],
    blocks: [
      { type: 'heading', text: 'Perché la luce a volte non si vede? La catena obbligatoria!' },
      {
        type: 'paragraph',
        text: 'L’errore più frequente di chi inizia con le luci è aggiungere una lampada e vedere tutto identico a prima. Perché la luce funzioni su rettangoli, testi o Sprite servono sempre **tutti e 3 questi anelli collegati**:',
      },
      {
        type: 'list',
        ordered: true,
        items: [
          '**Accendi l’ambiente di luce** con `FDx12SetLighting(renderer, 1, ..., ambient=0.18)` (più `ambient` è basso, più la stanza è scura e le lampade risaltano!).',
          '**Crea almeno una fonte di luce**: `FDx12PointLight` (lampada a 360°), `FDx12PointLightAttach` (la lampada segue automaticamente il giocatore come una lanterna!) o `FDx12SpotLight` (cono tipo torcia direzionale).',
          '**Imposta il materiale `PBE_MATERIAL_LIT`** sugli oggetti che devono reagire alla luce (`FRectMaterial`, `FTextMaterial`, `FSpriteMaterial`). Gli oggetti lasciati `PBE_MATERIAL_UNLIT` restano auto-illuminati come neon!',
        ],
      },
      { type: 'heading', text: 'Normal Map sugli Sprite e Ombre sagomate' },
      {
        type: 'paragraph',
        text: 'Vuoi far sembrare tridimensionale anche uno Sprite 2D? Carica la sua **Normal Map** con `FSpriteNormalMapLoad` e collegala con `FSpriteNormalMap`: la luce illuminerà i rilievi del personaggio dal lato giusto! Per le ombre, `FDx12ShadowBlockerAttach` proietta l’ombra di un rettangolo, mentre `FDx12ShadowBlockerAlphaAttach` segue la **sagoma trasparente esatta** di uno Sprite PNG.',
      },
      {
        type: 'code',
        label: 'Python · Catena completa Luci + Lanterna + Normal Map + Ombre',
        code: `from PyBitEngine import (
    FDx12SetLighting, FDx12PointLight, FDx12PointLightAttach, FDx12SpotLight,
    FRectMaterial, FTextMaterial, FSpriteMaterial,
    FSpriteNormalMapLoad, FSpriteNormalMap,
    FDx12SetShadows, FDx12ShadowBlockerAttach, FDx12ShadowBlockerAlphaAttach,
    PBE_MATERIAL_LIT, PBE_WORLD_RECT,
)

# 1. Accendi illuminazione d'ambiente scura
FDx12SetLighting(renderer, 1, 0.85, 0.90, 1.0, ambient=0.18)

# 2. Lampada calda agganciata al giocatore + torcia fissa direzionale
FDx12PointLight(
    renderer, 1, 300.0, 220.0,
    radius=260.0, falloff=2.0, r=1.0, g=0.82, b=0.55, intensity=1.6,
)
FDx12PointLightAttach(renderer, 1, PBE_WORLD_RECT, PLAYER)
FDx12SpotLight(
    renderer, 2, 120.0, 120.0, radius=320.0,
    r=0.7, g=0.9, b=1.0, intensity=1.5, angle_deg=35.0,
)

# 3. Materiale LIT su muri, testi e sprite (più Normal Map sullo Sprite 30)
FRectMaterial(WALL, PBE_MATERIAL_LIT)
FTextMaterial(20, PBE_MATERIAL_LIT)
FSpriteMaterial(30, PBE_MATERIAL_LIT)
nmap = FSpriteNormalMapLoad("assets/hero_normal.png")
if nmap >= 0:
    FSpriteNormalMap(30, nmap)

# 4. Ombre morbide da muro (rettangolo) e da Sprite PNG (sagoma alpha!)
FDx12SetShadows(renderer, 1, softness=8.0)
FDx12ShadowBlockerAttach(renderer, 1, PBE_WORLD_RECT, WALL)
FDx12ShadowBlockerAlphaAttach(renderer, 2, 30, threshold=128)`,
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Prestazioni Livello 3: budget GPU per luci e ombre',
        text: 'Le luci e le ombre girano in GPU ma hanno un costo proporzionale al numero di **Shadow Blocker** e al raggio delle lampade. Aggancia blocker solo a muri, pilastri e personaggi importanti (mai a piccoli detriti o particelle), usa `PBE_MATERIAL_UNLIT` su HUD e scintille, e rimuovi sempre il blocker quando distruggi un ostacolo!',
      },
    ],
  },
  {
    id: 'riflessi-postfx',
    index: 15,
    level: 3,
    title: '15. Riflessi sull’acqua, Bloom neon, Vignetta e Tone Mapping',
    short: 'Acqua · Bloom',
    summary:
      'Aggiungi il tocco finale da gioco indie moderno: superfici d’acqua riflettenti in tempo reale, bagliore neon (Bloom), vignettatura e Tone Mapping cinematografico.',
    prerequisiteText: 'Lezione 14 (Luci dinamiche e ombre).',
    introducedFunctions: [
      'FDx12SetPlanarReflection',
      'FDx12PlanarReflectionRect',
      'FDx12PlanarReflectionAttach',
      'FDx12SetBloom',
      'FDx12SetVignette',
      'FDx12SetToneMapping',
    ],
    relatedModules: ['PBE_DX12'],
    blocks: [
      { type: 'heading', text: 'Riflessi planari: acqua, pozzanghere e pavimenti lucidi' },
      {
        type: 'paragraph',
        text: 'Con i **riflessi planari** il motore GPU riflette automaticamente tutto ciò che sta sopra una linea o dentro un rettangolo (come un lago o un pavimento bagnato), con sfumatura di distanza (`fade_distance`), sfocatura (`blur`) e tinta azzurra (`tint`).',
      },
      { type: 'heading', text: 'Post-Processing GPU: Bloom, Vignetta e Tone Mapping' },
      {
        type: 'list',
        items: [
          '**Bloom (`FDx12SetBloom`)**: fa brillare di un alone morbido i colori molto luminosi, le lampade e i testi `PBE_MATERIAL_UNLIT` (perfetto per laser, neon e magie!).',
          '**Vignetta (`FDx12SetVignette`)**: scurisce delicatamente i bordi dello schermo attirando l’occhio verso il centro dell’azione (ottimo per giochi horror, dungeon o atmosfere notturne).',
          '**Tone Mapping (`FDx12SetToneMapping`)**: evita che le luci intense «brucino» i colori diventando bianco piatto. Scegli tra `PBE_TONEMAP_ACES` (cinematografico, consigliato), `PBE_TONEMAP_REINHARD` (morbido) o `PBE_TONEMAP_NONE` (disattivato).',
        ],
      },
      {
        type: 'code',
        label: 'Python · Acqua riflettente + Bloom + Vignetta + ACES',
        code: `from PyBitEngine import (
    FDx12SetPlanarReflection, FDx12PlanarReflectionRect,
    FDx12PlanarReflectionAttach,
    FDx12SetBloom, FDx12SetVignette, FDx12SetToneMapping,
    PBE_WORLD_RECT, PBE_TONEMAP_ACES,
)

# 1. Riflesso globale sotto y=400, oppure limitato a una zona lago o a un Rect
FDx12SetPlanarReflection(
    renderer, enabled=1, plane_y=400.0, opacity=0.45,
    fade_distance=220.0, blur=2.0, tint=(0.78, 0.90, 1.0),
)
FDx12PlanarReflectionRect(renderer, 1, 100.0, 380.0, 500.0, 140.0)
FDx12PlanarReflectionAttach(renderer, 2, PBE_WORLD_RECT, POOL_RECT)

# 2. Bagliore neon, cornice morbida ai bordi e bilanciamento colori ACES
FDx12SetBloom(renderer, enabled=1, threshold=0.80, intensity=0.65)
FDx12SetVignette(renderer, enabled=1, intensity=0.45, radius=0.60)
FDx12SetToneMapping(renderer, PBE_TONEMAP_ACES, exposure=1.05)`,
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Prestazioni Livello 3: ottimizzare riflessi e Bloom',
        text: 'Quando l’acqua occupa solo una pozzanghera o un lago, usa **`FDx12PlanarReflectionRect`** delimitato alla zona visibile invece del piano globale sull’intero schermo, ed evita di sovrapporre più pannelli riflettenti con `blur` alto sugli stessi pixel.',
      },
    ],
  },
  {
    id: 'world',
    index: 16,
    level: 3,
    title: '16. Orbite, catene (Snake/Scie) e finestre Overlay trasparenti',
    short: 'Orbite · Overlay',
    summary:
      'Collega tra loro oggetti anche di tipo diverso con orbite e catene automatiche, e scopri i flag finestra avanzati per creare overlay trasparenti sul desktop.',
    prerequisiteText: 'Lezione 15 (Riflessi e Post-Processing).',
    introducedFunctions: [
      'FWorldOrbit',
      'FWorldOrbitStop',
      'FWorldChainCreate',
      'FWorldChainAppend',
      'FWorldChainRemove',
      'FParticleEmitterCreate',
      'FParticleEmitterStart',
      'FParticleEmitterBurst',
      'FWindowSetTransparentRects',
      'FWindowClearTransparentRects',
    ],
    relatedModules: ['PBE_WORLD', 'PBE_PARTICLE', 'PBE_WINDOW'],
    blocks: [
      { type: 'heading', text: 'Far orbitare un oggetto attorno a un altro (scudi, satelliti)' },
      {
        type: 'paragraph',
        text: 'Il modulo `PBE_WORLD` collega oggetti già creati anche di tipo diverso (es. un rettangolo-scudo attorno a uno Sprite o a una scritta). Un solo numero da ricordare: la velocità angolare si misura in **radianti al secondo** (`1.57` ≈ un quarto di giro al secondo, `6.28` ≈ un giro completo al secondo).',
      },
      {
        type: 'code',
        label: 'Python · Orbita nativa',
        code: `from PyBitEngine import (
    FWorldOrbit, FWorldOrbitStop, PBE_WORLD_RECT, PBE_WORLD_TEXT,
)

# 1.57 rad/s ≈ 90 gradi al secondo attorno a TARGET, raggio 70 pixel
FWorldOrbit(PBE_WORLD_RECT, PLAYER, PBE_WORLD_TEXT, TARGET, 70.0, 1.57)

# Per staccare l'orbita senza eliminare gli oggetti:
FWorldOrbitStop(PBE_WORLD_RECT, PLAYER)`,
      },
      { type: 'heading', text: 'Catene e scie (Snake, vagoni, code magiche)' },
      {
        type: 'code',
        label: 'Python · Catena di segmenti collegati',
        code: `from PyBitEngine import (
    FWorldChainCreate, FWorldChainAppend, FWorldChainRemove, PBE_WORLD_RECT,
)

# Catena ID 1: testa PLAYER seguita dai segmenti [101, 102, 103] ogni 28 px
FWorldChainCreate(1, PBE_WORLD_RECT, PLAYER, [101, 102, 103], 28.0)

# Aggiungi un segmento alla coda (es. quando il serpente mangia una mela)
FWorldChainAppend(1, 104)

# Quando il livello finisce, scollega la catena
FWorldChainRemove(1)`,
      },
      { type: 'heading', text: 'Particelle native GPU in C (PBE_PARTICLE)' },
      {
        type: 'paragraph',
        text: 'Quando vuoi fuoco, scintille, pioggia o esplosioni senza scrivere cicli Python a ogni frame, usa il modulo nativo `PBE_PARTICLE`: crei un emettitore con `FParticleEmitterCreate`, lo avvii in continuo con `FParticleEmitterStart` oppure spari una raffica istantanea con `FParticleEmitterBurst`. Tutto gira in C dentro DirectX 12 e si integra con `PBE_BLEND_ADDITIVE` e `FDx12SetBloom`.',
      },
      {
        type: 'code',
        label: 'Python · Emettitore particellare nativo (flusso continuo + burst)',
        code: `from PyBitEngine import (
    FParticleEmitterCreate, FParticleEmitterStart, FParticleEmitterBurst,
)

# Crea emettitore ID 1 centrato in (640, 360) con max 512 particelle simultanee
FParticleEmitterCreate(1, 640.0, 360.0, 512)
FParticleEmitterStart(1)       # emissione continua (fuoco / scia)
FParticleEmitterBurst(1, 80)   # raffica istantanea di 80 particelle`,
      },
      { type: 'heading', text: 'Flag finestra avanzato: PBE_OVERLAY e ritagli trasparenti' },
      {
        type: 'paragraph',
        text: 'Ricordi i flag della finestra della Lezione 1? Al Livello 3 puoi usare anche il preset **`PBE_OVERLAY`**, che combina finestra senza bordi, trasparenza, sempre in primo piano e **`PBE_CLICKTHROUGH`** (i clic attraversano la finestra e arrivano al desktop sottostante!). Se invece vuoi rendere trasparenti solo alcune zone rettangolari della finestra, usa `FWindowSetTransparentRects` e `FWindowClearTransparentRects`.',
      },
      {
        type: 'code',
        label: 'Python · Finestra Overlay e zone trasparenti selettive',
        code: `from PyBitEngine import (
    FWindow, PBE_OVERLAY,
    FWindowSetTransparentRects, FWindowClearTransparentRects,
)

hud_win = FWindow(None, "Desktop HUD", 0, 0, 400, 120, PBE_OVERLAY)

# Rende trasparenti uno o più rettangoli (left, top, right, bottom)
FWindowSetTransparentRects(hud_win, [(20, 20, 180, 90)])
FWindowClearTransparentRects(hud_win)`,
      },
    ],
  },

  // =========================================================================
  // LIVELLO 4 · ESPERTO (Lezioni 17 – 20)
  // =========================================================================
  {
    id: 'batch',
    index: 17,
    level: 4,
    title: '17. Prestazioni (parte 1): Batch e generatori PBE_PACK',
    short: 'Batch · Pack',
    summary:
      'Crea migliaia di stelle, proiettili a cerchio o pioggia in una sola chiamata C usando FRectBatch e i generatori rapidi di PBE_PACK.',
    prerequisiteText:
      'Lezione 16 (Orbite e Overlay) — Livello 4 (opzionale per giochi piccoli!).',
    introducedFunctions: [
      'FPackIdRange',
      'FPackGrid',
      'FPackCircle',
      'FPackRandomXY',
      'FPackRainbow',
      'FPackGradient',
      'PackIds',
      'PackFloats',
      'PackInts',
      'PackColors',
      'FRectBatch',
      'FRectZBatch',
      'FDx12SetProceduralGrid',
    ],
    relatedModules: ['PBE_PACK', 'PBE_COMMON', 'PBE_RECT', 'PBE_DX12'],
    blocks: [
      { type: 'heading', text: 'Quando ti serve davvero il Batch?' },
      {
        type: 'paragraph',
        text: 'Se nel tuo gioco ci sono 50 o 300 oggetti, le funzioni singole (`FRect`, `FSprite`) sono già velocissime e più comode. Quando invece vuoi disegnare **1.000 o 10.000 oggetti** (stelle, pioggia, esplosioni, ondate «bullet hell», mappe a griglia), chiamare `FRect` mille volte in un ciclo `for` fa perdere tempo a Python: con **`FRectBatch`** spedisci tutto al motore in **un solo colpo** (e con `FRectZBatch` imposti in 1 chiamata il piano Z di tutto il batch, es. `-20` per un pavimento sotto Y-Sort!).',
      },
      { type: 'heading', text: 'I generatori PBE_PACK e gli helper PBE_COMMON' },
      {
        type: 'code',
        label: 'Python · NORMAL · BATCH: Griglia, Cerchio Bullet-Hell, PBE_COMMON e Campo Stellare',
        code: `from PyBitEngine import (
    FPackIdRange, FPackGrid, FPackCircle, FPackRandomXY,
    FPackRainbow, FPackGradient, PackIds, PackFloats, PackInts, PackColors,
    FRectBatch, FRectZBatch, FDx12SetProceduralGrid,
)

# 1. Griglia di 1.000 tessere con gradiente morbido tra 2 colori (Z = -20 = dietro tutto)
ids_grid = FPackIdRange(1000, 1000)
pos_grid = FPackGrid(1000, 20, 30, 24, 24, cols=40)
col_grid = FPackGradient(1000, (0.2, 0.7, 1.0, 1.0), (1.0, 0.4, 0.6, 1.0))
FRectBatch(ids_grid, pos_grid, (18, 18), col_grid)
FRectZBatch(ids_grid, -20)

# 2. Anello di 24 proiettili arcobaleno attorno a (480, 270) (raggio 140)
ids_ring = FPackIdRange(3000, 24)
pos_ring = FPackCircle(24, 480.0, 270.0, 140.0)
col_ring = FPackRainbow(24, sat=0.9, val=1.0)
FRectBatch(ids_ring, pos_ring, (10, 10), col_ring)

# 3. Campo stellare casuale da 500 stelle
ids_stars = FPackIdRange(4000, 500)
pos_stars = FPackRandomXY(500, 0.0, 0.0, 960.0, 540.0, seed=42)
FRectBatch(ids_stars, pos_stars, (3, 3), [(1.0, 1.0, 1.0, 0.85)])

# 4. Se hai già liste Python pronte, impacchettale una volta con PBE_COMMON (zero copie ripetute):
ids_custom = PackIds([5001, 5002, 5003])
pos_custom = PackFloats([(100.0, 80.0), (140.0, 80.0), (180.0, 80.0)])
col_custom = PackColors([(0.2, 0.9, 0.6, 1.0), (0.9, 0.8, 0.2, 1.0), (0.95, 0.3, 0.4, 1.0)])
flags_custom = PackInts([0, 0, 0])
FRectBatch(ids_custom, pos_custom, (24, 24), col_custom)

# 5. Griglia procedurale ultra-veloce direttamente sulla GPU:
FDx12SetProceduralGrid(
    renderer, 400, 20, 0.0, 0.0, 32.0, 32.0, [(0.12, 0.16, 0.24, 1.0)],
)`,
      },
      {
        type: 'paragraph',
        text: 'Se passi una lista corta di colori, PyBitEngine la ripete automaticamente su tutti gli elementi. Gli helper di `PBE_COMMON` (`PackIds`, `PackFloats`, `PackInts`, `PackColors`) convertono le tue liste Python in blocchi contigui pronti per il C una volta sola, evitando conversioni ripetute ogni fotogramma. Nelle animazioni colore in blocco esiste anche il flag opzionale `PBE_BATCH_STAGGER`, che sfalsa la palette tra un oggetto e l’altro creando onde di colore istantanee!',
      },
    ],
  },
  {
    id: 'max',
    index: 18,
    level: 4,
    title: '18. Prestazioni (parte 2): modalità MAX, corsie GPU e 100.000+ entità',
    short: 'MAX · 100k+',
    summary:
      'Quando vuoi il massimo assoluto dalla scheda video: buffer C riutilizzabili, corsia MAX senza wrapper, formati GPU compatti e controllo della latenza.',
    prerequisiteText: 'Lezione 17 (Batch e PBE_PACK).',
    introducedFunctions: [
      'NewIds',
      'NewFloats',
      'NewColors',
      'PackIdRange',
      'PackGridXY',
      'PackRainbow',
      'RectBatchRangeXYFast',
      'FDx12SetRectFormat',
      'FDx12SetOpaqueMode',
      'FDx12SetMaxFrameLatency',
    ],
    relatedModules: ['PBE_PACK', 'PBE_DX12', 'PBE_RECT', 'PBE_COMMON'],
    blocks: [
      { type: 'heading', text: 'Cos’è la modalità MAX (e quando usarla davvero)' },
      {
        type: 'paragraph',
        text: 'Oltre alle funzioni `F*` usate in tutto il corso (chiamate **NORMAL**), PyBitEngine espone i puntatori diretti alle funzioni C senza la `F` davanti (**MAX**, es. `Rect`, `Sprite`, `RectBatchRangeXYFast`). Non hanno valori di default e lavorano su buffer C riutilizzabili allocati una sola volta con `New*` e riempiti a velocità SIMD da `Pack*`.',
      },
      {
        type: 'code',
        label: 'Python · MAX · BATCH (100.000 rettangoli + corsia GPU veloce)',
        code: `from PyBitEngine import (
    NewIds, NewFloats, NewColors,
    PackIdRange, PackGridXY, PackRainbow, RectBatchRangeXYFast,
    FDx12SetRectFormat, FDx12SetOpaqueMode, FDx12SetMaxFrameLatency,
    PBE_RECT_GPU_RGBA8,
)

# Ottimizzazioni GPU per scene enormi (opzionali):
FDx12SetRectFormat(renderer, PBE_RECT_GPU_RGBA8)  # 4x meno banda verso GPU
FDx12SetOpaqueMode(renderer, 1)                   # salta blending se tutto opaco
FDx12SetMaxFrameLatency(renderer, 1)              # latenza input minima

count = 100_000
ids = NewIds(count)
x = NewFloats(count)
y = NewFloats(count)
palette = NewColors(24)

PackIdRange(ids, count, 1, 1)
PackGridXY(x, y, count, 8, 8, 4, 4, 250)
PackRainbow(palette, 24, 0, 1, 0.8, 1, 1)
RectBatchRangeXYFast(1, count, x, y, 3, 3, palette, 24)`,
      },
      {
        type: 'callout',
        tone: 'warn',
        title: 'Regola pratica da ricordare',
        text: 'Resta sempre su NORMAL (e NORMAL · BATCH) finché il gioco gira fluido: passa a MAX solo quando hai davvero decine di migliaia di oggetti e vuoi azzerare ogni overhead Python.',
      },
    ],
  },
  {
    id: 'ottimizzazione-estrema',
    index: 19,
    level: 4,
    title: '19. Ottimizzazione Estrema: Profiler, Banda GPU, Zero-GC e Griglia Spaziale',
    short: 'Ottimizzazione Pro',
    summary:
      'La guida definitiva per spremere il 100% di FPS: individua i colli di bottiglia reali col profiler DX12, dimezza la banda VRAM, elimina le allocazioni per frame e accelera migliaia di collisioni con una Griglia Spaziale.',
    prerequisiteText: 'Lezione 18 (Modalità MAX e 100.000+ entità).',
    introducedFunctions: [
      'FDx12SetProfiling',
      'FDx12ProfileNs',
      'FDx12SetRectFormat',
      'FDx12SetOpaqueMode',
      'FDx12SetMaxFrameLatency',
      'FDx12SetVSync',
      'PackOffsetXY',
      'FRectReserve',
      'FRectSetLimit',
      'FRectMemoryStats',
    ],
    relatedModules: ['PBE_DX12', 'PBE_PACK', 'PBE_RECT'],
    blocks: [
      { type: 'heading', text: 'Regola #1 dell’ottimizzazione: misura sempre prima di cambiare codice!' },
      {
        type: 'paragraph',
        text: 'Ottimizzare a caso è lo spreco di tempo numero uno nello sviluppo di videogiochi. Con `FDx12SetProfiling(dx, 1)` e `FDx12ProfileNs` sai in **nanosecondi** dove sta davvero il collo di bottiglia: se è alto **`PBE_PROFILE_SCENE`** stai lavorando troppo in Python/CPU (usa Object Pooling, Batch, `PackOffsetXY` o Griglia Spaziale); se è alto **`PBE_PROFILE_GPU`** stai saturando la scheda video (riduci banda con `PBE_RECT_GPU_XY_RGBA8_SOA`, attiva `FDx12SetOpaqueMode`, riduci blocker ombre e aree riflettenti); se è alto **`PBE_PROFILE_PRESENT`** stai solo aspettando il monitor (V-Sync).',
      },
      { type: 'heading', text: 'Le 4 leve hardware di PyBitEngine per prestazioni massime' },
      {
        type: 'compare',
        items: [
          {
            title: 'Banda VRAM: 12 byte invece di 32',
            text: '`FDx12SetRectFormat(dx, PBE_RECT_GPU_XY_RGBA8_SOA)` comprime ogni rettangolo uniforme a **12 byte** (fino a 2,6× meno traffico PCIe/VRAM!) + `FDx12SetOpaqueMode(dx, 1)` salta l’alpha blending quando non usi trasparenze.',
          },
          {
            title: 'Latenza Input vs Fluidità',
            text: '`FDx12SetMaxFrameLatency(dx, 1)` azzera la coda frame per shooter e rhythm game iper-reattivi; `3` massimizza la fluidità in scene pesanti. Con `FDx12SetVSync(dx, PBE_VSYNC_OFF)` misuri gli FPS massimi reali senza blocco monitor.',
          },
        ],
      },
      { type: 'heading', text: 'Zero-GC nel frame loop + Griglia Spaziale (Spatial Hash Grid) da O(N²) a O(N)' },
      {
        type: 'paragraph',
        text: 'Immagina un survival con **1.000 nemici e 500 proiettili**: controllare ogni proiettile contro ogni nemico richiede **500.000 controlli a ogni fotogramma** (`O(N × M)`)! Dividendo la mappa in **celle quadrate** (es. `64×64` pixel) con un dizionario Python (**Spatial Hash Grid**), ogni proiettile controlla solo i nemici presenti nella propria cella e nelle 8 celle vicine — riducendo i controlli da **500.000 a meno di 3.000**!',
      },
      {
        type: 'code',
        label: 'Python · Profiler DX12 + Zero-GC SIMD PackOffsetXY + Spatial Hash Grid',
        code: `from PyBitEngine import (
    FDx12SetProfiling, FDx12ProfileNs,
    FDx12SetRectFormat, FDx12SetOpaqueMode, FDx12SetMaxFrameLatency, FDx12SetVSync,
    NewFloats, NewColors, PackGridXY, PackOffsetXY, PackRainbow, RectBatchRangeXYFast,
    PBE_RECT_GPU_XY_RGBA8_SOA, PBE_VSYNC_ON,
    PBE_PROFILE_GPU, PBE_PROFILE_SCENE, PBE_PROFILE_PRESENT,
)

# 1. Configura la pipeline GPU più snella possibile per grandi sciami opachi
FDx12SetRectFormat(renderer, PBE_RECT_GPU_XY_RGBA8_SOA)  # 12 B/rect (massima banda)
FDx12SetOpaqueMode(renderer, 1)                          # niente alpha blending
FDx12SetMaxFrameLatency(renderer, 1)                     # latenza input minima
FDx12SetVSync(renderer, PBE_VSYNC_ON)                    # frame fluidi senza tearing
FDx12SetProfiling(renderer, 1)                           # abilita timer hardware

# 2. Zero-GC: alloca i buffer C UNA SOLA VOLTA fuori dal frame loop!
N = 20_000
base_x, base_y = NewFloats(N), NewFloats(N)
curr_x, curr_y = NewFloats(N), NewFloats(N)
palette = NewColors(16)
PackGridXY(base_x, base_y, N, 0.0, 0.0, 6.0, 6.0, 200)
PackRainbow(palette, 16, 0.0, 1.0, 0.85, 1.0, 1.0)

def aggiorna_sciame_simd(offset_x, offset_y):
    """Sposta 20.000 particelle in SIMD (AVX2/AVX-512) con ZERO allocazioni Python!"""
    PackOffsetXY(curr_x, curr_y, base_x, base_y, N, offset_x, offset_y)
    RectBatchRangeXYFast(1000, N, curr_x, curr_y, 4.0, 4.0, palette, 16)

# 3. Spatial Hash Grid: collisioni ultra-veloci O(N) invece di O(N^2)
CELL = 64

def costruisci_griglia(enemies):
    grid = {}
    for e in enemies:
        key = (int(e["x"]) // CELL, int(e["y"]) // CELL)
        bucket = grid.get(key)
        if bucket is None:
            grid[key] = [e]
        else:
            bucket.append(e)
    return grid

def trova_nemico_vicino(grid, bx, by, r_sq):
    cx, cy = int(bx) // CELL, int(by) // CELL
    for gx in (cx - 1, cx, cx + 1):
        for gy in (cy - 1, cy, cy + 1):
            for e in grid.get((gx, gy), ()):
                ddx = bx - e["x"]
                ddy = by - e["y"]
                if ddx * ddx + ddy * ddy <= r_sq:
                    return e
    return None

def stampa_diagnostica_frame():
    cpu_ms = FDx12ProfileNs(renderer, PBE_PROFILE_SCENE) / 1_000_000.0
    gpu_ms = FDx12ProfileNs(renderer, PBE_PROFILE_GPU) / 1_000_000.0
    prs_ms = FDx12ProfileNs(renderer, PBE_PROFILE_PRESENT) / 1_000_000.0
    print(f"CPU Scene: {cpu_ms:.2f} ms | GPU: {gpu_ms:.2f} ms | Present: {prs_ms:.2f} ms")`,
      },
      { type: 'heading', text: 'Pre-allocazione zero-scatti (`F*Reserve`), Limiti Runtime (`F*SetLimit`) e Telemetria (`F*MemoryStats`)' },
      {
        type: 'paragraph',
        text: 'Ogni modulo C di PyBitEngine (`Rect`, `Sprite`, `Text`, `Line`, `Media`, `Audio`, `Event`, `World`, `Dx12`, `Window`, `Pack`) ti permette di prenotare in anticipo la memoria con `F*Reserve(...)` prima dell’avvio del livello — così le DLL non riallocano mai durante il gameplay — di regolare i tetti di sicurezza con `F*SetLimit(...)` e di ispezionare byte vivi e picchi reali con `F*MemoryStats()`.',
      },
      {
        type: 'code',
        label: 'Python · Pre-allocazione, limiti dinamici e telemetria memoria C',
        code: `from PyBitEngine import FRectReserve, FRectSetLimit, FRectMemoryStats, PBE_RECT_LIMIT_SLOTS

# Prenota subito spazio per 20.000 rettangoli (zero riallocazioni a metà livello!)
FRectReserve(20_000)

# Regola il tetto di sicurezza runtime (0 = illimitato fino alla RAM reale)
FRectSetLimit(PBE_RECT_LIMIT_SLOTS, 50_000)

# Controlla la memoria reale occupata in C (restituisce un dict con live_bytes, peak_bytes...)
stats = FRectMemoryStats()
print("Rect RAM live:", stats)`,
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'La scala completa delle prestazioni (dal Livello 1 al Livello 4)',
        text: 'Livello 1: carica texture una volta sola (`FSpriteLoad` + `FSpriteTex`, `FTextCounter`). Livello 2: **Object Pooling** (`FRectHide`/`FRectShow`) + distanza al quadrato. Livello 3: limita Shadow Blocker e usa `FDx12PlanarReflectionRect` + HUD `UNLIT`. Livello 4: `FRectReserve` + `FRectBatch` → `MAX` (`PBE_RECT_GPU_XY_RGBA8_SOA`, `PackOffsetXY`) + **Spatial Hash Grid** guidata dal profiler!',
      },
    ],
  },
  {
    id: 'debug-rilascio',
    index: 20,
    level: 4,
    title: '20. Debug, errori, screenshot, profiler GPU e chiusura pulita',
    short: 'Debug · Rilascio',
    summary:
      'Strumenti professionali per scoprire subito perché qualcosa non funziona, salvare screenshot, misurare le prestazioni al nanosecondo e chiudere ogni risorsa senza leak.',
    prerequisiteText: 'Lezione 19 (Ottimizzazione Estrema) — ultima lezione del corso!',
    introducedFunctions: [
      'FDx12LastError',
      'FEventLastError',
      'FDx12Screenshot',
      'FDx12SetProfiling',
      'FDx12ProfileNs',
      'FDx12WaitIdle',
    ],
    relatedModules: ['PBE_DX12', 'PBE_EVENT', 'PBE_COMMON'],
    blocks: [
      { type: 'heading', text: 'Come scoprire subito perché una chiamata fallisce' },
      {
        type: 'paragraph',
        text: 'Ricorda le 4 convenzioni di ritorno reali del motore: i moduli scena (`PBE_RECT`, `PBE_TEXT`, `PBE_SPRITE`, `PBE_LINE`, `PBE_AUDIO`, `PBE_MEDIA`, `PBE_WORLD`) restituiscono `0` (`PBE_OK`) se riescono e `< 0` in caso di errore (`PBE_ERR_DUPLICATE_ID`, `PBE_ERR_NOT_FOUND`, `PBE_ERR_INVALID_ARG`); **`PBE_DX12`** usa `1` = ok / `0` = errore; **`PBE_WINDOW`** usa `0` = ok / `> 0` = codice Win32. Per diagnosi approfondite interroga `FDx12LastError()`, `FEventLastError()` e `F*MemoryStats()`.',
      },
      { type: 'heading', text: 'Screenshot, Profiler GPU e Sequenza d’Oro di Chiusura (`try ... finally`)' },
      {
        type: 'code',
        label: 'Python · Diagnostica errori, Screenshot, Profiler GPU e Teardown sicuro',
        code: `from PyBitEngine import (
    FDx12LastError, FEventLastError,
    FDx12Screenshot, FDx12SetProfiling, FDx12ProfileNs,
    FDx12WaitIdle, FDx12Free, FRemoveWindowEvents, FWindowClose,
    PBE_PROFILE_GPU, PBE_PROFILE_SCENE,
)

# Controlla eventuali errori nativi DX12 o Eventi
err_dx = FDx12LastError()
err_ev = FEventLastError()

# Attiva il profiler interno e leggi i tempi in millisecondi
FDx12SetProfiling(renderer, 1)
gpu_ms = FDx12ProfileNs(renderer, PBE_PROFILE_GPU) / 1_000_000.0
scene_ms = FDx12ProfileNs(renderer, PBE_PROFILE_SCENE) / 1_000_000.0

# Cattura un fotogramma dello schermo (restituisce (w, h, bytes) o None)
shot = FDx12Screenshot(renderer)

# Ordine d'oro di chiusura dentro un blocco try ... finally:
# try:
#     FDx12Loop(renderer)
# finally:
#     FRemoveWindowEvents(window)  # 1. scollega tutte le callback Python
#     FDx12WaitIdle(renderer)      # 2. attendi la fine dei lavori GPU in corso
#     FDx12Free(renderer)          # 3. libera pipeline e buffer DirectX 12
#     FWindowClose(window)         # 4. chiudi in modo pulito la finestra Win32`,
      },
      { type: 'heading', text: 'Checklist finale: ordine pulito di chiusura prima di rilasciare il gioco' },
      {
        type: 'list',
        ordered: true,
        items: [
          'Metti sempre il loop in `try:` e la chiusura in `finally:` così la GPU si libera anche se una tua funzione solleva un’eccezione.',
          'Scollega gli eventi (`FRemoveWindowEvents(window)`), ferma e scarica l’audio (`FAudioUnload`, `FAudioShutdown`), poi libera immagini e GIF (`FSpriteUnload`, `FMediaGifUnload`).',
          'Chiama **`FDx12WaitIdle(renderer)`** prima di **`FDx12Free(renderer)`** e termina con `FWindowClose(window)`.',
          'Controlla i 5 errori più frequenti nei giochi veri: oggetti creati **dopo** `FDx12Loop`, callback passate con `()` invece che senza parentesi, `FSprite` usato al posto di `FSpriteTex` con un `tex_id`, controllo `== 0` su funzioni DX12 che usano `1 = OK`, e luci accese senza `PBE_MATERIAL_UNLIT` sull’HUD!',
        ],
      },
      {
        type: 'callout',
        tone: 'info',
        title: 'Complimenti: conosci tutta PyBitEngine da zero a esperto!',
        text: 'Ora padroneggi l’intero ciclo di vita di un gioco reale in PyBitEngine — dalle fondamenta 2D alle proporzioni multi-PC, Game Feel, 2.5D HDR e ottimizzazione estrema. Usa il **Percorso Passo-Passo** o le **Guide & Catene** ogni volta che vuoi consultare velocemente una singola funzione o una ricetta pronta!',
      },
    ],
  },
];
