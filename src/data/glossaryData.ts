import { GLOSSARY_EXPANDED_TERMS } from './glossaryExpandedTerms';

export type GlossaryCategory = 'basics' | 'system' | 'graphics' | 'math' | 'performance';

export type GlossaryAccess = 'base' | 'account';

export interface GlossaryTerm {
  id: string;
  term: string;
  aliases: string[];
  category: GlossaryCategory;
  access: GlossaryAccess;
  simpleMeaning: string;
  technicalNote: string;
  inPyBitEngine: string;
  patterns: RegExp[];
}

export const GLOSSARY_CATEGORY_META: Record<
  GlossaryCategory,
  { label: string; accentText: string }
> = {
  basics: { label: 'Basi Python & Concetti Zero', accentText: 'text-violet-700 dark:text-violet-300' },
  system: { label: 'Finestre, Input & Sistema', accentText: 'text-sky-700 dark:text-sky-300' },
  graphics: { label: 'Grafica 2D, 2.5D & Media', accentText: 'text-fuchsia-700 dark:text-fuchsia-300' },
  math: { label: 'Matematica, Fisica & Audio', accentText: 'text-emerald-700 dark:text-emerald-300' },
  performance: { label: 'C, DLL, Memoria & Performance', accentText: 'text-amber-700 dark:text-amber-300' },
};

/**
 * Exhaustive, zero-assumptions technical glossary for PyBitEngine (160 terms).
 * - `access: 'base'`: foundational & beginner terms always 100% open without login.
 * - `access: 'account'`: deep C/GPU/DX12 specialized terms unlocked free with Google Account.
 */
