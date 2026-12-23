import { DIMENSION_META, LANE_META, PbeFunction, PbeLane } from '../types/catalog';
import { classifyFunctionToStage, DifficultyLevel } from '../data/roadmapData';
import { getReturnConvention } from './returnConvention';

export interface LearningFlashcard {
  id: string;
  curated: boolean;
  module: string;
  lane: PbeLane;
  level: DifficultyLevel;
  categoryLabel: string;
  prompt: string;
  apiName: string;
  signature: string;
  returnBadge: string;
  returnCheck: string;
  answerSummary: string;
  miniCode: string;
  watchOut: string;
}

export interface ApiComparisonOption {
  api: string;
  badge: string;
  bestFor: string;
  howItWorks: string;
  speedNote: string;
  example: string;
  lane?: PbeLane;
  returnBadge?: string;
}

export interface ApiDecisionComparison {
  id: string;
  curated: boolean;
  module: string;
  title: string;
  subtitle: string;
  category: 'grafica' | 'loop-eventi' | 'collisioni' | 'dx12-25d' | 'convenzioni' | 'famiglie-catalogo';
  ruleOfThumb: string;
  relatedApis: string[];
  options: ApiComparisonOption[];
}

export const CURATED_FLASHCARDS: LearningFlashcard[] = [
  {
    id: 'fc-sprite-vs-spritetex',
    curated: true,
    module: 'PBE_SPRITE',
    lane: 'normal',
    level: 1,
    categoryLabel: 'Sprite & Texture',
    prompt: 'Vuoi disegnare 80 monete uguali sullo schermo caricando il PNG una sola volta in VRAM. Quali due funzioni abbini?',
    apiName: 'FSpriteTex',
    signature: 'FSpriteLoad(path) -> int  +  FSpriteTex(id, x, y, tex_id, w=..., h=...)',
    returnBadge: 'PBE (0 = OK, <0 = PBE_ERR)',
    returnCheck: 'if tex >= 0 and FSpriteTex(i, x, y, tex) == 0:',
    answerSummary:
      'Carichi l’immagine una volta sola con `FSpriteLoad("coin.png")` (che restituisce un `tex_id` intero) e poi crei tutti gli sprite condivisi con `FSpriteTex(id, x, y, tex_id)`. NON passare `tex_id` a `FSprite(...)`, che accetta solo un percorso file!',
    miniCode: 'tex = FSpriteLoad("coin.png")\nfor i in range(80):\n    FSpriteTex(100 + i, i * 32.0, 200.0, tex, 28.0, 28.0)',
    watchOut: 'Errore tipico: passare `tex` (intero) a `FSprite(...)` invece di `FSpriteTex(...)`.',
  },
  {
    id: 'fc-cursor-none-check',
    curated: true,
    module: 'PBE_WINDOW',
    lane: 'normal',
    level: 1,
    categoryLabel: 'Finestra & Cursore',
    prompt: 'Chiami `cur = FWindowGetCursor(win)` per verificare se ha avuto successo. Perché `if not cur:` è un bug silenzioso?',
    apiName: 'FWindowGetCursor',
    signature: 'FWindowGetCursor(window: HWND) -> int | None',
    returnBadge: 'int | None (0 = FRECCIA!)',
    returnCheck: 'if cur is None:  # solo None è errore',
    answerSummary:
      'Perché `PBE_CURSOR_ARROW` vale `0`! In Python `bool(0)` è `False`, quindi `if not cur:` scambia la freccia standard del mouse per un errore. Controlla sempre `if cur is None:`.',
    miniCode: 'cur = FWindowGetCursor(win)\nif cur is not None and cur == PBE_CURSOR_HAND:\n    FWindowResetCursor(win)',
    watchOut: 'Anche `PBE_CURSOR_NONE` vale `-1` (nascosto), che è un valore valido e non un errore!',
  },
  {
    id: 'fc-dx12-return-1',
    curated: true,
    module: 'PBE_DX12',
    lane: 'normal',
    level: 1,
    categoryLabel: 'Convenzioni di Ritorno',
    prompt: 'Qual è la differenza tra il valore di successo di `FRect(...)` e quello di `FDx12SetVSync(dx, 1)`?',
    apiName: 'FDx12SetVSync',
    signature: 'FDx12SetVSync(dx: DX12, enabled: int = PBE_VSYNC_ON) -> int',
    returnBadge: 'DX12 (1 = OK, 0 = errore)',
    returnCheck: 'if ok == 1:  # successo DX12!',
    answerSummary:
      'I moduli scena (`PBE_RECT`, `PBE_TEXT`, `PBE_SPRITE`, `PBE_LINE`, `PBE_AUDIO`, `PBE_EVENT`) restituiscono `0` (`PBE_OK`) su successo e `< 0` su errore. Invece `PBE_DX12` usa la convenzione Win32/BOOL: **`1` = successo**, **`0` = errore**!',
    miniCode: 'rc = FRect(1, 50, 50, 100, 60, 0.2, 0.7, 1.0)\nassert rc == 0            # PBE_OK\nok = FDx12SetVSync(dx, 1)\nassert ok == 1            # successo DX12',
    watchOut: 'Non scrivere mai `if FDx12SetLighting(...) == 0:` pensando che `0` sia OK: su DX12 `0` significa fallito!',
  },
  {
    id: 'fc-line-kwonly',
    curated: true,
    module: 'PBE_LINE',
    lane: 'normal',
    level: 1,
    categoryLabel: 'Linee & Curve',
    prompt: 'Vuoi disegnare un poligono chiuso con `FLine`: perché `FLine(1, pts, 4.0, color, 0, True)` lancia `TypeError`?',
    apiName: 'FLine',
    signature: 'FLine(id, points, width=4.0, color=..., z=0, *, cap=..., join=..., closed=False) -> int',
    returnBadge: 'PBE (0 = OK, <0 = PBE_ERR)',
    returnCheck: 'if rc == 0:  # PBE_OK',
    answerSummary:
      'In `FLine`, dopo `z` c’è il separatore `*` (keyword-only): `cap`, `join`, `miter_limit`, `tolerance` e `closed` vanno passati obbligatoriamente per nome (es. `closed=True`, `cap=PBE_LINE_CAP_ROUND`).',
    miniCode: 'FLine(1, [(100, 100), (240, 100), (170, 220)], 4.0, (0.2, 0.9, 0.7, 1.0), closed=True)',
    watchOut: 'Lo stesso stile si può modificare dopo la creazione con `FLineStyle(...)`.',
  },
  {
    id: 'fc-space-world-hud',
    curated: true,
    module: 'PBE_TEXT',
    lane: 'normal',
    level: 2,
    categoryLabel: 'Camera & HUD',
    prompt: 'Il punteggio in alto a sinistra sparisce appena la Camera 2D segue il giocatore. Quale funzione hai dimenticato?',
    apiName: 'FTextSpace',
    signature: 'FTextSpace(id: int, value: int) -> int',
    returnBadge: 'PBE (0 = OK, <0 = PBE_ERR)',
    returnCheck: 'if rc == 0:  # PBE_OK',
    answerSummary:
      'Di default ogni testo/rettangolo nasce in `PBE_SPACE_WORLD` (si muove col mondo). Chiamando `FTextSpace(SCORE_ID, PBE_SPACE_HUD)` (o `FRectSpace(BAR_ID, PBE_SPACE_HUD)`) lo inchiodi allo schermo!',
    miniCode: 'FText(1, 20.0, 20.0, "Score: 0", "Segoe UI", 24.0, 1.0, 1.0, 1.0)\nFTextSpace(1, PBE_SPACE_HUD)',
    watchOut: 'Ricorda `PBE_SPACE_HUD` anche per i pulsanti di menu quando la camera ha uno zoom o un offset attivo.',
  },
  {
    id: 'fc-hover-cursor-combo',
    curated: true,
    module: 'PBE_EVENT',
    lane: 'normal',
    level: 2,
    categoryLabel: 'Eventi & UI',
    prompt: 'Come trasformi un rettangolo in un pulsante che mostra la manina quando ci passi sopra con il mouse?',
    apiName: 'FNewRectMouseEnterEvent',
    signature: 'FNewRectMouseEnterEvent(rect_id: int, callback) -> int',
    returnBadge: 'ID evento (>0 = OK, 0 = errore)',
    returnCheck: 'if ev_id > 0:  # registrato',
    answerSummary:
      'Abbini `FNewRectMouseEnterEvent(btn_id, lambda x, y: FWindowSetCursor(win, PBE_CURSOR_HAND))` e `FNewRectMouseLeaveEvent(btn_id, lambda: FWindowResetCursor(win))`. Funziona anche con camera zoomata e parallasse Z!',
    miniCode: 'FNewRectMouseEnterEvent(10, lambda x, y: FWindowSetCursor(win, PBE_CURSOR_HAND))\nFNewRectMouseLeaveEvent(10, lambda: FWindowResetCursor(win))',
    watchOut: 'Il motore garantisce `Leave` prima del nuovo `Enter` quando passi tra due pulsanti attaccati.',
  },
  {
    id: 'fc-alttab-keys',
    curated: true,
    module: 'PBE_EVENT',
    lane: 'normal',
    level: 2,
    categoryLabel: 'Input Tastiera',
    prompt: 'Fai Alt+Tab mentre tieni premuto `D` e al ritorno il personaggio continua a correre da solo. Come lo previeni in 1 riga?',
    apiName: 'FNewWindowEvent',
    signature: 'FNewWindowEvent(event, window=None, callback=None)',
    returnBadge: 'ID evento (>0 = OK, 0 = errore)',
    returnCheck: 'if ev_id > 0:  # registrato',
    answerSummary:
      'Quando la finestra perde il focus, Windows non le consegna l’evento `EVENT_RELEASE` dei tasti rilasciati fuori. Registrando `FNewWindowEvent(WINDOW_INACTIVE, win, lambda: keys_held.clear())` azzeri il set istantaneamente.',
    miniCode: 'keys_held = set()\nFNewWindowEvent(WINDOW_INACTIVE, win, lambda: keys_held.clear())',
    watchOut: 'Senza questo accorgimento, qualsiasi gioco con `keys_held` rischia il "tasto incastrato" dopo Alt+Tab.',
  },
  {
    id: 'fc-material-unlit',
    curated: true,
    module: 'PBE_RECT',
    lane: 'normal',
    level: 3,
    categoryLabel: 'Luci 2.5D',
    prompt: 'Hai attivato `FDx12SetLighting` con ambiente scuro (`0.15`), ma vuoi che il proiettile al plasma resti brillante al 100%. Cosa chiami?',
    apiName: 'FRectMaterial',
    signature: 'FRectMaterial(id: int, value: int) -> int',
    returnBadge: 'PBE (0 = OK, <0 = PBE_ERR)',
    returnCheck: 'if rc == 0:  # PBE_OK',
    answerSummary:
      'Imposti `FRectMaterial(BULLET_ID, PBE_MATERIAL_UNLIT)`: il rettangolo ignora l’ombra ambientale e conserva il proprio colore puro (perfetto per laser, neon, torce e UI nel mondo, specialmente con `FDx12SetBloom`).',
    miniCode: 'FRect(90, x, y, 16, 6, 1.0, 0.25, 0.85, 1.0)\nFRectMaterial(90, PBE_MATERIAL_UNLIT)',
    watchOut: 'Gli oggetti HUD (`PBE_SPACE_HUD`) sono già esenti dalle luci del mondo, ma gli oggetti in `PBE_SPACE_WORLD` hanno bisogno di `PBE_MATERIAL_UNLIT`.',
  },
  {
    id: 'fc-teardown-order',
    curated: true,
    module: 'PBE_DX12',
    lane: 'normal',
    level: 1,
    categoryLabel: 'Ciclo di Vita & GPU',
    prompt: 'Qual è l’ordine d’oro dentro `finally:` per chiudere una finestra DirectX 12 senza crash GPU o callback fantasma?',
    apiName: 'FDx12WaitIdle',
    signature: 'FDx12WaitIdle(dx: DX12) -> int',
    returnBadge: 'DX12 (1 = OK, 0 = errore)',
    returnCheck: 'if ok == 1:  # GPU ferma e sincronizzata',
    answerSummary:
      '1) `FRemoveWindowEvents(win)` (ferma i callback), 2) `FAudioShutdown()` (se usi audio), 3) `FDx12WaitIdle(dx)` (aspetta la GPU), 4) `FDx12Free(dx)` (libera la VRAM), 5) `FWindowClose(win)` (chiude l’HWND).',
    miniCode: 'try:\n    FDx12Loop(dx)\nfinally:\n    FRemoveWindowEvents(win)\n    FDx12WaitIdle(dx)\n    FDx12Free(dx)\n    FWindowClose(win)',
    watchOut: 'Chiudere `FWindowClose(win)` PRIMA di `FDx12Free(dx)` distrugge l’HWND mentre la SwapChain DX12 ci sta ancora scrivendo!',
  },
  {
    id: 'fc-world-intersects',
    curated: true,
    module: 'PBE_WORLD',
    lane: 'normal',
    level: 2,
    categoryLabel: 'Collisioni Cross-Modulo',
    prompt: 'Devi verificare se il Rettangolo `#1` (giocatore) tocca lo Sprite `#5` (chiave ruotata) in un colpo solo. Quale funzione usi?',
    apiName: 'FWorldIntersects',
    signature: 'FWorldIntersects(kind_a: int, id_a: int, kind_b: int, id_b: int, threshold: int = 128) -> bool',
    returnBadge: 'Booleano Python',
    returnCheck: 'if hit:  # True / False',
    answerSummary:
      '`FWorldIntersects` confronta qualsiasi coppia tra Rettangoli, Sprite, Testi e Linee usando OBB/SAT (e maschera alfa `threshold` per sprite/testi).',
    miniCode: 'if FWorldIntersects(PBE_WORLD_RECT, 1, PBE_WORLD_SPRITE, 5):\n    print("Chiave raccolta!")',
    watchOut: 'I tipi validi sono `PBE_WORLD_RECT`, `PBE_WORLD_TEXT`, `PBE_WORLD_SPRITE` e `PBE_WORLD_LINE`.',
  },
  {
    id: 'fc-audio-oneshot',
    curated: true,
    module: 'PBE_AUDIO',
    lane: 'normal',
    level: 2,
    categoryLabel: 'Audio XAudio2',
    prompt: 'Il giocatore raccoglie 5 monete in mezzo secondo. Perché usare `FAudioPlayOneShot` invece di `FAudioStart`?',
    apiName: 'FAudioPlayOneShot',
    signature: 'FAudioPlayOneShot(track_id: int, volume: float = 1.0, pan: float = 0.0) -> int',
    returnBadge: 'PBE (0 = OK, <0 = PBE_ERR)',
    returnCheck: 'if rc == 0:  # PBE_OK',
    answerSummary:
      '`FAudioStart` è pensato per la musica o una singola voce controllabile; `FAudioPlayOneShot` apre voci parallele indipendenti così le 5 monete si sovrappongono in modo naturale senza tagliarsi a vicenda.',
    miniCode: 'sfx_coin = FAudioLoadWav("coin.wav")\nFAudioPlayOneShot(sfx_coin, volume=0.85, pan=0.2)',
    watchOut: 'Chiama sempre `FAudioInit()` una volta all’avvio prima di caricare WAV/MP3.',
  },
  {
    id: 'fc-reserve-memory',
    curated: true,
    module: 'PBE_RECT',
    lane: 'normal',
    level: 4,
    categoryLabel: 'Memoria & Performance',
    prompt: 'Vuoi creare 10.000 proiettili durante la partita senza piccoli scatti dovuti alla crescita dinamica dei buffer RAM. Cosa chiami all’avvio?',
    apiName: 'FRectReserve',
    signature: 'FRectReserve(slots: int = 0, colliders: int = 0, palette_colors: int = 0)',
    returnBadge: 'PBE (0 = OK, <0 = PBE_ERR)',
    returnCheck: 'if rc == 0:  # capacità prenotata',
    answerSummary:
      '`FRectReserve(slots=10000)` (e le sorelle `FDx12Reserve`, `FSpriteReserve`, `FEventReserve`) pre-alloca subito la memoria nativa prima del game loop, eliminando gli spike di riallocazione.',
    miniCode: 'FRectReserve(slots=10000, colliders=256)\nstats = FRectMemoryStats()',
    watchOut: 'Puoi ispezionare l’uso reale in ogni momento con `FRectMemoryStats()` o `FDx12MemoryInfo(dx)`.',
  },
];

