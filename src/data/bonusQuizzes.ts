export type QuizCategory = '2d' | '2.5d' | 'pro-c';

export interface ArenaQuizQuestion {
  id: string;
  category: QuizCategory;
  module?: string;
  functionName?: string;
  guestFree?: boolean;
  sourceLabel: string;
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  explanation: string;
}

/**
 * 39 C-source-verified hard technical quizzes covering ALL 12 PyBitEngine modules
 * (PBE_WINDOW, PBE_DX12, PBE_RECT, PBE_TEXT, PBE_SPRITE, PBE_LINE, PBE_AUDIO,
 * PBE_MEDIA, PBE_WORLD, PBE_EVENT, PBE_PACK, PBE_COMMON).
 * Every distractor is a plausible technical trap; correctIndex is non-cyclically
 * balanced across 0, 1, and 2 (13 each) and also shuffled at runtime.
 */
export const BONUS_PRO_QUIZZES: ArenaQuizQuestion[] = [
  // =========================================================================
  // PBE_DX12 (6 domande)
  // =========================================================================
  {
    id: 'pro-dx12-return-code',
    category: 'pro-c',
    module: 'PBE_DX12',
    guestFree: true,
    sourceLabel: 'PBE_DX12 · Convenzioni C',
    question:
      'Cosa restituiscono le funzioni DirectX 12 come `FDx12SetBloom` o `FDx12SetVSync` quando l’operazione va a buon fine?',
    options: [
      '0 (PBE_OK), identico alle funzioni dei moduli PBE_RECT e PBE_SPRITE',
      '1 per successo e 0 per errore (convenzione booleana Win32/DX12, opposta a PBE_OK = 0)',
      'None in caso di successo e -1 (PBE_ERR_NOT_INIT) in caso di errore',
    ],
    correctIndex: 1,
    explanation:
      'In `pbe_dx12.dll` le API booleane usano la convenzione Win32 (`1 = OK`, `0 = FAIL`), mentre `PBE_RECT`/`PBE_SPRITE`/`PBE_TEXT` usano `0 = PBE_OK` e negativi su errore. Invertire il controllo `if ok == 0:` su DX12 nasconde i fallimenti.',
  },
  {
    id: 'pro-dx12-vsync-latency',
    category: 'pro-c',
    module: 'PBE_DX12',
    sourceLabel: 'PBE_DX12 · Swapchain',
    question:
      'Con `FDx12SetMaxFrameLatency(dx, 1)` e `FDx12SetVSync(dx, 1)` attivi, quale vantaggio concreto ottieni in un gioco arcade d’azione?',
    options: [
      'La swapchain GPU viene bypassata e il rendering avviene su CPU senza attesa V-Sync',
      'Il motore raddoppia il refresh rate del monitor portando un 60 Hz a 120 FPS reali',
      'Riduci la coda di frame accodati al minimo (latenza input di 1 frame) mantenendo zero tearing',
    ],
    correctIndex: 2,
    explanation:
      'Una frame latency massima di 1 limita i frame in volo nella swapchain DXGI, rendendo i comandi tastiera/mouse molto più reattivi mentre il V-Sync impedisce il tearing visivo.',
  },
  {
    id: 'pro-dx12-bloom-order',
    category: '2.5d',
    module: 'PBE_DX12',
    sourceLabel: 'PBE_DX12 · Post-Processing',
    question:
      'Hai attivato `FDx12SetBloom(dx, 1, 0.72, 1.4, 2.0)` ma nessun rettangolo colorato emette bagliore. Qual è la causa più frequente?',
    options: [
      'I colori RGBA dei rettangoli hanno canale alpha `1.0` invece di `0.5`',
      'Non hai abbassato abbastanza `threshold` o i colori RGB/luce risultanti non superano `0.72` in luminanza dopo illuminazione ed esposizione',
      'Il bloom funziona solo se prima chiami `FDx12SetShadows(dx, 1)` con almeno una luce spot attiva',
    ],
    correctIndex: 1,
    explanation:
      'Il filtro bloom estrae solo i pixel la cui luminanza finale supera `threshold` (0.72). Con colori scuri o luce ambientale bassa senza luci/emissività, nessun pixel raggiunge la soglia.',
  },
  {
    id: 'pro-dx12-spotlight-cone',
    category: '2.5d',
    module: 'PBE_DX12',
    sourceLabel: 'PBE_DX12 · Luci 2.5D',
    question:
      'In `FDx12SpotLight`, cosa rappresentano esattamente `inner_deg` e `outer_deg` e che succede se passi `inner_deg > outer_deg`?',
    options: [
      'Sono semi-angoli in gradi dal centro del fascio; se `inner_deg > outer_deg` la penombra collassa o viene riallineata/clampata dal motore',
      'Sono gli angoli in radianti del bordo sinistro e destro rispetto all’asse X positivo',
      'Indicano l’inclinazione verticale Z della luce rispetto al pavimento (0° rasoterra, 90° zenitale)',
    ],
    correctIndex: 0,
    explanation:
      '`inner_deg` (nucleo a piena intensità) e `outer_deg` (bordo di spegnimento) sono semi-angoli in gradi: mantenere `inner_deg < outer_deg` garantisce un cono morbido e realistico.',
  },
  {
    id: 'pro-dx12-shadow-caster-vs-receiver',
    category: '2.5d',
    module: 'PBE_DX12',
    sourceLabel: 'PBE_DX12 · Ombre PCF',
    question:
      'Nel sistema luci/ombre 2.5D, perché un pavimento creato con `FRect` deve restare su `Z < 0` (es. `-20`) e NON essere agganciato con `FDx12ShadowBlockerAttach`?',
    options: [
      'Perché `FDx12ShadowBlockerAttach` disattiva automaticamente `FRectZ` forzando Z=0',
      'Perché le ombre PCF vengono proiettate solo verso Z negativi e un occlusore con Z negativo genera errore `-5`',
      'Perché sotto Y-Sort Z=0 si mescolerebbe con i personaggi, e un pavimento registrato come shadow blocker bloccherebbe la luce proiettando un’ombra propria sopra tutto il piano',
    ],
    correctIndex: 2,
    explanation:
      'Il pavimento riceve le ombre (`Z = -20` sotto tutti gli oggetti a `Z >= 0`) ma non deve bloccare la luce: solo muri, colonne e personaggi vanno agganciati con `FDx12ShadowBlockerAttach`.',
  },
  {
    id: 'pro-dx12-camera-zoom-hud',
    category: '2d',
    module: 'PBE_DX12',
    guestFree: true,
    sourceLabel: 'PBE_DX12 · Camera & Spazi',
    question:
      'Quando aggiorni `FDx12CameraZoom(dx, scale)` durante un `WINDOW_RESIZE`, quali entità vengono riscalate automaticamente dalla GPU e quali no?',
    options: [
      'Vengono riscalate le entità in `PBE_SPACE_WORLD`; quelle in `PBE_SPACE_HUD` restano in pixel reali della finestra e vanno ridimensionate/ricentrate manualmente',
      'Vengono riscalate tutte le entità inclusi i testi `PBE_SPACE_HUD`, purché create prima di `FDx12CameraZoom`',
      'Vengono riscalati solo gli Sprite e le Linee, mentre i Rettangoli usano sempre pixel schermo fissi',
    ],
    correctIndex: 0,
    explanation:
      'La camera 2D (posizione + zoom) trasforma esclusivamente `PBE_SPACE_WORLD`. L’HUD (`PBE_SPACE_HUD`) lavora in pixel client reali per restare ancorato ai bordi schermo.',
  },

  // =========================================================================
  // PBE_WINDOW (3 domande)
  // =========================================================================
  {
    id: 'pro-window-clientsize',
    category: '2d',
    module: 'PBE_WINDOW',
    guestFree: true,
    sourceLabel: 'PBE_WINDOW · Area Client',
    question:
      'Crei una finestra 1280×720 passando solo i flag base Win32 senza `PBE_CLIENTSIZE`. Che dimensione avrà l’area effettivamente disegnabile?',
    options: [
      'Esattamente 1280×720, perché DirectX 12 espande sempre il backbuffer ignorando i bordi Win32',
      'Inferiore a 1280×720, perché barra del titolo e bordi della finestra vengono sottratti alle dimensioni totali richieste',
      'Superiore a 1280×720 del 25% sui monitor Windows con DPI scaling attivo',
    ],
    correctIndex: 1,
    explanation:
      'Senza `PBE_CLIENTSIZE` (incluso in `PBE_WINDOWED` e `PBE_FIXED`), Win32 interpreta larghezza e altezza come dimensioni esterne comprensive di cornice e barra del titolo.',
  },
  {
    id: 'pro-window-thread-affinity',
    category: 'pro-c',
    module: 'PBE_WINDOW',
    sourceLabel: 'PBE_WINDOW · Thread Safety',
    question:
      'Cosa accade se crei la finestra `win = FWindow(...)` sul thread principale ma poi chiami `FNewWinTitle(win, ...)` o `FNewWinSize(...)` da un `threading.Thread` secondario?',
    options: [
      'Win32 accoda in modo trasparente la chiamata e restituisce sempre 0 (`ERROR_SUCCESS`)',
      'La DLL clona lo swapchain sul secondo thread raddoppiando il consumo di VRAM',
      'La chiamata rispetta l’affinità al thread della finestra o fallisce con errore di thread (`ERROR_INVALID_THREAD_ID`) perché i messaggi Win32 appartengono al thread creatore',
    ],
    correctIndex: 2,
    explanation:
      'Le API finestra Win32 (`FNewWinTitle`, `FNewWinSize`, `FNewWinPos`), gli eventi e DX12 hanno affinità al thread che ha creato l’`HWND`. I calcoli puri possono vivere su altri thread, ma gli aggiornamenti finestra/DX12 vanno eseguiti sul thread principale.',
  },
  {
    id: 'pro-window-inactive-flag',
    category: '2d',
    module: 'PBE_WINDOW',
    guestFree: true,
    sourceLabel: 'PBE_WINDOW · Focus & Pausa',
    question:
      'Quando l’utente fa Alt+Tab fuori dal tuo gioco, quale evento `FNewWindowEvent` conviene intercettare per mettere in pausa timer e input?',
    options: [
      '`WINDOW_INACTIVE` (perdita di focus) per congelare lo stato di gioco e azzerare i tasti premuti',
      '`WINDOW_MOVE` perché Alt+Tab sposta la finestra fuori dallo schermo virtuale',
      '`WINDOW_RESIZE` perché la perdita di focus riduce la client area a 0×0',
    ],
    correctIndex: 0,
    explanation:
      '`WINDOW_INACTIVE` scatta esattamente quando la finestra perde il focus attivo: è il punto sicuro per mettere in pausa la fisica e azzerare eventuali flag di tasti tenuti premuti.',
  },

  // =========================================================================
  // PBE_RECT (4 domande)
  // =========================================================================
  {
    id: 'pro-rect-collider-slot',
    category: '2d',
    module: 'PBE_RECT',
    guestFree: true,
    sourceLabel: 'PBE_RECT · Collider',
    question:
      'Se chiami `FRectCollider(PLAYER_ID, WALL_1, cb1)` e subito dopo `FRectCollider(PLAYER_ID, WALL_2, cb2)` usando lo stesso `PLAYER_ID` come primo argomento, cosa succede?',
    options: [
      'Entrambi i collider restano attivi in una lista dinamica interna di `PLAYER_ID`',
      'La seconda chiamata sovrascrive lo slot collider unico di `PLAYER_ID` (sostituendo `WALL_1`), quindi conviene mettere l’ostacolo/nemico come primo argomento verso `PLAYER_ID`',
      'La seconda chiamata restituisce `-2` (`PBE_ERR_DUPLICATE_ID`) e lascia attivo solo `WALL_1`',
    ],
    correctIndex: 1,
    explanation:
      'Ogni rettangolo sorgente possiede un solo slot collider: invertendo i ruoli (`FRectCollider(WALL_1, PLAYER_ID, ...)`, `FRectCollider(WALL_2, PLAYER_ID, ...)`) ogni muro/nemico controlla il giocatore indipendentemente.',
  },
  {
    id: 'pro-rect-batch-xyfast',
    category: 'pro-c',
    module: 'PBE_RECT',
    sourceLabel: 'PBE_RECT · Batch vs MAX',
    question:
      'Devi aggiornare 8.000 particelle rettangolari con ID contigui `1000..8999` a ogni frame. Qual è l’approccio a minore overhead CPU?',
    options: [
      'Un ciclo `for i in range(1000, 9000): FRectMove(i, xs[i], ys[i])` così Python valida ogni coordinata',
      'Creare una nuova lista Python di tuple ogni frame e passarla a `FRectMoveBatch`',
      'Pre-allocare un buffer contiguo (`NewXY` / `NewRectData`) o usare `FRectBorrowRangeXYC` con le corsie `FRectDataBatchRangeXYFast` senza allocazioni nel loop',
    ],
    correctIndex: 2,
    explanation:
      'Le corsie `Range` + `XYFast` (e i buffer `BorrowRangeXYC`) operano su memoria contigua in un’unica chiamata C senza creare liste Python o ripetere lookup hash per ogni singolo ID.',
  },
  {
    id: 'pro-rect-border-corner',
    category: '2d',
    module: 'PBE_RECT',
    guestFree: true,
    sourceLabel: 'PBE_RECT · Stile UI',
    question:
      'Quando configuri un pannello HUD arrotondato con `FRectCornerRadius` (o `FRectRounded`) e `FRectBorder`, cosa succede se passi un raggio maggiore di metà dell’altezza del rettangolo?',
    options: [
      'La GPU clampa il raggio al massimo geometrico valido (`min(w, h) / 2`) producendo una forma a capsula pulita senza artefatti',
      'Il rettangolo diventa invisibile perché la funzione restituisce `-5` (`PBE_ERR_INVALID_ARG`)',
      'I vertici si incrociano generando un triangolo capovolto nello shader',
    ],
    correctIndex: 0,
    explanation:
      'Lo shader SDF dei rettangoli arrotondati limita geometricamente il raggio effettivo a `min(w, h) * 0.5`, quindi un rettangolo 200×40 con raggio >= 20 diventa una capsula perfetta.',
  },
  {
    id: 'pro-rect-extrusion-lean',
    category: '2.5d',
    module: 'PBE_RECT',
    sourceLabel: 'PBE_RECT · Estrusione 2.5D',
    question:
      'In `FRectExtrude(id, height, lean_x=0.0, shade_front=0.62, shade_side=0.45, bevel=0.35)`, cosa controllano esattamente `height`, `lean_x` e `bevel`?',
    options: [
      'Sono tutti espressi in gradi (0–360) per ruotare la faccia superiore del blocco',
      '`height` è l’altezza estrusa in pixel, `lean_x` è l’inclinazione orizzontale della cima in pixel (es. `8.0` o `-8.0`), e `bevel` smussa il bordo luminoso della faccia superiore',
      '`height` e `lean_x` sono normalizzati tra `0.0` e `1.0`, mentre `bevel` è il raggio d’ombra PCF',
    ],
    correctIndex: 1,
    explanation:
      'In `FRectExtrude`, `height` alza visivamente il blocco in pixel, `lean_x` sposta lateralmente il tetto per dare prospettiva 2.5D, e `shade_front`/`shade_side`/`bevel` rifiniscono le facce senza alterare la hitbox base 2D.',
  },

  // =========================================================================
  // PBE_SPRITE (4 domande)
  // =========================================================================
  {
    id: 'pro-sprite-uv-crop',
    category: '2d',
    module: 'PBE_SPRITE',
    sourceLabel: 'PBE_SPRITE · Spritesheet',
    question:
      'Hai uno spritesheet 256×64 diviso in 4 frame orizzontali 64×64. Qual è la differenza esatta tra `FSpriteCrop` e `FSpriteUv` per selezionare il secondo frame (indice 1)?',
    options: [
      '`FSpriteCrop(id, 64.0, 0.0, 64.0, 64.0)` usa pixel `(x, y, w, h)` dell’immagine sorgente, mentre `FSpriteUv(id, 0.25, 0.0, 0.50, 1.0)` usa coordinate UV normalizzate `[0.0, 1.0]`',
      'Entrambe accettano esclusivamente indici interi di riga e colonna `(col, row, cols, rows)`',
      '`FSpriteCrop` usa coordinate UV normalizzate `0..1`, mentre `FSpriteUv` ridimensiona la finestra del gioco',
    ],
    correctIndex: 0,
    explanation:
      '`FSpriteCrop(id, x, y, w, h)` lavora comodamente in pixel del file PNG sorgente, mentre `FSpriteUv(id, u0, v0, u1, v1)` lavora direttamente in spazio UV normalizzato `[0.0, 1.0]`.',
  },
  {
    id: 'pro-sprite-flags-mask',
    category: 'pro-c',
    module: 'PBE_SPRITE',
    sourceLabel: 'PBE_SPRITE · Bitmask',
    question:
      'Uno sprite ha già `SPRITE_NEAREST` attivo per la pixel-art. Vuoi accendere `SPRITE_FLIP_X` senza spegnere `SPRITE_NEAREST` usando `FSpriteFlags(id, mask, flags)`. Cosa devi passare?',
    options: [
      '`FSpriteFlags(id, 0, SPRITE_FLIP_X)` — `mask=0` preserva sempre tutti i flag preesistenti',
      '`FSpriteFlags(id, SPRITE_FLIP_X, SPRITE_FLIP_X)` — `mask` seleziona solo il bit da modificare, lasciando intatto `SPRITE_NEAREST`',
      '`FSpriteFlags(id, 0xFFFF, SPRITE_FLIP_X)` — `mask=0xFFFF` aggiunge `SPRITE_FLIP_X` in OR agli altri bit',
    ],
    correctIndex: 1,
    explanation:
      'In `FSpriteFlags(id, mask, flags)`, il motore esegue `(cur & ~mask) | (flags & mask)`: passare `mask = 0xFFFF` azzererebbe `SPRITE_NEAREST`, mentre `mask = 0` non modificherebbe nulla!',
  },
  {
    id: 'pro-sprite-normal-map',
    category: '2.5d',
    module: 'PBE_SPRITE',
    sourceLabel: 'PBE_SPRITE · Normal Map',
    question:
      'Hai collegato una normal map con `FSpriteNormalMapLoad` + `FSpriteNormalMap`, ma lo sprite appare completamente piatto sotto la torcia. Qual è il dettaglio critico da verificare?',
    options: [
      'Le normal map funzionano solo se lo sprite è in `PBE_SPACE_HUD`',
      'Bisogna convertire la normal map in scala di grigi perché DirectX 12 legge solo il canale rosso',
      'Lo sprite deve avere materiale `PBE_MATERIAL_LIT` (`FSpriteMaterial`) e almeno una luce attiva (`FDx12PointLight` o `FDx12SpotLight`) in scena',
    ],
    correctIndex: 2,
    explanation:
      'Le normal map perturbano il calcolo dell’illuminazione per-pixel: su materiale `PBE_MATERIAL_UNLIT` o senza luci dinamiche, il rilievo non viene calcolato.',
  },
  {
    id: 'pro-sprite-load-reuse',
    category: 'pro-c',
    module: 'PBE_SPRITE',
    sourceLabel: 'PBE_SPRITE · Texture Caching',
    question:
      'Devi mostrare 200 alberi identici usando lo stesso file `"tree.png"`. Qual è il pattern corretto per non sprecare VRAM e tempo di caricamento?',
    options: [
      'Caricare una sola volta la texture con `FSpriteLoad("tree.png")` e riusare quell’handle texture su tutti gli sprite tramite `FSprite` / `FSpriteSetTex`',
      'Passare `"tree.png"` a `FSpriteImage` dentro un ciclo `for` a ogni frame',
      'Duplicare il file PNG in 200 file separati così ogni sprite ha un proprio descriptor heap',
    ],
    correctIndex: 0,
    explanation:
      'Caricare la risorsa texture una volta sola con `FSpriteLoad` e condividerne l’ID su tutti gli sprite evita decodifiche PNG ripetute e mantiene minima l’occupazione VRAM.',
  },

  // =========================================================================
  // PBE_TEXT (3 domande)
  // =========================================================================
  {
    id: 'pro-text-bounds-bearing',
    category: '2d',
    module: 'PBE_TEXT',
    sourceLabel: 'PBE_TEXT · Centratura Precisa',
    question:
      'Vuoi centrare perfettamente un titolo dentro un pulsante largo `btn_w` usando `w, h, bx, by = FTextBounds(txt_id)`. Perché `bx` e `by` non vanno sempre ignorati?',
    options: [
      'Perché `bx` e `by` rappresentano il padding esterno aggiunto automaticamente dal pulsante sottostante',
      'Perché i glifi tipografici hanno un offset di bearing/baseline (`bx`, `by`) rispetto all’origine: compensarli evita spostamenti visivi di diversi pixel',
      'Perché `w` e `h` sono in centimetri mentre `bx` e `by` convertono la misura in pixel DPI',
    ],
    correctIndex: 1,
    explanation:
      'Le lettere non partono esattamente da `(0, 0)` (ascendenti, discendenti e left-side bearing): compensare `bx` e `by` nella formula di centratura allinea il riquadro visivo reale del testo.',
  },
  {
    id: 'pro-text-sdf-scale',
    category: '2d',
    module: 'PBE_TEXT',
    sourceLabel: 'PBE_TEXT · Atlas SDF',
    question:
      'Perché i testi in PyBitEngine restano nitidi anche quando cambi dimensione a runtime con `FTextSize`?',
    options: [
      'Perché i glifi sono renderizzati tramite un atlas SDF (Signed Distance Field) valutato nello shader GPU, non come bitmap scalate linearmente',
      'Perché la DLL salva 64 copie pre-renderizzate del font a tutte le risoluzioni in memoria RAM',
      'Perché Windows GDI ridisegna il testo su CPU in una nuova texture a ogni singolo frame',
    ],
    correctIndex: 0,
    explanation:
      'L’atlas SDF memorizza la distanza dal bordo del glifo: lo shader ricava bordi netti a qualsiasi scala con un solo lookup texture senza sfocature.',
  },
  {
    id: 'pro-text-counter-native',
    category: 'pro-c',
    module: 'PBE_TEXT',
    sourceLabel: 'PBE_TEXT · Contatori Nativi',
    question:
      'Qual è il vantaggio principale di usare `FTextCounter` + `FTextCounterAdd` rispetto a chiamare `FTextContent(id, f"Score: {n}")` a ogni raccolta di moneta?',
    options: [
      'Consente di superare il limite di 60 FPS disattivando il V-Sync solo sul testo',
      'Trasforma automaticamente il testo da `PBE_SPACE_WORLD` a `PBE_SPACE_HUD`',
      'Aggiorna il numero direttamente lato C senza costruire nuove stringhe Python/UTF-8 e senza riallocare buffer ad ogni incremento',
    ],
    correctIndex: 2,
    explanation:
      'I contatori nativi (`FTextCounter`, `FTextCounterAdd`) gestiscono prefisso/valore/suffisso direttamente nella DLL, evitando formattazioni Python ripetute nei frame più affollati.',
  },

  // =========================================================================
  // PBE_LINE (2 domande)
  // =========================================================================
  {
    id: 'pro-line-round-caps',
    category: '2d',
    module: 'PBE_LINE',
    sourceLabel: 'PBE_LINE · Geometria GPU',
    question:
      'Quando disegni un raggio laser, una polilinea o una traiettoria tratteggiata con `FLine` / `FLinePolyline`, a cosa servono `FLineCap`, `FLineJoin` e `FLineDash`?',
    options: [
      'Controllano rispettivamente la forma delle estremità, la giunzione tra segmenti consecutivi e il pattern di tratteggio renderizzati via shader GPU',
      'Impostano il numero massimo di segmenti consentiti nella scena e la velocità della camera',
      'Modificano solo la hitbox di collisione di `FLineIntersectsRect` senza alterare l’aspetto visivo',
    ],
    correctIndex: 0,
    explanation:
      'Le linee DirectX 12 sono geometrie espanse via shader: `FLineCap` arrotonda/taglia i capi, `FLineJoin` smussa gli spigoli delle polilinee e `FLineDash` disegna tratteggi animabili in GPU.',
  },
  {
    id: 'pro-line-world-vs-hud',
    category: '2d',
    module: 'PBE_LINE',
    sourceLabel: 'PBE_LINE · Mirini & Griglie',
    question:
      'Stai costruendo un mirino fisso al centro dello schermo con due `FLine`, ma quando la camera segue il giocatore il mirino sparisce fuori campo. Cosa manca?',
    options: [
      'Devi chiamare `FLineMove` dentro `WINDOW_MOVE` invece del loop',
      'Devi spostare le due linee in spazio schermo con `FLineSpace(id, PBE_SPACE_HUD)` così ignorano posizione e zoom della camera',
      'Devi collegare le linee al giocatore tramite `FRectFollow`',
    ],
    correctIndex: 1,
    explanation:
      'Di default le linee vivono in `PBE_SPACE_WORLD`: per elementi UI fissi allo schermo come mirini, barre o cornici vanno assegnate a `PBE_SPACE_HUD` tramite `FLineSpace`.',
  },

  // =========================================================================
  // PBE_AUDIO (3 domande)
  // =========================================================================
  {
    id: 'pro-audio-init-order',
    category: '2d',
    module: 'PBE_AUDIO',
    sourceLabel: 'PBE_AUDIO · Ciclo di Vita',
    question:
      'Qual è la sequenza corretta per riprodurre effetti sonori XAudio2 senza ottenere errori di inizializzazione o leak alla chiusura?',
    options: [
      '`FAudioPlayOneShot` inizializza automaticamente XAudio2 alla prima chiamata e non serve mai chiuderlo',
      'Chiamare `FAudioInit()` dopo `FDx12Loop(dx)` così l’audio si avvia insieme alla chiusura della finestra',
      'Chiamare `FAudioInit()` all’avvio prima di `FAudioLoadWav`/`FAudioLoadMp3`, e `FAudioShutdown()` prima di terminare il programma',
    ],
    correctIndex: 2,
    explanation:
      'XAudio2 richiede `FAudioInit()` prima del caricamento/riproduzione, e `FAudioShutdown()` in uscita per rilasciare voci e device audio in modo pulito.',
  },
  {
    id: 'pro-audio-pan-range',
    category: '2d',
    module: 'PBE_AUDIO',
    sourceLabel: 'PBE_AUDIO · Spazializzazione Stereo',
    question:
      'Vuoi far sentire un’esplosione completamente nel canale destro delle cuffie usando `FAudioSetPan(sound_id, pan)`. Quale intervallo usa `pan`?',
    options: [
      'Da `-1.0` (tutto sinistra) a `0.0` (centro) fino a `+1.0` (tutto destra)',
      'Da `0.0` (sinistra) a `0.5` (centro) fino a `1.0` (destra)',
      'Da `-100` a `+100` in percentuale intera',
    ],
    correctIndex: 0,
    explanation:
      'Il panning stereo normalizzato usa `-1.0` per sinistra, `0.0` per centro bilanciato e `+1.0` per destra — facile da mappare dalla posizione X dell’oggetto rispetto alla camera.',
  },
  {
    id: 'pro-audio-oneshot-vs-start',
    category: '2d',
    module: 'PBE_AUDIO',
    sourceLabel: 'PBE_AUDIO · Effetti vs Musica',
    question:
      'In un gioco sparatutto, perché conviene usare `FAudioPlayOneShot` per spari/esplosioni rapide e `FAudioStart` + `FAudioPause`/`FAudioStop` per la colonna sonora?',
    options: [
      'Perché `FAudioPlayOneShot` supporta solo file MP3 mentre `FAudioStart` supporta solo WAV',
      'Perché `FAudioPlayOneShot` consente sovrapposizioni rapide di SFX brevi senza troncare il colpo precedente, mentre `FAudioStart`/`FAudioPause`/`FAudioSetVolume` controllano in modo continuo la traccia musicale',
      'Perché `FAudioStart` riproduce l’audio sul thread della finestra bloccando `FDx12Draw` fino alla fine del brano',
    ],
    correctIndex: 1,
    explanation:
      'Gli SFX rapidi devono potersi sovrapporre (`FAudioPlayOneShot`), mentre musica e loop ambientali richiedono controllo di stato (`FAudioStart`, `FAudioPause`, `FAudioResume`, `FAudioStop`).',
  },

  // =========================================================================
  // PBE_MEDIA (2 domande)
  // =========================================================================
  {
    id: 'pro-media-gif-vs-sprite',
    category: '2d',
    module: 'PBE_MEDIA',
    sourceLabel: 'PBE_MEDIA · GIF Animate',
    question:
      'Quando conviene usare `FMediaGifLoad` + `FMediaGifSprite` rispetto a uno spritesheet PNG gestito con `FSpriteCrop`?',
    options: [
      'Quando vuoi riprodurre direttamente file `.gif` animati con i loro ritardi per-frame nativi senza scomporli manualmente in uno spritesheet',
      'Sempre, perché le GIF usano 32 bit per canale HDR e supportano normal map native',
      'Solo quando non hai inizializzato DirectX 12, perché `PBE_MEDIA` disegna con Win32 GDI',
    ],
    correctIndex: 0,
    explanation:
      '`PBE_MEDIA` decodifica e temporizza automaticamente i frame di una `.gif` (controllabili con `FMediaGifSetSpeed`, `FMediaGifPause`, `FMediaGifSetFrame`); per personaggi con alpha pieno 8-bit resta preferibile lo spritesheet PNG con `FSpriteCrop`.',
  },
  {
    id: 'pro-media-gif-speed-frame',
    category: '2d',
    module: 'PBE_MEDIA',
    sourceLabel: 'PBE_MEDIA · Controllo Riproduzione',
    question:
      'Vuoi rallentare un’animazione GIF durante uno slow-motion di gioco e poi congelarla esattamente sul fotogramma 3. Quali API di `PBE_MEDIA` usi?',
    options: [
      'Distruggi la GIF con `FMediaGifRemoveSprite` e ricarichi il file dal disco',
      'Regoli la velocità con `FMediaGifSetSpeed(id, 0.35)` e poi la metti in pausa/posizioni con `FMediaGifPause(id)` e `FMediaGifSetFrame(id, 3)`',
      'Modifichi `FDx12SetFps(dx, 10)` così tutto il gioco scende a 10 FPS',
    ],
    correctIndex: 1,
    explanation:
      '`FMediaGifSetSpeed`, `FMediaGifPause`, `FMediaGifResume` e `FMediaGifSetFrame` controllano la timeline della singola GIF senza alterare il framerate globale del motore.',
  },

  // =========================================================================
  // PBE_WORLD (3 domande)
  // =========================================================================
  {
    id: 'pro-world-intersects-types',
    category: '2d',
    module: 'PBE_WORLD',
    sourceLabel: 'PBE_WORLD · Collisioni Miste',
    question:
      'Devi verificare se un rettangolo (`PLAYER_ID`) tocca uno sprite (`COIN_ID`). Perché servono le costanti tipo in `FWorldIntersects`?',
    options: [
      'Perché `PBE_RECT` e `PBE_SPRITE` usano registri ID separati: `FWorldIntersects(PBE_WORLD_RECT, PLAYER_ID, PBE_WORLD_SPRITE, COIN_ID)` disambigua esattamente quale entità controllare',
      'Perché `FWorldIntersects` converte lo sprite in rettangolo sovrascrivendo l’ID `COIN_ID`',
      'Perché senza costanti tipo il motore controlla solo le entità in `PBE_SPACE_HUD`',
    ],
    correctIndex: 0,
    explanation:
      'Gli ID di `PBE_RECT`, `PBE_SPRITE`, `PBE_TEXT` e `PBE_LINE` sono indipendenti: `FWorldIntersects` riceve la coppia `(tipo, id)` per ciascun lato così può testare qualunque combinazione mista.',
  },
  {
    id: 'pro-world-orbit-native',
    category: '2.5d',
    module: 'PBE_WORLD',
    sourceLabel: 'PBE_WORLD · Orbite Native',
    question:
      'Qual è il vantaggio di creare scudi o satelliti rotanti con `FWorldOrbit` invece di calcolare `math.cos`/`math.sin` in Python ogni frame?',
    options: [
      'Permette agli oggetti orbitanti di ignorare i limiti della finestra Win32',
      'Aggiorna l’orbita direttamente nel motore C ad ogni tick di frame con precisione float nativa e zero chiamate Python per frame',
      'Attiva automaticamente il bloom e le ombre PCF sugli oggetti collegati',
    ],
    correctIndex: 1,
    explanation:
      'Le orbite (`FWorldOrbit`) e le catene (`FWorldChainCreate`/`FWorldChainAppend`) girano nativamente in C durante l’aggiornamento del motore: Python imposta il vincolo una volta sola.',
  },
  {
    id: 'pro-world-chain-hierarchy',
    category: '2d',
    module: 'PBE_WORLD',
    sourceLabel: 'PBE_WORLD · Catene Cinematica',
    question:
      'Stai costruendo un serpente o un tentacolo composto da 12 segmenti collegati tra loro tramite `FWorldChainCreate` e `FWorldChainAppend`. Cosa gestisce automaticamente la DLL?',
    options: [
      'Genera automaticamente i suoni XAudio2 di strisciamento del serpente',
      'Unisce tutti i 12 segmenti in un unico rettangolo gigante perdendo le rotazioni individuali',
      'Propaga il movimento della testa lungo tutti i segmenti della catena mantenendo la distanza tra gli anelli in C nativo',
    ],
    correctIndex: 2,
    explanation:
      'Le catene native `FWorldChainCreate` + `FWorldChainAppend` aggiornano l’inseguimento vincolato di ogni segmento direttamente in C, ideale per code, mantelli, fruste e boss segmentati.',
  },

  // =========================================================================
  // PBE_EVENT (3 domande)
  // =========================================================================
  {
    id: 'pro-event-callback-no-parens',
    category: '2d',
    module: 'PBE_EVENT',
    guestFree: true,
    sourceLabel: 'PBE_EVENT · Registrazione Callback',
    question:
      'Scrivi `FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, salta())` con le parentesi `()` dopo `salta`. Cosa accade realmente?',
    options: [
      'Python esegue `salta()` subito durante la registrazione e passa il suo valore di ritorno (`None`) come callback, quindi premere Spazio non eseguirà `salta`',
      'PyBitEngine memorizza comunque il riferimento alla funzione e la esegue sia all’avvio sia alla pressione',
      'La DLL compila `salta()` in bytecode C per eseguirla più velocemente',
    ],
    correctIndex: 0,
    explanation:
      'Alle funzioni `FNew*Event` va passato l’oggetto funzione senza parentesi (`salta`, oppure una `lambda: ...` se servono argomenti), mai il risultato della chiamata immediata.',
  },
  {
    id: 'pro-event-id-remove',
    category: 'pro-c',
    module: 'PBE_EVENT',
    sourceLabel: 'PBE_EVENT · Ciclo di Vita Eventi',
    question:
      'Un menu iniziale registra un callback su `KEY_ENTER` con `ev_id = FNewKeyEvent(...)`. Quando passi alla schermata di gioco, cosa devi fare per evitare che Invio riavvii il menu?',
    options: [
      'Rimuovere l’evento salvato usando il suo ID `uint64 > 0` tramite `FRemoveEvent(ev_id)` (o filtrare lo stato nella macchina a stati)',
      'Chiamare `FDx12Color(dx, 0.0, 0.0, 0.0, 1.0)` perché pulisce automaticamente tutte le callback tastiera',
      'Registrare un secondo `FNewKeyEvent` sullo stesso tasto con `None` come callback',
    ],
    correctIndex: 0,
    explanation:
      'Gli eventi restano attivi finché non li rimuovi con `FRemoveEvent(ev_id)` / `FRemoveWindowEvents(win)` oppure finché la finestra viene chiusa.',
  },
  {
    id: 'pro-event-press-vs-down',
    category: '2d',
    module: 'PBE_EVENT',
    guestFree: true,
    sourceLabel: 'PBE_EVENT · Input Preciso',
    question:
      'Qual è la differenza pratica tra registrare un’azione discreta su `EVENT_PRESS` rispetto a tracciare `EVENT_PRESS` + `EVENT_RELEASE` per camminare?',
    options: [
      '`EVENT_PRESS` si attiva al rilascio del tasto per evitare rimbalzi meccanici della tastiera',
      'Non c’è differenza funzionale: entrambi vengono invocati esattamente 60 volte al secondo mentre il tasto è premuto',
      '`EVENT_PRESS` scatta sul fronte di pressione (ideale per salto, pausa, menu), mentre accoppiare `EVENT_PRESS` e `EVENT_RELEASE` su un flag/set mantiene il movimento fluido senza il ritardo di ripetizione tastiera di Windows',
    ],
    correctIndex: 2,
    explanation:
      'L’auto-repeat di Windows ha una pausa iniziale (~500 ms) pensata per scrivere testo: per un gioco fluido si accende un flag su `EVENT_PRESS` e lo si spegne su `EVENT_RELEASE`.',
  },

  // =========================================================================
  // PBE_PACK (3 domande)
  // =========================================================================
  {
    id: 'pro-pack-borrow-lifetime',
    category: 'pro-c',
    module: 'PBE_PACK',
    sourceLabel: 'PBE_PACK · Memoria C',
    question:
      'Qual è il vincolo di sicurezza critico quando usi un buffer preso in prestito da una funzione `Borrow*` (es. `FRectBorrowRangeXYC` o `FSpriteBorrowRangeXYC`)?',
    options: [
      'Il puntatore restituito è statico per l’intera durata del processo e può essere riutilizzato tra più thread',
      'Il buffer scratch è temporaneo e valido solo fino alla prossima operazione che lo rialloca/sovrascrive: va popolato e passato subito alla chiamata Batch senza conservarlo tra i frame',
      'Devi liberare esplicitamente il puntatore con `ctypes.free()` al termine del frame per evitare memory leak',
    ],
    correctIndex: 1,
    explanation:
      'I buffer `Borrow*` sono scratch-buffer interni gestiti dalla DLL: la chiamata successiva può riutilizzare o riallocare quella memoria, invalidando riferimenti conservati oltre il frame corrente.',
  },
  {
    id: 'pro-pack-thread-safe',
    category: 'pro-c',
    module: 'PBE_PACK',
    sourceLabel: 'PBE_PACK · Generatori SIMD',
    question:
      'Perché `PBE_PACK` (`FPackGridXY`, `FPackCircleXY`, `FPackRainbow`, ...) è sicuro da usare anche fuori dal thread della finestra, a differenza di `PBE_DX12` e `PBE_WINDOW`?',
    options: [
      'Perché `PBE_PACK` apre una seconda finestra invisibile dedicata ai worker thread',
      'Perché le funzioni `PBE_PACK` inviano i dati direttamente alla scheda audio XAudio2',
      'Perché opera puramente su buffer numerici in RAM (nessun `HWND`, nessun context DirectX 12), preparando coordinate e colori pronti per il batch',
    ],
    correctIndex: 2,
    explanation:
      '`PBE_PACK` genera dati geometrici (griglie, cerchi, gradienti, particelle) in memoria RAM/buffer ctypes senza toccare risorse Win32 o DirectX 12: poi il thread principale invia il buffer al renderer.',
  },
  {
    id: 'pro-pack-zero-alloc-loop',
    category: 'pro-c',
    module: 'PBE_PACK',
    sourceLabel: 'PBE_PACK · Prestazioni',
    question:
      'Confrontando `FPackGrid` (NORMAL) e `PackGrid` (MAX su buffer pre-allocato `NewXY`) dentro un game loop a 144 FPS su 4.000 celle, perché `PackGrid` azzera gli scatti del Garbage Collector?',
    options: [
      'Perché disattiva il Garbage Collector di Python tramite `gc.disable()`',
      'Perché riduce automaticamente la risoluzione della griglia a un quarto quando supera 1.000 celle',
      'Perché sovrascrive in-place lo stesso buffer ctypes pre-allocato senza creare migliaia di nuovi oggetti `tuple`/`float` Python a ogni fotogramma',
    ],
    correctIndex: 2,
    explanation:
      'Creare 4.000 tuple Python per frame × 144 FPS produce oltre mezzo milione di allocazioni al secondo. Scrivere in-place nel buffer `NewXY` pre-allocato mantiene il frametime piatto.',
  },

  // =========================================================================
  // PBE_COMMON (3 domande)
  // =========================================================================
  {
    id: 'pro-common-err-codes',
    category: 'pro-c',
    module: 'PBE_COMMON',
    guestFree: true,
    sourceLabel: 'PBE_COMMON · Codici Errore',
    question:
      'Una chiamata a `FRect(10, ...)` restituisce `-2` (`PBE_ERR_DUPLICATE_ID`). Cosa significa esattamente e come si risolve?',
    options: [
      'Hai passato 2 parametri in meno rispetto alla firma minima',
      'DirectX 12 non è ancora stato inizializzato con `FDx12Init`',
      'L’ID `10` è già assegnato a un rettangolo esistente: devi scegliere un ID univoco o aggiornare/riutilizzare il rettangolo esistente con `FRectMove`/`FRectSize`',
    ],
    correctIndex: 2,
    explanation:
      'In `PBE_COMMON`, `-1` è `NOT_INIT`, `-2` è `DUPLICATE_ID`, `-3` è `NOT_FOUND`, `-4` è `OUT_OF_MEMORY`, `-5` è `INVALID_ARG`. Nel game loop non si ricrea un’entità sullo stesso ID: la si aggiorna o ricicla.',
  },
  {
    id: 'pro-common-pack-helpers',
    category: 'pro-c',
    module: 'PBE_COMMON',
    sourceLabel: 'PBE_COMMON · Buffer Condivisi',
    question:
      'A cosa servono gli helper `PackIds`, `PackFloats`, `PackInts` e `PackColors` esposti da `PBE_COMMON`?',
    options: [
      'A comprimere i file PNG e WAV sul disco prima di distribuire il gioco',
      'A impacchettare sequenze Python in array ctypes contigui pronti per le corsie C `MAX`/`Batch` di tutti i moduli senza scrivere manualmente `ctypes`',
      'A serializzare i punteggi del giocatore in formato JSON nel cloud',
    ],
    correctIndex: 1,
    explanation:
      '`PBE_COMMON` fornisce gli helper di impacchettamento ctypes condivisi (`PackIds`, `PackFloats`, `PackInts`, `PackColors`) usati trasversalmente dalle corsie ad alte prestazioni.',
  },
  {
    id: 'pro-common-dt-clamp',
    category: '2d',
    module: 'PBE_COMMON',
    guestFree: true,
    sourceLabel: 'PBE_COMMON · Fisica & Delta Time',
    question:
      'In un loop manuale con `FDx12Draw(dx)` e `dt = time.perf_counter() - prev`, perché è fondamentale applicare `dt = min(dt, 0.05)` prima di aggiornare posizioni e fisica?',
    options: [
      'Perché DirectX 12 blocca il frame se `dt` supera `0.05` secondi',
      'Perché `time.perf_counter()` restituisce millisecondi invece di secondi su Windows 11',
      'Perché se l’utente trascina la finestra o cambia app per 2 secondi, senza clamp `speed * dt` teletrasporterebbe il giocatore oltre i muri (tunneling)',
    ],
    correctIndex: 2,
    explanation:
      'Il clamp di `dt` (es. massimo 50 ms) impedisce passi fisici giganteschi dopo una pausa di sistema o uno spike di carico, evitando che entità veloci attraversino i muri.',
  },
];
