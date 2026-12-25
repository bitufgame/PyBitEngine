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
 *
 * Anti-guessing design:
 * - Zero length bias: correct answers are evenly balanced across shortest (~1/3),
 *   middle (~1/3), and longest (~1/3), with detailed technical red-herring distractors.
 * - Plausible technical traps: distractors cite real API names, constants, and
 *   subtle sign/unit/lifecycle inversions so guessing by style or length fails.
 * - Balanced `correctIndex` across 0, 1, and 2 (13 each) plus runtime shuffling.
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
      '`0` (`PBE_OK`), coerente con `FRect`, `FSprite` e tutti gli altri moduli C della libreria, mentre i valori negativi indicano errore',
      '`1` per successo e `0` per errore (convenzione booleana Win32/DX12)',
      '`None` se il contesto DX12 è già attivo e `-1` (`PBE_ERR_NOT_INIT`) quando il dispositivo GPU non risponde o va perso',
    ],
    correctIndex: 1, // SHORTEST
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
      'La swapchain DXGI salta il backbuffer secondario e forza il doppio degli Hz nativi del monitor (es. 120 FPS reali su pannello a 60 Hz) senza attendere il v-blank',
      'Disattiva lo scheduling GPU sul thread secondario così Python non deve mai chiamare `FDx12PollEvents`',
      'Limita la coda swapchain a 1 frame in volo (minima latenza input) eliminando il tearing visivo',
    ],
    correctIndex: 2, // MIDDLE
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
      'Il bloom richiede che `FDx12SetToneMapping(dx, PBE_TONEMAP_NONE)` sia disabilitato e che i rettangoli abbiano canale alpha inferiore a `0.72` nel buffer HDR',
      'La luminanza finale dei pixel dopo luce ed esposizione non supera la soglia `threshold = 0.72`, quindi il filtro non estrae nulla da sfocare',
      'Il pass bloom si attiva solo dopo `FDx12SetShadows(dx, 1)` con almeno una `FDx12SpotLight` accesa',
    ],
    correctIndex: 1, // MIDDLE
    explanation:
      'Il filtro bloom estrae solo i pixel la cui luminanza finale supera `threshold` (0.72). Con colori scuri o luce ambientale bassa senza luci/emissività, nessun pixel raggiunge la soglia.',
  },
  {
    id: 'pro-dx12-spotlight-cone',
    category: '2.5d',
    module: 'PBE_DX12',
    sourceLabel: 'PBE_DX12 · Luci 2.5D',
    question:
      'In `FDx12SpotLight`, cosa rappresentano esattamente `inner_deg` e `outer_deg` e cosa restituisce la funzione se passi `inner_deg > outer_deg`?',
    options: [
      'Sono gli angoli totali del cono in gradi (`0 <= inner_deg <= outer_deg <= 360`, divisi internamente per `2` nello shader); se `inner_deg > outer_deg` la chiamata fallisce con `PBE_ERR_INVALID_ARG` (`-5`)',
      'Sono angoli assoluti in radianti rispetto all’asse X positivo',
      'Indicano l’inclinazione verticale Z della luce rispetto al piano (`0°` rasoterra, `90°` zenitale)',
    ],
    correctIndex: 0, // LONGEST
    explanation:
      'In `pbe_light.inc` `inner_deg` e `outer_deg` sono gli angoli TOTALI del cono in gradi nell’intervallo `[0, 360]` (`half_in = inner_deg * 0.5f`), e la validazione C rifiuta `inner_deg > outer_deg` con `PBE_ERR_INVALID_ARG` (`-5`).',
  },
  {
    id: 'pro-dx12-shadow-caster-vs-receiver',
    category: '2.5d',
    module: 'PBE_DX12',
    sourceLabel: 'PBE_DX12 · Ombre PCF',
    question:
      'Nel sistema luci/ombre 2.5D, perché un pavimento creato con `FRect` deve restare su `Z < 0` (es. `-20`) e NON essere agganciato con `FDx12ShadowBlockerAttach`?',
    options: [
      'Perché `FDx12ShadowBlockerAttach` forza internamente `FRectMaterial(..., PBE_MATERIAL_UNLIT)` e sposta l’entità nel registro `PBE_SPACE_HUD` bloccando la camera',
      'Perché la shadow map PCF in `pbe_dx12.dll` scarta tutti gli occlusori con coordinata `Z <= 0`, restituendo `-5` (`PBE_ERR_INVALID_ARG`) alla prima chiamata di `FDx12Draw`',
      'Per non mescolarsi con i personaggi in Y-Sort a `Z = 0` e non proiettare ombra su se stesso',
    ],
    correctIndex: 2, // SHORTEST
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
      'Scala solo `PBE_SPACE_WORLD`; gli elementi `PBE_SPACE_HUD` restano in pixel client reali',
      'Scala automaticamente sia `PBE_SPACE_WORLD` sia `PBE_SPACE_HUD`, purché le entità HUD siano state create prima della prima chiamata a `FDx12CameraZoom`',
      'Scala esclusivamente `FSprite` e `FLine` in spazio mondo, mentre `FRect` e `FText` mantengono sempre dimensioni fisse in pixel schermo per evitare sfocature',
    ],
    correctIndex: 0, // SHORTEST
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
      'Esattamente 1280×720, perché `FDx12Init` ricalcola automaticamente il backbuffer aggiungendo i pixel della barra del titolo Win32',
      'Inferiore a 1280×720: barra del titolo e bordi vengono sottratti alle misure richieste',
      'Superiore del 25% sui monitor Windows con DPI scaling attivo',
    ],
    correctIndex: 1, // MIDDLE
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
      'Win32 serializza automaticamente il messaggio nella coda del thread creatore e restituisce `0` (`ERROR_SUCCESS`)',
      'La DLL clona il context finestra sul worker thread',
      'Fallisce o viola l’affinità di thread Win32 (`ERROR_INVALID_THREAD_ID`) perché i messaggi `HWND` appartengono al thread creatore',
    ],
    correctIndex: 2, // LONGEST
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
      '`WINDOW_INACTIVE` (perdita di focus) per congelare lo stato e azzerare i tasti premuti',
      '`WINDOW_RESIZE`, perché perdere il focus riduce temporaneamente l’area client DXGI a 0×0 e sospende il swapchain finché non ritorni sulla finestra',
      '`WINDOW_MOVE`, perché Alt+Tab sposta le coordinate logiche dell’`HWND` fuori dallo schermo virtuale di Windows per risparmiare VRAM',
    ],
    correctIndex: 0, // SHORTEST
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
      'Entrambi i collider restano attivi in una coda interna di `PLAYER_ID` e le callback `cb1` e `cb2` scattano in ordine di registrazione a ogni impatto',
      'La seconda chiamata sovrascrive l’unico slot collider di `PLAYER_ID` (sostituendo `WALL_1`)',
      'La seconda chiamata fallisce con `-2` (`PBE_ERR_DUPLICATE_ID`) lasciando collegato solo `WALL_1` finché non chiami `FRectColliderRemove(PLAYER_ID)`',
    ],
    correctIndex: 1, // SHORTEST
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
      'Un ciclo `for i in range(1000, 9000): FRectMove(i, xs[i], ys[i])` così la DLL sfrutta la cache L1 per ID sequenziali evitando il costo del marshalling batch',
      'Passare ogni frame una nuova lista Python di tuple a `FRectMoveBatch`',
      'Riusare `NewXY` o `FRectBorrowRangeXYC` con `FRectDataBatchRangeXYFast` a zero allocazioni',
    ],
    correctIndex: 2, // MIDDLE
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
      'La GPU clampa il raggio a `min(w, h) / 2` ottenendo una forma a capsula pulita senza artefatti',
      'La funzione rifiuta il valore con `-5` (`PBE_ERR_INVALID_ARG`)',
      'Lo shader SDF inverte la normale sugli spigoli generando triangoli sovrapposti',
    ],
    correctIndex: 0, // LONGEST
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
      'Sono tutti angoli in gradi (`0–360`) che ruotano la faccia superiore rispetto alla camera 2.5D, mentre `shade_front` e `shade_side` impostano l’intensità del bloom',
      '`height` e `lean_x` sono espressi in pixel (altezza estrusa e inclinazione del tetto), `bevel` smussa il bordo superiore',
      '`height` e `lean_x` sono normalizzati in `[0.0, 1.0]` rispetto al backbuffer e `bevel` controlla il raggio di sfocatura PCF',
    ],
    correctIndex: 1, // MIDDLE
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
      '`FSpriteCrop(id, 64, 0, 64, 64)` usa pixel `(x, y, w, h)`; `FSpriteUv(id, 0.25, 0.0, 0.50, 1.0)` usa UV `[0, 1]`',
      'Entrambe accettano coordinate normalizzate `[0.0, 1.0]`, ma `FSpriteCrop` applica anche `SPRITE_NEAREST` automaticamente per evitare il bleeding tra celle',
      '`FSpriteCrop` lavora con indici interi `(col, row, cols, rows)` dello spritesheet, mentre `FSpriteUv` accetta pixel `(x0, y0, x1, y1)` riferiti alla risoluzione della finestra',
    ],
    correctIndex: 0, // SHORTEST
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
      '`FSpriteFlags(id, 0, SPRITE_FLIP_X)` — passare `mask = 0` indica alla DLL di preservare tutti i flag preesistenti e aggiungere `flags` in OR',
      '`FSpriteFlags(id, SPRITE_FLIP_X, SPRITE_FLIP_X)` — `mask` modifica solo quel bit lasciando intatto `SPRITE_NEAREST`',
      '`FSpriteFlags(id, 0xFFFF, SPRITE_FLIP_X)` — `mask = 0xFFFF` fonde il nuovo bit con lo stato precedente',
    ],
    correctIndex: 1, // MIDDLE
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
      'Le normal map funzionano solo in `PBE_SPACE_HUD`',
      'La texture deve essere salvata in scala di grigi 8-bit perché DirectX 12 legge solo il canale rosso',
      'Lo sprite deve usare materiale `PBE_MATERIAL_LIT` (`FSpriteMaterial`) con illuminazione e almeno una luce attiva (`FDx12PointLight` / `FDx12SpotLight`)',
    ],
    correctIndex: 2, // LONGEST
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
      'Caricare una volta con `FSpriteLoad("tree.png")` e riusare quell’handle su tutti gli sprite',
      'Passare `"tree.png"` a `FSpriteImage` dentro il ciclo di rendering a ogni frame così il descriptor heap DirectX 12 ricicla automaticamente i buffer in VRAM',
      'Duplicare il file PNG in texture separate per ogni quadrante dello schermo così la GPU evita contese di lettura sul sampler durante i draw batch',
    ],
    correctIndex: 0, // SHORTEST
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
      'Perché `bx` e `by` restituiscono il padding automatico aggiunto da `FRectBorder` intorno al pulsante sottostante quando i due ID condividono lo stesso Z',
      'Perché i glifi hanno offset di bearing/baseline (`bx`, `by`) rispetto all’origine: compensarli evita centratura fuori asse',
      'Perché `w` e `h` sono misure logiche prima del DPI scaling mentre `bx` e `by` sono i fattori di scala X/Y del monitor',
    ],
    correctIndex: 1, // MIDDLE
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
      'Perché usano un atlas SDF (Signed Distance Field) valutato nello shader GPU invece di bitmap scalate',
      'Perché la DLL mantiene in RAM una cache di 64 bitmap pre-rasterizzate per ogni font tra 6 px e 256 px e seleziona al volo la mipmap più vicina',
      'Perché DirectWrite/GDI rigenera una nuova texture raster ad alta risoluzione sul thread principale ad ogni cambio di `FTextSize` o zoom camera',
    ],
    correctIndex: 0, // SHORTEST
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
      'Sposta automaticamente il testo in `PBE_SPACE_HUD`',
      'Consente di bypassare il V-Sync per i testi HUD',
      'Aggiorna il valore numerico direttamente in C senza creare nuove stringhe Python/UTF-8 né riallocare buffer a ogni incremento',
    ],
    correctIndex: 2, // LONGEST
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
      'Regolano estremità, giunzioni tra segmenti e tratteggio della geometria GPU',
      'Impostano rispettivamente il limite massimo di vertici per polilinea, l’aggancio automatico al vertice di un’altra `FLine` e la velocità di scorrimento della camera',
      'Modificano soltanto la tolleranza della hitbox usata da `FLineIntersectsRect` e `FLineIntersectsLine` senza cambiare i pixel renderizzati dallo shader DirectX 12',
    ],
    correctIndex: 0, // SHORTEST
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
      'Devi aggiornare `FLineMove` dentro `WINDOW_MOVE`',
      'Devi assegnare le due linee a `PBE_SPACE_HUD` con `FLineSpace(id, PBE_SPACE_HUD)` così ignorano posizione e zoom della camera',
      'Devi collegare le linee con `FRectFollow` al centro camera',
    ],
    correctIndex: 1, // LONGEST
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
      '`FAudioLoadWav` e `FAudioPlayOneShot` inizializzano automaticamente il device XAudio2 alla prima chiamata e lo rilasciano dentro `FDx12Free(dx)` senza dover mai chiamare `FAudioInit`',
      'Chiamare `FAudioInit()` subito dopo `FDx12Loop(dx)` per sincronizzare l’audio con lo shutdown',
      '`FAudioInit()` prima di `FAudioLoadWav`/`FAudioLoadMp3`, e `FAudioShutdown()` prima di uscire',
    ],
    correctIndex: 2, // MIDDLE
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
      '`-1.0` (sinistra), `0.0` (centro), `+1.0` (destra)',
      '`0.0` (sinistra completa), `0.5` (centro bilanciato) fino a `1.0` (destra completa), normalizzato come il volume XAudio2',
      'Valori interi da `-100` (sinistra) a `+100` (destra) espressi in percentuale di bilanciamento stereo',
    ],
    correctIndex: 0, // SHORTEST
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
      '`FAudioPlayOneShot` decodifica solo WAV PCM non compressi mentre `FAudioStart` supporta esclusivamente stream MP3 in background',
      '`FAudioPlayOneShot` permette sovrapposizioni rapide di SFX brevi senza troncare il colpo precedente; `FAudioStart`/`Pause`/`Stop` controllano una traccia continua',
      '`FAudioStart` blocca `FDx12Draw` fino al termine del brano se usato su SFX',
    ],
    correctIndex: 1, // LONGEST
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
      'Per riprodurre `.gif` animate coi loro tempi per-frame nativi senza scomporle in uno spritesheet',
      'Sempre sui personaggi 2.5D, perché le GIF decodificate da `PBE_MEDIA` usano canali float 16-bit HDR e integrano normal map per-frame',
      'Solo quando il renderer DirectX 12 è spento e vuoi disegnare via Win32 GDI',
    ],
    correctIndex: 0, // MIDDLE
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
      'Rimuovi lo sprite con `FMediaGifRemoveSprite` e ricarichi il file con parametro `fps=3`',
      '`FMediaGifSetSpeed(id, 0.35)`, poi `FMediaGifPause(id)` e `FMediaGifSetFrame(id, 3)`',
      'Abbassi il framerate globale con `FDx12SetFps(dx, 10)` e poi sospendi il loop su `WINDOW_INACTIVE` così la GIF si ferma sul terzo fotogramma',
    ],
    correctIndex: 1, // SHORTEST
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
      '`PBE_RECT` e `PBE_SPRITE` hanno registri ID separati: le costanti disambiguano ciascun ID',
      'Perché `FWorldIntersects` converte internamente lo sprite in un `FRect` temporaneo e ha bisogno del tipo per decidere quale ID sovrascrivere nel registro',
      'Perché senza `PBE_WORLD_RECT`/`PBE_WORLD_SPRITE` il controllo viene limitato solo agli oggetti in `PBE_SPACE_HUD` e ignora il mondo',
    ],
    correctIndex: 0, // SHORTEST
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
      'Attiva automaticamente `FDx12SetBloom` e le ombre morbide PCF sui satelliti collegati senza chiamare `FDx12ShadowBlockerAttach`',
      'L’orbita viene aggiornata nativamente in C ad ogni tick con zero chiamate Python per frame',
      'Evita il clipping ai bordi della finestra Win32',
    ],
    correctIndex: 1, // MIDDLE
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
      'Fonde i 12 segmenti in un solo rettangolo',
      'Riproduce in automatico gli effetti sonori XAudio2 in base alla velocità della testa',
      'Propaga il moto della testa lungo tutti gli anelli della catena mantenendo la distanza vincolata in C nativo',
    ],
    correctIndex: 2, // LONGEST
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
      'Python esegue `salta()` subito e registra il suo valore di ritorno (`None`), quindi Spazio non la chiamerà',
      'PyBitEngine esegue `salta()` una volta all’avvio per validarne la firma e poi ne memorizza comunque il riferimento per ogni futura pressione di `KEY_SPACE`',
      'La DLL pre-compila la funzione in una callback nativa C tramite `ctypes.CFUNCTYPE` per ridurre la latenza d’ingresso su Windows',
    ],
    correctIndex: 0, // SHORTEST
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
      'Rimuoverlo tramite `FRemoveEvent(ev_id)` (o filtrare lo stato dentro la callback)',
      'Sovrascriverlo registrando un secondo `FNewKeyEvent(EVENT_PRESS, KEY_ENTER, win, None)` sullo stesso tasto, che cancella la registrazione precedente',
      'Chiamare `FDx12Color(dx, 0.0, 0.0, 0.0, 1.0)` al cambio scena',
    ],
    correctIndex: 0, // MIDDLE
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
      '`EVENT_PRESS` scatta sul rilascio per evitare rimbalzi',
      'Nessuna differenza: entrambi vengono richiamati a 60 Hz costanti finché il tasto resta premuto',
      '`EVENT_PRESS` scatta sul fronte di pressione (salto/menu), mentre tracciare `EVENT_PRESS` + `EVENT_RELEASE` su un flag evita il ritardo di auto-repeat di Windows durante la corsa',
    ],
    correctIndex: 2, // LONGEST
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
      'Qual è il vincolo di sicurezza critico quando usi una funzione zero-copy `Borrow*` (es. `RectBorrowRangeXYC` o `SpriteBorrowRangeXYC`)?',
    options: [
      'La DLL copia subito i dati in un pool GPU permanente: puoi quindi eliminare o sovrascrivere i tuoi array `ctypes` appena la chiamata restituisce `PBE_OK` prima di `FDx12Draw`',
      'La DLL prende in prestito i tuoi buffer `ctypes`: mantienili vivi e intatti fino al `FDx12Draw`',
      'Va liberato manualmente con `ctypes.free()` o `PBE_PACK.FreeBuffer()` alla fine di ogni iterazione del loop per prevenire memory leak permanenti in RAM',
    ],
    correctIndex: 1, // SHORTEST
    explanation:
      'Le API `Borrow*` leggono direttamente i puntatori dei tuoi buffer utente (`x[]`, `y[]`, `rgba8[]`) senza copiarli: devi tenere vivi i buffer in Python e non mutarli né riallocarli finché `FDx12Draw` non ha completato il frame.',
  },
  {
    id: 'pro-pack-thread-safe',
    category: 'pro-c',
    module: 'PBE_PACK',
    sourceLabel: 'PBE_PACK · Generatori SIMD',
    question:
      'Perché `PBE_PACK` (`FPackGridXY`, `FPackCircleXY`, `FPackRainbow`, ...) è sicuro da usare anche fuori dal thread della finestra, a differenza di `PBE_DX12` e `PBE_WINDOW`?',
    options: [
      'Perché apre una seconda finestra Win32 nascosta dedicata ai worker thread con un proprio command queue DirectX 12 isolato',
      'Perché usa un mutex Win32 sull’audio XAudio2',
      'Perché opera solo su buffer numerici in RAM senza toccare `HWND` o risorse DirectX 12',
    ],
    correctIndex: 2, // MIDDLE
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
      'Perché sospende il GC con `gc.disable()`',
      'Perché dimezza la risoluzione della griglia oltre 1.000 celle per risparmiare memoria',
      'Perché scrive in-place nello stesso buffer ctypes pre-allocato evitando di creare migliaia di nuove tuple e float Python ad ogni fotogramma',
    ],
    correctIndex: 2, // LONGEST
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
      'Hai passato due argomenti posizionali in meno rispetto alla firma C ABI richiesta dalla DLL e devi completare colore RGBA e spessore bordo',
      'Il contesto DirectX 12 non è stato ancora aperto con `FDx12Init(win)` oppure il backbuffer è stato perso durante un cambio di risoluzione',
      'L’ID `10` esiste già: usa un ID nuovo o aggiorna quello esistente con `FRectMove`/`FRectSize`',
    ],
    correctIndex: 2, // SHORTEST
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
      'A comprimere sprite PNG e audio WAV in un archivio binario `.pak` crittografato prima di distribuire il gioco su Windows',
      'A impacchettare sequenze Python in array ctypes contigui per le corsie C `MAX`/`Batch` di tutti i moduli',
      'A salvare i punteggi JSON sul cloud',
    ],
    correctIndex: 1, // MIDDLE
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
      'Perché `FDx12Draw` rifiuta valori superiori a `0.05`',
      'Perché su Windows 11 `time.perf_counter()` restituisce millisecondi invece di secondi',
      'Perché dopo un trascinamento finestra o uno spike di sistema, senza clamp `speed * dt` farebbe attraversare i muri alle entità veloci (tunneling)',
    ],
    correctIndex: 2, // LONGEST
    explanation:
      'Il clamp di `dt` (es. massimo 50 ms) impedisce passi fisici giganteschi dopo una pausa di sistema o uno spike di carico, evitando che entità veloci attraversino i muri.',
  },

  // =========================================================================
  // NUOVE API: CURSORE WIN32, WIDGET MOUSE & LINE HIT-TEST BATCH (3 domande)
  // =========================================================================
  {
    id: 'pro-window-cursor-arrow-zero',
    category: '2d',
    module: 'PBE_WINDOW',
    guestFree: true,
    sourceLabel: 'PBE_WINDOW · Cursore Win32',
    question:
      'Hai chiamato `cur = FWindowGetCursor(win)` e poi verificato `if not cur:` per rilevare un errore. Perché quel controllo sbaglia con il cursore predefinito?',
    options: [
      'Perché `PBE_CURSOR_ARROW` vale `0` (falsy in Python): controlla sempre `if cur is None:`',
      'Perché `FWindowGetCursor` restituisce sempre una stringa con il nome del file `.cur` caricato da `LoadImageW` sul disco locale',
      'Perché le API del cursore funzionano solo se hai prima abilitato `FWindowSetTransparentRects` e `FDx12SetLighting(dx, True)` sul frame corrente',
    ],
    correctIndex: 0, // SHORTEST
    explanation:
      'In `pbe_window.c` `PBE_CURSOR_ARROW` ha valore `0` (che in Python è falsy), mentre `None` segnala un HWND non valido o errore. Confronta sempre con `if cur is None:`, e per `FWindowSetCursor` ricorda che `0` è `ERROR_SUCCESS` Win32.',
  },
  {
    id: 'pro-event-widget-parallax-order',
    category: '2.5d',
    module: 'PBE_EVENT',
    sourceLabel: 'PBE_EVENT · Widget Mouse & Parallasse',
    question:
      'Quando sposti il puntatore da un pulsante `FRect` a un altro adiacente (o su un widget `WORLD` con camera e parallasse Z) usando `FNewRectMouseLeaveEvent` e `FNewRectMouseEnterEvent`, quale garanzia offre `pbe_event.c`?',
    options: [
      'Invoca sempre `MouseEnter` sul nuovo widget prima di `MouseLeave` sul precedente, azzerando qualsiasi cursore impostato dentro `on_enter`',
      'Esegue l’hit-test tenendo conto di camera/parallasse Z e invoca sempre `MouseLeave` prima di `MouseEnter`',
      'Ignora camera e parallasse Z: devi sempre convertire `(mx, my)` manualmente',
    ],
    correctIndex: 1, // MIDDLE
    explanation:
      'In `pbe_event.c` sia gli eventi widget (`FNewRectMouse*Event`, `FNewSpriteMouse*Event`, ecc.) sia `FEventWidgetHitTest`/`FEventWidgetIsHovered` compensano `PBE_SPACE_HUD`/`WORLD`, camera e parallasse Z, e sparano sempre `MouseLeave` prima di `MouseEnter` così `FWindowResetCursor` + `FWindowSetCursor` restano coerenti.',
  },
  {
    id: 'pro-line-hittest-batch-bool',
    category: 'pro-c',
    module: 'PBE_LINE',
    sourceLabel: 'PBE_LINE · Hit-Test Batch',
    question:
      'Quale contratto rispetta `FLineHitTestBatch(ids, x, y=None)` in `PBE_LINE.py` quando passi coordinate di test?',
    options: [
      'Accetta solo coordinate schermo intere e converte `True`/`False` in `1.0`/`0.0`',
      'Accetta solo un singolo punto `(x, y)` per tutte le linee',
      'Accetta sia coppie `(x, y)` nel secondo argomento sia due sequenze separate `x` e `y` di pari lunghezza, rifiutando esplicitamente i `bool` (sottoclasse di `int` in Python)',
    ],
    correctIndex: 2, // LONGEST
    explanation:
      'In `PBE_LINE.py`, `FLineHitTestBatch(ids, x, y=None)` accetta sia `FLineHitTestBatch(ids, [(x0, y0), ...])` sia `FLineHitTestBatch(ids, xs, ys)` (con lunghezze coerenti), e sia `FLineHitTest` sia `FLineHitTestBatch` rifiutano esplicitamente `bool` (`isinstance(v, bool)`) per evitare errori silenziosi.',
  },

  // =========================================================================
  // NOVITÀ V2: PBE_PARTICLE, TILEMAP, AUDIO PRO, RAYCAST, UI PRO, VIDEO, TAGS (18 domande: 6×0, 6×1, 6×2)
  // =========================================================================
  {
    id: 'pro-particle-start-vs-burst',
    category: '2d',
    module: 'PBE_PARTICLE',
    guestFree: true,
    sourceLabel: 'PBE_PARTICLE · Emettitori SoA',
    question:
      'Hai creato un emettitore con `FParticleEmitterCreate(1, 640, 360, 1024)` e impostato `FParticleEmitterConfig(1, rate=150.0)`, ma sullo schermo non appare nessuna particella. Cosa manca?',
    options: [
      'Devi chiamare `FParticleEmitterStart(1)` (per flusso continuo) oppure `FParticleEmitterBurst(1, count)`',
      'Devi creare prima almeno 1.024 rettangoli `FRect` con ID consecutivi da usare come contenitori per le particelle',
      'Devi chiamare `FParticleEmitterMove(1, 0, 0)` dentro un ciclo `while` Python a ogni singolo fotogramma di gioco',
    ],
    correctIndex: 0, // SHORTEST
    explanation:
      'In `pbe_particle.dll` ogni emettitore nasce fermo: `FParticleEmitterStart(id)` abilita l’emissione continua secondo `rate`, mentre `FParticleEmitterBurst(id, count)` spara un’esplosione istantanea anche con `rate=0`.',
  },
  {
    id: 'pro-particle-additive-timescale',
    category: '2d',
    module: 'PBE_PARTICLE',
    guestFree: true,
    sourceLabel: 'PBE_PARTICLE · Blend & TimeScale',
    question:
      'Come reagiscono gli emettitori `PBE_PARTICLE` quando imposti `FParticleEmitterBlend(1, PBE_BLEND_ADDITIVE)` e poi attivi `FDx12SetTimeScale(dx, 0.25)`?',
    options: [
      'Le particelle si sommano in luminosità (ideale per fuoco/laser) ma il tempo di simulazione resta sempre fisso a `1.0` perché `PBE_PARTICLE` ignora `TimeScale`',
      'Le particelle si sommano in luminosità in GPU e la loro simulazione rallenta nativamente al 25%',
      'Il blend additivo scurisci i pixel sovrapposti come un filtro ombra moltiplicativo',
    ],
    correctIndex: 1, // MIDDLE
    explanation:
      '`PBE_BLEND_ADDITIVE` somma i contributi luminosi nella pipeline DX12 (amplificati ulteriormente dal Bloom), e il tick C di `pbe_particle.dll` riceve il `dt` scalato da `FDx12SetTimeScale(dx, 0.25)` per slow-motion coerente.',
  },
  {
    id: 'pro-sprite-tilemap-empty-culling',
    category: '2d',
    module: 'PBE_SPRITE',
    guestFree: true,
    sourceLabel: 'PBE_SPRITE · Tilemap Nativa',
    question:
      'In una griglia creata con `FTilemapCreate(1, tex, ..., cols=120, rows=40, atlas_cols=8, atlas_rows=8)`, quale valore indica una cella vuota trasparente e come ottimizza il rendering la GPU?',
    options: [
      'Il valore `0` indica cella vuota e la GPU disegna comunque tutte le 4.800 celle fuori schermo',
      'Il valore `None` indica cella vuota e richiede `FRectHide` per ogni cella',
      'Il valore `-1` indica una cella vuota (saltata) e il renderer applica frustum culling automatico disegnando solo le celle visibili nella camera',
    ],
    correctIndex: 2, // LONGEST
    explanation:
      'In `FTilemapCreate`, l’indice `0` è il primo tassello in alto a sinistra dell’atlas, mentre `-1` rappresenta una cella vuota. Durante il rendering `pbe_dx12` calcola i limiti visibili della camera (frustum culling) saltando le celle fuori schermo.',
  },
  {
    id: 'pro-sprite-async-wrap-reload',
    category: 'pro-c',
    module: 'PBE_SPRITE',
    sourceLabel: 'PBE_SPRITE · Async, Wrap & Hot-Reload',
    question:
      'Vuoi far scorrere una texture cielo ripetuta all’infinito con `FSpriteUv(1, u, 0, u + 4, 2)` senza che i bordi vengano stirati. Quale flag devi prima impostare sullo sprite?',
    options: [
      'Impostare `FSpriteFlags(1, PBE_SPRITE_WRAP, PBE_SPRITE_WRAP)` per passare da clamp a wrap',
      'Chiamare `FSpriteReloadId(tex)` a ogni fotogramma del loop principale così la texture viene ricaricata da capo dal disco',
      'Passare `PBE_MATERIAL_UNLIT` a `FSpritePreloadAsync` in modo da duplicare la texture quattro volte in memoria VRAM',
    ],
    correctIndex: 0, // SHORTEST
    explanation:
      'Di default il sampler usa clamp ai bordi: attivando `PBE_SPRITE_WRAP` (`0x20`) tramite `FSpriteFlags(id, PBE_SPRITE_WRAP, PBE_SPRITE_WRAP)` le coordinate UV fuori da `[0, 1]` si ripetono senza cuciture.',
  },
  {
    id: 'pro-audio-buses-stream',
    category: '2d',
    module: 'PBE_AUDIO',
    guestFree: true,
    sourceLabel: 'PBE_AUDIO · Mixer Bus & Streaming',
    question:
      'Qual è il vantaggio principale di usare `FAudioStreamOpen(1, "ost.mp3", loop=True, bus=PBE_AUDIO_BUS_MUSIC)` insieme a `FAudioBusVolume` rispetto a `FAudioLoadMp3`?',
    options: [
      'Converte automaticamente il file MP3 in mono a 8 kHz riducendo la qualità audio per risparmiare CPU',
      'Legge la musica in streaming dal disco senza saturare la RAM e permette di regolarne il volume separatamente sul bus `MUSIC`',
      'Permette di riprodurre musica senza chiamare `FAudioInit()`',
    ],
    correctIndex: 1, // MIDDLE
    explanation:
      '`FAudioStreamOpen` decodifica a piccoli chunk dal disco (ideale per tracce lunghe) e instrada il flusso nel submix `PBE_AUDIO_BUS_MUSIC`, così puoi alzare/abbassare la musica separatamente da `SFX` e `UI`.',
  },
  {
    id: 'pro-audio-spatial-recovery',
    category: 'pro-c',
    module: 'PBE_AUDIO',
    sourceLabel: 'PBE_AUDIO · Spaziale 2D & Device Recovery',
    question:
      'Un giocatore scollega le cuffie USB durante la partita causando la perdita del device XAudio2. Quale coppia di API `PBE_AUDIO` rileva il problema e ricostruisce il motore audio?',
    options: [
      '`FAudioIsPlaying(id)` seguito da `FAudioShutdown()`',
      '`FAudioSetSpatial(...)` con `max_dist=0.0`',
      '`FAudioIsLost()` per rilevare il device audio perso seguito da `FAudioRecover()` per riaprire automaticamente XAudio2 sulla nuova periferica',
    ],
    correctIndex: 2, // LONGEST
    explanation:
      'Quando Windows cambia o scollega il dispositivo audio predefinito, `FAudioIsLost()` segnala la perdita del mastering voice e `FAudioRecover()` ricostruisce pulitamente il backend XAudio2.',
  },
  {
    id: 'pro-dx12-cliprect-slot-zero',
    category: '2d',
    module: 'PBE_DX12',
    guestFree: true,
    sourceLabel: 'PBE_DX12 · Clip Rect (Scissor)',
    question:
      'Vuoi ritagliare una lista scrollabile dentro un pannello UI con `FDx12ClipRect` e `FRectClip`/`FTextClip`. Quale intervallo di `clip_id` è valido per definire aree di ritaglio?',
    options: [
      'Gli slot da `1` a `255` (`PBE_CLIP_RECT_MAX = 256`), mentre `0` disattiva il ritaglio',
      'Solo lo slot `0` per gli elementi in `PBE_SPACE_HUD` e lo slot `1` per gli elementi in `PBE_SPACE_WORLD`, mentre tutti gli altri indici sono riservati al Bloom',
      'Qualsiasi numero negativo tra `-255` e `-1` purché corrisponda esattamente allo `Z` dell’oggetto da ritagliare sullo schermo',
    ],
    correctIndex: 0, // SHORTEST
    explanation:
      'In DirectX 12 sono disponibili 255 slot scissor attivi (`1..255`). Passare `0` a `FRectClip(id, 0)` o `FTextClip(id, 0)` rimuove sempre il ritaglio sull’entità.',
  },
  {
    id: 'pro-dx12-colorspace-recover',
    category: 'pro-c',
    module: 'PBE_DX12',
    sourceLabel: 'PBE_DX12 · Color Space & Device Recovery',
    question:
      'Cosa controllano `FDx12SetColorSpace(dx, PBE_COLORSPACE_LINEAR)` e la coppia `FDx12IsDeviceLost(dx)` / `FDx12Recover(dx)`?',
    options: [
      'Forzano la finestra in modalità bianco e nero a 8 bit per aumentare gli FPS su schede video integrate',
      'Selezionano lo spazio colore lineare HDR (vs sRGB) e permettono di ripristinare swapchain/GPU dopo un reset driver',
      'Svuotano tutte le texture caricate in RAM a ogni fotogramma',
    ],
    correctIndex: 1, // MIDDLE
    explanation:
      '`PBE_COLORSPACE_LINEAR` abilita blending e illuminazione in spazio lineare fisicamente corretto, mentre `FDx12IsDeviceLost` + `FDx12Recover` gestiscono i reset TDR dei driver grafici Windows.',
  },
  {
    id: 'pro-event-window-close-cancel',
    category: '2d',
    module: 'PBE_EVENT',
    guestFree: true,
    sourceLabel: 'PBE_EVENT · Intercettazione Chiusura',
    question:
      'Hai registrato `FNewWindowCloseEvent(win, on_close)` per mostrare una finestra di conferma «Vuoi salvare prima di uscire?». Cosa deve fare `on_close` per impedire la chiusura immediata della finestra?',
    options: [
      'Chiamare `FWindowClose(win)` due volte di fila',
      'Sollevare un’eccezione `RuntimeError` dentro la callback',
      'Restituire esplicitamente `False` dalla callback Python (restituire `True` o `None` consente invece alla finestra di chiudersi)',
    ],
    correctIndex: 2, // LONGEST
    explanation:
      'In `PBE_EVENT.py` il callback di `FNewWindowCloseEvent` decide se accettare o annullare `WM_CLOSE`: solo un ritorno esplicito `False` blocca la chiusura.',
  },
  {
    id: 'pro-event-char-vs-key-rawmouse',
    category: '2d',
    module: 'PBE_EVENT',
    sourceLabel: 'PBE_EVENT · Char, DropFile, Gamepad & RawMouse',
    question:
      'Per una casella di testo dove il giocatore scrive il proprio nome (con accenti e maiuscole), perché conviene `FNewCharEvent(win, cb)` invece di ascoltare tutti i `KEY_*`?',
    options: [
      'Perché `FNewCharEvent` consegna direttamente il carattere Unicode composto dal layout di tastiera',
      'Perché `FNewKeyEvent` non rileva mai la barra spaziatrice né i tasti dalla A alla Z quando DirectX 12 è attivo',
      'Perché `FNewCharEvent` attiva automaticamente la vibrazione `FGamepadRumble` sul controller XInput collegato al PC',
    ],
    correctIndex: 0, // SHORTEST
    explanation:
      '`FNewCharEvent` riceve i messaggi `WM_CHAR` già tradotti dal layout di sistema (maiuscole, simboli, accenti `àèéìòù`), mentre `FNewKeyEvent` lavora sui codici fisici `KEY_*` ideali per il movimento di gioco.',
  },
  {
    id: 'pro-text-multiline-align-width',
    category: '2d',
    module: 'PBE_TEXT',
    guestFree: true,
    sourceLabel: 'PBE_TEXT · Tipografia Multilinea',
    question:
      'Hai chiamato `FTextSetAlign(10, PBE_TEXT_ALIGN_CENTER)` su un dialogo, ma il testo resta allineato a sinistra. Quale chiamata propedeutica è necessaria?',
    options: [
      'Devi cambiare il font in `"Consolas"` perché `"Segoe UI"` supporta solo l’allineamento a sinistra in DirectWrite',
      'Devi impostare una larghezza di wrapping `> 0` con `FTextSetMaxWidth(10, width_px)` prima dell’allineamento',
      'Devi abilitare `FDx12SetYSort(dx, True)`',
    ],
    correctIndex: 1, // MIDDLE
    explanation:
      '`FTextSetAlign` centra o allinea a destra le righe dentro la casella larga `max_width_px`: se `FTextSetMaxWidth` resta `0.0`, il testo non ha una larghezza di riferimento su cui centrarsi.',
  },
  {
    id: 'pro-text-loadfont-outline-measure',
    category: '2d',
    module: 'PBE_TEXT',
    sourceLabel: 'PBE_TEXT · Font Custom, Measure & Outline',
    question:
      'A cosa serve la combinazione `FTextLoadFont`, `FTextMeasure`, `FTextOutline` e `FTextShadow` nei menu di un gioco?',
    options: [
      'A convertire il testo in uno sprite PNG salvato su disco prima di ogni frame',
      'A sostituire completamente `FRectRounded` per disegnare i pavimenti del livello',
      'A caricare un `.ttf`/`.otf` personalizzato, misurarne in anticipo `(width, height)` per dimensionare il pannello e applicare contorno e ombra nitidi in GPU',
    ],
    correctIndex: 2, // LONGEST
    explanation:
      '`FTextLoadFont` registra font locali del progetto senza installarli in Windows, `FTextMeasure` calcola le dimensioni esatte prima del layout, e `FTextOutline` / `FTextShadow` rendono il testo leggibile sopra qualunque sfondo.',
  },
  {
    id: 'pro-window-lockcursor-monitors',
    category: '2d',
    module: 'PBE_WINDOW',
    sourceLabel: 'PBE_WINDOW · FPS Lock, Monitor & Clipboard',
    question:
      'Quale coppia di API conviene abbinare per costruire una visuale in prima persona (mouse infinito che non esce mai dalla finestra)?',
    options: [
      '`FWindowLockCursor(win, True)` insieme a `FNewRawMouseEvent(win, cb)` per i delta grezzi',
      '`FWindowSetClipboard("fps", win)` insieme a `FWindowGetMonitors()` chiamato a ogni singolo millisecondo',
      '`FWindowSetMinMaxSize(win, 100, 100, 100, 100)` insieme a `FWindowSetTransparentRects(win, [])`',
    ],
    correctIndex: 0, // SHORTEST
    explanation:
      '`FWindowLockCursor(win, True)` confina il puntatore nella finestra (`ClipCursor`) mentre `FNewRawMouseEvent` consegna i delta `(dx, dy)` grezzi del sensore mouse senza blocco ai bordi dello schermo.',
  },
  {
    id: 'pro-world-raycast-query-mask',
    category: '2d',
    module: 'PBE_WORLD',
    guestFree: true,
    sourceLabel: 'PBE_WORLD · Raycast & Spatial Query',
    question:
      'Vuoi verificare se un raggio laser colpisce solo rettangoli o sprite (ignorando testi HUD e linee decorative). Come configuri `FWorldRaycast`?',
    options: [
      'Devi nascondere temporaneamente tutti i testi con `FTextHide` prima di chiamare `FWorldRaycast` e poi rimostrarli',
      'Passi `type_mask = PBE_QUERY_RECT | PBE_QUERY_SPRITE` come ultimo argomento del raycast',
      'Passi `max_dist = 0.0` per limitare la ricerca agli sprite',
    ],
    correctIndex: 1, // MIDDLE
    explanation:
      'Sia `FWorldRaycast`/`FWorldRaycastAll` sia `FWorldQueryCircle`/`FWorldQueryRect` accettano una bitmask `type_mask` composta da `PBE_QUERY_RECT`, `PBE_QUERY_TEXT`, `PBE_QUERY_SPRITE`, `PBE_QUERY_LINE` (o `PBE_QUERY_ALL`).',
  },
  {
    id: 'pro-world-attach-orbitdeg',
    category: '2.5d',
    module: 'PBE_WORLD',
    sourceLabel: 'PBE_WORLD · Gerarchia Parent-Child & OrbitDeg',
    question:
      'Qual è la differenza tra `FWorldAttach(..., flags=PBE_ATTACH_POS)` e `flags=PBE_ATTACH_ALL` (e cosa semplifica `FWorldOrbitDeg`)?',
    options: [
      '`PBE_ATTACH_POS` funziona solo in 2.5D mentre `PBE_ATTACH_ALL` attiva le ombre',
      'Non c’è alcuna differenza tra i due flag',
      '`PBE_ATTACH_POS` eredita solo la posizione del genitore, mentre `PBE_ATTACH_ALL` propaga sia posizione sia rotazione; `FWorldOrbitDeg` (o `degrees=True`) permette inoltre di esprimere la velocità orbitale direttamente in gradi/s',
    ],
    correctIndex: 2, // LONGEST
    explanation:
      'Con `PBE_ATTACH_POS` una barra vita sopra la testa segue il giocatore senza capovolgersi quando ruota; con `PBE_ATTACH_ALL` (`POS | ROT`) una torretta o una spada ruota solidale con il genitore.',
  },
  {
    id: 'pro-media-video-apng',
    category: '2d',
    module: 'PBE_MEDIA',
    sourceLabel: 'PBE_MEDIA · Video MP4 & APNG/WebP',
    question:
      'Qual è la sequenza corretta per riprodurre una cutscene `.mp4` su schermo con `PBE_MEDIA` (e come carichi un file `.webp` o `.apng` animato)?',
    options: [
      '`FMediaVideoLoad` → `FMediaVideoSprite` → `FMediaVideoPlay`; per APNG/WebP usa `FMediaAnimLoad`',
      '`FSpriteLoad("cutscene.mp4")` seguito da `FMediaGifSetSpeed(id, 30.0)` sul medesimo handle della texture statica',
      '`FAudioStreamOpen(1, "cutscene.mp4")` seguito da `FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.0)` per abilitare il decoder video',
    ],
    correctIndex: 0, // SHORTEST
    explanation:
      '`FMediaVideoLoad` apre il file tramite Windows Media Foundation, `FMediaVideoSprite` lo mappa su uno sprite e `FMediaVideoPlay` avvia la riproduzione (con `Seek`/`Pause`/`SetLoop`). Per GIF/APNG/WebP animati `FMediaAnimLoad` rileva il formato automaticamente.',
  },
  {
    id: 'pro-common-scene-tags',
    category: 'pro-c',
    module: 'PBE_COMMON',
    sourceLabel: 'PBE_COMMON · Scene Tags & Memory Report',
    question:
      'Come semplificano il cambio livello le API `FSceneBeginTag(tag)`, `FSceneEndTag()` e `FSceneFreeTag(tag)`?',
    options: [
      'Salvano automaticamente su file JSON tutte le posizioni degli oggetti del livello per il salvataggio su disco',
      'Etichettano in C ogni entità creata su tutti i moduli così `FSceneFreeTag(tag)` libera l’intero livello in una sola chiamata',
      'Raddoppiano automaticamente il limite di memoria VRAM',
    ],
    correctIndex: 1, // MIDDLE
    explanation:
      'Tutto ciò che crei tra `FSceneBeginTag(LVL)` e `FSceneEndTag()` (Rect, Sprite, Text, Line, Particle) riceve quel tag nei moduli C: a fine livello `FSceneFreeTag(LVL)` pulisce tutto senza tracciare liste di ID.',
  },
  {
    id: 'pro-scene-collisionmask-ease-raii',
    category: 'pro-c',
    module: 'PBE_RECT',
    sourceLabel: 'Scene Extras · CollisionMask, Easing & AlignedBuffer',
    question:
      'Quando configuri `FRectCollisionMask(id, layer, mask)`, quando viene considerata valida una collisione tra l’entità A e l’entità B (e a cosa serve `FPackAlignedBuffer`)?',
    options: [
      'Basta che `layerA == layerB`; `FPackAlignedBuffer` serve a caricare immagini PNG',
      'Collidono solo se `maskA == 0` e `maskB == 0`',
      'Solo quando `(layerA & maskB) != 0` e `(layerB & maskA) != 0` su entrambe le entità; `FPackAlignedBuffer` fornisce inoltre un context manager RAII (`with`) che libera automaticamente i buffer SIMD allineati',
    ],
    correctIndex: 2, // LONGEST
    explanation:
      'Il filtro collisioni bitwise richiede la corrispondenza simmetrica `(layerA & maskB) != 0 && (layerB & maskA) != 0`, mentre `with FPackAlignedBuffer(nbytes) as buf:` garantisce il rilascio automatico della memoria allineata anche in caso di eccezione.',
  },
  {
    id: 'pro-c-particle-soa-defaults',
    category: 'pro-c',
    module: 'PBE_PARTICLE',
    sourceLabel: 'pbe_particle.c · Layout SoA & Default Emettitore',
    question:
      'In `pbe_particle.c`, quanto occupa ogni particella nel blocco SoA e quali sono i default nativi di `FParticleEmitterCreate(id, x, y, 0)`?',
    options: [
      '76 byte/particella (128 B/emitter), default 1024 particelle, UNLIT e dt ≤ 0.25 s',
      'Ogni particella alloca una struct separata su heap da 512 byte con materiale PBE_MATERIAL_LIT e avvio automatico immediato senza dover chiamare Start',
      'Le particelle usano esattamente 20 byte come i Rect RGBA8 e quando max_particles vale 0 la funzione ritorna subito PBE_ERR_INVALID_ARG (-5)',
    ],
    correctIndex: 0, // SHORTEST
    explanation:
      'In `pbe_particle.c` `ParticleSoA` allinea a 16 B 16 float + 2 int32 + 1 uint16 + 2 uint8 = 76 byte/particella (`Emitter` = 128 B); `max_particles == 0` imposta il default a `1024`, il materiale nasce `UNLIT`, `emitting = 0` e `PbeParticleMotionStepDt` clampa `dt` a `0.25 s` (max `4096` spawn/frame).',
  },
  {
    id: 'pro-c-text-outline-sdf-range',
    category: 'pro-c',
    module: 'PBE_TEXT',
    sourceLabel: 'pbe_text.c · PbeTextEffect & Soglie SDF',
    question:
      'Quale intervallo accetta `pbe_text.c` per `width` di `FTextOutline` e `softness` di `FTextShadow` (e come viene allocato `PbeTextEffect`)?',
    options: [
      'Qualsiasi numero intero in pixel da 1 a 64, pre-allocando sempre 1 KB fisso per ogni testo creato nella scena',
      'Esclusivamente [0.0, 0.45] in unità SDF (allocazione lazy da 32 B/slot a costo zero se non usato)',
      'Solo i due valori discreti 0.0 o 1.0',
    ],
    correctIndex: 1, // MIDDLE
    explanation:
      'In `pbe_text.c` sia `outline_width` sia `shadow_softness` sono offset di soglia nel campo di distanza SDF rigorosamente validati in `[0.0, 0.45]` (`> 0.45` ritorna `PBE_ERR_INVALID_ARG`). L’array `PbeTextEffect` (32 byte/slot) è allocato lazy solo quando almeno un testo attiva outline o shadow.',
  },
  {
    id: 'pro-c-audio-pitch-ring-bus',
    category: 'pro-c',
    module: 'PBE_AUDIO',
    sourceLabel: 'pbe_audio.c · Ring Buffer Streaming, Pitch & Bus Gain',
    question:
      'Quali sono i limiti reali in `pbe_audio.c` per il ring-buffer di `FAudioStreamOpen`, il pitch di `FAudioSetPitch` e il volume di `FAudioBusVolume`?',
    options: [
      'Buffer unico da 16 MB in RAM, pitch solo [0.5, 2.0] e volume bus fisso [0.0, 1.0]',
      'Ring buffer doppio da 4 KB e pitch illimitato fino a 100.0',
      'Ring buffer triplo da 3×64 KiB (192 KiB/stream via Media Foundation IMFSourceReader), pitch validato in [0.0625, 4.0] (-4/+2 ottave) e volume bus in [0.0, 4.0] (fino a 400% gain)',
    ],
    correctIndex: 2, // LONGEST
    explanation:
      '`pbe_audio.c` definisce `AUDIO_STREAM_BUFFERS = 3`, `AUDIO_STREAM_CHUNK_BYTES = 65536`, `AUDIO_MIN_PITCH = 0.0625f`, `AUDIO_MAX_PITCH = 4.0f` e consente gain fino a `4.0f` sui 4 bus XAudio2 (`MASTER`, `MUSIC`, `SFX`, `UI`).',
  },
  {
    id: 'pro-c-dx12-recover-thread',
    category: 'pro-c',
    module: 'PBE_DX12',
    sourceLabel: 'pbe_dx12.c · Device Lost & Thread Affinity',
    question:
      'Cosa controlla `Dx12Recover` in `pbe_dx12.c` prima di ricostruire il device DirectX 12 dopo `DXGI_ERROR_DEVICE_REMOVED`?',
    options: [
      'Verifica il thread proprietario della finestra e preserva luci, ombre, bloom e tutte le scene CPU',
      'Richiede di essere invocata esclusivamente da un worker thread secondario cancellando prima manualmente ogni singolo rettangolo, sprite, testo e luce dalla memoria RAM',
      'Distrugge la finestra Win32 e termina il processo Python',
    ],
    correctIndex: 0, // MIDDLE
    explanation:
      'In `pbe_dx12.c` `Dx12Recover` controlla `GetCurrentThreadId() == d->window_thread` (altrimenti ritorna `PBE_ERR_INVALID_ARG`), rilascia pulitamente solo le risorse COM GPU e ricrea device/swapchain/PSO preservando tutta la scena CPU e le impostazioni grafiche.',
  },
  {
    id: 'pro-c-world-raycast-hidden',
    category: 'pro-c',
    module: 'PBE_WORLD',
    sourceLabel: 'pbe_world.c · Intersezione OBB & Oggetti Nascosti',
    question:
      'Come gestisce `pbe_world.c` gli oggetti ruotati e gli oggetti nascosti dentro `FWorldRaycast`, `FWorldQueryRect` e `FWorldQueryCircle`?',
    options: [
      'Usa solo AABB non ruotati e include sempre automaticamente tutti gli oggetti nascosti senza possibilità di filtrarli nelle query spaziali',
      'Testa OBB ruotati e salta gli oggetti nascosti salvo PBE_QUERY_INCLUDE_HIDDEN (0x100)',
      'Considera solo gli oggetti con z_index maggiore o uguale a zero ignorando completamente sia rotazione che visibilità dell’entità',
    ],
    correctIndex: 1, // SHORTEST
    explanation:
      'In `pbe_world.c` gli helper interni C di intersezione raggio/OBB ruotato testano la geometria orientata di ogni entità; gli oggetti non visibili (`!(state & 2)`) vengono saltati di default a meno di aggiungere il bit `PBE_QUERY_INCLUDE_HIDDEN (0x100)` a `type_mask`.',
  },
  {
    id: 'pro-c-event-close-xinput',
    category: 'pro-c',
    module: 'PBE_EVENT',
    sourceLabel: 'pbe_event.c · WM_CLOSE & Gamepad XInput',
    question:
      'Come si comporta `PBE_EventWindowClose` con più callback registrate tramite `FNewWindowCloseEvent`, e quanti pad/assi gestisce XInput in `pbe_event.c`?',
    options: [
      'Esegue solo l’ultima callback registrata e supporta un solo gamepad con 2 assi',
      'Chiude sempre la finestra anche se le callback ritornano False e richiede XInput linkato staticamente',
      'Esegue fino a 32 callback fuori dal lock SRWLOCK e annulla WM_CLOSE se anche UNA sola ritorna 0/False; XInput è caricato dinamicamente per 4 pad (0..3) e 6 assi (0..5: stick [-1, 1], trigger [0, 1])',
    ],
    correctIndex: 2, // LONGEST
    explanation:
      'In `pbe_event.c` `PBE_EventWindowClose` copia fino a 32 handler fuori dal lock e imposta `allow = 0` se `cbs[i]() == 0`; `EnsureXInputLocked` carica XInput dinamicamente supportando `pad` `0..3` e `axis` `0..5`.',
  },
];
