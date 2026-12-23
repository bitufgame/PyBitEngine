import { PbeFunction, PbeModule } from '../types/catalog';

export type DifficultyLevel = 1 | 2 | 3 | 4;

export interface DifficultyMeta {
  level: DifficultyLevel;
  shortLabel: string;
  label: string;
  subtitle: string;
  whenToStudy: string;
  accentText: string;
  accentBorder: string;
  accentBg: string;
  accentDot: string;
}

export const DIFFICULTY_META: Record<DifficultyLevel, DifficultyMeta> = {
  1: {
    level: 1,
    shortLabel: 'Livello 1 · Base',
    label: 'Livello 1 · Base (Le fondamenta 2D)',
    subtitle: 'Finestra, DirectX 12, rettangoli, testi, sprite, linee, GIF e audio base.',
    whenToStudy: 'Inizia qui se apri PyBitEngine per la prima volta: bastano poche righe per vedere qualcosa sullo schermo.',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    accentBorder: 'border-emerald-200 dark:border-emerald-500/30',
    accentBg: 'bg-emerald-50/80 dark:bg-emerald-500/10',
    accentDot: 'bg-emerald-500 dark:bg-emerald-400',
  },
  2: {
    level: 2,
    shortLabel: 'Livello 2 · Intermedio',
    label: 'Livello 2 · Intermedio (Gioco Interattivo)',
    subtitle: 'Eventi tastiera e mouse, animazioni native in C, collisioni, camera 2D e spazio WORLD vs HUD.',
    whenToStudy: 'Studialo subito dopo il Livello 1 per trasformare un disegno statico in un vero gioco controllabile.',
    accentText: 'text-sky-700 dark:text-sky-300',
    accentBorder: 'border-sky-200 dark:border-sky-500/30',
    accentBg: 'bg-sky-50/80 dark:bg-sky-500/10',
    accentDot: 'bg-sky-500 dark:bg-sky-400',
  },
  3: {
    level: 3,
    shortLabel: 'Livello 3 · Avanzato',
    label: 'Livello 3 · Avanzato (2.5D, Luci, Ombre & FX)',
    subtitle: 'Estrusione 2.5D, materiali LIT/UNLIT, luci dinamiche, ombre PCF, riflessi planari, Bloom, orbite e overlay.',
    whenToStudy: 'Passa qui quando il gameplay funziona e vuoi dare profondità, illuminazione ed effetti GPU professionali.',
    accentText: 'text-fuchsia-700 dark:text-fuchsia-300',
    accentBorder: 'border-fuchsia-200 dark:border-fuchsia-500/30',
    accentBg: 'bg-fuchsia-50/80 dark:bg-fuchsia-500/10',
    accentDot: 'bg-fuchsia-500 dark:bg-fuchsia-400',
  },
  4: {
    level: 4,
    shortLabel: 'Livello 4 · Esperto',
    label: 'Livello 4 · Esperto (BATCH, MAX & ABI C)',
    subtitle: 'Aggiornamenti massivi con liste (NORMAL·BATCH), puntatori DLL diretti (MAX), buffer PBE_PACK e profiler GPU.',
    whenToStudy: 'Usalo solo quando gestisci migliaia di particelle/proiettili o vuoi azzerare ogni overhead tra Python e C.',
    accentText: 'text-amber-700 dark:text-amber-300',
    accentBorder: 'border-amber-200 dark:border-amber-500/30',
    accentBg: 'bg-amber-50/80 dark:bg-amber-500/10',
    accentDot: 'bg-amber-500 dark:bg-amber-400',
  },
};

export const ORDERED_DIFFICULTY_LEVELS: DifficultyLevel[] = [1, 2, 3, 4];

export type RoadmapStageId =
  | 'stage-01-window-dx12'
  | 'stage-02-rect-text-basics'
  | 'stage-03-sprite-line-basics'
  | 'stage-04-media-audio-basics'
  | 'stage-05-events-input'
  | 'stage-06-native-animations'
  | 'stage-07-collisions-hittest'
  | 'stage-08-camera-hud-space'
  | 'stage-09-25d-extrude-ysort'
  | 'stage-10-lighting-shadows'
  | 'stage-11-reflections-bloom'
  | 'stage-12-world-overlay'
  | 'stage-13-normal-batch'
  | 'stage-14-max-direct'
  | 'stage-15-pack-common'
  | 'stage-16-max-batch-profiler';

export interface RoadmapStageDefinition {
  id: RoadmapStageId;
  order: number;
  level: DifficultyLevel;
  title: string;
  summary: string;
  whatYouLearn: string;
  modulesInvolved: string[];
  relatedLessonIndex: number;
  relatedLessonLabel: string;
  relatedWorkflowId: string | null;
  relatedWorkflowLabel: string | null;
}

