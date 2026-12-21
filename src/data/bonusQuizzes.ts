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
      'In `FDx12SpotLight`, cosa rappresentano esattamente `inner_deg` e `outer_deg` e che succede se passi `inner_deg > outer_deg`?',
    options: [
      'Sono semi-angoli in gradi dal centro del fascio; se `inner_deg > outer_deg` la penombra collassa o viene riallineata/clampata dal motore',
      'Sono angoli assoluti in radianti rispetto all’asse X positivo',
      'Indicano l’inclinazione verticale Z della luce rispetto al piano (`0°` rasoterra, `90°` zenitale)',
    ],
    correctIndex: 0, // LONGEST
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
      'Qual è il vincolo di sicurezza critico quando usi un buffer preso in prestito da una funzione `Borrow*` (es. `FRectBorrowRangeXYC` o `FSpriteBorrowRangeXYC`)?',
    options: [
      'Il puntatore appartiene a un pool statico thread-safe della DLL: puoi salvarlo in una variabile globale all’avvio e rileggerlo da qualsiasi thread fino a `FDx12Free(dx)`',
      'È un buffer scratch temporaneo: va riempito e passato subito al Batch senza conservarlo tra frame',
      'Va liberato manualmente con `ctypes.free()` o `PBE_PACK.FreeBuffer()` alla fine di ogni iterazione del loop per prevenire memory leak permanenti in RAM',
    ],
    correctIndex: 1, // SHORTEST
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
];