function buildCatalogFlashcard(fn: PbeFunction): LearningFlashcard {
  const stage = classifyFunctionToStage(fn);
  const conv = getReturnConvention(fn);
  const laneMeta = LANE_META[fn.lane];
  const reqParams = fn.params.filter((p) => p.required);
  const optParams = fn.params.filter((p) => !p.required);

  const paramPrompt =
    reqParams.length === 0
      ? 'non richiede parametri obbligatori'
      : `richiede ${reqParams.length} ${reqParams.length === 1 ? 'parametro obbligatorio' : 'parametri obbligatori'} (${reqParams
          .slice(0, 3)
          .map((p) => `\`${p.name}\``)
          .join(', ')}${reqParams.length > 3 ? ', ...' : ''})`;

  const isMax = fn.lane === 'max' || fn.lane === 'max-batch';
  const lanePromptHint = isMax
    ? `corsia ${laneMeta.shortLabel} (ABI C diretta, solo posizionali)`
    : `corsia ${laneMeta.shortLabel}`;

  return {
    id: `fc-api-${fn.id}`,
    curated: false,
    module: fn.module,
    lane: fn.lane,
    level: stage.level,
    categoryLabel: `${fn.module} · ${laneMeta.shortLabel} · ${fn.group}`,
    prompt: `A cosa serve \`${fn.name}\` (${lanePromptHint}) e come si verifica il suo valore di ritorno?`,
    apiName: fn.name,
    signature: fn.signature,
    returnBadge: conv.label,
    returnCheck: conv.checkSnippet,
    answerSummary: `${fn.description} Questa funzione ${paramPrompt}${
      optParams.length > 0 ? ` e offre ${optParams.length} parametri opzionali con default` : ''
    }.${isMax ? ' Essendo una funzione MAX, chiama direttamente la DLL C senza wrapper Python.' : ''}`,
    miniCode: fn.minimalExample,
    watchOut:
      fn.warnings[0] ||
      fn.limits[0] ||
      (isMax
        ? 'Funzione MAX C: accetta solo argomenti posizionali nell’ordine esatto e tipi ctypes.'
        : `Controlla sempre la convenzione di ritorno: ${conv.label}.`),
  };
}