export const ROADMAP_STAGES: RoadmapStageDefinition[] = [
  // LIVELLO 1 · BASE
  {
    id: 'stage-01-window-dx12',
    order: 1,
    level: 1,
    title: 'Aprire la finestra e accendere DirectX 12',
    summary: 'Il punto di partenza obbligatorio di ogni programma PyBitEngine: crei la finestra Win32, avvii il motore grafico DX12 e lanci il loop nativo.',
    whatYouLearn: 'Creare, rinominare, cambiare cursore (`FWindowSetCursor`) e chiudere la finestra; inizializzare DX12 con colore di sfondo; avviare FDx12Loop e liberare le risorse.',
    modulesInvolved: ['PBE_WINDOW', 'PBE_DX12'],
    relatedLessonIndex: 1,
    relatedLessonLabel: 'Lezione 1 · Finestra e Schermo',
    relatedWorkflowId: null,
    relatedWorkflowLabel: null,
  },
  {
    id: 'stage-02-rect-text-basics',
    order: 2,
    level: 1,
    title: 'Rettangoli, Testi e Contatori 2D',
    summary: 'Le due primitive più semplici per prototipi, muri, giocatori e interfacce: rettangoli colorati e scritte nitide con contatori nativi in C.',
    whatYouLearn: 'Creare forme e testi con ID numerici, cambiare posizione, dimensione, colore, bordi, angoli arrotondati e aggiornare punteggi senza ricreare stringhe.',
    modulesInvolved: ['PBE_RECT', 'PBE_TEXT'],
    relatedLessonIndex: 3,
    relatedLessonLabel: 'Lezione 3 · Forme e Rettangoli',
    relatedWorkflowId: 'minimal-starter',
    relatedWorkflowLabel: 'Scheletro minimo funzionante',
  },
  {
    id: 'stage-03-sprite-line-basics',
    order: 3,
    level: 1,
    title: 'Immagini (Sprite PNG) e Linee Vettoriali',
    summary: 'Passa dalle forme geometriche alla grafica vera: carica immagini PNG/JPG con ritaglio UV/spritesheet e disegna linee, contorni, laser e percorsi.',
    whatYouLearn: 'Caricare e mostrare sprite, ritagliare fotogrammi da uno spritesheet, disegnare linee con spessore, tratteggio, gradienti e punte arrotondate.',
    modulesInvolved: ['PBE_SPRITE', 'PBE_LINE'],
    relatedLessonIndex: 4,
    relatedLessonLabel: 'Lezione 4 · Scritte, Immagini e Linee',
    relatedWorkflowId: null,
    relatedWorkflowLabel: null,
  },
  // LIVELLO 2 · INTERMEDIO
  {
    id: 'stage-05-events-input',
    order: 4,
    level: 2,
    title: 'Tastiera, Mouse ed Eventi Finestra',
    summary: 'Ascolta l’utente in tempo reale senza bloccare il loop C: tasti premuti/rilasciati, clic sulla finestra, scorciatoie mouse/hover sui singoli widget (`FNewRectMouse*`, `FEventWidgetIsHovered`), polling mouse (`FEventMousePos`) e ridimensionamento.',
    whatYouLearn: 'Collegare callback Python a tastiera (WASD, ESC, F11), clic/hover/rotellina del mouse, eventi tipizzati su singoli oggetti (Rect, Text, Sprite, MediaGif, Line), polling hit-test Z-parallasse e resize/perdita focus della finestra.',
    modulesInvolved: ['PBE_EVENT'],
    relatedLessonIndex: 5,
    relatedLessonLabel: 'Lezione 5 · Tastiera e Mouse',
    relatedWorkflowId: null,
    relatedWorkflowLabel: null,
  },
  {
    id: 'stage-06-native-animations',
    order: 5,
    level: 2,
    title: 'Animazioni Native in C (Moto, Follow, Transizioni)',
    summary: 'In PyBitEngine non scrivi cicli while frame-per-frame in Python: comandi direttamente al motore C di muovere, inseguire o sfumare gli oggetti a 100+ FPS.',
    whatYouLearn: 'Spostare entità a velocità costante (*Moving), mandarle verso un punto (*GoTo), farle inseguire un bersaglio (*Follow), ruotare o cambiare colore in C.',
    modulesInvolved: ['PBE_RECT', 'PBE_TEXT', 'PBE_SPRITE', 'PBE_LINE', 'PBE_MEDIA'],
    relatedLessonIndex: 6,
    relatedLessonLabel: 'Lezione 6 · Movimento Fluido',
    relatedWorkflowId: null,
    relatedWorkflowLabel: null,
  },
  {
    id: 'stage-07-collisions-hittest',
    order: 6,
    level: 2,
    title: 'Collisioni, Muri Solidi e Hit-Test',
    summary: 'Rendi solidi pavimenti, pareti e ostacoli e scopri subito quando due oggetti (anche di tipo diverso) o il puntatore del mouse si toccano.',
    whatYouLearn: 'Attivare collider dinamici e statici (*Collider / *ColliderStatic), leggere i limiti (*Bounds), testare punti/intersezioni e usare FWorldIntersects tra tipi diversi.',
    modulesInvolved: ['PBE_RECT', 'PBE_TEXT', 'PBE_SPRITE', 'PBE_LINE', 'PBE_MEDIA', 'PBE_WORLD'],
    relatedLessonIndex: 7,
    relatedLessonLabel: 'Lezione 7 · Muri e Collisioni',
    relatedWorkflowId: 'wasd-collisions',
    relatedWorkflowLabel: 'Movimento WASD e Collisioni',
  },
  {
    id: 'stage-04-media-audio-basics',
    order: 7,
    level: 2,
    title: 'GIF Animate e Audio XAudio2 (Musica ed Effetti)',
    summary: 'Dai vita alla scena con animazioni GIF già pronte e una colonna sonora completa di effetti sovrapposti a bassissima latenza.',
    whatYouLearn: 'Caricare GIF animate e controllarne velocità/play/pausa; inizializzare XAudio2, avviare musica MP3 in loop e suoni WAV one-shot con volume e pan stereo.',
    modulesInvolved: ['PBE_MEDIA', 'PBE_AUDIO'],
    relatedLessonIndex: 8,
    relatedLessonLabel: 'Lezione 8 · GIF Animate e Audio',
    relatedWorkflowId: 'sprites-gifs-audio',
    relatedWorkflowLabel: 'Sprite, GIF e Audio XAudio2',
  },
  {
    id: 'stage-08-camera-hud-space',
    order: 8,
    level: 2,
    title: 'Camera 2D, Mondo vs HUD e Adattamento Multi-PC',
    summary: 'Esplora mappe più grandi dello schermo seguendo il giocatore con la telecamera, tenendo l’interfaccia (punteggio/cuori) inchiodata allo schermo.',
    whatYouLearn: 'Muovere, zoomare e limitare la Camera 2D, separare PBE_SPACE_WORLD e PBE_SPACE_HUD con *Space, e convertire coordinate schermo↔mondo per il mouse.',
    modulesInvolved: ['PBE_DX12', 'PBE_RECT', 'PBE_TEXT', 'PBE_SPRITE', 'PBE_LINE', 'PBE_MEDIA'],
    relatedLessonIndex: 10,
    relatedLessonLabel: 'Lezione 10 · Proporzioni Multi-PC e HUD',
    relatedWorkflowId: 'multi-pc-scaling',
    relatedWorkflowLabel: 'Adattamento Multi-PC e HUD',
  },

  // LIVELLO 3 · AVANZATO
  {
    id: 'stage-09-25d-extrude-ysort',
    order: 9,
    level: 3,
    title: 'Profondità 2.5D: Estrusione, Materiali, Normal Map e Y-Sort',
    summary: 'Trasforma una scena piatta in 2.5D: dai spessore ai muri e ai testi, attiva il materiale LIT che riceve la luce, ordina la profondità per altezza Y e usa la parallasse.',
    whatYouLearn: 'Estrudere rettangoli/testi/sprite/linee/GIF, creare emettitori di particelle nativi (`PBE_PARTICLE`), usare Blend Mode (`PBE_BLEND_ADDITIVE`/`MULTIPLY`), Clip Rect (`FDx12ClipRect`), scegliere materiali LIT vs UNLIT, assegnare Normal Map e profondità Z, attivare Y-Sort e strati di parallasse.',
    modulesInvolved: ['PBE_DX12', 'PBE_RECT', 'PBE_TEXT', 'PBE_SPRITE', 'PBE_LINE', 'PBE_MEDIA', 'PBE_PARTICLE'],
    relatedLessonIndex: 13,
    relatedLessonLabel: 'Lezione 13 · Profondità 2.5D e Parallasse',
    relatedWorkflowId: 'camera-hud-mouse',
    relatedWorkflowLabel: 'Camera, Parallasse e Mouse',
  },
  {
    id: 'stage-10-lighting-shadows',
    order: 10,
    level: 3,
    title: 'Illuminazione Dinamica 2D e Ombre Morbide PCF',
    summary: 'Accendi l’ambiente di luce HDR (anche in spazio lineare `PBE_COLORSPACE_LINEAR`), posiziona lampade puntiformi o torce direzionali e fai proiettare ombre morbide realistiche da muri, sprite e linee.',
    whatYouLearn: 'Attivare FDx12SetLighting, impostare spazio colore sRGB/Linear (`FDx12SetColorSpace`), creare PointLight e SpotLight, abilitare FDx12SetShadows, agganciare i Shadow Blocker e pulire luci/ombre nei cambi livello.',
    modulesInvolved: ['PBE_DX12', 'PBE_LINE'],
    relatedLessonIndex: 14,
    relatedLessonLabel: 'Lezione 14 · Luci Dinamiche e Ombre',
    relatedWorkflowId: 'shadows-scene',
    relatedWorkflowLabel: 'Luci Dinamiche e Ombre Morbide',
  },
  {
    id: 'stage-11-reflections-bloom',
    order: 11,
    level: 3,
    title: 'Riflessi Planari (Acqua/Specchi) e Post-Processing GPU',
    summary: 'Completa la resa cinematografica con superfici riflettenti in tempo reale, particelle additive con bagliore neon HDR (Bloom), TimeScale slow-motion e Tone Mapping ACES.',
    whatYouLearn: 'Configurare pannelli riflettenti con increspature d’acqua, collegare riflessi alle linee, tarare soglia/raggio del Bloom, controllare `FDx12SetTimeScale` e scegliere il Tone Mapping.',
    modulesInvolved: ['PBE_DX12', 'PBE_LINE', 'PBE_PARTICLE'],
    relatedLessonIndex: 15,
    relatedLessonLabel: 'Lezione 15 · Acqua, Bloom e Tone Mapping',
    relatedWorkflowId: 'text-lighting',
    relatedWorkflowLabel: 'Testo Illuminato, Materiali & Bloom',
  },
  {
    id: 'stage-12-world-overlay',
    order: 12,
    level: 3,
    title: 'Orbite, Gerarchie Parent-Child, Raycast e Finestre Overlay',
    summary: 'Combina effetti avanzati cross-tipo (orbite in gradi/radianti, gerarchie `FWorldAttach`, catene, query spaziali e `FWorldRaycast`) e crea finestre trasparenti, opache o multi-monitor.',
    whatYouLearn: 'Agganciare oggetti figli (`FWorldAttach`), interrogare l’area di gioco (`FWorldQueryCircle`/`FWorldRaycast`), far orbitare entità (`FWorldOrbitDeg`), costruire catene (`FWorldChain*`) e gestire trasparenza/opacità finestra.',
    modulesInvolved: ['PBE_WORLD', 'PBE_WINDOW'],
    relatedLessonIndex: 16,
    relatedLessonLabel: 'Lezione 16 · Orbite, Catene e Overlay',
    relatedWorkflowId: 'orbits-chains',
    relatedWorkflowLabel: 'Orbite e Catene Cross-Tipo',
  },

  // LIVELLO 4 · ESPERTO
  {
    id: 'stage-13-normal-batch',
    order: 13,
    level: 4,
    title: 'NORMAL · BATCH: Migliaia di oggetti con liste Python',
    summary: 'Il primo gradino verso le alte prestazioni: resti nella corsia sicura F* con liste Python ma invii migliaia di rettangoli, sprite, linee o vincoli World in una sola chiamata C.',
    whatYouLearn: 'Usare i generatori FPack* (griglie, ID, palette) e le chiamate F*Batch / F*BatchRange (inclusi BlendBatch, ClipBatch, VisibleBatch, CollisionMaskBatch e FWorldAttachBatch).',
    modulesInvolved: ['PBE_PACK', 'PBE_RECT', 'PBE_TEXT', 'PBE_SPRITE', 'PBE_LINE', 'PBE_MEDIA', 'PBE_WORLD'],
    relatedLessonIndex: 17,
    relatedLessonLabel: 'Lezione 17 · Batch e Generatori PBE_PACK',
    relatedWorkflowId: null,
    relatedWorkflowLabel: null,
  },
  {
    id: 'stage-14-max-direct',
    order: 14,
    level: 4,
    title: 'MAX: Puntatori Diretti DLL (ABI C senza wrapper)',
    summary: 'Salta del tutto i wrapper Python F*: chiami direttamente i puntatori ctypes della DLL C passando tutti i parametri posizionali obbligatori, senza default.',
    whatYouLearn: 'Quando sostituire F* con il puntatore MAX corrispondente (Window, Dx12*, Rect*, Text*, Sprite*, Tilemap*, Line*, Media*, Particle*, Audio*, Event*, World*) rispettando i tipi C.',
    modulesInvolved: [
      'PBE_WINDOW',
      'PBE_DX12',
      'PBE_RECT',
      'PBE_TEXT',
      'PBE_SPRITE',
      'PBE_LINE',
      'PBE_MEDIA',
      'PBE_PARTICLE',
      'PBE_AUDIO',
      'PBE_EVENT',
      'PBE_WORLD',
    ],
    relatedLessonIndex: 18,
    relatedLessonLabel: 'Lezione 18 · Modalità MAX e Corsie GPU',
    relatedWorkflowId: null,
    relatedWorkflowLabel: null,
  },
  {
    id: 'stage-15-pack-common',
    order: 15,
    level: 4,
    title: 'Buffer C riutilizzabili, SIMD (PBE_PACK) e PBE_COMMON',
    summary: 'Alloca una sola volta array C contigui (NewFloats, NewColors) e riempili a velocità SIMD (AVX-512 / AVX2 / SSE2) senza mai creare oggetti temporanei nel frame loop.',
    whatYouLearn: 'Allocare buffer ctypes con New*, generare coordinate/colori/griglie con Pack* in C e convertire buffer compatti con PBE_COMMON.',
    modulesInvolved: ['PBE_PACK', 'PBE_COMMON'],
    relatedLessonIndex: 18,
    relatedLessonLabel: 'Lezione 18 · Buffer C e Prestazioni MAX',
    relatedWorkflowId: null,
    relatedWorkflowLabel: null,
  },
  {
    id: 'stage-16-max-batch-profiler',
    order: 16,
    level: 4,
    title: 'MAX · BATCH, Corsie GPU SoA/Borrow e Profiler Nanosecondi',
    summary: 'Il massimo della potenza di PyBitEngine: trasferimenti zero-copy SoA/RangeXYFast/Borrow diretti alla GPU DX12 e misurazione al nanosecondo dei colli di bottiglia.',
    whatYouLearn: 'Sfruttare *BatchRangeXYFast, *Borrow*, le corsie GPU DirectX 12 e il profiler FDx12ProfileNs per spingere scene fino a 100.000+ elementi fluidi.',
    modulesInvolved: ['PBE_DX12', 'PBE_RECT', 'PBE_TEXT', 'PBE_SPRITE', 'PBE_LINE', 'PBE_MEDIA'],
    relatedLessonIndex: 19,
    relatedLessonLabel: 'Lezione 19 · Ottimizzazione Estrema e Profiler GPU',
    relatedWorkflowId: 'particles-batch-max',
    relatedWorkflowLabel: '10.000+ entità (BATCH & MAX)',
  },
];