export const GLOSSARY_TERMS: GlossaryTerm[] = [
  // =========================================================================
  // 0. CONCETTI FONDAMENTALI (ZERO COSE DATE PER SCONTATE!)
  // =========================================================================
  {
    id: 'render-rendering',
    term: 'Render / Rendering (Disegno del fotogramma)',
    aliases: ['render', 'rendering', 'renderizzare', 'renderer', 'disegnare su schermo'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      '**Render** (o **rendering**) è il processo con cui il computer trasforma i numeri del tuo codice (posizioni X/Y, colori, immagini, luci, testi) nell’immagine finale visibile nella finestra del gioco. Il **renderer** è la parte del motore che fa questo lavoro decine di volte al secondo.',
    technicalNote:
      'Nel renderer DirectX 12 di PyBitEngine, ogni ciclo di render ordina le entità (Z-order/Y-Sort), esegue gli shader di geometria, luci, ombre e post-processing sul backbuffer GPU e presenta il risultato sul monitor.',
    inPyBitEngine:
      'Avviene automaticamente dentro `FDx12Loop(dx)` oppure ogni volta che chiami `FDx12Draw(dx)` nel tuo game loop manuale.',
    patterns: [/\brender(?:ing|er|izzare)?\b/i],
  },
  {
    id: 'frame-fotogramma',
    term: 'Frame (Fotogramma)',
    aliases: ['frame', 'fotogramma', 'fotogrammi', 'per-frame'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Un **frame** è una singola "fotografia" disegnata dal gioco. Come in un cartone animato o un film, mostrare 60 o 144 frame al secondo leggermente diversi uno dopo l’altro crea l’illusione del movimento fluido.',
    technicalNote:
      'Ogni frame attraversa tre fasi: lettura input (`FDx12PollEvents`), aggiornamento della logica/posizioni (usando `dt`), e rendering GPU (`FDx12Draw`).',
    inPyBitEngine:
      'Quando leggi «a ogni frame» o «per-frame» nella documentazione significa «a ogni singolo giro del game loop».',
    patterns: [/\bframe\b/i, /\bfotogramm[ai]\b/i],
  },
  {
    id: 'pixel',
    term: 'Pixel (px)',
    aliases: ['pixel', 'px', 'risoluzione', 'schermo'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Il **pixel** (abbreviato `px`) è il quadratino luminoso più piccolo di cui è composto il tuo schermo. Una finestra `1280×720` ha 1280 pixel in larghezza e 720 pixel in altezza (oltre 920.000 puntini colorati!).',
    technicalNote:
      'In PyBitEngine le dimensioni e coordinate in `PBE_SPACE_HUD` corrispondono direttamente a pixel fisici dell’area client (grazie al DPI Awareness V2); in `PBE_SPACE_WORLD` sono scalati da `FDx12CameraZoom`.',
    inPyBitEngine:
      'Quando scrivi `FRect(1, 100, 50, 80, 40, ...)`, stai creando un rettangolo largo 80 px e alto 40 px posizionato a 100 px da sinistra e 50 px dall’alto.',
    patterns: [/\bpixel\b/i, /\bpx\b/i],
  },
  {
    id: 'gpu-vs-cpu',
    term: 'GPU (Scheda Video) vs CPU (Processore)',
    aliases: ['GPU', 'CPU', 'scheda video', 'processore', 'hardware'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'La **CPU** è il "cervello generale" del PC: bravissima a eseguire le regole del gioco una dopo l’altra (Python, fisica, punteggi, IA). La **GPU** (scheda video) è una "fabbrica con migliaia di piccoli operai" che colorano in parallelo milioni di pixel nello stesso istante.',
    technicalNote:
      'PyBitEngine usa la CPU per logica Python/DLL C (`PBE_EVENT`, `PBE_PACK`, collider) e delega tutta la rasterizzazione, luci, ombre e bloom alla GPU via DirectX 12.',
    inPyBitEngine:
      'Tieni leggero il lavoro CPU in Python (usa `Batch` per migliaia di oggetti) e lascia che la GPU gestisca luci, ombre, estrusione 2.5D e post-processing.',
    patterns: [/\bGPU\b/, /\bCPU\b/, /\bscheda video\b/i],
  },
  {
    id: 'directx12',
    term: 'DirectX 12 (DX12)',
    aliases: ['DirectX 12', 'DX12', 'D3D12', 'DXGI'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      '**DirectX 12** è il linguaggio moderno di Microsoft Windows con cui i videogiochi parlano direttamente alla scheda video a bassissima latenza. Normalmente richiede migliaia di righe di C++ complicato; PyBitEngine lo incapsula per te in poche funzioni Python semplici.',
    technicalNote:
      'pbe_dx12.dll gestisce device D3D12, command queues/lists, descriptor heaps, pipeline state objects (PSO), swapchain DXGI a 3 backbuffer e sincronizzazione fence.',
    inPyBitEngine:
      'Lo avvii in una sola riga con `dx = FDx12Init(win)` e lo liberi alla fine con `FDx12Free(dx)`.',
    patterns: [/\bDirectX ?12\b/i, /\bDX12\b/, /\bD3D12\b/, /\bDXGI\b/],
  },
  {
    id: 'sprite-definition',
    term: 'Sprite (Immagine 2D nel gioco)',
    aliases: ['sprite', 'immagini', 'PNG', 'personaggio 2D'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Uno **Sprite** è un’immagine 2D (come un file `.png` con sfondo trasparente) che puoi spostare, ruotare, ingrandire, specchiare e animare liberamente dentro il gioco: personaggi, alberi, monete, proiettili o sfondi.',
    technicalNote:
      'In GPU uno sprite è un rettangolo (quad di 2 triangoli) rivestito con una texture campionata tramite coordinate UV.',
    inPyBitEngine:
      'Per una singola immagine usa `FSprite(id, x, y, "hero.png", w, h)`; se invece la riutilizzi su più oggetti caricala una sola volta con `tex = FSpriteLoad("hero.png")` e crea gli sprite con `FSpriteTex(id, x, y, tex, w, h)` in `PBE_SPRITE`.',
    patterns: [/\bsprite\b/i, /\bFSprite\b/],
  },
  {
    id: 'camera-2d',
    term: 'Camera 2D (Telecamera virtuale)',
    aliases: ['camera', 'telecamera', 'inquadratura', 'zoom', 'scrolling'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'La **Camera** è la "telecamera virtuale" che inquadra una porzione del tuo livello. Se il mondo è largo 4000 px e la finestra 1280 px, spostando la camera segui il giocatore mentre esplora la mappa, oppure fai zoom avanti/indietro e tremolio sugli impatti.',
    technicalNote:
      'Applica traslazione, rotazione, zoom uniforme e shake a tutte le entità in `PBE_SPACE_WORLD`, lasciando immutato `PBE_SPACE_HUD`.',
    inPyBitEngine:
      'Controllala con `FDx12CameraFollow`, `FDx12CameraLookAt`, `FDx12CameraZoom`, `FDx12CameraBounds` e `FDx12CameraShake`.',
    patterns: [/\bcamera\b/i, /\btelecamera\b/i, /\bFDx12Camera/],
  },
  {
    id: 'viewport',
    term: 'Viewport (Area di visualizzazione)',
    aliases: ['viewport', 'finestra visibile', 'campo visivo'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Il **viewport** è la porzione rettangolare della finestra effettivamente visibile al giocatore in un dato istante (corrisponde all’area client disegnabile da DirectX 12).',
    technicalNote:
      'Quando ridimensioni la finestra (`WINDOW_RESIZE`), DirectX 12 aggiorna il viewport e la swapchain alla nuova dimensione `(w, h)` in pixel.',
    inPyBitEngine:
      'Usa le dimensioni correnti del viewport ricevute in `WINDOW_RESIZE` per aggiornare `FDx12CameraZoom` e riposizionare i testi HUD.',
    patterns: [/\bviewport\b/i],
  },
  {
    id: 'entity-id',
    term: 'ID Entità (Identificatore Numerico)',
    aliases: ['ID', 'entity id', 'identificatore', 'registro ID'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'Ogni rettangolo, sprite, testo, linea o luce che crei in PyBitEngine riceve un numero intero scelto da te (es. `PLAYER_ID = 1`, `SCORE_TXT = 100`). Quel numero è il suo **ID**: lo passi alle funzioni successive per spostarlo, colorarlo o nasconderlo.',
    technicalNote:
      'Ogni modulo (`PBE_RECT`, `PBE_SPRITE`, `PBE_TEXT`, `PBE_LINE`) ha un proprio spazio ID `int32` indipendente: usare due volte lo stesso ID nello stesso modulo restituisce `-2` (`PBE_ERR_DUPLICATE_ID`).',
    inPyBitEngine:
      'Dai nomi costanti leggibili ai tuoi ID (`PLAYER_ID = 1`, `ENEMY_BASE = 1000`) così il codice resta chiarissimo e non collide mai.',
    patterns: [/\bID univoc/i, /\bDUPLICATE_ID\b/, /\bentity id\b/i],
  },
  {
    id: 'shader',
    term: 'Shader (Programma GPU)',
    aliases: ['shader', 'HLSL', 'vertex shader', 'pixel shader', 'fragment shader'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Uno **shader** è un mini-programma che gira direttamente dentro la scheda video (GPU) milioni di volte al secondo per calcolare la posizione dei vertici (Vertex Shader) e il colore finale di ogni singolo pixel (Pixel Shader): luci, ombre, bordi arrotondati, bloom e riflessi sono tutti shader!',
    technicalNote:
      'In PyBitEngine gli shader HLSL sono pre-compilati in bytecode DXIL/DXBC dentro `pbe_dx12.dll`, quindi non devi scrivere HLSL a mano per ottenere effetti avanzati.',
    inPyBitEngine:
      'Ogni volta che attivi `FRectCornerRadius`, `FRectExtrude`, `FDx12SetBloom`, `FDx12SetVignette` o `FDx12SetShadows`, stai pilotando shader nativi DirectX 12.',
    patterns: [/\bshader\b/i, /\bHLSL\b/, /\bDXIL\b/],
  },
  {
    id: 'texture',
    term: 'Texture (Immagine in memoria GPU)',
    aliases: ['texture', 'tex', 'campionamento', 'texel'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Una **texture** è un’immagine caricata dentro la memoria della scheda video (VRAM) pronta per essere "incollata" su uno o più sprite. Un singolo file PNG caricato come texture può essere condiviso da 500 alberi identici consumando memoria una volta sola!',
    technicalNote:
      'I pixel di una texture si chiamano **texel**. La GPU li campiona tramite coordinate UV `[0.0, 1.0]` usando un filtro (bilineare o nearest-neighbor).',
    inPyBitEngine:
      'Caricala una volta con `tex = FSpriteLoad("tile.png")` (oppure `FSpriteLoadMemory` / `FSpriteLoadRGBA`) e condividi `tex` tra tutti gli sprite con `FSprite` o `FSpriteSetTex`.',
    patterns: [/\btexture\b/i, /\btexel\b/i, /\bFSpriteLoad\b/],
  },
  {
    id: 'buffer-backbuffer-vram',
    term: 'Buffer, Backbuffer & VRAM',
    aliases: ['buffer', 'backbuffer', 'VRAM', 'memoria video', 'frontbuffer'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Un **buffer** è un blocco di memoria usato per parcheggiare dati ordinati. La **VRAM** è la memoria super veloce integrata nella scheda video. Il **backbuffer** è il "foglio nascosto" in VRAM su cui la GPU finisce di disegnare il fotogramma prima di mostrarlo all’improvviso sul monitor, evitando sfarfallii.',
    technicalNote:
      'DirectX 12 usa una swapchain a 3 backbuffer (`FRAME_COUNT = 3`) in VRAM, più upload buffers write-combined per trasferire velocemente le istanze dalla CPU alla GPU.',
    inPyBitEngine:
      'Sul lato CPU, `PBE_PACK` ti permette di creare buffer RAM riutilizzabili (`NewFloats`, `NewXY`, `NewColors`) per azzerare le allocazioni.',
    patterns: [/\bbackbuffer\b/i, /\bVRAM\b/, /\bfrontbuffer\b/i],
  },
  {
    id: 'draw-call',
    term: 'Draw Call (Chiamata di Disegno GPU)',
    aliases: ['draw call', 'instancing', 'batching GPU'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Una **draw call** è un ordine che la CPU spedisce alla scheda video dicendo: «disegna questo gruppo di oggetti». Spedire 10.000 piccoli ordini separati rallenta molto la CPU; raggruppare tanti rettangoli o sprite in poche draw call (instancing/batching) fa volare il gioco a 144+ FPS!',
    technicalNote:
      'Il renderer DX12 di PyBitEngine raggruppa automaticamente primitive compatibili in istanze GPU per minimizzare cambi di PSO e draw call per frame.',
    inPyBitEngine:
      'Condividere le texture (`FSpriteLoad`), usare spritesheet (`FSpriteCrop`) e usare `FRectBatch` / `FRectDataBatchRange` mantiene bassissimo il numero di draw call.',
    patterns: [/\bdraw call\b/i, /\binstancing\b/i],
  },
  {
    id: 'pointer-handle',
    term: 'Handle & Puntatore (Pointer)',
    aliases: ['handle', 'puntatore', 'pointer', 'void*', 'c_void_p'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Un **puntatore** è l’indirizzo numerico esatto di un dato nella memoria RAM (come l’indirizzo di casa). Un **handle** (`win`, `dx`) è un "numero di ricevuta" sicuro consegnato da Windows o dalla DLL per riferirti a una risorsa interna senza manipolare direttamente la sua memoria.',
    technicalNote:
      'In `ctypes`, gli handle sono `c_void_p` (64 bit su Windows x64). Un handle `0` o `None` (`NULL`) indica creazione fallita o risorsa già liberata.',
    inPyBitEngine:
      'Controlla sempre che `win = FWindow(...)` e `dx = FDx12Init(win)` siano validi (non `None`/`0`) e non usare mai `dx` dopo `FDx12Free(dx)`.',
    patterns: [/\bhandle\b/i, /\bpuntator[ei]\b/i, /\bc_void_p\b/],
  },

  // =========================================================================
  // 1. FINESTRE & SISTEMA
  // =========================================================================
  {
    id: 'hwnd',
    term: 'HWND (Handle della finestra)',
    aliases: ['handle finestra', 'window handle', 'win'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'È il "numero di targa" unico che Windows assegna alla finestra del tuo gioco quando la crei. Non è la finestra in sé, ma il bigliettino che consegni alle altre funzioni per dire "agisci su QUESTA finestra".',
    technicalNote:
      'In Win32, HWND (Handle to a Window) è un puntatore/identificatore opaco (`void*` / `intptr_t`). Se la creazione fallisce vale 0 o NULL (`None` in Python).',
    inPyBitEngine:
      'Lo ottieni scrivendo `win = FWindow(None, "Gioco", 80, 60, 1280, 720, PBE_WINDOWED)` e lo passi poi a `FDx12Init(win, ...)` e agli eventi (`FNewKeyEvent`, `FNewWindowEvent`).',
    patterns: [/\bHWND\b/i, /\bFWindow\b/, /\bhandle finestra\b/i],
  },
  {
    id: 'client-area',
    term: 'Area client & PBE_CLIENTSIZE',
    aliases: ['client size', 'area interna', 'bordi win32'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'Una finestra Windows ha una cornice esterna (barra del titolo con la X, bordi laterali) e uno spazio interno dove disegni davvero il gioco: quello spazio interno è l’"area client".',
    technicalNote:
      'Senza `PBE_CLIENTSIZE`, chiedere 1280×720 include i ~39 px della barra del titolo e lascia meno spazio al gioco. Con `PBE_CLIENTSIZE` attivo, la DLL calcola `AdjustWindowRectEx` così l’area disegnabile misura esattamente 1280×720.',
    inPyBitEngine:
      'I preset `PBE_WINDOWED` e `PBE_FIXED` includono già `PBE_CLIENTSIZE` automaticamente, quindi i tuoi pixel `(0, 0)` sono l’angolo in alto a sinistra dentro la finestra.',
    patterns: [/\barea client\b/i, /\bPBE_CLIENTSIZE\b/i, /\bpixel client\b/i],
  },
  {
    id: 'return-codes',
    term: 'Codici di ritorno (PBE_OK, 0, 1 DX12, negativi)',
    aliases: ['PBE_OK', 'PBE_ERR', 'NULL', 'codice negativo', 'codici errore', 'ERROR_SUCCESS'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'Quando chiami una funzione del motore, lei ti risponde con un numero per dirti com’è andata. Nei moduli entità (`PBE_RECT`, `PBE_SPRITE`, `PBE_TEXT`, `PBE_LINE`) `0` (`PBE_OK`) significa successo e i numeri negativi sono errori; attenzione però: in `PBE_DX12` le funzioni di stato restituiscono `1` per successo e `0` per errore!',
    technicalNote:
      'Tre convenzioni da ricordare: `PBE_OK = 0` (`-1` not init, `-2` ID duplicato, `-3` non trovato, `-4` out of memory, `-5` argomento invalido, `-6` thread errato); `DX12` booleano (`1 = OK`, `0 = FAIL`); `Win32` (`0 = ERROR_SUCCESS`, `>0 = errore`).',
    inPyBitEngine:
      'Su `FRect(...)` controlla `rc == 0`; su `FDx12SetBloom(...)` controlla `ok == 1`; su `FNewKeyEvent(...)` controlla `ev_id > 0`.',
    patterns: [/\bPBE_OK\b/, /\bPBE_ERR_/i, /\bNULL\b/, /\bPBE_EV_/i, /\bPBE_AUDIO_ERR_/i],
  },
  {
    id: 'callback-events',
    term: 'Callback & Architettura Event-Driven',
    aliases: ['evento', 'listener', 'zero frame-loop', 'FDx12Loop'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'Una **callback** è una tua funzione Python che consegni al motore dicendogli: "non eseguirla adesso, ma chiamala tu automaticamente nel momento esatto in cui il giocatore preme Spazio o tocca una moneta".',
    technicalNote:
      'Event-driven significa guidato dagli eventi: il motore C gira dentro `FDx12Loop(dx)` a 60–240 FPS e risveglia Python solo quando serve, evitando loop `while` pesanti in Python.',
    inPyBitEngine:
      'Esempio: `FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, salta)` — nota che scrivi `salta` SENZA le parentesi `()`, perché stai passando la funzione stessa, non il suo risultato!',
    patterns: [/\bcallback\b/i, /\blistener\b/i, /\bevent-driven\b/i, /\bFNewKeyEvent\b/],
  },
  {
    id: 'bitmask-flags',
    term: 'Flag & Bitmask (Operatori | e &)',
    aliases: ['maschera bit', 'flags', 'mask', 'OR bit a bit', 'AND bit a bit'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'Un **flag** è un interruttore con un nome parlante che accende o spegne un’opzione. Con **`|`** («e anche») combini più flag insieme (es. `PBE_WINDOWED | PBE_HIDECURSOR`); con **`&`** controlli se un singolo flag è acceso (es. `if edges & RECT_EDGE_LEFT:`).',
    technicalNote:
      'Ogni costante rappresenta una potenza di 2 (un singolo bit: 1, 2, 4, 8...). In `FSpriteFlags(id, mask, flags)`, `mask` indica su quali bit intervenire e `flags` indica quali accendere lasciando intatti tutti gli altri.',
    inPyBitEngine:
      'Esempi: `PBE_WINDOWED | PBE_HIDECURSOR` per la finestra, `FSpriteFlags(id, SPRITE_FLIP_X, SPRITE_FLIP_X)` per specchiare uno Sprite senza toccare `SPRITE_NEAREST`.',
    patterns: [/\bbitmask\b/i, /\bmask\b/i, /\bflag\b/i, /\bPBE_DATA_/],
  },
  {
    id: 'win32-dll',
    term: 'Win32 & DLL (Libreria Dinamica C)',
    aliases: ['DLL', 'libreria nativa', 'pbe_window.dll', 'API Win32'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'Una **DLL** (file `.dll` su Windows) è un modulo di codice compilato in linguaggio C super veloce. Python è facilissimo da scrivere ma lento nei calcoli grafici pesanti; PyBitEngine fa scrivere a te Python pulito mentre le sue 10 DLL C svolgono il lavoro pesante sulla scheda video.',
    technicalNote:
      'Win32 è il set di API di sistema di Microsoft Windows per finestre, tastiera, mouse e timer ad alta precisione (`QueryPerformanceCounter`).',
    inPyBitEngine:
      'Non devi mai scrivere codice C: quando importi `from PyBitEngine import ...`, Python carica automaticamente le DLL dedicate (`pbe_dx12.dll`, `pbe_rect.dll`, `pbe_audio.dll`, ecc.).',
    patterns: [/\bWin32\b/i, /\bDLL\b/, /\bQPC\b/],
  },
  {
    id: 'event-loop-polling',
    term: 'Event Loop & Polling (FDx12PollEvents)',
    aliases: ['event loop', 'polling', 'message pump', 'coda eventi', 'non risponde'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'Windows mette ogni click del mouse, tasto premuto e richiesta di chiusura finestra in una "cassetta della posta" (coda messaggi). Il **polling** (`FDx12PollEvents`) svuota questa cassetta a ogni fotogramma: se dimentichi di farlo, Windows crede che il gioco sia bloccato ("Non risponde").',
    technicalNote:
      'La message pump Win32 (`PeekMessageW`/`DispatchMessageW`) gira automaticamente in `FDx12Loop(dx)` oppure su richiesta in `FDx12PollEvents(dx)`.',
    inPyBitEngine:
      'Nei giochi con loop manuale scrivi sempre `while FDx12Alive() and FDx12PollEvents(dx): ... FDx12Draw(dx)`.',
    patterns: [/\bevent loop\b/i, /\bpolling\b/i, /\bmessage pump\b/i],
  },
  {
    id: 'fullscreen-borderless-overlay',
    term: 'Windowed, Borderless, Fullscreen & Overlay Trasparente',
    aliases: ['fullscreen', 'borderless', 'overlay', 'click-through', 'PBE_FIXED', 'PBE_WINDOWED'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      '**Windowed** è una normale finestra con barra del titolo; **Borderless** riempie tutto lo schermo senza cornice (perfetto per Alt+Tab istantaneo); **Overlay trasparente** rende trasparenti aree specifiche della finestra per creare HUD sopra il desktop.',
    technicalNote:
      'In PyBitEngine `PBE_FIXED` blocca il ridimensionamento, `PBE_WINDOWED` lo abilita; `FWindowSetTransparentRects` definisce rettangoli trasparenti/click-through sulla finestra.',
    inPyBitEngine:
      'Puoi cambiare stile anche a runtime con `FNewWinFlags`, dimensione con `FNewWinSize` e titolo con `FNewWinTitle`.',
    patterns: [/\bfullscreen\b/i, /\bborderless\b/i, /\boverlay\b/i, /\bTransparentRects\b/],
  },
  {
    id: 'thread-safety',
    term: 'Thread & Thread safety (Thread della finestra)',
    aliases: ['thread finestra', 'ERROR_INVALID_THREAD_ID', 'PBE_EV_WRONG_THREAD', 'multithreading'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'Immagina il programma come un cuoco in cucina: normalmente c’è un solo cuoco ("thread principale") che esegue una riga dopo l’altra. Windows pretende che a toccare finestra, input e grafica DirectX 12 sia sempre lo stesso cuoco che ha creato la finestra.',
    technicalNote:
      'Una funzione è "thread-safe" quando può essere chiamata contemporaneamente da più thread senza corrompere dati. In PyBitEngine `PBE_PACK` è thread-safe; `PBE_WINDOW`, `PBE_EVENT` e `PBE_DX12` hanno affinità al thread della finestra.',
    inPyBitEngine:
      'Finché scrivi il gioco normalmente senza usare `threading.Thread`, sei già sempre sul thread giusto! Se usi un thread secondario per calcoli pesanti, non chiamare `FDx12*` o `FNewKeyEvent` da lì.',
    patterns: [/\bthread\b/i, /\bERROR_INVALID_THREAD_ID\b/, /\bPBE_EV_WRONG_THREAD\b/],
  },
  {
    id: 'dpi-v2',
    term: 'DPI Awareness V2 (Monitor 4K e Zoom Windows)',
    aliases: ['DPI', 'Per-Monitor DPI', 'scalatura windows', 'pixel fisici'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'Sui portatili moderni e monitor 4K, Windows ingrandisce icone e scritte al 125% o 150%. I programmi vecchi vengono stirati e sfocati da Windows; grazie al **DPI Awareness V2**, PyBitEngine riceve sempre i pixel veri e nitidissimi dello schermo.',
    technicalNote:
      '`pbe_window.dll` invoca `SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2)` all’avvio.',
    inPyBitEngine:
      'Poiché la finestra usa pixel reali, gestisci sempre l’evento `WINDOW_RESIZE` con `FDx12CameraZoom` così il gioco mantiene le stesse proporzioni su HD, Full HD e 4K.',
    patterns: [/\bDPI\b/i, /\bpixel fisici\b/i],
  },
  {
    id: 'hresult-dxgi',
    term: 'HRESULT & Errori DXGI (FDx12LastError)',
    aliases: ['HRESULT', 'S_OK', 'FDx12LastError', 'device lost'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'Quando DirectX 12 incontra un problema hardware o di driver (es. driver video riavviato o formato non supportato), restituisce un codice diagnostico di Windows chiamato **HRESULT**: `0` (`S_OK`) significa nessun errore, mentre i valori negativi indicano la causa precisa.',
    technicalNote:
      'Un `HRESULT` è un intero 32-bit con bit 31 = 1 per i fallimenti (`hr < 0`). `FDx12LastError()` espone l’ultimo HRESULT registrato dal renderer.',
    inPyBitEngine:
      'Se `FDx12Init` o una funzione DX12 restituisce `0`, stampa `hex(FDx12LastError() & 0xFFFFFFFF)` per leggere il codice DXGI esatto.',
    patterns: [/\bHRESULT\b/i, /\bFDx12LastError\b/, /\bS_OK\b/],
  },
  {
    id: 'focus-window-inactive',
    term: 'Focus Finestra & WINDOW_INACTIVE (Alt+Tab)',
    aliases: ['focus', 'WINDOW_INACTIVE', 'WINDOW_ACTIVE', 'Alt+Tab'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'Una finestra ha il **focus** quando è quella selezionata che riceve i tasti della tastiera. Se il giocatore fa Alt+Tab o clicca su un’altra app, la finestra perde il focus (`WINDOW_INACTIVE`): se stavi tenendo premuto `D`, rischi di non ricevere mai `EVENT_RELEASE`!',
    technicalNote:
      'Win32 invia `WM_ACTIVATE` / `WM_KILLFOCUS`; `PBE_EVENT` li espone tramite `FNewWindowEvent(WINDOW_INACTIVE, win, cb)`.',
    inPyBitEngine:
      'Azzera sempre il set dei tasti premuti e metti in pausa il timer di gioco dentro il callback di `WINDOW_INACTIVE`.',
    patterns: [/\bWINDOW_INACTIVE\b/, /\bWINDOW_ACTIVE\b/, /\bfocus\b/i],
  },

  // =========================================================================
  // 2. GRAFICA 2D & 2.5D
  // =========================================================================
  {
    id: 'space-world-hud',
    term: 'Spazio Mondo (WORLD) vs HUD (Schermo)',
    aliases: ['PBE_SPACE_WORLD', 'PBE_SPACE_HUD', 'interfaccia utente', 'UI'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Gli oggetti in `WORLD` (default) vivono dentro il livello: se la camera si sposta a destra o fa zoom, alberi, nemici e giocatore scorrono. Gli oggetti in `HUD` sono invece "incollati al vetro dello schermo": punteggio, cuori e pulsanti restano sempre fermi nell’angolo!',
    technicalNote:
      'Gli shader DX12 applicano la matrice View/Projection della camera 2D solo alle entità con `space == PBE_SPACE_WORLD (0)` e la saltano per `PBE_SPACE_HUD (1)`.',
    inPyBitEngine:
      'Chiama `FTextSpace(id, PBE_SPACE_HUD)`, `FRectSpace(id, PBE_SPACE_HUD)` o `FLineSpace(id, PBE_SPACE_HUD)` su vite, punteggi e mirini, e usa `PBE_MATERIAL_UNLIT` così non si scuriscono con le luci 2D.',
    patterns: [/\bPBE_SPACE_HUD\b/, /\bPBE_SPACE_WORLD\b/, /\bHUD\b/],
  },
  {
    id: 'rgba-alpha',
    term: 'Colori RGBA (0.0 – 1.0) & Canale Alpha',
    aliases: ['RGBA', 'alpha', 'opacità', 'trasparenza', 'normalizzato'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Ogni colore è formato da 4 numeri tra `0.0` e `1.0`: Rosso (`r`), Verde (`g`), Blu (`b`) e Trasparenza (`a` = Alpha, dove `0.0` è invisibile e `1.0` è solido). Se sei abituato ai colori 0–255 (es. Photoshop), basta dividere per 255!',
    technicalNote:
      'La GPU DirectX 12 calcola luci e sfumature in virgola mobile lineare `[0.0, 1.0]` (e valori `> 1.0` in HDR per far scattare il Bloom).',
    inPyBitEngine:
      'Bianco = `(1.0, 1.0, 1.0, 1.0)`, Rosso puro = `(1.0, 0.0, 0.0, 1.0)`, Azzurro semi-trasparente = `(0.2, 0.75, 1.0, 0.5)`.',
    patterns: [/\bRGBA\b/i, /\balpha\b/i, /\b0\.0.*1\.0\b/],
  },
  {
    id: 'z-order-ysort',
    term: 'Z-Order & Y-Sort (Profondità 2.5D)',
    aliases: ['Z-order', 'livello Z', 'Y-Sort', 'top-down', 'layer'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      '`Z` decide quale oggetto viene disegnato sopra un altro (come fogli impilati: Z basso = dietro, Z alto = davanti). `Y-Sort` è un trucco automatico per giochi visti dall’alto: chi ha i piedi più in basso sullo schermo viene disegnato davanti a chi sta più in alto, così puoi camminare sia davanti sia dietro a un albero!',
    technicalNote:
      'Con `FDx12SetYSort(dx, True)`, gli oggetti nello stesso layer Z vengono ordinati per coordinata Y inferiore (`y + h`).',
    inPyBitEngine:
      'Metti pavimenti a `Z = -20` (o `-100`), personaggi ed edifici a `Z = 0` con Y-Sort attivo, e interfaccia HUD in `PBE_SPACE_HUD` o `Z = +1000`.',
    patterns: [/\bY-?Sort\b/i, /\bZ-?order\b/i, /\bpiano Z\b/i, /\blivello Z\b/i],
  },
  {
    id: 'swapchain-vsync-fps',
    term: 'Swapchain, Triplo Buffering, FPS & V-Sync',
    aliases: ['V-Sync', 'tearing', 'triplo buffering', 'FPS', 'FRAME_COUNT'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      '**FPS** sono i fotogrammi al secondo (60 = fluido, 144 = fluidissimo). La **Swapchain** è il meccanismo a 3 fogli ("triplo buffering") con cui la GPU disegna il prossimo frame dietro le quinte mentre guardi quello pronto. Il **V-Sync** sincronizza il cambio foglio al monitor così l’immagine non appare mai "spezzata" a metà (tearing).',
    technicalNote:
      '`pbe_dx12.c` usa 3 backbuffer (`FRAME_COUNT = 3`) e `FDx12SetFps(dx, 0)` abilita V-Sync; valori `1..1000` usano Present(N) o timer waitable + spin QPC.',
    inPyBitEngine:
      'Lascia `FDx12SetVSync(dx, PBE_VSYNC_ON)` (default consigliato) oppure usa `FDx12SetFps(dx, 60)` per un tetto FPS fisso.',
    patterns: [/\bswapchain\b/i, /\bV-?Sync\b/i, /\btriplo buffering\b/i, /\btearing\b/i, /\bFRAME_COUNT\b/],
  },
  {
    id: 'virtual-resolution',
    term: 'Risoluzione Virtuale & Aspect Ratio (16:9 / 21:9)',
    aliases: ['risoluzione virtuale', 'aspect ratio', 'proporzioni', 'ultrawide', 'letterbox'],
    category: 'graphics',
    access: 'base',
    simpleMeaning:
      'Invece di progettare il gioco in pixel fissi del tuo monitor, scegli una tela logica unica (es. `1280×720`) e al ridimensionamento della finestra calcoli uno **zoom uniforme** (`min(w/1280, h/720)`). Così il gioco non si stira e non si taglia mai su portatili 16:9, monitor 4K o ultrawide 21:9!',
    technicalNote:
      'In PyBitEngine `FDx12CameraZoom` scala tutto lo spazio WORLD in GPU con lo stesso fattore su X e Y, mentre `PBE_SPACE_HUD` resta ancorato in pixel reali ai 4 angoli dello schermo.',
    inPyBitEngine:
      'Collega `WINDOW_RESIZE` con `FNewWindowEvent` per aggiornare `FDx12CameraZoom(dx, zoom)`, `FDx12CameraLookAt` e riposizionare gli elementi HUD.',
    patterns: [/\brisoluzione virtuale\b/i, /\baspect ratio\b/i, /\bultrawide\b/i, /\bWINDOW_RESIZE\b/],
  },
  {
    id: 'alpha-blending',
    term: 'Alpha Blending (Fusione Trasparenze)',
    aliases: ['alpha blending', 'blending', 'trasparenza', 'fusione pixel'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Quando un vetro blu semitrasparente (`alpha = 0.5`) sta davanti a un muro rosso, la scheda video mescola i due colori secondo la trasparenza: questo calcolo automatico si chiama **Alpha Blending**.',
    technicalNote:
      'Il blending standard premoltiplicato calcola `out = src + dst * (1 - src_a)`: richiede che gli oggetti trasparenti vengano disegnati dal più lontano al più vicino (Z crescente).',
    inPyBitEngine:
      'Regola l’opacità con `FRectTransparency`, `FSpriteTransparency` o il 4° canale `a` di `FRectColor`, mantenendo sempre coerente lo Z-order.',
    patterns: [/\balpha blending\b/i, /\bblending\b/i],
  },
  {
    id: 'premultiplied-mipmap',
    term: 'Alpha Premoltiplicato & Mipmap',
    aliases: ['premoltiplicato', 'mipmap', 'WIC'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Quando un’immagine PNG trasparente viene rimpicciolita o ruotata, spesso compare un brutto bordino nero o seghettato. L’**alpha premoltiplicato** elimina il bordino nero e le **mipmap** (copie pre-rimpicciolite dell’immagine) evitano lo sfarfallio quando la guardi da lontano.',
    technicalNote:
      '`pbe_sprite.dll` decodifica via WIC (Windows Imaging Component), premoltiplica `RGB × A` e genera automaticamente la catena mipmap 2×2 in memoria GPU.',
    inPyBitEngine:
      'È tutto automatico con `FSprite` e `FSpriteLoad`! Solo se fai pixel-art retro con pixel volutamente squadrati, attiva `SPRITE_NEAREST` con `FSpriteFlags`.',
    patterns: [/\bpremoltiplicat/i, /\bmipmap\b/i, /\bWIC\b/],
  },
  {
    id: 'nearest-vs-bilinear',
    term: 'Filtraggio Nearest-Neighbor vs Bilineare (Pixel Art)',
    aliases: ['nearest', 'bilineare', 'pixel art', 'SPRITE_NEAREST', 'sfocato'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Quando ingrandisci una piccola immagine 16×16 a 64×64: il filtro **Bilineare** (default) sfuma i pixel vicini per renderla morbida (ottimo per illustrazioni HD), mentre **Nearest-Neighbor** (`SPRITE_NEAREST`) mantiene ogni pixel squadrato e croccante (essenziale per la pixel art!).',
    technicalNote:
      'Nel sampler DirectX 12, `SPRITE_NEAREST` seleziona `D3D12_FILTER_MIN_MAG_MIP_POINT` invece del campionamento lineare.',
    inPyBitEngine:
      'Attivalo sullo sprite con `FSpriteFlags(id, SPRITE_NEAREST, SPRITE_NEAREST)`.',
    patterns: [/\bnearest\b/i, /\bbilinear/i, /\bSPRITE_NEAREST\b/, /\bpixel[- ]art\b/i],
  },
  {
    id: 'spritesheet-uv',
    term: 'Sprite Sheet, Coordinate UV & Ritaglio (FSpriteCrop vs FSpriteUv)',
    aliases: ['sprite sheet', 'spritesheet', 'crop', 'UV', 'FSpriteCrop', 'FSpriteUv'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Invece di salvare 30 file PNG separati per far camminare un personaggio, si mettono tutti i fotogrammi in un’unica immagine a griglia chiamata **Sprite Sheet**. Le **coordinate UV** vanno da `0.0` (bordo sinistro/alto) a `1.0` (bordo destro/basso) per indicare quale porzione mostrare.',
    technicalNote:
      '`FSpriteCrop(id, x, y, w, h)` accetta comode coordinate in pixel della texture sorgente e le converte in UV; `FSpriteUv(id, u0, v0, u1, v1)` accetta direttamente UV normalizzate `[0.0, 1.0]`.',
    inPyBitEngine:
      'Carica il foglio con `tex = FSpriteLoad("hero_sheet.png")` e seleziona un riquadro 32×32 con `FSpriteCrop(30, 32.0, 0.0, 32.0, 32.0)`.',
    patterns: [/\bsprite ?sheet\b/i, /\bFSpriteCrop\b/, /\bFSpriteUv\b/i, /\bcoordinate UV\b/i],
  },
  {
    id: 'rounded-rect-border',
    term: 'Rettangoli Arrotondati (SDF), Corner Radius & Border',
    aliases: ['corner radius', 'bordi arrotondati', 'stroke', 'FRectRounded', 'FRectBorder'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Invece di disegnare solo rettangoli spigolosi, la GPU può smussare gli angoli con un raggio (`radius`) e aggiungere un bordo colorato (`border`) perfettamente nitido a qualsiasi zoom, ideale per pulsanti, barre vita e pannelli HUD.',
    technicalNote:
      'Lo shader valuta una distanza con segno (SDF) per-pixel clampando il raggio al massimo geometrico `min(w, h) * 0.5` così non si creano mai vertici incrociati.',
    inPyBitEngine:
      'Usa `FRectRounded(id, x, y, w, h, radius, r, g, b, a)` (oppure `FRectCornerRadius`) e `FRectBorder(id, width, color, filled=True)`.',
    patterns: [/\bCornerRadius\b/, /\bFRectRounded\b/, /\bFRectBorder\b/, /\barrotondat/i],
  },
  {
    id: 'extrude-25d',
    term: 'Estrusione 2.5D (height, lean_x, bevel)',
    aliases: ['estrusione', '2.5D', 'lean_x', 'bevel', 'shade_front'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Prende un oggetto piatto 2D (un rettangolo, uno sprite o una scritta) e lo "alza verso il cielo" trasformandolo visivamente in un blocco 3D con tetto e pareti ombreggiate, senza costringerti a imparare la programmazione 3D!',
    technicalNote:
      '`height` è l’altezza in pixel; `lean_x` è l’inclinazione laterale in pixel (es. `8.0` o `-8.0`); `shade_front` e `shade_side` scuriscono i lati; `bevel` aggiunge un bordo luminoso smussato.',
    inPyBitEngine:
      'Basta una riga: `FRectExtrude(id, height=40.0, lean_x=8.0, bevel=0.35)`. La collisione resta sul rettangolo base 2D così il personaggio può camminare dietro al tetto.',
    patterns: [/\bestrusion/i, /\blean_x\b/i, /\bbevel\b/i, /\b2\.5D\b/],
  },
  {
    id: 'normal-map-material',
    term: 'Normal Map & Materiale LIT vs UNLIT',
    aliases: ['PBE_MATERIAL_LIT', 'PBE_MATERIAL_UNLIT', 'normal map', 'tangent-space'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      '`LIT` (default) significa che l’oggetto reagisce alle luci e alle ombre 2D; `UNLIT` significa che brilla del suo colore pieno anche al buio totale (perfetto per testi, laser e HUD). Una **Normal Map** è una seconda immagine blu-viola che insegna alle luci dove sono i piccoli rilievi (mattoni, crepe, armature) su uno sprite piatto.',
    technicalNote:
      'Le normal map codificano vettori normali tangent-space `(X, Y, Z)` nei canali RGB e devono avere le stesse identiche dimensioni della texture diffusa.',
    inPyBitEngine:
      'Carica con `nm = FSpriteNormalMapLoad("pietra_n.png")` e applica con `FSpriteNormalMap(id, nm)`. Per HUD e laser usa `*Material(id, PBE_MATERIAL_UNLIT)`.',
    patterns: [/\bnormal map\b/i, /\bPBE_MATERIAL_/i, /\bUNLIT\b/, /\bLIT\b/],
  },
  {
    id: 'lighting-point-spot-ambient',
    term: 'Luce Ambientale, Point Light & Spot Light',
    aliases: ['point light', 'spot light', 'luce ambientale', 'torcia', 'FDx12SetLighting'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'La **luce ambientale** è la luminosità minima diffusa in tutta la stanza (es. `0.15` = notte fonda). Una **Point Light** è una lampadina o fuoco che illumina a 360° attorno a un punto; una **Spot Light** è una torcia o faro che proietta un cono di luce direzionale.',
    technicalNote:
      '`FDx12SpotLight` usa `angle_deg` per la direzione, `inner_deg` per il nucleo pieno e `outer_deg` per la sfumatura esterna del fascio.',
    inPyBitEngine:
      'Accendi il sistema con `FDx12SetLighting(dx, 1, 1.0, 1.0, 1.0, ambient=0.2)` e aggiungi luci con `FDx12PointLight` / `FDx12SpotLight` (o `FDx12PointLightAttach` per agganciarle al giocatore).',
    patterns: [/\bPointLight\b/, /\bSpotLight\b/, /\bambient\b/i, /\bFDx12SetLighting\b/],
  },
  {
    id: 'falloff-intensity-exposure',
    term: 'Falloff, Intensità & Esposizione (Exposure)',
    aliases: ['falloff', 'attenuazione', 'intensità', 'exposure', 'esposizione'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      '**Falloff** decide quanto velocemente una luce si spegne man mano che ti allontani dal centro (valori bassi = luce ampia e morbida, valori alti = luce concentrata). **Intensità** regola la forza della singola luce; **Esposizione** è come l’obiettivo di una fotocamera che schiarisce o scurisce l’intera scena.',
    technicalNote:
      'L’attenuazione segue una curva di potenza sulla distanza normalizzata `d / radius`; `exposure` moltiplica la luminanza HDR prima del tone mapping (`FDx12SetToneMapping`).',
    inPyBitEngine:
      'Imposta `falloff=2.0` per un decadimento naturale delle torce e regola `exposure` in `FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, exposure=1.05)`.',
    patterns: [/\bfalloff\b/i, /\bexposure\b/i, /\besposizione\b/i],
  },
  {
    id: 'hdr-bloom-tonemap',
    term: 'HDR, Bloom & Tone Mapping (ACES / Reinhard)',
    aliases: ['Bloom', 'HDR', 'ACES', 'Reinhard', 'soft_knee', 'Tone Mapping'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'In un gioco con luci forti, un laser o una torcia possono essere "più luminosi del bianco normale" (**HDR**). Il **Bloom** crea il classico alone morbido attorno alle cose molto luminose; il **Tone Mapping** (`ACES`) comprime in modo elegante quella luce sul monitor così non diventa una macchia bianca accecante.',
    technicalNote:
      'Il Bloom estrae luminanza sopra `threshold` con ginocchio morbido `soft_knee` e sfocatura `radius ∈ (0, 8]`; ACES applica una curva filmica S-curve prima dell’output 8-bit.',
    inPyBitEngine:
      'Accoppia quasi sempre `FDx12SetBloom(dx, 1, threshold=0.82, intensity=1.1, radius=1.5)` con `FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, exposure=1.05)`.',
    patterns: [/\bBloom\b/i, /\bHDR\b/, /\bTone ?Mapping\b/i, /\bACES\b/, /\bsoft_knee\b/i],
  },
  {
    id: 'vignette-postfx',
    term: 'Vignette (Vignettatura Cinematografica)',
    aliases: ['vignette', 'vignettatura', 'FDx12SetVignette', 'post-processing'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'La **vignette** scurisce (o colora, es. rosso quando prendi danno!) dolcemente gli angoli e i bordi esterni dello schermo, guidando lo sguardo del giocatore verso il centro dell’azione come al cinema.',
    technicalNote:
      'Passaggio post-processing GPU a costo quasi nullo: controllato da `intensity`, `radius` (zona centrale pulita), `softness` (ampiezza sfumatura) e tinta `(r, g, b)`.',
    inPyBitEngine:
      'Attivala in 1 riga: `FDx12SetVignette(dx, 1, intensity=0.45, radius=0.60, softness=0.55)` oppure usa un rosso breve (`r=0.7`) come feedback di danno!',
    patterns: [/\bvignett/i, /\bFDx12SetVignette\b/, /\bpost-processing\b/i],
  },
  {
    id: 'shadows-pcf',
    term: 'Ombre Morbide PCF & Occlusori (Shadow Blocker)',
    aliases: ['PCF', '5-tap', 'occlusore', 'shadow blocker', 'softness'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Per avere ombre realistiche servono due cose: una luce (PointLight o SpotLight) e gli **occlusori** (gli oggetti a cui dici "tu blocchi la luce"). Il filtro **PCF** sfuma i bordi dell’ombra campionando 5 punti vicini così l’ombra sembra morbida e reale invece che ritagliata con le forbici.',
    technicalNote:
      'In `pbe_dx12.c` `softness == 0` usa 1 tap netto, `softness ∈ (0, 64]` usa filtraggio 5-tap PCF. Per Sprite trasparenti usa `FDx12ShadowBlockerAlphaAttach`.',
    inPyBitEngine:
      'Attiva con `FDx12SetShadows(dx, True, softness=6.0)` e aggancia a un muro/personaggio con `FDx12ShadowBlockerAttach` o `FDx12ShadowBlockerAlphaAttach`.',
    patterns: [/\bPCF\b/, /\bocclusor/i, /\bShadowBlocker/i, /\bsoftness\b/i],
  },
  {
    id: 'reflection-parallax',
    term: 'Riflesso Planare & Parallasse',
    aliases: ['planar reflection', 'parallasse', 'parallax', 'fade_distance'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Il **Riflesso Planare** crea uno specchio d’acqua o un pavimento lucido che riflette automaticamente ciò che ci passa sopra. La **Parallasse** fa scorrere lo sfondo lontano (montagne, nuvole) più lentamente del terreno vicino quando la camera si muove, proprio come dal finestrino di un treno!',
    technicalNote:
      '`FDx12CameraParallax` moltiplica lo spostamento camera per `(fx, fy)` su una fascia inclusiva `[z_min, z_max]`.',
    inPyBitEngine:
      'Acqua: `FDx12PlanarReflectionRect(dx, 1, x, y, w, h, opacity=0.45, fade_distance=220.0, blur=2.0)`. Parallasse: `FDx12CameraParallax(dx, -300, -200, fx=0.25, fy=0.0)`.',
    patterns: [/\brifless[oi]\b/i, /\bparallass/i, /\bParallax\b/, /\bPlanarReflection\b/],
  },
  {
    id: 'sdf-atlas',
    term: 'Atlas SDF (Testi sempre nitidi)',
    aliases: ['SDF', 'DirectWrite', 'atlas glifi', 'glifo'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Un **glifo** è il disegno di una singola lettera. Invece di salvare mille immagini sfocate per ogni grandezza di testo, PyBitEngine disegna ogni lettera una volta sola in una mappa matematica chiamata **Atlas SDF** (Signed Distance Field): così puoi ingrandire una scritta a tutto schermo e i bordi restano affilati come vettori!',
    technicalNote:
      'DirectWrite rasterizza a 48 px in un atlas SDF 8-bit dinamico da 1024×1024 fino a 4096×4096 px; `FTextSize` modifica solo 32 byte in GPU senza ri-rasterizzare.',
    inPyBitEngine:
      'Usa 2 o 3 font coerenti in tutto il gioco (es. `"Segoe UI"` e `"Consolas"`) e usa `FTextCounter` per numeri che cambiano ogni secondo.',
    patterns: [/\bSDF\b/, /\bDirectWrite\b/i, /\batlas\b/i, /\bglif[oi]\b/i],
  },
  {
    id: 'glyph-bearing-bounds',
    term: 'Bounding Box & Bearing Tipografico (FTextBounds)',
    aliases: ['bounding box', 'bearing', 'baseline', 'FTextBounds', 'centratura testo'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'La **Bounding Box** è il rettangolo invisibile più piccolo che racchiude completamente un testo o un oggetto. Il **bearing** (`bx`, `by`) è il piccolo margine interno con cui una lettera parte rispetto al punto `(0, 0)`: tenerne conto ti permette di centrare un titolo dentro un pulsante al pixel esatto!',
    technicalNote:
      '`FTextBounds(id)` restituisce le dimensioni visive reali misurate sull’atlas DirectWrite inclusi offset di ascendenti/discendenti.',
    inPyBitEngine:
      'Dopo `FTextContent` o `FTextSize`, chiama `FTextBounds(txt_id)` e centra il testo sottraendo metà larghezza e metà altezza (e l’offset bearing) dal centro del bottone.',
    patterns: [/\bbounding box\b/i, /\bbearing\b/i, /\bFTextBounds\b/],
  },
  {
    id: 'gif-animated-media',
    term: 'GIF Animata & Frame Delay (PBE_MEDIA)',
    aliases: ['GIF', 'frame delay', 'PBE_MEDIA', 'FMediaGifLoad'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Una **GIF animata** contiene più fotogrammi impacchettati nello stesso file, ciascuno con la propria durata (**frame delay**, es. 80 ms). `PBE_MEDIA` la decodifica e riproduce direttamente in GPU senza dover estrarre i fotogrammi a mano.',
    technicalNote:
      'Le GIF usano una palette fino a 256 colori con trasparenza binaria (1-bit); per personaggi con sfumature alpha morbide restano preferibili PNG + spritesheet.',
    inPyBitEngine:
      'Carica con `gif = FMediaGifLoad("fx.gif")`, crea lo sprite con `FMediaGifSprite` e regola la timeline con `FMediaGifSetSpeed`, `FMediaGifPause` e `FMediaGifSetFrame`.',
    patterns: [/\bGIF\b/, /\bframe delay\b/i, /\bFMediaGif/],
  },
  {
    id: 'clip-scissor',
    term: 'Clip / Scissor Rect (Maschera di Ritaglio)',
    aliases: ['clip', 'clipping', 'scissor', 'scissor rect', 'maschera'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Il **clipping** (o **scissor rect**) è come ritagliare una finestrella in un cartoncino: tutto ciò che disegni dietro al cartoncino si vede solo dentro la finestrella e viene tagliato nettamente fuori. È perfetto per minimappe, liste scrollabili e barre di caricamento.',
    technicalNote:
      'Eseguito in hardware nella fase di rasterizzazione DirectX 12 (`RSSetScissorRects` / shader clip) senza allocare render target extra.',
    inPyBitEngine:
      'Usa le primitive di ritaglio e lo spazio HUD per contenere testi lunghi, barre energia e finestre interne dentro i loro pannelli.',
    patterns: [/\bscissor\b/i, /\bclipping\b/i, /\bclip rect\b/i],
  },
  {
    id: 'anti-aliasing',
    term: 'Anti-Aliasing (Bordi Lisci senza Scalettature)',
    aliases: ['anti-aliasing', 'aliasing', 'scalettatura', 'bordi morbidi'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Quando disegni una linea diagonale o un cerchio su una griglia di pixel quadrati, i bordi possono sembrare "a scalini" (**aliasing**). L’**anti-aliasing** sfuma lievemente i pixel sul bordo per far apparire curve, testi e rettangoli arrotondati perfettamente lisci.',
    technicalNote:
      'In PyBitEngine, testi SDF, rettangoli arrotondati e linee GPU applicano anti-aliasing analitico nello shader (`fwidth` / smoothstep) a costo bassissimo.',
    inPyBitEngine:
      'È attivo di default su `FText`, `FRectRounded`, `FLine` e sprite bilineari; disattivalo solo sulla pixel-art usando `SPRITE_NEAREST`.',
    patterns: [/\banti-?aliasing\b/i, /\bscalettatur/i],
  },
  {
    id: 'procedural-grid',
    term: 'Griglia Procedurale GPU (FDx12DrawProceduralGrid)',
    aliases: ['griglia procedurale', 'procedural grid', 'sfondo griglia'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Una **griglia procedurale** viene calcolata matematicamente nello shader pixel per pixel senza creare migliaia di linee o rettangoli: resta infinita e nitidissima a qualsiasi zoom della camera, perfetta per editor di livelli, arene neon e prototipi!',
    technicalNote:
      'Disegnata in un singolo passaggio shader DX12 senza vertici CPU per ogni cella.',
    inPyBitEngine:
      'Configurala con `FDx12SetProceduralGrid` / `FDx12DrawProceduralGrid` per avere subito un pavimento tecnico o retro-synthwave a costo quasi zero.',
    patterns: [/\bProceduralGrid\b/, /\bgriglia procedurale\b/i],
  },

  // =========================================================================
  // 3. MATEMATICA, INPUT & FISICA
  // =========================================================================
  {
    id: 'coords-screen-world',
    term: 'Coordinate 2D (X, Y) & ScreenToWorld',
    aliases: ['coordinate schermo', 'coordinate mondo', 'ScreenToWorld', 'WorldToScreen'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      'Nei giochi 2D il punto `(0, 0)` è l’angolo in ALTO A SINISTRA: `X` cresce andando verso DESTRA e `Y` cresce andando verso il BASSO (al contrario della matematica a scuola!). Quando la camera si muove o fa zoom, `FDx12ScreenToWorld` traduce il punto dove hai cliccato col mouse nel punto esatto del livello.',
    technicalNote:
      'Inverte la matrice della camera DX12 (posizione, zoom, rotazione e shake) da pixel client della finestra a unità mondo.',
    inPyBitEngine:
      'Dentro una callback mouse scrivi sempre: `wx, wy = FDx12ScreenToWorld(dx, mx, my)` prima di spostare un oggetto o sparare verso il cursore.',
    patterns: [/\bScreenToWorld\b/, /\bWorldToScreen\b/, /\bcoordinate mondo\b/i],
  },
  {
    id: 'hitbox-swept-aabb',
    term: 'Hitbox, Swept-AABB & Anti-Tunneling (TOI)',
    aliases: ['swept-AABB', 'TOI', 'tunneling', 'time-of-impact', 'hitbox', 'collider'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      'La **hitbox** è la scatola invisibile che controlla se due oggetti si urtano. Nei giochi semplici, un proiettile molto veloce rischia di "teletrasportarsi" attraverso un muro sottile tra un frame e l’altro (**tunneling**). Lo **Swept-AABB (TOI)** calcola l’istante esatto dell’urto lungo il percorso così nessun muro viene mai attraversato!',
    technicalNote:
      'AABB = Axis-Aligned Bounding Box; TOI = Time of Impact. `pbe_rect.c` azzera solo la componente di velocità perpendicolare alla parete consentendo lo scorrimento fluido.',
    inPyBitEngine:
      'Usa `FRectColliderStatic(PLAYER, MURO, on_urto, color=...)` per muri fissi, e `FRectCollider(MONETA, PLAYER, on_presa, color=...)` per oggetti raccoglibili o nemici.',
    patterns: [/\bswept-?AABB\b/i, /\btunneling\b/i, /\bTOI\b/, /\bhitbox\b/i, /\bColliderStatic\b/],
  },
  {
    id: 'delta-time-gameloop',
    term: 'Delta Time (dt) & Game Loop Controllato',
    aliases: ['delta time', 'dt', 'game loop', 'FDx12PollEvents', 'FDx12Draw'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      '**Delta time (`dt`)** è il tempo in secondi trascorso dal fotogramma precedente (circa `0.016` a 60 FPS). Moltiplicando velocità e timer per `dt` (`x += speed * dt`), il tuo gioco corre alla stessa identica velocità sia su un PC a 60 Hz sia su uno a 240 Hz!',
    technicalNote:
      'Con il loop manuale `while FDx12Alive() and FDx12PollEvents(dx): ... FDx12Draw(dx)` aggiorni fisica, stati e timer ogni frame usando `time.perf_counter()` (limitando `dt = min(dt, 0.05)`).',
    inPyBitEngine:
      'Usa `FDx12Loop(dx)` per giochi semplici basati su eventi, oppure `FDx12PollEvents(dx)` + `FDx12Draw(dx)` quando gestisci timer, ondate e stati di gioco personalizzati.',
    patterns: [/\bdelta ?time\b/i, /\bgame loop\b/i, /\bFDx12PollEvents\b/, /\bFDx12Draw\b/],
  },
  {
    id: 'state-machine',
    term: 'Macchina a Stati (State Machine)',
    aliases: ['state machine', 'macchina a stati', 'MENU', 'PLAYING', 'PAUSED', 'GAMEOVER'],
    category: 'math',
    access: 'base',
    simpleMeaning:
      'Una **macchina a stati** è una semplice variabile (es. `state = "MENU"`, `"PLAYING"`, `"PAUSED"`, `"GAMEOVER"`) che decide quali regole del gioco sono attive in quel momento. Evita bug classici come poter sparare mentre sei nella schermata di pausa o di Game Over!',
    technicalNote:
      'Pattern architetturale deterministico: ogni transizione di stato abilita/nasconde i rispettivi gruppi HUD e azzera input o timer pendenti.',
    inPyBitEngine:
      'Nel loop manuale tieni sempre `FDx12PollEvents(dx)` e `FDx12Draw(dx)` attivi, ma racchiudi fisica e nemici dentro `if state == "PLAYING":`.',
    patterns: [/\bstate machine\b/i, /\bmacchina a stati\b/i],
  },
  {
    id: 'clamp-lerp',
    term: 'Clamp & Lerp (Interpolazione Lineare)',
    aliases: ['clamp', 'lerp', 'interpolazione', 'smoothing', 'transizione'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      '**Clamp** "incastra" un numero dentro un minimo e un massimo (es. non far scendere la vita sotto `0` né salire sopra `100`, o non far uscire il giocatore dallo schermo). **Lerp** avvicina dolcemente un valore a un obiettivo (`a + (b - a) * t`), rendendo fluidi movimenti di camera, barre energia e colori!',
    technicalNote:
      'Per uno smoothing indipendente dal framerate usa `t = 1.0 - math.exp(-speed * dt)` invece di un fattore fisso `0.1` per frame.',
    inPyBitEngine:
      'Usalo per `dt = min(dt, 0.05)` (clamp del tempo), per contenere il giocatore nell’arena e per far scivolare la barra vita o lo zoom camera in modo elegante.',
    patterns: [/\bclamp\b/i, /\blerp\b/i, /\binterpolazion/i],
  },
  {
    id: 'vector-normalization',
    term: 'Vettore Direzione & Normalizzazione (Movimento Diagonale)',
    aliases: ['vettore', 'normalizzazione', 'diagonale', 'hypot', 'lunghezza unitaria'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Se premi contemporaneamente Destra (`dx = 1`) e Su (`dy = -1`), senza **normalizzare** il giocatore si muoverebbe del 41% più veloce in diagonale (`√2 ≈ 1.414`)! Normalizzare significa dividere `(dx, dy)` per la sua lunghezza (`math.hypot(dx, dy)`) così la velocità è identica in tutte le direzioni.',
    technicalNote:
      'Controlla sempre `length > 1e-6` prima di dividere per evitare divisioni per zero o `NaN`.',
    inPyBitEngine:
      'Scrivi `mag = math.hypot(vx, vy)` e se `mag > 0`: `vx /= mag; vy /= mag`, poi moltiplica per `speed * dt` prima di chiamare `FRectMove`.',
    patterns: [/\bnormalizz/i, /\bmath\.hypot\b/, /\bvettor[ei]\b/i],
  },
  {
    id: 'local-vs-global-coords',
    term: 'Coordinate Locali vs Globali & Pivot (Centro)',
    aliases: ['coordinate locali', 'coordinate globali', 'pivot', 'origine', 'offset'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Le **coordinate globali** sono la posizione assoluta nel livello (es. il giocatore è a `x=500, y=300`). Le **coordinate locali** sono lo scostamento relativo rispetto a un genitore (es. la spada è sempre a `+24 px` a destra del giocatore, ovunque lui vada).',
    technicalNote:
      'Le rotazioni di rettangoli e sprite ruotano attorno al centro geometrico (`x + w/2, y + h/2`) così l’oggetto gira sul posto senza orbitare in modo imprevisto.',
    inPyBitEngine:
      'Usa offset locali per agganciare armi, barre HP sopra i nemici o luci con `FDx12PointLightAttach`.',
    patterns: [/\bcoordinate locali\b/i, /\bcoordinate globali\b/i, /\bpivot\b/i],
  },
  {
    id: 'cross-module-world-collision',
    term: 'Collisioni Miste Cross-Modulo (PBE_WORLD)',
    aliases: ['PBE_WORLD', 'FWorldIntersects', 'PBE_WORLD_RECT', 'PBE_WORLD_SPRITE'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Poiché Rettangoli, Sprite, Testi e Linee hanno elenchi di ID separati, `PBE_WORLD` fa da "arbitro universale" capace di controllare se un rettangolo tocca uno sprite o una linea semplicemente indicandogli il tipo (`PBE_WORLD_RECT`, `PBE_WORLD_SPRITE`, `PBE_WORLD_TEXT`, `PBE_WORLD_LINE`) e l’ID di entrambi.',
    technicalNote:
      '`FWorldIntersects` supporta OBB/SAT su entità ruotate e confronti eterogenei in una singola chiamata nativa.',
    inPyBitEngine:
      'Esempio: `if FWorldIntersects(PBE_WORLD_RECT, PLAYER_ID, PBE_WORLD_SPRITE, KEY_ID): ...`.',
    patterns: [/\bPBE_WORLD_/i, /\bFWorldIntersects\b/],
  },
  {
    id: 'world-orbit-chain',
    term: 'Orbita & Catena Cinematica Nativa (FWorldOrbit / FWorldChain)',
    aliases: ['FWorldOrbit', 'FWorldChainCreate', 'catena', 'orbita', 'cinematica'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Con `FWorldOrbit` fai girare scudi, pianeti o sfere di fuoco attorno a un bersaglio senza scrivere seno e coseno in Python; con `FWorldChainCreate` crei serpenti, code, mantelli o tentacoli i cui anelli seguono automaticamente la testa!',
    technicalNote:
      'Aggiornate direttamente nella DLL C durante il passo di frame con `speed` in radianti/secondo per le orbite e `spacing` costante tra i segmenti della catena.',
    inPyBitEngine:
      'Usa `FWorldOrbit(PBE_WORLD_RECT, SHIELD_ID, PBE_WORLD_RECT, PLAYER_ID, 64.0, math.radians(180))` o `FWorldChainCreate` + `FWorldChainAppend`.',
    patterns: [/\bFWorldOrbit\b/, /\bFWorldChain/],
  },
  {
    id: 'obb-sat',
    term: 'OBB / SAT (Collisioni su Oggetti Ruotati)',
    aliases: ['OBB', 'SAT', 'hit-test'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Se un rettangolo o una spada sono inclinati di 45°, una scatola dritta sarebbe troppo grande e sbagliata. **OBB / SAT** è l’algoritmo matematico che ruota anche la scatola di collisione così gli urti restano precisi anche quando gli oggetti girano!',
    technicalNote:
      'OBB = Oriented Bounding Box; SAT = Separating Axis Theorem. Per Sprite, Testi e Linee PyBitEngine controlla persino la maschera pixel/SDF oltre a una soglia di opacità `threshold ∈ [1, 255]`.',
    inPyBitEngine:
      'Usato automaticamente da `FWorldIntersects`, `FLineWidgetCollider` e dai collider ruotati senza dover scrivere una sola riga di trigonometria.',
    patterns: [/\bOBB\b/, /\bSAT\b/, /\bWorldIntersects\b/],
  },
  {
    id: 'radians-turns',
    term: 'Radianti vs Gradi vs Giri (Turns)',
    aliases: ['radianti', 'turns', 'giri', 'math.radians'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Esistono 3 modi per misurare un angolo: i **gradi** che conosciamo tutti (360° = un giro completo), i **radianti** usati dalla fisica (`6.283` ≈ 2π = un giro, `1.57` = 90°), e i **giri / turns** (`1.0` = un giro completo, `0.5` = mezzo giro).',
    technicalNote:
      'In PyBitEngine: rotazioni (`*Rotation`, `FDx12SpotLight`) usano GRADI; `FWorldOrbit` usa RADIANTI/secondo; `PackCircle`/`PackRainbow` usano GIRI (`turns`).',
    inPyBitEngine:
      'Per non sbagliare mai con `FWorldOrbit`, scrivi `import math` e passa `math.radians(90)` invece di ricordare `1.57`!',
    patterns: [/\bradiant[ie]\b/i, /\bturns\b/i, /\bgiri\b/i, /\bWorldOrbit\b/],
  },
  {
    id: 'finite-nan-inf',
    term: 'Float Finiti, NaN & Inf',
    aliases: ['NaN', 'Inf', 'float finito', 'finiti'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Un `float` è un numero con la virgola (es. `12.5`). Se per sbaglio nel codice dividi per zero o fai la radice di un numero negativo, il computer produce valori "rotti" chiamati **NaN** ("Not a Number") o **Inf** (Infinito). Il motore li blocca subito per non far impazzire la scheda video!',
    technicalNote:
      'Le DLL C validano con `isfinite(x)` e restituiscono `-5` (`PBE_ERR_INVALID_ARG`) se ricevono NaN o ±Inf.',
    inPyBitEngine:
      'Quando normalizzi una direzione `(dx, dy)` in Python, controlla sempre che `length > 0` prima di dividere per `length`!',
    patterns: [/\bNaN\b/, /\bInf\b/, /\bfloat finit/i, /\bnumeri normali e finiti\b/i],
  },
  {
    id: 'bezier-cap-join',
    term: 'Curve di Bézier, Cap, Join & Miter Limit',
    aliases: ['Bézier', 'miter_limit', 'cap', 'join', 'polilinea'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Una **curva di Bézier** è una linea curva morbida guidata da "punti calamita" (punti di controllo). **Cap** decide la forma delle due estremità della linea (piatta, tonda o quadrata); **Join** decide come si incontrano due segmenti in un angolo; **Miter Limit** evita che angoli strettissimi creino punte lunghe chilometri.',
    technicalNote:
      '`pbe_line.c` usa appiattimento adattivo (tolerance default `0.25 px`, max 4M vertici) e `miter_limit ∈ [1.0, 1000.0]`.',
    inPyBitEngine:
      'Per laser e traiettorie morbide usa `FLineStyle(id, PBE_LINE_CAP_ROUND, PBE_LINE_JOIN_ROUND)` con `FLinePath` (comandi Bézier `"Q"` / `"C"`).',
    patterns: [/\bBézier\b/i, /\bmiter_limit\b/i, /\bpolilinea\b/i, /\bPBE_LINE_CAP_/],
  },
  {
    id: 'audio-pcm-oneshot',
    term: 'Audio PCM, XAudio2 & One-Shot',
    aliases: ['PCM', 'XAudio2', 'Media Foundation', 'one-shot', 'WAV', 'MP3'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      '**PCM** è il suono "spacchettato" e pronto in RAM così parte all’istante senza ritardi (anche se il file originale era un `.mp3`). **One-Shot** significa "spara e dimentica": puoi far suonare 10 monete o 10 spari sovrapposti uno sull’altro senza che il secondo tagli il primo!',
    technicalNote:
      '`pbe_audio.dll` usa XAudio2 per il mixing a bassissima latenza e Windows Media Foundation per decodificare MP3/WAV (cap 512 MB PCM per traccia).',
    inPyBitEngine:
      'Usa `FAudioInit()`, carica con `FAudioLoadWav`/`FAudioLoadMp3`, usa `FAudioStart(musica, loop=True)` per la musica e `FAudioPlayOneShot(sfx, volume=0.8, pan=0.0)` per gli SFX.',
    patterns: [/\bPCM\b/, /\bXAudio2\b/i, /\bone-?shot\b/i, /\bMedia Foundation\b/i],
  },
  {
    id: 'audio-pan-samplerate',
    term: 'Pan Stereo (-1.0 .. +1.0) & Sample Rate',
    aliases: ['pan stereo', 'panning', 'sample rate', 'FAudioSetPan', '44100 Hz'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Il **Pan Stereo** sposta un suono tra l’orecchio sinistro (`-1.0`), il centro (`0.0`) e l’orecchio destro (`+1.0`): se un nemico esplode a destra dello schermo e imposti `pan = +0.8`, il giocatore lo sente arrivare da destra! Il **Sample Rate** (es. 44.100 Hz) è quante "fotografie" al secondo compongono l’onda sonora.',
    technicalNote:
      '`FAudioSetPan(track_id, pan)` e il parametro `pan` di `FAudioPlayOneShot` usano un bilanciamento lineare clampato in `[-1.0, 1.0]`.',
    inPyBitEngine:
      'Calcola `pan = max(-1.0, min(1.0, (obj_x - cam_x) / (view_w * 0.5)))` e passalo a `FAudioPlayOneShot(sfx, 0.9, pan)`.',
    patterns: [/\bpan stereo\b/i, /\bFAudioSetPan\b/, /\bsample rate\b/i],
  },
  {
    id: 'game-feel-juice',
    term: 'Game Feel («Juice»), Hitstop & Camera Shake',
    aliases: ['game feel', 'juice', 'hitstop', 'camera shake', 'FDx12CameraShake'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Il **Game Feel** (detto anche «Juice») è l’insieme dei micro-effetti che fanno sentire ogni colpo potente e vivo: una piccola scossa della camera (**Camera Shake**), un congelamento di 40–60 millisecondi all’impatto (**Hitstop**) e un flash di colore bianco sul nemico colpito.',
    technicalNote:
      'Richiedono solo pochi timer float basati su `dt` e una chiamata GPU `FDx12CameraShake(dx, amplitude, duration, frequency)`.',
    inPyBitEngine:
      'Su un colpo critico chiama `FDx12CameraShake(dx, 9.0, 0.18, 28.0)` + `hitstop = 0.05` + flash `FRectColor(enemy_id, 1.0, 1.0, 1.0, 1.0)`.',
    patterns: [/\bgame feel\b/i, /\bhitstop\b/i, /\bCameraShake\b/],
  },
  {
    id: 'coyote-time-jump-buffer',
    term: 'Coyote Time, Jump Buffering & I-Frames',
    aliases: ['coyote time', 'jump buffering', 'i-frames', 'invulnerabilità', 'platformer'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Tre segreti dei migliori platformer e giochi d’azione: il **Coyote Time** ti permette di saltare fino a ~0.10 s dopo aver lasciato il bordo di una piattaforma; il **Jump Buffering** ricorda che hai premuto Salto un istante prima di toccare terra; gli **I-Frames** ti rendono invulnerabile per ~1 s dopo un danno così non perdi tutte le vite in un colpo solo.',
    technicalNote:
      'Si implementano con tre semplici contatori decrescenti (`coyote_t`, `jump_buf_t`, `invuln_t`) sottraendo `dt` a ogni frame.',
    inPyBitEngine:
      'Durante `invuln_t > 0` alterna la trasparenza o colore del giocatore con `FRectTransparency(PLAYER_ID, 0.45 if int(invuln_t * 16) % 2 else 1.0)`.',
    patterns: [/\bcoyote time\b/i, /\bjump buffer/i, /\bi-?frames\b/i],
  },

  // =========================================================================
  // 4. C, DLL & PERFORMANCE
  // =========================================================================
  {
    id: 'normal-vs-max',
    term: 'Wrapper NORMAL (F*) vs Puntatore MAX',
    aliases: ['wrapper', 'puntatore DLL', 'NORMAL', 'MAX', 'corsia'],
    category: 'performance',
    access: 'base',
    simpleMeaning:
      'Immagina un’auto con cambio automatico e airbag (**NORMAL**, funzioni che iniziano con `F` come `FRect`) contro un’auto da Formula 1 senza aiuti (**MAX**, senza `F`, come `Rect`). NORMAL è sicura, ha valori predefiniti comodi e va benissimo per il 95% del gioco; MAX parla diretto al motore C per velocità estrema.',
    technicalNote:
      'Le funzioni NORMAL sono wrapper Python che validano argomenti, gestiscono default e convertono liste/callback prima di chiamare il puntatore ctypes MAX verso la stessa DLL C.',
    inPyBitEngine:
      'Inizia SEMPRE in NORMAL (`F*`)! Puoi mescolare liberamente NORMAL e MAX nello stesso gioco, passando a MAX solo se devi aggiornare 20.000+ particelle ogni frame.',
    patterns: [/\bwrapper\b/i, /\bpuntatore.*DLL\b/i, /\bcorsia MAX\b/i],
  },
  {
    id: 'batch-lane',
    term: 'Corsia BATCH & Riciclo Automatico',
    aliases: ['BATCH', 'FPack', 'riciclati ciclicamente'],
    category: 'performance',
    access: 'base',
    simpleMeaning:
      'Chiamare `FRect(...)` 5.000 volte in un ciclo `for` fa attraversare il ponte Python→C 5.000 volte. Con una funzione **BATCH** (`FRectBatch`) spedisci tutti i 5.000 rettangoli in UN SOLO viaggio! E se passi 1 o 2 colori per 5.000 rettangoli, il motore li ripete da solo in automatico.',
    technicalNote:
      'Abbatte drasticamente l’overhead delle chiamate FFI (Foreign Function Interface) tra interprete CPython e DLL native.',
    inPyBitEngine:
      'Usa `NORMAL · BATCH` (`FRectBatch`, `FRectMoveBatch`) da 300 a 5.000 oggetti, e `MAX · BATCH` (`RectBatchRangeXYFast`) fino a 100.000+ oggetti.',
    patterns: [/\bBATCH\b/, /\bricicla/i, /\bDataBatch\b/],
  },
  {
    id: 'frametime-vs-fps',
    term: 'Frametime (ms) vs FPS (Stabilità & Stutter)',
    aliases: ['frametime', 'millisecondi', 'stutter', '16.6 ms', 'micro-scatti'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Gli **FPS** sono una media al secondo, ma il **Frametime** misura quanti millisecondi impiega ogni singolo fotogramma (`60 FPS = 16,6 ms`, `144 FPS = 6,9 ms`). Un gioco a 60 FPS costanti (sempre 16,6 ms) sembra molto più fluido di uno che salta tra 120 e 35 FPS causando micro-scatti (**stutter**)!',
    technicalNote:
      'Lo stutter in Python deriva quasi sempre da picchi del Garbage Collector, caricamenti disco dentro il loop o migliaia di chiamate non-batch.',
    inPyBitEngine:
      'Pre-carica texture e suoni all’avvio, riusa oggetti (Object Pooling) e controlla i picchi di frametime con `FDx12SetProfiling(dx, True)` + `FDx12ProfileNs`.',
    patterns: [/\bframetime\b/i, /\bstutter\b/i, /\b16[.,]6 ?ms\b/i],
  },
  {
    id: 'frame-latency',
    term: 'Frame Latency (Latenza Input-to-Photon)',
    aliases: ['frame latency', 'latenza', 'FDx12SetMaxFrameLatency', 'input lag'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'La **Frame Latency** misura quanti fotogrammi la CPU può preparare in anticipo in coda prima che il monitor li mostri. Una coda di 3 frame dà più respiro sui PC lenti ma aggiunge ritardo ai comandi (**input lag**); una latenza di `1` rende i tasti e il mouse istantanei!',
    technicalNote:
      'Corrisponde a `IDXGISwapChain2::SetMaximumFrameLatency` nella swapchain DirectX 12.',
    inPyBitEngine:
      'Nei giochi arcade reattivi chiama `FDx12SetMaxFrameLatency(dx, 1)` mantenendo attivo `FDx12SetVSync(dx, PBE_VSYNC_ON)`.',
    patterns: [/\bframe latency\b/i, /\binput lag\b/i, /\bFDx12SetMaxFrameLatency\b/],
  },
  {
    id: 'c-abi-ctypes',
    term: 'ABI C & ctypes',
    aliases: ['ABI', 'ctypes', 'posizionale obbligatorio', 'FFI'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      '**ctypes** è il ponte integrato in Python che permette di chiamare funzioni scritte in linguaggio C dentro una DLL. **ABI C** sono le regole rigide della porta d’ingresso del codice C: richiede esattamente il numero e il tipo di dati stabiliti, nell’ordine esatto, senza omissioni.',
    technicalNote:
      'In modalità MAX ogni parametro ha un tipo C esatto (`c_int32`, `c_float`, `POINTER(c_float)`, `c_wchar_p`) e non supporta argomenti nominali né valori di default.',
    inPyBitEngine:
      'Nelle schede MAX di questa documentazione vedi sia i tipi `ctypes` sia il prototipo C esatto estratto dai file `.c`/`.h`.',
    patterns: [/\bABI\b/, /\bctypes\b/i, /\bFFI\b/],
  },
  {
    id: 'stride-memory-layout',
    term: 'Stride & Layout di Memoria (AoS vs SoA)',
    aliases: ['stride', 'AoS', 'layout memoria', 'interleaved', 'cache CPU'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Lo **stride** è la distanza in byte tra un elemento e il successivo in memoria. In **AoS** (Array of Structures) ogni rettangolo tiene insieme `[x, y, w, h, r, g, b, a]`; in **SoA** (Structure of Arrays) tutte le `x[]` stanno insieme e tutte le `y[]` stanno insieme, così la CPU legge solo le coordinate da spostare sfruttando al 100% la cache!',
    technicalNote:
      'I buffer `DataBatchRangeSoA` e `XYFast` sfruttano layout SoA contigui per saturare la banda RAM e i registri SIMD AVX2/AVX-512.',
    inPyBitEngine:
      'Usa `NewXY`, `NewFloats`, `NewColors` (da `PBE_PACK`) e `FRectDataBatchRangeSoA` quando aggiorni decine di migliaia di particelle.',
    patterns: [/\bstride\b/i, /\bAoS\b/, /\blayout.*memoria\b/i],
  },
  {
    id: 'soa-zerocopy-buffer',
    term: 'Buffer Contiguo, SoA & Zero-Copy (Borrow*)',
    aliases: ['SoA', 'zero-copy', 'Borrow', 'buffer ctypes', 'write-combined'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Un **buffer contiguo** è una fila ordinata di numeri attaccati uno all’altro in RAM (senza spazi vuoti), molto più veloce di una lista Python. **Zero-Copy (`Borrow*`)** fa leggere al motore C direttamente dai TUOI buffer `ctypes` (`x[]`, `y[]`, `rgba8[]`) durante `Dx12Draw` senza fare copie intermedie.',
    technicalNote:
      'I buffer prestati a `FRectBorrowRangeXYC`/`FSpriteBorrowRangeXYC` devono restare vivi in Python, non vanno modificati durante `Dx12Draw` e vanno usati nel ciclo coerente senza conservarli oltre la validità dello scratch.',
    inPyBitEngine:
      'In `PBE_PACK` alloca i buffer UNA sola volta con `NewFloats(N)` / `NewXY(N)` fuori dal loop e aggiornali sul posto con `Pack*`.',
    patterns: [/\bSoA\b/, /\bzero-?copy\b/i, /\bBorrow/i, /\bbuffer ctypes\b/i, /\bwrite-combined\b/i],
  },
  {
    id: 'atomic-rollback',
    term: 'Rollback Atomico (Batch Sicuri)',
    aliases: ['rollback', 'rollback atomico', 'atomico', 'transazionale'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Se spedisci un lotto di 500 rettangoli con `FRectBatch` e il 450° ha un ID duplicato o un `NaN`, il **rollback atomico** annulla l’intera operazione riportando la scena allo stato esatto di prima: così il gioco non resta mai "a metà" con 449 oggetti fantasma!',
    technicalNote:
      'Le DLL batch validano l’intero intervallo o tracciano gli inserimenti per poterli rimuovere in modo pulito prima di restituire il codice errore negativo.',
    inPyBitEngine:
      'Quando un `F*Batch` restituisce un numero negativo, controlla che non ci siano ID duplicati o float `NaN` nei dati in ingresso.',
    patterns: [/\brollback\b/i, /\batomic[oa]\b/i],
  },
  {
    id: 'simd',
    term: 'SIMD (AVX-512 / AVX2 / SSE2)',
    aliases: ['AVX2', 'AVX-512', 'SSE2', 'vettorizzazione'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Normalmente un processore somma un numero alla volta. **SIMD** ("una sola istruzione, tanti dati") permette alla CPU di sommare 4, 8 o 16 coordinate nello stesso identico istante: è come spostare 8 scatole insieme con un carrello invece di una alla volta a mano!',
    technicalNote:
      '`pbe_pack.c` rileva le capacità della CPU a runtime (CPUID) e seleziona automaticamente il kernel AVX-512, AVX2, SSE2 o scalare.',
    inPyBitEngine:
      'Attivo automaticamente dentro `PackOffsetXY` e i generatori `PBE_PACK` senza alcuna configurazione da parte tua.',
    patterns: [/\bSIMD\b/, /\bAVX2\b/, /\bAVX-512\b/, /\bSSE2\b/],
  },
  {
    id: 'int32-int64-uint64',
    term: 'int32, int64 & uint64 generazionale',
    aliases: ['int32', 'int64', 'uint64', 'generazionale', 'overflow'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Indicano quanto può essere grande un numero intero in C: `int32` arriva fino a ±2 miliardi (usato per gli ID degli oggetti); `int64` arriva a ±9 miliardi di miliardi (usato nei punteggi `FTextCounter`); `uint64 generazionale` è un ID evento sempre nuovo che impedisce per errore di cancellare un evento sbagliato.',
    technicalNote:
      'Gli ID evento usano `(generation << 32) | (index + 1)` così riutilizzare uno slot interno non collide mai con un vecchio `event_id`.',
    inPyBitEngine:
      'Scegli semplici numeri interi positivi e ordinati per i tuoi ID (es. 1–99 giocatore, 100–999 mappa, 1000+ nemici, 9000+ HUD).',
    patterns: [/\bint32\b/i, /\bint64\b/i, /\buint64\b/i, /\bgenerazional/i],
  },
  {
    id: 'gc-cfunctype',
    term: 'Garbage Collector (GC) & Callback CFUNCTYPE (solo MAX)',
    aliases: ['CFUNCTYPE', 'Garbage Collector', 'refcount', 'allocazioni'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Python ha uno "spazzino" automatico (**Garbage Collector**) che butta via dalla memoria gli oggetti che non sono salvati in nessuna variabile. In modalità **MAX**, se passi una callback creata al volo senza salvarla in una lista Python, lo spazzino la butta via e quando premi il tasto il gioco va in crash!',
    technicalNote:
      'I wrapper NORMAL (`FNewKeyEvent`, `FRectCollider`, ecc.) tengono automaticamente in vita un riferimento interno; i puntatori diretti MAX C ABI no.',
    inPyBitEngine:
      'In NORMAL non devi preoccupartene! Solo se usi MAX salva ogni `cb = CB0(mia_fn)` in una lista globale `KEEP_ALIVE.append(cb)`.',
    patterns: [/\bCFUNCTYPE\b/, /\bGarbage Collector\b/i, /\brefcount\b/i],
  },
  {
    id: 'profiler-ns',
    term: 'Profiler GPU & Nanosecondi (ns)',
    aliases: ['nanosecondi', 'profiler', 'FDx12ProfileNs', 'benchmark'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Un **profiler** è il cronometro del meccanico: ti dice esattamente quanti millisecondi sta spendendo la scheda video e quanti il processore per disegnare ogni fotogramma. Un **nanosecondo** è un miliardesimo di secondo (dividi per `1_000_000` per avere i millisecondi!).',
    technicalNote:
      '`pbe_dx12.c` misura 15 stadi interni (`PBE_PROFILE_GPU` .. `PBE_PROFILE_SIGNAL`, indici 0–14) tramite GPU Timestamp Queries e `QueryPerformanceCounter`.',
    inPyBitEngine:
      'Accendilo solo quando misuri le prestazioni con `FDx12SetProfiling(dx, True)` e leggi i tempi con `FDx12ProfileNs(dx, PBE_PROFILE_GPU) / 1_000_000`.',
    patterns: [/\bnanosecond/i, /\bprofiler\b/i, /\bPBE_PROFILE_/],
  },
  {
    id: 'object-pooling',
    term: 'Object Pooling (Riutilizzo Oggetti)',
    aliases: ['object pooling', 'pool', 'pre-allocare', 'riutilizzo'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Invece di creare e distruggere continuamente proiettili o nemici durante la partita, li crei **una sola volta all’avvio** tenendoli nascosti, e quando servono li sposti e li mostri. Elimina gli scatti improvvisi e mantiene gli ID puliti e prevedibili!',
    technicalNote:
      'Evita allocazioni/deallocazioni frequenti sul lato Python e nel registro C delle primitive, mantenendo memoria piatta e frame-time costante.',
    inPyBitEngine:
      'Pre-crea un pool di ID con `FRect` + `FRectHide(id)`, poi riutilizzali al volo con `FRectMove(id, x, y)` + `FRectShow(id)` quando spari.',
    patterns: [/\bobject pooling\b/i, /\bpooling\b/i, /\bFRectHide\b/, /\bFRectShow\b/],
  },
  {
    id: 'spatial-hash-grid',
    term: 'Spatial Hash Grid & Zero-GC',
    aliases: ['spatial hash grid', 'griglia spaziale', 'zero-gc', 'O(N)'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Se controlli ogni proiettile contro ogni nemico, con 1.000 oggetti fai 1.000.000 di controlli al frame (`O(N²)`). Una **griglia spaziale** divide la mappa in celle (es. `64×64 px`) così controlli solo i pochi vicini nella stessa cella (`O(N)`). **Zero-GC** significa non creare nuove liste/tuple dentro il loop ogni frame.',
    technicalNote:
      'In Python un dizionario `cell = (int(x // cell_size), int(y // cell_size))` riduce drasticamente il costo collisioni; sul lato GPU i buffer `NewFloats`/`NewColors` riutilizzati azzerano le allocazioni.',
    inPyBitEngine:
      'Combina una Spatial Hash Grid in Python con buffer pre-allocati (`NewFloats`, `PackOffsetXY`) e `RectBatchRangeXYFast` per decine di migliaia di entità fluide.',
    patterns: [/\bspatial hash\b/i, /\bgriglia spaziale\b/i, /\bzero-?gc\b/i],
  },
  {
    id: 'fixed-timestep',
    term: 'Fixed Timestep vs Variable Delta Time',
    aliases: ['fixed timestep', 'accumulatore', 'fisica deterministica', 'sub-stepping'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Con un `dt` variabile la fisica si aggiorna con passi leggermente diversi su monitor a 60 Hz o 144 Hz. Con il **Fixed Timestep** accumuli il tempo reale e fai avanzare la fisica sempre a passi identici (es. `1/120 s`), garantendo salti e rimbalzi identici al millimetro su qualunque PC!',
    technicalNote:
      'Pattern classico: `acc += min(dt, 0.05); while acc >= STEP: update_physics(STEP); acc -= STEP`.',
    inPyBitEngine:
      'Consigliato per platformer di precisione e giochi competitivi dentro il loop manuale `FDx12PollEvents` + `FDx12Draw`.',
    patterns: [/\bfixed timestep\b/i, /\bsub-?stepping\b/i],
  },
  {
    id: 'easing-curves',
    term: 'Curve di Easing (Ease-Out / Ease-In-Out)',
    aliases: ['easing', 'ease-out', 'ease-in', 'animazione fluida', 'curva'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Un menu o un personaggio che parte e si ferma di colpo a velocità costante sembra robotico. Una **curva di easing** (es. `1 - (1 - t)**3`, ease-out cubica) fa partire il movimento veloce e lo fa rallentare dolcemente all’arrivo, dando subito un aspetto professionale!',
    technicalNote:
      'Funzioni polinomiali `f(t)` definite su `t ∈ [0.0, 1.0]` con `f(0) = 0` e `f(1) = 1`.',
    inPyBitEngine:
      'Applicala su transizioni di `FRectMove`, `FRectScale`, `FTextTransparency` o `FDx12CameraZoom` per aperture menu e animazioni di raccolta.',
    patterns: [/\beasing\b/i, /\bease-?(?:in|out)\b/i],
  },
  {
    id: 'tilemap-grid',
    term: 'Tilemap (Mappa a Piastrelle)',
    aliases: ['tilemap', 'tile', 'piastrelle', 'griglia livello'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Una **Tilemap** costruisce un intero livello (pavimenti, muri, acqua, erba) ripetendo una griglia di quadratini regolari chiamati **tile** (es. `32×32` o `48×48 px`), spesso descritti da una semplice lista di stringhe ASCII in Python!',
    technicalNote:
      'Consente collisioni a griglia `O(1)` (`col = int(x // TILE)`) e creazione fulminea dell’intero pavimento in un solo `FRectBatch` / `FSpriteBatch`.',
    inPyBitEngine:
      'Usa `FPackGrid` + `FRectBatch` con `Z = -20` per costruire un pavimento da 1.000 piastrelle in una frazione di millisecondo.',
    patterns: [/\btilemap\b/i, /\bpiastrell/i],
  },
  {
    id: 'rng-seed',
    term: 'RNG & Seed (Numeri Casuali Riproducibili)',
    aliases: ['RNG', 'seed', 'random', 'procedurale', 'deterministico'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Un **RNG** (Random Number Generator) genera numeri casuali per piazzare nemici, stelle o livelli. Il **Seed** è il "numero seme" iniziale: se usi lo stesso seed, il generatore produce esattamente la stessa identica mappa o sequenza ogni volta (utilissimo per condividere livelli o fare debug!).',
    technicalNote:
      'In `PBE_PACK`, funzioni come `FPackRandomXY` e `FPackRandomColors` accettano un `seed` intero deterministico eseguito in C nativo.',
    inPyBitEngine:
      'Usa `random.Random(seed)` in Python o il parametro `seed` di `FPackRandomXY` / `FPackRandomColors` per campi stellari e livelli procedurali riproducibili.',
    patterns: [/\bRNG\b/, /\bseed\b/i],
  },
  {
    id: 'raycast-line-intersect',
    term: 'Linea di Vista & Intersezione Segmenti (FLineIntersects*)',
    aliases: ['raycast', 'linea di vista', 'line of sight', 'FLineIntersectsRect', 'FLineIntersectsLine'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Per sapere se un nemico "vede" il giocatore o se un raggio laser colpisce un muro, si traccia un segmento tra i due punti e si controlla se interseca un ostacolo: questa verifica si chiama **raycast** o test di intersezione linea-rettangolo.',
    technicalNote:
      '`PBE_LINE` espone `FLineIntersectsRect`, `FLineIntersectsLine` e `FLineIntersectsWidget` calcolati nativamente in C.',
    inPyBitEngine:
      'Combina `FLine` (laser visivo) con `FLineIntersectsRect` per torrette, raggi laser e visione dei nemici.',
    patterns: [/\braycast\b/i, /\bFLineIntersects/],
  },
  {
    id: 'color-linear-srgb',
    term: 'Spazio Colore sRGB vs Lineare & Luminanza',
    aliases: ['sRGB', 'spazio lineare', 'luminanza', 'gamma'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'L’occhio umano percepisce meglio le sfumature scure di quelle chiare, quindi le immagini PNG salvano i colori con una curva chiamata **sRGB**. La scheda video invece somma luci e bloom in **spazio lineare** dove il doppio della luce significa davvero il doppio dell’energia luminosa.',
    technicalNote:
      'La **luminanza** percettiva (`0.2126*R + 0.7152*G + 0.0722*B`) determina quali pixel superano la soglia `threshold` del Bloom.',
    inPyBitEngine:
      'Ricorda che il verde contribuisce molto più del blu alla luminanza del Bloom: per far brillare un blu elettrico usa una luce o un’intensità/esposizione più alta.',
    patterns: [/\bsRGB\b/, /\bluminanza\b/i, /\bgamma\b/i],
  },
  {
    id: 'opaque-mode-depth',
    term: 'Opaque Mode & Overdraw GPU',
    aliases: ['overdraw', 'opaque mode', 'FDx12SetOpaqueMode'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Se impili 10 grandi sfondi semitrasparenti uno sopra l’altro, la GPU deve colorare ogni pixel dello schermo 10 volte di fila (**overdraw**). Ridurre gli strati inutili e sfruttare oggetti opachi mantiene altissimi gli FPS anche sui portatili con scheda video integrata!',
    technicalNote:
      '`FDx12SetOpaqueMode` abilita il percorso ottimizzato per geometria opaca riducendo il costo di blending e bandwidth di memoria VRAM.',
    inPyBitEngine:
      'Tieni `a = 1.0` sugli sfondi pieni e usa `FRectHide` / `FSpriteHide` per non disegnare menu o stanze fuori scena.',
    patterns: [/\boverdraw\b/i, /\bFDx12SetOpaqueMode\b/],
  },
  {
    id: 'coordinate-origin-topleft',
    term: 'Sistema Destrorso/Sinistrorso & Rotazione in Gradi',
    aliases: ['angolo', 'senso orario', 'rotazione', 'atan2'],
    category: 'math',
    access: 'account',
    simpleMeaning:
      'Poiché nei giochi 2D l’asse `Y` punta verso il basso, aumentare un angolo di rotazione fa ruotare l’oggetto in **senso orario**. Per far puntare un’astronave o una torcia verso il mouse, usi `math.degrees(math.atan2(dy, dx))`.',
    technicalNote:
      '`atan2(dy, dx)` gestisce correttamente tutti e 4 i quadranti (evitando divisioni per zero quando `dx == 0`) e restituisce radianti in `[-π, π]`.',
    inPyBitEngine:
      'Passa `angle = math.degrees(math.atan2(my - py, mx - px))` a `FRectRotation`, `FSpriteRotation` o `FDx12SpotLight`.',
    patterns: [/\batan2\b/i, /\bsenso orario\b/i],
  },
  {
    id: 'resource-lifecycle-leak',
    term: 'Ciclo di Vita Risorse & Memory Leak',
    aliases: ['memory leak', 'ciclo di vita', 'FDx12Free', 'FAudioShutdown', 'risorse'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'Ogni texture, audio o contesto DirectX 12 prenotato dal gioco occupa memoria. Un **memory leak** (perdita di memoria) succede se continui a creare nuove risorse senza mai liberarle o riutilizzarle, facendo crescere la RAM fino a rallentare il PC.',
    technicalNote:
      'Le risorse di sessione si liberano in ordine inverso all’uscita (`FAudioShutdown()`, `FDx12Free(dx)`); le entità temporanee si riciclano con pooling o si rimuovono con `FRectRemove`/`FSpriteRemove`/`FRemoveEvent`.',
    inPyBitEngine:
      'Non chiamare mai `FSpriteLoad` o `FAudioLoadWav` dentro il game loop: carica tutto una volta all’inizio e libera in chiusura.',
    patterns: [/\bmemory leak\b/i, /\bFDx12Free\b/, /\bFAudioShutdown\b/],
  },
  {
    id: 'hot-loop',
    term: 'Hot Loop (Ciclo Critico per Frame)',
    aliases: ['hot loop', 'percorso caldo', 'collo di bottiglia', 'bottleneck'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'L’**hot loop** è la parte di codice che viene eseguita 60, 144 o più volte al secondo (il corpo del `while FDx12Alive():`). Un micro-rallentamento all’avvio non si nota, ma un’operazione lenta dentro l’hot loop si moltiplica centinaia di volte al secondo!',
    technicalNote:
      'Ottimizzare solo l’hot loop (spostando caricamenti, allocazioni e lookup fuori dal ciclo e usando `Batch`/`MAX`) risolve il 95% dei problemi di prestazioni.',
    inPyBitEngine:
      'Tieni `NORMAL` per menu, setup e avvio; usa `NORMAL · BATCH` o `MAX · BATCH` solo sulle entità massive aggiornate dentro l’hot loop.',
    patterns: [/\bhot loop\b/i, /\bcollo di bottiglia\b/i, /\bbottleneck\b/i],
  },
  {
    id: 'widget-hit-test',
    term: 'Hit-Test & Eventi Mouse su Widget (Hover / Click)',
    aliases: ['hit-test', 'hover', 'widget', 'FNewWidgetMouseEvent', 'FRectHitTest'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'L’**hit-test** chiede al motore: «il cursore del mouse `(mx, my)` si trova sopra questo pulsante o rettangolo?». Con gli eventi widget di `PBE_EVENT`, il motore controlla automaticamente entrata (**hover**), uscita e click sui tuoi pulsanti senza scrivere calcoli manuali!',
    technicalNote:
      'Supporta sia rettangoli/sprite/testi in `PBE_SPACE_HUD` sia entità ruotate in `PBE_SPACE_WORLD` tenendo conto della camera.',
    inPyBitEngine:
      'Registra `FNewWidgetMouseEnterEvent`, `FNewWidgetMouseLeaveEvent` e `FNewWidgetMouseEvent` oppure interroga `FRectHitTest(id, mx, my)`.',
    patterns: [/\bhit-?test\b/i, /\bFNewWidgetMouse/, /\bFRectHitTest\b/],
  },
  {
    id: 'event-id-cleanup',
    term: 'Rimozione Eventi (FRemoveEvent & FRemoveWindowEvents)',
    aliases: ['FRemoveEvent', 'FRemoveWindowEvents', 'rimuovere evento'],
    category: 'system',
    access: 'account',
    simpleMeaning:
      'Quando registri un tasto o click con `ev_id = FNewKeyEvent(...)`, quell’ascoltatore resta attivo finché non lo rimuovi. Salvare `ev_id` ti permette di spegnere i controlli del menu quando entri in partita usando `FRemoveEvent(ev_id)`.',
    technicalNote:
      'Ogni registrazione restituisce un `uint64` generazionale `> 0` (`0` in caso di fallimento); `FRemoveWindowEvents(win)` rimuove in blocco tutti gli eventi associati alla finestra.',
    inPyBitEngine:
      'Preferisci `FRemoveEvent(ev_id)` per listener temporanei (es. schermate di scelta) oppure una macchina a stati per controlli permanenti.',
    patterns: [/\bFRemoveEvent\b/, /\bFRemoveWindowEvents\b/],
  },
  {
    id: 'palette-batch-indexing',
    term: 'Palette Colori & Indicizzazione Batch',
    aliases: ['palette', 'FRectPaletteBatchRangeXYFast', 'indice colore'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Invece di inviare 4 float RGBA (16 byte) per ogni singola particella su 50.000 stelle, definisci una **palette** di pochi colori (es. 16 sfumature di fuoco) e per ogni particella invii solo il numero del colore (1 byte): quadruplica la velocità di trasferimento verso la GPU!',
    technicalNote:
      'Le corsie palette (`FRectPaletteBatchRangeXYFast`) riducono drasticamente la banda di memoria per frame su sciami di particelle.',
    inPyBitEngine:
      'Combina `FPackRainbow` o `FPackGradient` per costruire la palette e le corsie `PaletteBatch` per effetti particellari massivi.',
    patterns: [/\bpalette\b/i, /\bPaletteBatch\b/],
  },
  {
    id: 'polyline-path-commands',
    term: 'Polilinee & Path Vettoriali (FLinePolyline / FLinePath)',
    aliases: ['polilinea', 'path', 'tratteggio', 'FLineDash', 'FLineGradient'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Una **polilinea** collega una lista di punti in un’unica spezzata continua (perfetta per fulmini, grafici, tracciati di guida o confini); un **path** aggiunge anche curve morbide di Bézier, tratteggi (`FLineDash`) e sfumature di colore lungo la linea (`FLineGradient`).',
    technicalNote:
      'Le giunzioni tra segmenti sono triangolate in C (`pbe_line.c`) e inviate come geometria unica alla GPU.',
    inPyBitEngine:
      'Usa `FLinePolyline` per traiettorie e fulmini, `FLineDash` per guide tratteggiate di mira e `FLineGradient` per laser con nucleo acceso.',
    patterns: [/\bFLinePolyline\b/, /\bFLinePath\b/, /\bFLineDash\b/, /\bFLineGradient\b/],
  },
  {
    id: 'camera-parallax-layers',
    term: 'Strati di Profondità (Layering) & Composizione Scena',
    aliases: ['layer', 'strati', 'sfondo', 'primo piano', 'composizione'],
    category: 'graphics',
    access: 'account',
    simpleMeaning:
      'Organizzare bene un gioco 2D/2.5D significa dividere la scena in **strati Z** puliti: cielo e montagne lontane (`Z = -300..-200`), pavimento (`Z = -20`), ombre e riflessi, personaggi e muri (`Z = 0` con Y-Sort), particelle sopra (`Z = +20`), e infine interfaccia HUD (`PBE_SPACE_HUD` o `Z = +1000`).',
    technicalNote:
      'Separare nettamente le fasce Z permette di applicare `FDx12CameraParallax` a ciascuno sfondo senza mai interferire con il piano di gioco.',
    inPyBitEngine:
      'Definisci costanti `Z_BG = -300`, `Z_FLOOR = -20`, `Z_WORLD = 0`, `Z_FX = 20`, `Z_HUD = 1000` in cima al tuo script.',
    patterns: [/\blayer(?:ing)?\b/i, /\bstrati Z\b/i],
  },
  {
    id: 'profiling-gpu-vs-cpu-bound',
    term: 'CPU-Bound vs GPU-Bound (Trovare il Collo di Bottiglia)',
    aliases: ['CPU-bound', 'GPU-bound', 'ottimizzazione', 'collo di bottiglia'],
    category: 'performance',
    access: 'account',
    simpleMeaning:
      'Un gioco è **CPU-bound** quando il processore (spesso il codice Python) impiega troppo tempo a preparare il frame e la scheda video resta ad aspettare; è **GPU-bound** quando la scheda video è satura di luci, ombre morbide o risoluzione 4K.',
    technicalNote:
      'Confrontando `PBE_PROFILE_GPU` con il frametime totale capisci immediatamente dove intervenire: se la GPU impiega 1 ms su 16 ms sei CPU-bound (passa a Batch/MAX).',
    inPyBitEngine:
      'Misura sempre prima con `FDx12SetProfiling(dx, True)` e `FDx12ProfileNs` prima di convertire codice `NORMAL` in `MAX`.',
    patterns: [/\bCPU-bound\b/i, /\bGPU-bound\b/i],
  },
  {
    id: 'window-cursor',
    term: 'Cursore del Mouse & Costanti PBE_CURSOR_* (.cur / .ani)',
    aliases: ['cursore', 'puntatore', 'PBE_CURSOR_HAND', 'PBE_CURSOR_NONE', 'FWindowSetCursor', '.cur', '.ani'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'Puoi cambiare l’aspetto della freccia del mouse dentro la tua finestra (es. trasformarla in una mano cliccabile su un pulsante, un mirino in un gioco sparatutto, nasconderla del tutto con `PBE_CURSOR_NONE`, o caricare un cursore disegnato da te `.cur`/`.ani`).',
    technicalNote:
      '`pbe_window.dll` intercetta `WM_SETCURSOR` nell’area client (`HTCLIENT`) e gestisce automaticamente il ciclo di vita `DestroyCursor` per file custom (`PBE_CURSOR_CUSTOM = 100`). Restituisce codici Win32 (`0 = ERROR_SUCCESS`, `1400`/`87` su errore).',
    inPyBitEngine:
      'Usa `FWindowSetCursor(win, PBE_CURSOR_HAND)` (o `FWindowSetCursor(win, "hand")` / `"assets/aim.cur"`), ripristina con `FWindowResetCursor(win)` e leggi lo stato con `FWindowGetCursor(win)` (controllando `is None`, non `not cur` perché `PBE_CURSOR_ARROW == 0`).',
    patterns: [/\bPBE_CURSOR_/i, /\bFWindowSetCursor\b/, /\bFWindowResetCursor\b/, /\bFWindowGetCursor\b/, /\bcursore\b/i],
  },
  {
    id: 'widget-mouse-parallax-hover',
    term: 'Eventi Mouse su Widget, Parallasse Z & Polling Hover',
    aliases: ['hover', 'FNewRectMouseEnterEvent', 'FEventWidgetIsHovered', 'FEventWidgetHitTest', 'FEventMousePos', 'PBE_WIDGET_MEDIA'],
    category: 'system',
    access: 'base',
    simpleMeaning:
      'Invece di scrivere formule a mano per sapere se il mouse tocca un pulsante, uno sprite o una linea, PyBitEngine offre scorciatoie dirette per ogni tipo (`FNewRectMouseEnterEvent`, `FNewSpriteMouseEvent`, `FNewTextMouseEvent`, `FNewMediaGifMouseEvent`, `FNewLineMouseEvent`) e interrogazioni istantanee (`FEventMousePos`, `FEventWidgetHitTest`, `FEventWidgetIsHovered`).',
    technicalNote:
      '`pbe_event.c` legge lo Z dell’elemento e converte le coordinate client usando `PbeDx12ScreenToWorldForWindowZ` (supportando Camera 2D, spazio HUD/WORLD e bande di Parallasse Z) e garantisce l’ordine `MouseLeave` prima di `MouseEnter` nelle transizioni tra widget adiacenti.',
    inPyBitEngine:
      'Abbina `FNewRectMouseEnterEvent(btn, lambda x, y: FWindowSetCursor(win, PBE_CURSOR_HAND))` e `FNewRectMouseLeaveEvent(btn, lambda: FWindowResetCursor(win))`, oppure interroga subito con `FEventWidgetIsHovered(PBE_WIDGET_RECT, btn)`.',
    patterns: [/\bFEventMousePos\b/, /\bFEventWidgetHitTest\b/, /\bFEventWidgetIsHovered\b/, /\bFNew(?:Rect|Text|Sprite|MediaGif|Line)Mouse\w+Event\b/, /\bPBE_WIDGET_MEDIA\b/],
  },
  ...GLOSSARY_EXPANDED_TERMS,
];

export interface GlossaryCounts {
  total: number;
  base: number;
  account: number;
}

export function getGlossaryCounts(): GlossaryCounts {
  let base = 0;
  let account = 0;
  for (const term of GLOSSARY_TERMS) {
    if (term.access === 'base') base++;
    else account++;
  }
  return { total: GLOSSARY_TERMS.length, base, account };
}

/**
 * Pure helper: inspects any list of documentation strings (e.g. validationRules,
 * errorCodes, nativeBehavior, warnings, limits, wrapperNote) and returns the
 * distinct GlossaryTerms referenced in them, preserving logical priority order.
 */
export function matchGlossaryTermsInTexts(
  texts: string[],
  maxTerms = 6
): GlossaryTerm[] {
  const combined = texts.filter(Boolean).join('\n');
  if (!combined.trim()) return [];

  const matched: GlossaryTerm[] = [];
  for (const term of GLOSSARY_TERMS) {
    if (term.patterns.some((re) => re.test(combined))) {
      matched.push(term);
      if (matched.length >= maxTerms) break;
    }
  }
  return matched;
}

/**
 * Pure helper: filters glossary terms by free-text query, optional category,
 * and optional access level ('all' | 'base' | 'account').
 */
export function filterGlossaryTerms(
  query: string,
  category: GlossaryCategory | 'all' = 'all',
  access: GlossaryAccess | 'all' = 'all'
): GlossaryTerm[] {
  const q = query.trim().toLowerCase();
  return GLOSSARY_TERMS.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (access !== 'all' && item.access !== access) return false;
    if (!q) return true;
    const haystack = [
      item.term,
      ...item.aliases,
      item.simpleMeaning,
      item.technicalNote,
      item.inPyBitEngine,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