export interface FlashcardFilter {
  mode: 'essential' | 'all-catalog';
  module: string;
  lane?: 'all' | PbeLane;
  level: 'all' | DifficultyLevel;
  search?: string;
}

/**
 * Builds the active flashcard deck.
 * In 'all-catalog' mode, covers 100% of all 1,420 catalog APIs (NORMAL, NORMAL·BATCH, MAX, MAX·BATCH)
 * plus the 12 essential curated trap cards.
 */
export function buildFlashcardDeck(
  allFunctions: PbeFunction[],
  filter: FlashcardFilter
): LearningFlashcard[] {
  const basePool: LearningFlashcard[] =
    filter.mode === 'essential'
      ? CURATED_FLASHCARDS
      : [...CURATED_FLASHCARDS, ...allFunctions.map(buildCatalogFlashcard)];

  const q = (filter.search ?? '').trim().toLowerCase();
  const laneFilter = filter.lane ?? 'all';

  return basePool.filter((card) => {
    if (filter.module !== 'all' && card.module !== filter.module) return false;
    if (laneFilter !== 'all' && card.lane !== laneFilter) return false;
    if (filter.level !== 'all' && card.level !== filter.level) return false;
    if (q) {
      const hay = `${card.apiName} ${card.module} ${card.lane} ${card.categoryLabel} ${card.prompt} ${card.answerSummary}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface FlashcardStats {
  total: number;
  known: number;
  review: number;
  unseen: number;
  pctKnown: number;
}

export function computeFlashcardStats(
  cards: LearningFlashcard[],
  masteryMap: Record<string, 'known' | 'review'>
): FlashcardStats {
  let known = 0;
  let review = 0;
  for (const c of cards) {
    const status = masteryMap[c.id];
    if (status === 'known') known++;
    else if (status === 'review') review++;
  }
  const total = cards.length;
  const unseen = Math.max(0, total - known - review);
  const pctKnown = total > 0 ? Math.round((known / total) * 100) : 0;
  return { total, known, review, unseen, pctKnown };
}

// ============================================================================
// SIDE-BY-SIDE API DECISION COMPARATOR ("Quale funzione scelgo?")
// 9 Curated Flagship Decisions + 81 Auto-Generated Families (100% of 1,420 APIs)
// + Custom 2-or-3 API Free Comparator across ALL 1,420 APIs
// ============================================================================

export const API_DECISION_COMPARISONS: ApiDecisionComparison[] = [
  {
    id: 'sprite-vs-spritetex-vs-gif',
    curated: true,
    module: 'PBE_SPRITE',
    title: 'Immagini & Animazioni: FSprite vs FSpriteTex vs FMediaGifSprite',
    subtitle: 'La scelta #1 per evitare di duplicare texture in VRAM o sbagliare tipo di argomento.',
    category: 'grafica',
    ruleOfThumb:
      '1 immagine unica -> `FSprite`. Tante copie della stessa immagine -> `FSpriteLoad` + `FSpriteTex`. GIF animata -> `FMediaGifLoad` + `FMediaGifSprite`.',
    relatedApis: ['FSprite', 'FSpriteLoad', 'FSpriteTex', 'FMediaGifLoad', 'FMediaGifSprite'],
    options: [
      {
        api: 'FSprite',
        badge: '1 immagine rapida',
        bestFor: 'Sfondo singolo, logo del titolo, ritratto unico',
        howItWorks: 'Accetta direttamente il percorso file (`"hero.png"`), decodifica e crea lo sprite in 1 riga.',
        speedNote: 'Comodissima, ma non passare mai un `tex_id` intero qui!',
        example: 'FSprite(1, 100, 100, "assets/logo.png", 256, 128)',
      },
      {
        api: 'FSpriteTex',
        badge: 'Tante copie / Spritesheet',
        bestFor: '50 monete, 200 alberi, nemici uguali, tilemap',
        howItWorks: 'Usa un `tex_id` caricato una sola volta con `FSpriteLoad(path)`: la GPU condivide 1 sola texture.',
        speedNote: 'Risparmia fino al 99% di VRAM e azzera i caricamenti da disco.',
        example: 'tex = FSpriteLoad("coin.png")\nFSpriteTex(10, 320, 180, tex, 32, 32)',
      },
      {
        api: 'FMediaGifSprite',
        badge: 'GIF animata nativa',
        bestFor: 'Esplosioni, portali, icone animate `.gif`',
        howItWorks: 'Decodifica i frame della GIF in C (`FMediaGifLoad`) e gestisce timing/velocità (`speed`, `loop_limit`) in automatico.',
        speedNote: 'Zero gestione manuale di timer frame in Python.',
        example: 'gif = FMediaGifLoad("portal.gif")\nFMediaGifSprite(20, gif, 400, 220, speed=1.2)',
      },
    ],
  },
  {
    id: 'loop-auto-vs-manual',
    curated: true,
    module: 'PBE_DX12',
    title: 'Game Loop: FDx12Loop vs while FDx12Alive()',
    subtitle: 'Quando basta il loop automatico e quando serve il ciclo manuale con delta-time (dt).',
    category: 'loop-eventi',
    ruleOfThumb:
      'Menu statici o demo controllate solo da eventi/animazioni native -> `FDx12Loop`. Giochi con fisica, IA, timer o movimento WASD fluido -> `while FDx12Alive()`.',
    relatedApis: ['FDx12Loop', 'FDx12Alive', 'FDx12PollEvents', 'FDx12Draw', 'FDx12SetFps'],
    options: [
      {
        api: 'FDx12Loop',
        badge: 'Automatico (1 riga)',
        bestFor: 'Primi test, menu UI, scene guidate da callback mouse/tastiera',
        howItWorks: 'Gestisce internamente eventi Windows e disegno continuo finché l’utente non chiude la finestra.',
        speedNote: 'Meno codice, ma non esegue logica Python personalizzata ogni frame.',
        example: 'FDx12Loop(dx)',
      },
      {
        api: 'while FDx12Alive()',
        badge: 'Manuale con dt (Giochi veri)',
        bestFor: 'Arcade, platformer, sparatutto, fisica e nemici',
        howItWorks: 'Chiami `FDx12PollEvents(dx)`, aggiorni posizioni con `dt = min(now - last, 0.05)` e poi chiami `FDx12Draw(dx)`.',
        speedNote: 'Controllo totale del frame e velocità identica su monitor 60 Hz e 144 Hz.',
        example: 'while FDx12Alive():\n    if not FDx12PollEvents(dx): break\n    # aggiorna gioco con dt\n    FDx12Draw(dx)',
      },
    ],
  },
  {
    id: 'rect-vs-batch-vs-max',
    curated: true,
    module: 'PBE_RECT',
    title: 'Disegnare Rettangoli: FRect vs FRectBatch vs RectBatchRangeXYFast',
    subtitle: 'Scegli la corsia giusta in base a quanti oggetti muovi ogni secondo.',
    category: 'grafica',
    ruleOfThumb:
      '1–50 oggetti -> `FRect`. 50–3.000 oggetti -> `FRectBatch` (NORMAL·BATCH). 5.000–500.000 particelle -> `RectBatchRangeXYFast` (MAX·BATCH).',
    relatedApis: ['FRect', 'FRectBatch', 'RectBatchRangeXYFast', 'FRectReserve'],
    options: [
      {
        api: 'FRect',
        badge: 'NORMAL (Semplice)',
        bestFor: 'Giocatore, pulsanti HUD, muri e pochi nemici',
        howItWorks: 'Un oggetto alla volta con parametri chiari e default sicuri.',
        speedNote: 'Perfetta per il 95% del codice di gioco.',
        example: 'FRect(1, 120, 200, 48, 48, 0.2, 0.7, 1.0)',
      },
      {
        api: 'FRectBatch',
        badge: 'NORMAL·BATCH (Liste)',
        bestFor: 'Tilemap, griglie, 300 mattoni o pioggia di stelle',
        howItWorks: 'Invia liste Python di `ids`, `xy`, `wh`, `colors` in un unico passaggio verso la DLL C.',
        speedNote: '5×–15× più veloce di un ciclo `for` che chiama `FRect`.',
        example: 'FRectBatch(ids, xy_list, wh_list, color_list)',
      },
      {
        api: 'RectBatchRangeXYFast',
        badge: 'MAX·BATCH (Puntatori C)',
        bestFor: 'Sciami, fluidi, decine di migliaia di particelle a 60 FPS',
        howItWorks: 'Legge direttamente array contigui `ctypes` (`c_float`) senza creare oggetti Python per elemento.',
        speedNote: 'Massima velocità nativa DirectX 12.',
        example: 'RectBatchRangeXYFast(1000, n, x_arr, y_arr, 4.0, 4.0, col_arr, 1)',
      },
    ],
  },
  {
    id: 'mouse-events-vs-polling',
    curated: true,
    module: 'PBE_EVENT',
    title: 'Mouse su Oggetti: FNewRectMouseEvent vs FNewWidgetMouseEvent vs FEventWidgetIsHovered',
    subtitle: 'Callback istantanei specifici, generici per tipo, oppure controllo sincrono nel game loop.',
    category: 'loop-eventi',
    ruleOfThumb:
      'Pulsante rettangolare -> `FNewRectMouseEvent` / `Enter` / `Leave`. Codice riusabile su Rect/Sprite/Text/Line -> `FNewWidgetMouseEvent`. Dentro il loop `while` -> `FEventWidgetIsHovered`.',
    relatedApis: [
      'FNewRectMouseEvent',
      'FNewRectMouseEnterEvent',
      'FNewWidgetMouseEvent',
      'FEventWidgetIsHovered',
      'FEventWidgetHitTest',
    ],
    options: [
      {
        api: 'FNewRectMouseEvent',
        badge: 'Scorciatoia tipizzata',
        bestFor: 'Pulsanti HUD, carte e rettangoli cliccabili (esistono anche `Sprite`/`Text`/`Line`/`MediaGif`)',
        howItWorks: 'Registra il callback direttamente sull’ID del rettangolo senza dover specificare `PBE_WIDGET_RECT`.',
        speedNote: 'Sintassi più corta e leggibile per UI e menu.',
        example: 'FNewRectMouseEvent(BTN_ID, MOUSE_CLICKED, MOUSE_LEFT, on_play)',
      },
      {
        api: 'FNewWidgetMouseEvent',
        badge: 'Universale multi-tipo',
        bestFor: 'Funzioni helper che gestiscono insieme Rect, Sprite, Text, GIF e Line',
        howItWorks: 'Passi la costante `PBE_WIDGET_RECT` / `PBE_WIDGET_SPRITE` / `PBE_WIDGET_TEXT` / `PBE_WIDGET_LINE` + `object_id`.',
        speedNote: 'Perfetto per costruire un tuo mini-framework UI.',
        example: 'FNewWidgetMouseEvent(PBE_WIDGET_SPRITE, ICON_ID, MOUSE_CLICKED, MOUSE_LEFT, on_click)',
      },
      {
        api: 'FEventWidgetIsHovered',
        badge: 'Polling sincrono',
        bestFor: 'Controllare dentro `while FDx12Alive()` se il cursore è sopra un oggetto',
        howItWorks: 'Restituisce `True`/`False` sul momento usando il hit-test nativo (inclusi camera e parallasse Z).',
        speedNote: 'Zero stato booleano manuale da sincronizzare.',
        example: 'if FEventWidgetIsHovered(PBE_WIDGET_RECT, BTN_ID):\n    FRectColor(BTN_ID, 0.3, 0.8, 1.0)',
      },
    ],
  },
  {
    id: 'return-conventions-compass',
    curated: true,
    module: 'PBE_COMMON',
    title: 'Bussola Valori di Ritorno: 0 (PBE_OK) vs 1 (DX12) vs 0 (Win32) vs None',
    subtitle: 'Il chiarimento più utile dell’intera libreria: evita il 100% degli `if` invertiti!',
    category: 'convenzioni',
    ruleOfThumb:
      'Scena (`FRect`/`FSprite`/`FText`/`FLine`/`FAudio`) -> `0` è OK. `PBE_DX12` -> `1` è OK. `PBE_WINDOW` -> `0` è OK (`FWindowGetCursor` usa `is None`). Predicati -> `True`/`False`.',
    relatedApis: ['FRect', 'FDx12SetVSync', 'FWindowSetCursor', 'FWindowGetCursor', 'FWorldIntersects'],
    options: [
      {
        api: 'FRect / FSprite / FAudio',
        badge: '0 = OK, < 0 = Errore',
        bestFor: 'Tutti i moduli scena, audio e gestione memoria',
        howItWorks: 'Restituiscono `0` (`PBE_OK`) se tutto va bene, oppure negativi (`-1..-9`) su errore.',
        speedNote: 'Controlla con `if rc == 0:` oppure `if rc < 0:`.',
        example: 'if FRect(1, 0, 0, 50, 50, 1, 1, 1) == 0:\n    print("Creato!")',
      },
      {
        api: 'FDx12Set* / FDx12WaitIdle',
        badge: '1 = OK, 0 = Errore',
        bestFor: 'Funzioni di configurazione DirectX 12 (`PBE_DX12`)',
        howItWorks: 'Convenzione booleana Win32/DX12: `1` significa successo, `0` significa errore (ispezionabile con `FDx12LastError()`).',
        speedNote: 'Non confrontare mai con `== 0` per il successo!',
        example: 'if FDx12SetBloom(dx, 1) == 1:\n    print("Bloom attivo!")',
      },
      {
        api: 'FWindowSetCursor / GetCursor',
        badge: 'Win32 (0 = OK) / None',
        bestFor: 'Gestione finestra e cursori (`PBE_WINDOW`)',
        howItWorks: 'Setter ritornano `0` (`ERROR_SUCCESS`) o codice Win32 (`>0`). `FWindowGetCursor` ritorna `int` (anche `0`!) oppure `None`.',
        speedNote: 'Per `FWindowGetCursor` usa sempre `if cur is None:`.',
        example: 'cur = FWindowGetCursor(win)\nif cur is not None: ...',
      },
    ],
  },
  {
    id: 'space-world-vs-hud',
    curated: true,
    module: 'PBE_COMMON',
    title: 'Spazi Coordinate: PBE_SPACE_WORLD vs PBE_SPACE_HUD',
    subtitle: 'Decide chi si sposta e zooma con la Camera 2D e chi resta fisso sui bordi del monitor.',
    category: 'dx12-25d',
    ruleOfThumb:
      'Mappa, personaggi, alberi, proiettili -> `PBE_SPACE_WORLD` (default). Punteggio, vite, minimappa, pulsanti -> `PBE_SPACE_HUD`.',
    relatedApis: ['FRectSpace', 'FTextSpace', 'FDx12CameraFollow', 'FDx12ScreenToWorld'],
    options: [
      {
        api: 'PBE_SPACE_WORLD',
        badge: 'Default (Nel mondo)',
        bestFor: 'Livello, giocatore, nemici, oggetti fisici',
        howItWorks: 'Segue posizione, zoom, rotazione e shake della Camera 2D, e risponde alle luci 2.5D.',
        speedNote: 'Converti il mouse in coordinate mondo con `FDx12ScreenToWorld(dx, mx, my)`.',
        example: 'FRectSpace(PLAYER_ID, PBE_SPACE_WORLD)',
      },
      {
        api: 'PBE_SPACE_HUD',
        badge: 'Ancorato allo schermo',
        bestFor: 'Barre vita, punteggi, menu pausa, pulsanti UI',
        howItWorks: 'Ignora la camera e le ombre 2.5D: `(24, 20)` resta sempre a 24 px da sinistra e 20 px dall’alto.',
        speedNote: 'Gli eventi mouse su widget HUD funzionano direttamente senza conversioni.',
        example: 'FTextSpace(SCORE_ID, PBE_SPACE_HUD)',
      },
    ],
  },
  {
    id: 'material-lit-vs-unlit',
    curated: true,
    module: 'PBE_RECT',
    title: 'Materiali 2.5D: PBE_MATERIAL_LIT vs PBE_MATERIAL_UNLIT',
    subtitle: 'Controlla quali oggetti reagiscono alle luci dinamiche e quali brillano di luce propria.',
    category: 'dx12-25d',
    ruleOfThumb:
      'Muri, pavimento, casse, personaggi -> `PBE_MATERIAL_LIT`. Torce, laser, proiettili al neon, indicatori -> `PBE_MATERIAL_UNLIT`.',
    relatedApis: ['FRectMaterial', 'FTextMaterial', 'FDx12SetLighting', 'FDx12SetBloom'],
    options: [
      {
        api: 'PBE_MATERIAL_LIT',
        badge: 'Illuminato dalle luci',
        bestFor: 'Muri, terreni, nemici, ostacoli estrusi',
        howItWorks: 'Viene scurito dalla luce ambientale e illuminato solo dalle `FDx12PointLight` / `FDx12SpotLight` vicine.',
        speedNote: 'Crea profondità e atmosfera in dungeon e arene notturne.',
        example: 'FRectMaterial(WALL_ID, PBE_MATERIAL_LIT)',
      },
      {
        api: 'PBE_MATERIAL_UNLIT',
        badge: 'Auto-luminoso (Emissivo)',
        bestFor: 'Laser, scintille, fuoco, cristalli energetici, indicatori',
        howItWorks: 'Mantiene il 100% della sua luminosità anche nel buio totale e attiva subito il bagliore `FDx12SetBloom`.',
        speedNote: 'Ideale per far risaltare i proiettili in mezzo alle ombre.',
        example: 'FRectMaterial(LASER_ID, PBE_MATERIAL_UNLIT)',
      },
    ],
  },
  {
    id: 'colliders-vs-world-intersects',
    curated: true,
    module: 'PBE_WORLD',
    title: 'Collisioni: FRectCollider vs FRectColliderStatic vs FWorldIntersects',
    subtitle: 'Callback automatici su rettangoli oppure controllo istantaneo tra qualsiasi tipo di oggetto.',
    category: 'collisioni',
    ruleOfThumb:
      'Due rettangoli che si muovono -> `FRectCollider`. Rettangolo contro muro immobile -> `FRectColliderStatic`. Sprite vs Rettangolo o Linea -> `FWorldIntersects`.',
    relatedApis: ['FRectCollider', 'FRectColliderStatic', 'FWorldIntersects'],
    options: [
      {
        api: 'FRectCollider',
        badge: 'Callback dinamico',
        bestFor: 'Giocatore vs nemici mobili, proiettili vs bersagli',
        howItWorks: 'Controlla la sovrapposizione in C a ogni frame ed esegue automaticamente la tua callback Python.',
        speedNote: 'Ottimo per attivare danno o raccolta punti senza scrivere `if` nel loop.',
        example: 'FRectCollider(PLAYER_ID, ENEMY_ID, on_hit)',
      },
      {
        api: 'FRectColliderStatic',
        badge: 'Callback su ostacolo fisso',
        bestFor: 'Giocatore vs muri, pavimenti e piattaforme ferme',
        howItWorks: 'Ottimizzato per ostacoli che non cambiano posizione, riducendo il lavoro del motore C.',
        speedNote: 'Più leggero quando hai decine di pareti fisse.',
        example: 'FRectColliderStatic(PLAYER_ID, WALL_ID, on_wall_touch)',
      },
      {
        api: 'FWorldIntersects',
        badge: 'Cross-modulo (OBB/SAT)',
        bestFor: 'Rettangolo vs Sprite, Sprite vs Linea, oggetti ruotati',
        howItWorks: 'Funzione booleana immediata (`True`/`False`) che gestisce anche rotazioni e trasparenza alfa.',
        speedNote: 'Massima flessibilità dentro `if ...:` nel tuo loop manuale.',
        example: 'if FWorldIntersects(PBE_WORLD_RECT, 1, PBE_WORLD_SPRITE, 5): ...',
      },
    ],
  },
  {
    id: 'planar-reflections-family',
    curated: true,
    module: 'PBE_DX12',
    title: 'Riflessi Planari DX12: SetPlanarReflection vs Rect vs Panel',
    subtitle: 'Scegli tra linea d’acqua orizzontale globale, specchi rettangolari o vetrine inclinate.',
    category: 'dx12-25d',
    ruleOfThumb:
      'Lago/mare orizzontale su tutta la scena -> `FDx12SetPlanarReflection`. Pozzanghere/vetri dritti -> `FDx12PlanarReflectionRect`. Specchi diagonali -> `FDx12PlanarReflectionPanel`.',
    relatedApis: [
      'FDx12SetPlanarReflection',
      'FDx12PlanarReflectionRect',
      'FDx12PlanarReflectionPanel',
      'FDx12PlanarReflectionAttach',
    ],
    options: [
      {
        api: 'FDx12SetPlanarReflection',
        badge: 'Piano globale (Y)',
        bestFor: 'Platformer con acqua sul fondo o pavimento lucido infinito',
        howItWorks: 'Imposta un singolo piano orizzontale a quota `plane_y` con sfumatura, blur e tinta.',
        speedNote: '1 riga per l’intera scena.',
        example: 'FDx12SetPlanarReflection(dx, 1, plane_y=520.0, opacity=0.45)',
      },
      {
        api: 'FDx12PlanarReflectionRect',
        badge: 'Zona rettangolare',
        bestFor: 'Pozzanghere, stagni localizzati, pavimenti in marmo specifici',
        howItWorks: 'Crea fino a più superfici riflettenti distinte per ID con posizione e dimensioni proprie.',
        speedNote: 'Riflette solo dentro il rettangolo definito.',
        example: 'FDx12PlanarReflectionRect(dx, 1, 200, 480, 320, 120, opacity=0.5)',
      },
      {
        api: 'FDx12PlanarReflectionPanel',
        badge: 'Pannello inclinato',
        bestFor: 'Specchi obliqui, vetrate isometriche, portali angolati',
        howItWorks: 'Definisce lo specchio tramite due punti `p0`, `p1` e una profondità `depth`.',
        speedNote: 'Perfetto per effetti artistici 2.5D.',
        example: 'FDx12PlanarReflectionPanel(dx, 2, (300, 200), (460, 280), 90.0)',
      },
    ],
  },
];

const LANE_ORDER: PbeLane[] = ['normal', 'normal-batch', 'max', 'max-batch'];

function buildOptionFromFunction(fn: PbeFunction, countInBucket?: number): ApiComparisonOption {
  const laneMeta = LANE_META[fn.lane];
  const dimMeta = DIMENSION_META[fn.dimension];
  const conv = getReturnConvention(fn);
  const reqCount = fn.params.filter((p) => p.required).length;
  const optCount = fn.params.length - reqCount;

  const badgeParts = [laneMeta.shortLabel, dimMeta.shortLabel];
  if (countInBucket && countInBucket > 1) {
    badgeParts.push(`${countInBucket} API in questa corsia`);
  }

  return {
    api: fn.name,
    badge: badgeParts.join(' · '),
    bestFor:
      fn.lane === 'normal'
        ? `Uso standard Python sicuro (${reqCount} obbligatori, ${optCount} default).`
        : fn.lane === 'normal-batch'
          ? `Operazioni massive da liste Python (${reqCount} obbligatori, 5×–15× più veloce di un ciclo for).`
          : fn.lane === 'max'
            ? `Chiamata diretta DLL C senza overhead wrapper (${reqCount} posizionali ctypes).`
            : `Elaborazione massiva C su array contigui ctypes per decine di migliaia di elementi.`,
    howItWorks: `${fn.description} Firma: \`${fn.signature}\`.`,
    speedNote: `Ritorno: ${conv.label} (${conv.checkSnippet}). ${fn.warnings[0] ?? fn.limits[0] ?? ''}`.trim(),
    example: fn.minimalExample,
    lane: fn.lane,
    returnBadge: conv.label,
  };
}

/**
 * Automatically builds side-by-side family comparisons covering 100% of all 1,420 PyBitEngine APIs
 * grouped by (module, group), comparing NORMAL vs NORMAL·BATCH vs MAX vs MAX·BATCH (or sibling APIs).
 */
export function buildFamilyDecisionComparisons(
  allFunctions: PbeFunction[]
): ApiDecisionComparison[] {
  const grouped = new Map<string, PbeFunction[]>();
  for (const fn of allFunctions) {
    const key = `${fn.module}::${fn.group}`;
    let arr = grouped.get(key);
    if (!arr) {
      arr = [];
      grouped.set(key, arr);
    }
    arr.push(fn);
  }

  const comparisons: ApiDecisionComparison[] = [];

  for (const [key, fns] of grouped.entries()) {
    const [moduleId, groupName] = key.split('::');
    const byLane = new Map<PbeLane, PbeFunction[]>();
    for (const lane of LANE_ORDER) {
      const bucket = fns.filter((f) => f.lane === lane);
      if (bucket.length > 0) byLane.set(lane, bucket);
    }

    const activeLanes = Array.from(byLane.keys());
    const options: ApiComparisonOption[] = [];

    if (activeLanes.length >= 2) {
      // Compare representative API from each available lane (up to 3 primary lanes, or all 4)
      for (const lane of activeLanes) {
        const bucket = byLane.get(lane)!;
        options.push(buildOptionFromFunction(bucket[0], bucket.length));
      }
    } else {
      // Single-lane family: compare up to 3 distinct sibling functions side-by-side
      for (const fn of fns.slice(0, 3)) {
        options.push(buildOptionFromFunction(fn));
      }
    }

    const laneSummary = activeLanes.map((l) => LANE_META[l].shortLabel).join(' vs ');
    const slug = key.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    const ruleParts: string[] = [];
    if (byLane.has('normal')) {
      ruleParts.push(`Inizia con \`${byLane.get('normal')![0].name}\` (NORMAL) per semplicità`);
    }
    if (byLane.has('normal-batch')) {
      ruleParts.push(`passa a \`${byLane.get('normal-batch')![0].name}\` (BATCH) oltre ~50 oggetti`);
    }
    if (byLane.has('max')) {
      ruleParts.push(`usa \`${byLane.get('max')![0].name}\` (MAX) per chiamate C dirette`);
    }
    if (byLane.has('max-batch')) {
      ruleParts.push(`usa \`${byLane.get('max-batch')![0].name}\` (MAX·BATCH) per migliaia di elementi via ctypes`);
    }
    if (ruleParts.length <= 1 && fns.length >= 2) {
      ruleParts.push(
        `Scegli tra le ${fns.length} varianti di \`${groupName}\` in base ai parametri richiesti e al tipo di ritorno.`
      );
    }

    comparisons.push({
      id: `fam-${slug}`,
      curated: false,
      module: moduleId,
      title: `${moduleId} · ${groupName} (${fns.length} API)`,
      subtitle:
        activeLanes.length >= 2
          ? `Confronto completo tra corsie (${laneSummary}) per tutte le ${fns.length} funzioni del gruppo «${groupName}».`
          : `Confronto diretto tra le ${fns.length} funzioni del gruppo «${groupName}» in ${moduleId}.`,
      category: 'famiglie-catalogo',
      ruleOfThumb: `${ruleParts.join('; ')}.`,
      relatedApis: fns.map((f) => f.name),
      options,
    });
  }

  return comparisons;
}

/**
 * Finds the exact NORMAL <-> MAX counterpart and closest siblings for ANY of the 1,420 APIs
 * so users can compare any chosen function side-by-side with 1 click.
 */
export function findCounterpartApis(
  target: PbeFunction,
  allFunctions: PbeFunction[]
): PbeFunction[] {
  const results: PbeFunction[] = [target];
  const seen = new Set<string>([target.name]);

  // 1. Exact F-prefix counterpart (e.g. FRect <-> Rect, FDx12SetBloom <-> Dx12SetBloom)
  const stripped = target.name.startsWith('F') ? target.name.slice(1) : `F${target.name}`;
  const exactCounterpart = allFunctions.find(
    (f) => f.module === target.module && f.name === stripped && !seen.has(f.name)
  );
  if (exactCounterpart) {
    results.push(exactCounterpart);
    seen.add(exactCounterpart.name);
  }

  // 2. Batch variant in same module & group
  const batchSibling = allFunctions.find(
    (f) =>
      f.module === target.module &&
      f.group === target.group &&
      f.lane !== target.lane &&
      !seen.has(f.name)
  );
  if (batchSibling && results.length < 3) {
    results.push(batchSibling);
    seen.add(batchSibling.name);
  }

  // 3. Another sibling in the same module & group
  for (const fn of allFunctions) {
    if (results.length >= 3) break;
    if (fn.module === target.module && fn.group === target.group && !seen.has(fn.name)) {
      results.push(fn);
      seen.add(fn.name);
    }
  }

  return results;
}

/**
 * Builds an instant side-by-side comparison card for ANY 1..3 functions chosen across all 1,420 APIs.
 */
export function buildCustomApiComparison(
  selectedFns: PbeFunction[]
): ApiDecisionComparison {
  const valid = selectedFns.slice(0, 3);
  const names = valid.map((f) => f.name);
  const distinctLanes = Array.from(new Set(valid.map((f) => LANE_META[f.lane].shortLabel)));

  return {
    id: `custom-${names.join('-vs-')}`,
    curated: false,
    module: valid[0]?.module ?? 'PBE_COMMON',
    title:
      names.length >= 2
        ? `Confronto diretto: ${names.join(' vs ')}`
        : `Scheda comparativa: ${names[0] ?? ''}`,
    subtitle:
      distinctLanes.length >= 2
        ? `Confronto su misura tra corsie diverse (${distinctLanes.join(' · ')}) con firme, ritorni ed esempi verificati.`
        : `Confronto affiancato tra funzioni reali del catalogo completo PyBitEngine (1.891 API).`,
    category: 'famiglie-catalogo',
    ruleOfThumb:
      valid
        .map((fn) => `\`${fn.name}\` (${LANE_META[fn.lane].shortLabel}) -> ${getReturnConvention(fn).label}`)
        .join(' · '),
    relatedApis: names,
    options: valid.map((fn) => buildOptionFromFunction(fn)),
  };
}