export const MODULE_STUDY_GUIDE: Record<
  string,
  {
    startHereTip: string;
    prerequisiteHint: string;
  }
> = {
  PBE_WINDOW: {
    startHereTip:
      'Inizia sempre da FWindow e FWindowClose. Passa poi alle proprietà di titolo/dimensione e al cursore Win32 (`FWindowSetCursor`, `FWindowResetCursor`), lascia la trasparenza overlay per il Livello 3 e i puntatori MAX per ultimo.',
    prerequisiteHint: 'Nessun prerequisito: è il primo modulo da aprire in ogni progetto.',
  },
  PBE_DX12: {
    startHereTip:
      'Impara prima FDx12Init, FDx12Loop e FDx12Free (Livello 1). Poi la Camera 2D (Livello 2), quindi Luci, Ombre, Riflessi e Bloom (Livello 3) e infine Corsie GPU e Profiler (Livello 4).',
    prerequisiteHint: 'Richiede una finestra creata con FWindow (PBE_WINDOW).',
  },
  PBE_RECT: {
    startHereTip:
      'Parti da FRect, colore, posizione e dimensione. Quando padroneggi quelli, aggiungi FRectSpace, animazioni native (*Moving) e collider, poi estrusione 2.5D e infine le corsie Batch/MAX.',
    prerequisiteHint: 'Richiede FDx12Init attivo prima di disegnare.',
  },
  PBE_TEXT: {
    startHereTip:
      'Comincia con FText, FTextContent e i contatori (FTextCounter). Passa a FTextSpace (HUD vs WORLD) e animazioni, poi FTextMaterial/FTextExtrude per luci e 2.5D, e infine Batch/MAX.',
    prerequisiteHint: 'Per illuminare un testo servono sia FDx12SetLighting sia FTextMaterial(id, PBE_MATERIAL_LIT).',
  },
  PBE_SPRITE: {
    startHereTip:
      'Inizia caricando e posizionando PNG con FSprite e ritagliando spritesheet. Aggiungi poi spazio WORLD/HUD, animazioni e collider, poi Normal Map ed estrusione 2.5D, infine Batch/MAX.',
    prerequisiteHint: 'Richiede FDx12Init e un file immagine valido (.png / .jpg / .bmp).',
  },
  PBE_LINE: {
    startHereTip:
      'Crea linee base con FLine, spessore, colore e stile. Poi passa a spazio/animazioni/collider, quindi estrusione 2.5D e integrazione luci/ombre/riflessi DX12, e infine Batch/MAX.',
    prerequisiteHint: 'Richiede FDx12Init; le funzioni FDx12Line* richiedono il sistema luci/ombre/riflessi acceso.',
  },
  PBE_MEDIA: {
    startHereTip:
      'Impara prima GIF/APNG/WebP (`FMediaGifLoad`, `FMediaAnimLoad`) e Video Media Foundation (`FMediaVideoLoad`, `FMediaVideoSprite`, `FMediaVideoPlay`). Poi aggiungi animazioni, collider, materiali 2.5D e corsie Batch/MAX.',
    prerequisiteHint: 'Richiede FDx12Init e un asset GIF, APNG/WebP o MP4/WMV su disco.',
  },
  PBE_PARTICLE: {
    startHereTip:
      'Crea un emettitore con `FParticleEmitterCreate`, configura cono/velocità/colore/dimensione (`FParticleEmitterConfig`, `Color`, `Size`, `Gravity`), scegli `PBE_BLEND_ADDITIVE` e lancia `FParticleEmitterStart` o `FParticleEmitterBurst`.',
    prerequisiteHint: 'Richiede FDx12Init attivo; si integra automaticamente con Camera 2D, Z-order, TimeScale e Bloom.',
  },
  PBE_AUDIO: {
    startHereTip:
      'Segui la sequenza: `FAudioInit` → `FAudioLoadWav`/`Mp3` o `FAudioStreamOpen` (per musica da disco) → `FAudioBusVolume` (4 bus: Master/Music/SFX/UI) → `FAudioPlayOneShotEx` / `FAudioSetSpatial` / `FAudioFadeTo` → `FAudioShutdown`.',
    prerequisiteHint: 'Indipendente da DX12: supporta anche recovery automatico (`FAudioIsLost` / `FAudioRecover`).',
  },
  PBE_EVENT: {
    startHereTip:
      'Inizia con `FNewKeyEvent`, `FNewMouseEvent` e `FEventMousePos`, poi widget mouse (`FNewRectMouse*`), testo Unicode (`FNewCharEvent`), Drag&Drop (`FNewDropFileEvent`), Gamepad XInput (`FNewGamepadButtonEvent`), Raw Mouse FPS e `FNewWindowCloseEvent`.',
    prerequisiteHint: 'Richiede una finestra (win) valida; registra gli eventi PRIMA di chiamare FDx12Loop.',
  },
  PBE_WORLD: {
    startHereTip:
      'Inizia con `FWorldIntersects`, `FWorldQueryCircle` e `FWorldRaycast` per collisioni e raggi cross-tipo. Poi usa `FWorldAttach` per gerarchie parent-child, `FWorldOrbitDeg` per orbite in gradi e `FWorldChain*` per catene.',
    prerequisiteHint: 'Collega entità già create in PBE_RECT, PBE_TEXT, PBE_SPRITE, PBE_LINE o PBE_MEDIA.',
  },
  PBE_PACK: {
    startHereTip:
      'È un modulo da Livello 4 (Esperto): parti dai generatori NORMAL·BATCH (`FPack*`) e dal wrapper sicuro RAII `FPackAlignedBuffer`, poi passa agli allocatori `New*` e ai generatori SIMD `Pack*` su buffer C.',
    prerequisiteHint: 'Serve solo quando usi funzioni Batch (`F*Batch` o `*BatchRangeXYFast`) o buffer allineati.',
  },
  PBE_COMMON: {
    startHereTip:
      'Include gli orchestratori globali di scena/memoria (`FSceneClear`, `FEngineMemoryTrim`, `FEngineMemoryReport`, `FSceneBeginTag`/`FreeTag`) e gli helper `Pack*` per le corsie Batch/MAX.',
    prerequisiteHint: 'Sempre disponibile come namespace condiviso di costanti e utility globali.',
  },
};

const MODULE_ORDER_RANK: Record<string, number> = {
  PBE_WINDOW: 1,
  PBE_DX12: 2,
  PBE_RECT: 3,
  PBE_TEXT: 4,
  PBE_SPRITE: 5,
  PBE_LINE: 6,
  PBE_MEDIA: 7,
  PBE_PARTICLE: 8,
  PBE_AUDIO: 9,
  PBE_EVENT: 10,
  PBE_WORLD: 11,
  PBE_PACK: 12,
  PBE_COMMON: 13,
};

/**
 * Classifies ANY PyBitEngine function into its exact canonical Stage (1..16)
 * and Difficulty Level (1..4). Pure & total: every function maps to exactly 1 stage.
 */
export function classifyFunctionToStage(fn: PbeFunction): {
  stageId: RoadmapStageId;
  level: DifficultyLevel;
} {
  // 1) LEVEL 4 · ESPERTO (BATCH, MAX, PBE_PACK, PBE_COMMON, GPU Fast Lanes & Profiler)
  if (fn.module === 'PBE_COMMON') {
    return { stageId: 'stage-15-pack-common', level: 4 };
  }
  if (fn.module === 'PBE_PACK') {
    if (fn.lane === 'normal-batch') {
      return { stageId: 'stage-13-normal-batch', level: 4 };
    }
    return { stageId: 'stage-15-pack-common', level: 4 };
  }
  if (fn.lane === 'normal-batch') {
    return { stageId: 'stage-13-normal-batch', level: 4 };
  }
  if (fn.lane === 'max-batch') {
    return { stageId: 'stage-16-max-batch-profiler', level: 4 };
  }
  if (fn.lane === 'max' || fn.tier === 'MAX') {
    return { stageId: 'stage-14-max-direct', level: 4 };
  }

  // From here on, fn is NORMAL (non-batch)

  // Explicit Level 3 override for YSort (even though grouped under Corsie GPU e Griglia)
  if (fn.module === 'PBE_DX12' && /YSort/i.test(fn.name)) {
    return { stageId: 'stage-09-25d-extrude-ysort', level: 3 };
  }

  // Starter DX12 lifecycle & diagnostics belong in Level 1
  if (
    fn.module === 'PBE_DX12' &&
    (fn.name === 'FDx12Alive' || fn.name === 'FDx12LastError' || fn.name === 'FDx12Screenshot')
  ) {
    return { stageId: 'stage-01-window-dx12', level: 1 };
  }

  // Low-level GPU lane tuning & nanosecond profiler stay in Level 4
  if (
    fn.group === 'Corsie GPU e Griglia' ||
    fn.group === 'Corsie Dati Ad Alte Prestazioni' ||
    fn.group === 'Profiler e Diagnostica' ||
    fn.name === 'FDx12SetProfiling' ||
    fn.name === 'FDx12SetMaxFrameLatency'
  ) {
    return { stageId: 'stage-16-max-batch-profiler', level: 4 };
  }

  // 2) LEVEL 3 · AVANZATO (2.5D, Luci, Ombre, Riflessi, Post-Processing, Orbite/Catene, Overlay)
  if (fn.module === 'PBE_WINDOW') {
    if (fn.group === 'Trasparenza e Ritagli' || /Transparent/i.test(fn.name)) {
      return { stageId: 'stage-12-world-overlay', level: 3 };
    }
    return { stageId: 'stage-01-window-dx12', level: 1 };
  }

  if (fn.module === 'PBE_WORLD') {
    if (
      fn.group === 'Intersezioni Universali' ||
      fn.group === 'Query Spaziali & Raycast' ||
      /Intersects|Query|Raycast/i.test(fn.name)
    ) {
      return { stageId: 'stage-07-collisions-hittest', level: 2 };
    }
    return { stageId: 'stage-12-world-overlay', level: 3 };
  }

  if (fn.module === 'PBE_PARTICLE') {
    if (/Memory|Limit|Reserve|Tag|ClearAll/i.test(fn.name)) {
      return { stageId: 'stage-16-max-batch-profiler', level: 4 };
    }
    return { stageId: 'stage-09-25d-extrude-ysort', level: 3 };
  }

  if (fn.module === 'PBE_DX12') {
    if (fn.group === 'Ciclo Vita e Frame' || fn.group === 'Recovery GPU') {
      if (fn.dimension === '2.5d' || /YSort/i.test(fn.name)) {
        return { stageId: 'stage-09-25d-extrude-ysort', level: 3 };
      }
      return { stageId: 'stage-01-window-dx12', level: 1 };
    }
    if (fn.group === 'Camera 2D e Parallasse' || fn.group === 'Clip Rect (Scissor)' || fn.group === 'Tempo & Slow-Motion') {
      if (fn.dimension === '2.5d' || /Parallax/i.test(fn.name)) {
        return { stageId: 'stage-09-25d-extrude-ysort', level: 3 };
      }
      return { stageId: 'stage-08-camera-hud-space', level: 2 };
    }
    if (fn.group === 'Illuminazione 2D' || fn.group === 'Ombre 2D e Blocker' || fn.group === 'Spazio Colore HDR' || /LightsClear|ShadowsClear/i.test(fn.name)) {
      return { stageId: 'stage-10-lighting-shadows', level: 3 };
    }
    if (fn.group === 'Riflessi Planari' || fn.group === 'Post-Processing GPU' || /ReflectionsClear/i.test(fn.name)) {
      return { stageId: 'stage-11-reflections-bloom', level: 3 };
    }
    return { stageId: 'stage-09-25d-extrude-ysort', level: 3 };
  }

  if (fn.module === 'PBE_LINE' && fn.group === 'Integrazione DX12 (Luci, Ombre, Riflessi)') {
    if (/Reflection/i.test(fn.name)) {
      return { stageId: 'stage-11-reflections-bloom', level: 3 };
    }
    return { stageId: 'stage-10-lighting-shadows', level: 3 };
  }

  // Visual entity modules (PBE_RECT, PBE_TEXT, PBE_SPRITE, PBE_LINE, PBE_MEDIA)
  if (fn.module === 'PBE_AUDIO') {
    return { stageId: 'stage-04-media-audio-basics', level: 2 };
  }

  if (fn.module === 'PBE_EVENT') {
    return { stageId: 'stage-05-events-input', level: 2 };
  }

  // Basic 2D Z-order layering (behind/in front of HUD & background) belongs to Level 1/2
  if (/^(FRectZ|FTextZ)$/.test(fn.name)) {
    return { stageId: 'stage-02-rect-text-basics', level: 1 };
  }
  if (/^(FSpriteZ|FLineZ|FTilemapZ)$/.test(fn.name)) {
    return { stageId: 'stage-03-sprite-line-basics', level: 1 };
  }
  if (fn.name === 'FMediaGifZ') {
    return { stageId: 'stage-04-media-audio-basics', level: 2 };
  }

  // 2.5D features on visual entities -> Level 3 Stage 09
  if (
    fn.dimension === '2.5d' ||
    /Extrude|Material|NormalMap|YSort|Shadow|Reflection|Light/i.test(fn.name)
  ) {
    return { stageId: 'stage-09-25d-extrude-ysort', level: 3 };
  }

  // Level 2 · Animations, Collisions, and Space (WORLD/HUD)
  if (fn.group === 'Animazioni Native' || fn.group === 'Easing & Callback Animazioni') {
    return { stageId: 'stage-06-native-animations', level: 2 };
  }
  if (fn.group === 'Collisioni e Hit-Test' || fn.group === 'Maschere Collisione (Layer/Mask)') {
    return { stageId: 'stage-07-collisions-hittest', level: 2 };
  }
  if (/Space$|Layer$|Clip$/i.test(fn.name)) {
    return { stageId: 'stage-08-camera-hud-space', level: 2 };
  }

  // Level 1 · Visual entity basics
  if (fn.module === 'PBE_RECT' || fn.module === 'PBE_TEXT') {
    return { stageId: 'stage-02-rect-text-basics', level: 1 };
  }
  if (fn.module === 'PBE_SPRITE' || fn.module === 'PBE_LINE') {
    return { stageId: 'stage-03-sprite-line-basics', level: 1 };
  }
  if (fn.module === 'PBE_MEDIA') {
    return { stageId: 'stage-04-media-audio-basics', level: 2 };
  }

  // Exhaustive fallback
  return { stageId: 'stage-02-rect-text-basics', level: 1 };
}

/**
 * Returns a deterministic intra-stage / intra-level priority weight so that
 * core creation & starter functions ALWAYS appear at the top (e.g. FWindow before FNewWinFlags,
 * FDx12Init before FDx12Alive, FRect before FRectCornerRadius, FPack* before Pack*).
 */
export function getFunctionLearningRank(fn: PbeFunction): number {
  const exactStarterPriority: Record<string, number> = {
    FWindow: 1,
    FWindowClose: 2,
    FNewWinTitle: 3,
    FNewWinSize: 4,
    FNewWinPos: 5,
    FWindowSetCursor: 6,
    FWindowResetCursor: 7,
    FWindowGetCursor: 8,
    FDx12Init: 1,
    FDx12Loop: 2,
    FDx12Free: 3,
    FDx12Color: 4,
    FDx12Alive: 5,
    FRect: 1,
    FRectMove: 2,
    FRectSize: 3,
    FRectColor: 4,
    FRectShow: 5,
    FRectHide: 6,
    FRectRemove: 7,
    FText: 1,
    FTextContent: 2,
    FTextMove: 3,
    FTextColor: 4,
    FTextSize: 5,
    FTextCounter: 6,
    FTextCounterAdd: 7,
    FTextShow: 8,
    FTextHide: 9,
    FTextRemove: 10,
    FSprite: 1,
    FSpriteMove: 2,
    FSpriteSize: 3,
    FSpriteColor: 4,
    FSpriteCrop: 5,
    FSpriteShow: 6,
    FSpriteHide: 7,
    FSpriteRemove: 8,
    FLine: 1,
    FLineSetPoints: 2,
    FLineColor: 3,
    FLineWidth: 4,
    FLineShow: 5,
    FLineHide: 6,
    FLineRemove: 7,
    FMediaGifLoad: 1,
    FMediaGifResume: 2,
    FMediaGifPause: 3,
    FMediaGifSetSpeed: 4,
    FMediaGifSetFrame: 5,
    FMediaGifUnload: 6,
    FAudioInit: 1,
    FAudioLoadMp3: 2,
    FAudioLoadWav: 3,
    FAudioStart: 4,
    FAudioPlayOneShot: 5,
    FAudioSetVolume: 6,
    FAudioSetPan: 7,
    FAudioPause: 8,
    FAudioResume: 9,
    FAudioStop: 10,
    FAudioShutdown: 11,
    FNewKeyEvent: 1,
    FNewMouseEvent: 2,
    FNewMouseMoveEvent: 3,
    FEventMousePos: 4,
    FNewWidgetMouseEvent: 5,
    FNewRectMouseEvent: 6,
    FNewRectMouseEnterEvent: 7,
    FNewRectMouseLeaveEvent: 8,
    FEventWidgetHitTest: 9,
    FEventWidgetIsHovered: 10,
    FNewRectWindowEvent: 11,
    FDx12CameraMove: 1,
    FDx12CameraLookAt: 2,
    FDx12CameraZoom: 3,
    FDx12CameraFollow: 4,
    FDx12ScreenToWorld: 5,
    FDx12WorldToScreen: 6,
    FDx12SetLighting: 1,
    FDx12PointLight: 2,
    FDx12SpotLight: 3,
    FDx12SetShadows: 4,
    FDx12ShadowBlockerAttach: 5,
    FDx12SetPlanarReflection: 1,
    FDx12PlanarReflectionRect: 2,
    FDx12PlanarReflectionPanel: 3,
    FDx12SetBloom: 4,
    FDx12SetToneMapping: 5,
    FDx12SetYSort: 1,
    FWorldIntersects: 1,
    FWorldOrbit: 2,
    FWorldChainCreate: 3,
    FWorldChainAppend: 4,
  };

  if (exactStarterPriority[fn.name] !== undefined) {
    return exactStarterPriority[fn.name];
  }

  // Lane ordering within Level 4 (easiest batch -> direct MAX -> allocators -> SIMD -> raw MAX batch)
  if (fn.lane === 'normal-batch') return 100;
  if (fn.wrapperKind === 'max-allocator') return 200;
  if (fn.lane === 'max') return 250;
  if (fn.lane === 'max-batch') return 300;

  // Group ordering for NORMAL functions
  const groupRank: Record<string, number> = {
    'Creazione e Chiusura': 15,
    'Ciclo Vita e Frame': 15,
    'Inizializzazione Backend': 15,
    'Asset GIF e Playback': 18,
    'Creazione e Ciclo di Vita': 20,
    'Caricamento Tracce': 22,
    'Contenuto e Contatori': 25,
    'Riproduzione e Stato': 25,
    'Proprietà Finestra': 28,
    'Cursore del Mouse': 32,
    'Trasformazioni e Geometria': 30,
    'Aspetto, Stile e Colore': 35,
    'Mixaggio e Stereo': 35,
    'Texture, Normal Map e UV': 40,
    'Tastiera': 20,
    'Mouse su Finestra': 30,
    'Eventi Mouse su Widget': 40,
    'Finestra e Bordi Rect': 50,
    'Gestione e Diagnostica': 60,
    'Camera 2D e Parallasse': 30,
    'Visibilità, Spazio, Materiali e 2.5D': 45,
    'Animazioni Native': 50,
    'Collisioni e Hit-Test': 55,
    'Intersezioni Universali': 55,
    'Illuminazione 2D': 30,
    'Ombre 2D e Blocker': 45,
    'Riflessi Planari': 30,
    'Post-Processing GPU': 45,
    'Integrazione DX12 (Luci, Ombre, Riflessi)': 60,
    'Orbite Cross-Tipo': 30,
    'Catene e Scie': 40,
    'Trasparenza e Ritagli': 50,
    'Corsie GPU e Griglia': 70,
    'Corsie Dati Ad Alte Prestazioni': 75,
    'Profiler e Diagnostica': 80,
  };

  return groupRank[fn.group] ?? 65;
}

function sortFunctionsForLearning(a: PbeFunction, b: PbeFunction): number {
  const modDiff = (MODULE_ORDER_RANK[a.module] ?? 99) - (MODULE_ORDER_RANK[b.module] ?? 99);
  if (modDiff !== 0) return modDiff;
  const rankDiff = getFunctionLearningRank(a) - getFunctionLearningRank(b);
  if (rankDiff !== 0) return rankDiff;
  return a.name.localeCompare(b.name);
}

export interface PopulatedRoadmapStage extends RoadmapStageDefinition {
  functions: PbeFunction[];
}

/**
 * Distributes 100% of catalog functions into the 16 ordered Easy -> Hard stages.
 * Guarantees zero missing functions and zero duplicates across all stages.
 */
export function buildFullRoadmap(allFunctions: PbeFunction[]): PopulatedRoadmapStage[] {
  const buckets = new Map<RoadmapStageId, PbeFunction[]>();
  for (const stage of ROADMAP_STAGES) {
    buckets.set(stage.id, []);
  }

  for (const fn of allFunctions) {
    const { stageId } = classifyFunctionToStage(fn);
    buckets.get(stageId)!.push(fn);
  }

  return ROADMAP_STAGES.map((stage) => {
    const fns = buckets.get(stage.id) ?? [];
    fns.sort(sortFunctionsForLearning);
    return {
      ...stage,
      functions: fns,
    };
  });
}

export interface ModuleLevelBucket {
  level: DifficultyLevel;
  meta: DifficultyMeta;
  functions: PbeFunction[];
}

export interface ModuleRoadmap {
  module: PbeModule;
  startHereTip: string;
  prerequisiteHint: string;
  totalFunctions: number;
  levels: ModuleLevelBucket[];
}

/**
 * Builds a complete Easy -> Hard roadmap for a single module, covering 100% of its functions
 * sorted from beginner creation/basics up to 2.5D and MAX/BATCH lanes.
 */
export function buildModuleRoadmap(
  moduleInfo: PbeModule,
  allFunctions: PbeFunction[]
): ModuleRoadmap {
  const modFns = allFunctions.filter((f) => f.module === moduleInfo.id);
  const byLevel = new Map<DifficultyLevel, PbeFunction[]>([
    [1, []],
    [2, []],
    [3, []],
    [4, []],
  ]);

  for (const fn of modFns) {
    const { level } = classifyFunctionToStage(fn);
    byLevel.get(level)!.push(fn);
  }

  const levels: ModuleLevelBucket[] = [];
  for (const lvl of ORDERED_DIFFICULTY_LEVELS) {
    const list = byLevel.get(lvl) ?? [];
    if (list.length === 0) continue;
    list.sort((a, b) => {
      const rankDiff = getFunctionLearningRank(a) - getFunctionLearningRank(b);
      if (rankDiff !== 0) return rankDiff;
      return a.name.localeCompare(b.name);
    });
    levels.push({
      level: lvl,
      meta: DIFFICULTY_META[lvl],
      functions: list,
    });
  }

  const guide = MODULE_STUDY_GUIDE[moduleInfo.id] ?? {
    startHereTip: 'Segui i livelli dall’alto verso il basso: inizia dalle funzioni NORMAL base prima di passare a 2.5D e MAX.',
    prerequisiteHint: 'Verifica i prerequisiti nella scheda di ogni funzione.',
  };

  return {
    module: moduleInfo,
    startHereTip: guide.startHereTip,
    prerequisiteHint: guide.prerequisiteHint,
    totalFunctions: modFns.length,
    levels,
  };
}

const STAGE_ORDER_MAP = new Map<RoadmapStageId, number>(
  ROADMAP_STAGES.map((s) => [s.id, s.order])
);

const STAGE_BY_ID = new Map<RoadmapStageId, RoadmapStageDefinition>(
  ROADMAP_STAGES.map((s) => [s.id, s])
);

/**
 * Returns the 1-based stage order (1..16) for a given RoadmapStageId.
 */
export function getStageOrderById(stageId: RoadmapStageId): number {
  return STAGE_ORDER_MAP.get(stageId) ?? 1;
}

/**
 * Returns the full RoadmapStageDefinition for a given RoadmapStageId.
 */
export function getStageById(stageId: RoadmapStageId): RoadmapStageDefinition | undefined {
  return STAGE_BY_ID.get(stageId);
}

/**
 * Looks up a function by exact name and returns its DifficultyLevel (1..4) and stage order (1..16).
 */
export function getFunctionDifficultyByName(
  fnName: string,
  functionLookup: Map<string, PbeFunction>
): { level: DifficultyLevel; stageOrder: number; stageId: RoadmapStageId } | null {
  const fn = functionLookup.get(fnName);
  if (!fn) return null;
  const { stageId, level } = classifyFunctionToStage(fn);
  return {
    level,
    stageOrder: getStageOrderById(stageId),
    stageId,
  };
}

/**
 * Computes the highest DifficultyLevel and highest Stage Order among all APIs used
 * in a workflow, enabling strict zero-spoiler checks across Roadmap & FunctionDetailView.
 */
export function getWorkflowDifficulty(
  workflow: { steps: Array<{ apis: string[] }> },
  functionLookup: Map<string, PbeFunction>
): { maxLevel: DifficultyLevel; maxStageOrder: number } {
  let maxLevel: DifficultyLevel = 1;
  let maxStageOrder = 1;
  for (const step of workflow.steps) {
    for (const apiName of step.apis) {
      const info = getFunctionDifficultyByName(apiName, functionLookup);
      if (!info) continue;
      if (info.level > maxLevel) maxLevel = info.level;
      if (info.stageOrder > maxStageOrder) maxStageOrder = info.stageOrder;
    }
  }
  return { maxLevel, maxStageOrder };
}

