import type { PbeFunction } from '../types/catalog';
import type { ArenaQuizQuestion, QuizCategory } from '../data/bonusQuizzes';
import { getReturnConvention, type ReturnConventionId } from './returnConvention';

export interface ShufflableQuestion {
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
}

const PERMUTATIONS_3: ReadonlyArray<[0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2]> = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

/**
 * Fast, deterministic FNV-1a 32-bit string hash used to vary answer positions
 * and anti-gaming length profiles without depending on Math.random().
 */
export function hashString32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Deterministically permutes the 3 options of any quiz question and updates
 * `correctIndex` accordingly so the right answer never camps in the same slot.
 */
export function shuffleQuestionOptions<T extends ShufflableQuestion>(
  question: T,
  salt: string | number
): T {
  let h = hashString32(`${question.options[0]}|${question.options[1]}|${question.options[2]}|${salt}`);
  // Murmur3 32-bit avalanche finalizer for uniform spread across all 6 permutations
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  const permIndex = (h >>> 0) % PERMUTATIONS_3.length;
  const perm = PERMUTATIONS_3[permIndex];

  const newOptions: [string, string, string] = [
    question.options[perm[0]],
    question.options[perm[1]],
    question.options[perm[2]],
  ];
  const newCorrectIndex = perm.indexOf(question.correctIndex) as 0 | 1 | 2;

  return {
    ...question,
    options: newOptions,
    correctIndex: newCorrectIndex,
  };
}

/**
 * Guests can freely test the per-function quiz on starter PBE_WINDOW and PBE_RECT
 * NORMAL non-batch APIs; signing in with Google unlocks all 1,420 functions.
 */
export function isFunctionQuizFreeForGuest(fn: Pick<PbeFunction, 'module' | 'tier' | 'isBatch'>): boolean {
  return (
    fn.tier === 'NORMAL' &&
    !fn.isBatch &&
    (fn.module === 'PBE_WINDOW' || fn.module === 'PBE_RECT')
  );
}

type LengthTier = 'short' | 'medium' | 'long';

/**
 * Returns 3-tier length assignments `[correctTier, distractor1Tier, distractor2Tier]`
 * so across any bank of generated questions, the correct answer is evenly distributed
 * across shortest (~1/3), middle (~1/3), and longest (~1/3) — defeating length guessing!
 */
function pickAntiLengthProfile(salt: string): [LengthTier, LengthTier, LengthTier] {
  const h = hashString32(salt);
  const bucket = ((h ^ (h >>> 11) ^ (h >>> 5)) >>> 0) % 3;
  if (bucket === 0) return ['short', 'long', 'medium']; // correct is SHORTEST
  if (bucket === 1) return ['medium', 'long', 'short']; // correct is MIDDLE
  return ['long', 'medium', 'short']; // correct is LONGEST
}

interface TieredStatement {
  short: string;
  medium: string;
  long: string;
}

const RETURN_CONVENTION_TIERS: Record<ReturnConventionId, TieredStatement> = {
  void: {
    short: 'Restituisce None / void: nessun codice numerico da confrontare.',
    medium: 'Non restituisce alcun valore utile (None / void): l’esito non va controllato come codice errore.',
    long: 'Non restituisce alcun codice numerico (None / void): eseguire controlli come `if res == 0:` o `if res < 0:` su questo valore è errato.',
  },
  dx12_bool_1_ok: {
    short: 'Convenzione DX12 booleana: 1 = successo, 0 = errore.',
    medium: 'Usa la convenzione booleana DX12: restituisce 1 su successo e 0 su errore (opposto a PBE_OK = 0).',
    long: 'Usa la convenzione booleana Win32/DX12 (`1 = successo`, `0 = fallimento`): controllarla con `if res == 0:` inverte successo ed errore rispetto a `PBE_OK`.',
  },
  pbe_ok_0: {
    short: 'Convenzione C PBE: 0 (`PBE_OK`) = ok, negativo = errore.',
    medium: 'Usa la convenzione PBE C: restituisce 0 (`PBE_OK`) su successo e un intero negativo `PBE_ERR_*` su errore.',
    long: 'Usa la convenzione standard C della libreria: `0` (`PBE_OK`) indica successo, mentre i valori negativi (`-1`..`-5`, `PBE_ERR_*`) segnalano un errore specifico.',
  },
  batch_count: {
    short: 'Intero >= 0 (elementi applicati) oppure < 0 su errore.',
    medium: 'Restituisce un intero >= 0 con il conteggio degli elementi applicati, oppure negativo (< 0) in caso di errore.',
    long: 'Restituisce il numero di elementi effettivamente applicati (`>= 0`, può essere maggiore di 1), oppure un codice errore negativo (`< 0`) se la validazione fallisce.',
  },
  win32_error_0: {
    short: 'Codice Win32: 0 (`ERROR_SUCCESS`) = ok, > 0 = errore.',
    medium: 'Usa i codici Win32: restituisce 0 (`ERROR_SUCCESS`) su successo e un intero positivo (> 0) su fallimento.',
    long: 'Restituisce un codice errore Win32 (`DWORD`): `0` (`ERROR_SUCCESS`) conferma l’operazione, mentre un valore intero positivo (`> 0`) indica il codice d’errore di sistema.',
  },
  bool_predicate: {
    short: 'Booleano Python (`True` / `False`) per test diretti.',
    medium: 'Restituisce un booleano Python nativo (`True` / `False`) valutabile direttamente in una condizione `if`.',
    long: 'Restituisce un booleano Python puro (`True` o `False`) pronto per un ramo `if`, senza dover confrontare codici numerici `PBE_OK` o flag interi C.',
  },
  c_bool_1_0: {
    short: 'Predicato intero C: 1 = vero, 0 = falso.',
    medium: 'Usa un predicato intero C: restituisce `1` quando la condizione è vera e `0` quando è falsa.',
    long: 'Restituisce un predicato intero in stile C (`1` se la condizione è verificata, `0` se è falsa), distinto sia da `PBE_OK = 0` sia da un errore negativo.',
  },
  event_id: {
    short: 'ID `uint64 > 0` dell’evento, oppure `0` su fallimento.',
    medium: 'Restituisce un ID `uint64 > 0` dell’evento registrato (per `FRemoveEvent`), oppure `0` se fallisce.',
    long: 'Restituisce un identificatore `uint64 > 0` da conservare per rimuovere l’evento con `FRemoveEvent`, mentre `0` indica che la registrazione non è riuscita.',
  },
  handle: {
    short: 'Handle nativo non nullo se ok, `None` / `0` se fallisce.',
    medium: 'Restituisce un handle opaco non nullo (truthy) se la creazione riesce, oppure `None` / `0` (NULL) su errore.',
    long: 'Restituisce un puntatore/handle nativo opaco non nullo da passare alle chiamate successive del modulo, oppure `None` / `0` (`NULL`) se la creazione fallisce.',
  },
  hresult: {
    short: '`HRESULT` Win32/DXGI: `0` (`S_OK`) = ok, negativo = errore.',
    medium: 'Restituisce un codice `HRESULT` Win32/DXGI (`0 = S_OK`; valori negativi o con bit alto = fallimento DXGI).',
    long: 'Restituisce un codice `HRESULT` diretto di Windows/DXGI: `0` (`S_OK`) indica successo, mentre i valori negativi con bit alto attivo segnalano un fallimento del driver.',
  },
  buffer_or_value: {
    short: 'Valore o buffer diretto, non un codice stato `PBE_OK`.',
    medium: 'Restituisce direttamente il dato calcolato o il buffer allocato al posto di un codice stato `PBE_OK`.',
    long: 'Restituisce direttamente il valore calcolato o il puntatore al buffer allocato in memoria invece di un codice numerico `PBE_OK` / `PBE_ERR_*`.',
  },
};

const RETURN_DISTRACTOR_PAIRS: Record<ReturnConventionId, [ReturnConventionId, ReturnConventionId]> = {
  void: ['pbe_ok_0', 'dx12_bool_1_ok'],
  dx12_bool_1_ok: ['pbe_ok_0', 'win32_error_0'],
  pbe_ok_0: ['dx12_bool_1_ok', 'win32_error_0'],
  batch_count: ['pbe_ok_0', 'dx12_bool_1_ok'],
  win32_error_0: ['pbe_ok_0', 'dx12_bool_1_ok'],
  bool_predicate: ['pbe_ok_0', 'c_bool_1_0'],
  c_bool_1_0: ['pbe_ok_0', 'bool_predicate'],
  event_id: ['pbe_ok_0', 'batch_count'],
  handle: ['pbe_ok_0', 'dx12_bool_1_ok'],
  hresult: ['win32_error_0', 'dx12_bool_1_ok'],
  buffer_or_value: ['pbe_ok_0', 'dx12_bool_1_ok'],
};

function classifyFunctionCategory(fn: PbeFunction): QuizCategory {
  if (
    fn.tier === 'MAX' ||
    fn.isBatch ||
    fn.module === 'PBE_PACK' ||
    fn.module === 'PBE_COMMON'
  ) {
    return 'pro-c';
  }
  if (fn.dimension === '2.5d') {
    return '2.5d';
  }
  return '2d';
}

function truncateText(raw: string, maxLen = 132): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function fmtCount(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

function makeReturnConventionQuestion(
  fn: PbeFunction,
  seed: number
): ArenaQuizQuestion {
  const conv = getReturnConvention(fn);
  const [d1, d2] = RETURN_DISTRACTOR_PAIRS[conv.id];
  const [cTier, d1Tier, d2Tier] = pickAntiLengthProfile(`${fn.id}:retlen:${seed}`);

  let correctOption: string;
  if (conv.id === 'buffer_or_value') {
    if (cTier === 'short') {
      correctOption = `Dato diretto \`${fn.returnType}\`, non un codice stato.`;
    } else if (cTier === 'medium') {
      correctOption = `Restituisce direttamente \`${fn.returnType}\`: ${truncateText(fn.returnDescription, 56)}`;
    } else {
      correctOption = `Restituisce direttamente il dato/buffer di tipo \`${fn.returnType}\` (non un codice stato \`PBE_OK\`): ${truncateText(fn.returnDescription, 82)}`;
    }
  } else {
    correctOption = RETURN_CONVENTION_TIERS[conv.id][cTier];
  }

  const rawQuestion: ArenaQuizQuestion = {
    id: `fn-${fn.id}-ret-${seed}`,
    category: classifyFunctionCategory(fn),
    module: fn.module,
    functionName: fn.name,
    guestFree: isFunctionQuizFreeForGuest(fn),
    sourceLabel: `API · ${fn.module} · ${fn.name}`,
    question: `Come devi verificare correttamente il valore di ritorno di \`${fn.name}\` (${fn.module}, corsia ${fn.tier}) senza invertire successo ed errore?`,
    options: [
      correctOption,
      RETURN_CONVENTION_TIERS[d1][d1Tier],
      RETURN_CONVENTION_TIERS[d2][d2Tier],
    ],
    correctIndex: 0,
    explanation: `\`${fn.name}\` ha tipo di ritorno \`${fn.returnType}\` (${conv.label}). Controllo corretto: \`${conv.checkSnippet}\`. ${truncateText(fn.returnDescription, 170)}`,
  };

  return shuffleQuestionOptions(rawQuestion, `${fn.id}:ret:${seed}`);
}

function makeLaneAndContractQuestion(
  fn: PbeFunction,
  seed: number
): ArenaQuizQuestion {
  const requiredCount = fn.params.filter((p) => p.required).length;
  const optionalCount = fn.params.length - requiredCount;
  const [cTier, d1Tier, d2Tier] = pickAntiLengthProfile(`${fn.id}:lanelen:${seed}`);

  let cSet: TieredStatement;
  let w1Set: TieredStatement;
  let w2Set: TieredStatement;
  let explanation = '';

  if (fn.wrapperKind === 'max-allocator') {
    cSet = {
      short: `Allocatore MAX ctypes: crea un buffer nativo riutilizzabile.`,
      medium: `Allocatore MAX ctypes in \`${fn.module}\`: prepara un buffer nativo riutilizzabile fuori dal game loop.`,
      long: `Allocatore MAX ctypes in \`${fn.module}\`: alloca una sola volta un buffer contiguo nativo da riutilizzare fuori dal loop a zero allocazioni per-frame.`,
    };
    w1Set = {
      short: `Wrapper NORMAL con liste Python e parametri di default.`,
      medium: `Wrapper Python NORMAL ad alto livello che converte liste Python e applica automaticamente valori di default.`,
      long: `Wrapper Python NORMAL su \`${fn.dll}\`: accetta sequenze Python eterogenee, applica tutti i valori di default e libera il buffer a fine frame.`,
    };
    w2Set = {
      short: `Funzione di disegno diretto sul backbuffer DirectX 12.`,
      medium: `Funzione di rendering immediato che invia una draw call DirectX 12 al backbuffer e sincronizza il V-Sync.`,
      long: `Funzione di disegno diretto verso \`${fn.dll}\`: registra una draw call sul command list GPU e forza la presentazione del fotogramma corrente.`,
    };
    explanation = `\`${fn.name}\` appartiene agli allocatori MAX (\`${fn.module}\`): prepara un buffer ctypes riutilizzabile una sola volta prima del loop per alimentare le corsie Batch/MAX a zero allocazioni.`;
  } else if (fn.tier === 'MAX' && fn.isBatch) {
    cSet = {
      short: `MAX · BATCH: puntatore ctypes diretto (${fn.params.length} arg. C ABI, 0 default).`,
      medium: `Corsia MAX · BATCH: puntatore ctypes diretto (${fmtCount(fn.params.length, 'argomento', 'argomenti')} C ABI, 0 default) per buffer contigui.`,
      long: `Corsia MAX · BATCH verso \`${fn.dll}\`: puntatore ctypes diretto (${fmtCount(fn.params.length, 'argomento posizionale', 'argomenti posizionali')} C ABI, zero default) su memoria contigua senza wrapper Python.`,
    };
    w1Set = {
      short: `NORMAL · BATCH: accetta liste Python e keyword opzionali.`,
      medium: `Corsia NORMAL · BATCH: accetta liste Python, argomenti keyword opzionali e converte automaticamente tuple e float.`,
      long: `Corsia NORMAL · BATCH su \`${fn.dll}\`: accetta liste Python eterogenee con valori di default opzionali e fa il marshalling automatico verso array C.`,
    };
    w2Set = {
      short: `MAX singolo: agisce su un solo ID per chiamata.`,
      medium: `Corsia MAX singola: opera su un singolo ID per chiamata e richiede un ciclo \`for\` Python per aggiornare più elementi.`,
      long: `Puntatore diretto MAX per singola entità in \`${fn.dll}\`: aggiorna un solo ID alla volta e restituisce \`-5\` se gli passi un buffer contiguo.`,
    };
    explanation = `\`${fn.name}\` è una corsia MAX · BATCH in \`${fn.dll}\`${fn.pairedSymbol ? ` (abbinata al wrapper \`${fn.pairedSymbol}\`)` : ''}: elimina il wrapper Python e accetta solo ${fmtCount(fn.params.length, 'parametro posizionale', 'parametri posizionali')} C ABI senza default.`;
  } else if (fn.tier === 'MAX') {
    cSet = {
      short: `Puntatore diretto MAX (${fn.params.length} arg. posizionali C ABI, 0 default).`,
      medium: `Puntatore ctypes diretto MAX (${fmtCount(fn.params.length, 'argomento posizionale', 'argomenti posizionali')} C ABI, 0 valori di default, nessun wrapper).`,
      long: `Puntatore ctypes diretto MAX verso \`${fn.dll}\`: zero overhead del wrapper Python, ma richiede ${fmtCount(fn.params.length, 'argomento posizionale', 'argomenti posizionali')} C ABI esatti senza default.`,
    };
    w1Set = {
      short: `Wrapper Python NORMAL con parametri opzionali e keyword.`,
      medium: `Wrapper Python NORMAL su \`${fn.dll}\` con parametri opzionali precompilati e argomenti keyword per i campi secondari.`,
      long: `Wrapper Python NORMAL di \`${fn.module}\`: accetta argomenti keyword opzionali, valida i tipi Python in ingresso e applica automaticamente i valori di default.`,
    };
    w2Set = {
      short: `Corsia BATCH vettoriale riservata ad array di centinaia di ID.`,
      medium: `Funzione Batch vettoriale che accetta solo array contigui di entità e fallisce su un singolo ID scalare.`,
      long: `Corsia BATCH multi-entità in \`${fn.dll}\`: richiede puntatori \`NewXY\`/\`PackIds\` pre-allocati e rifiuta chiamate singole con \`PBE_ERR_INVALID_ARG\`.`,
    };
    explanation = `\`${fn.name}\` è esposta come puntatore diretto MAX su \`${fn.dll}\`${fn.pairedSymbol ? ` (versione comoda: \`${fn.pairedSymbol}\`)` : ''}: devi passare ${fn.params.length === 1 ? 'il parametro posizionale' : `tutti i ${fn.params.length} parametri posizionali`} rispettando i tipi C ABI.`;
  } else if (fn.isBatch) {
    cSet = {
      short: `NORMAL · BATCH su sequenze Python (${requiredCount} obbl., ${optionalCount} opt.).`,
      medium: `Corsia NORMAL · BATCH: elabora sequenze Python in una sola chiamata C (${fmtCount(requiredCount, 'obbligatorio', 'obbligatori')}, ${optionalCount} opz.).`,
      long: `Corsia NORMAL · BATCH verso \`${fn.dll}\`: accetta sequenze/liste Python in un’unica chiamata nativa (${fmtCount(requiredCount, 'parametro obbligatorio', 'parametri obbligatori')}, ${fmtCount(optionalCount, 'con default', 'con default')}).`,
    };
    w1Set = {
      short: `Puntatore diretto MAX: rifiuta liste Python e default.`,
      medium: `Puntatore C diretto MAX senza default: rifiuta le liste Python e accetta solo buffer ctypes pre-allocati.`,
      long: `Puntatore ctypes diretto MAX in \`${fn.dll}\`: non supporta valori di default né conversioni automatiche da liste Python e richiede esclusivamente puntatori grezzi.`,
    };
    w2Set = {
      short: `Funzione singola che esegue il flush GPU a fine frame.`,
      medium: `Operazione su singola entità che esegue il flush della coda GPU e presenta subito il frame su schermo.`,
      long: `Wrapper singolo di \`${fn.module}\` che aggiorna un solo ID per chiamata e forza un \`FDx12Draw\` sincrono del backbuffer prima di restituire il controllo.`,
    };
    explanation = `\`${fn.name}\` è un wrapper NORMAL · BATCH (${fmtCount(requiredCount, 'parametro obbligatorio', 'parametri obbligatori')}, ${fmtCount(optionalCount, 'opzionale', 'opzionali')})${fn.pairedSymbol ? ` con controparte diretta \`${fn.pairedSymbol}\`` : ''}: abbatte l’overhead del loop Python elaborando più elementi in un solo passaggio C.`;
  } else {
    const pairHint = fn.pairedSymbol
      ? ` ed è abbinata al puntatore diretto MAX \`${fn.pairedSymbol}\``
      : '';
    cSet = {
      short: `Wrapper NORMAL (${requiredCount} obbl., ${optionalCount} opz.) verso \`${fn.dll}\`.`,
      medium: `Wrapper Python NORMAL con ${fmtCount(requiredCount, 'obbligatorio', 'obbligatori')} e ${fmtCount(optionalCount, 'opzionale', 'opzionali')} (validazione verso \`${fn.dll}\`).`,
      long: `Wrapper Python NORMAL di \`${fn.module}\` con ${fmtCount(requiredCount, 'parametro obbligatorio', 'parametri obbligatori')} e ${fmtCount(optionalCount, 'opzionale', 'opzionali')} con default, validazione e conversione verso \`${fn.dll}\`.`,
    };
    w1Set = {
      short: `Puntatore diretto MAX: zero default e solo buffer ctypes.`,
      medium: `Puntatore ctypes diretto MAX: nessun valore di default né argomenti keyword, richiede tipi C ABI grezzi.`,
      long: `Puntatore ctypes diretto MAX su \`${fn.dll}\`: salta il wrapper Python, rifiuta argomenti keyword/default e richiede esattamente tutti gli argomenti posizionali C ABI.`,
    };
    w2Set = {
      short: `Corsia BATCH multi-entità: accetta solo array di ID.`,
      medium: `Operazione BATCH multi-entità che accetta esclusivamente array ctypes di ID e non gestisce entità singole.`,
      long: `Corsia BATCH vettoriale in \`${fn.dll}\`: accetta solo array contigui preparati con \`PackIds\`/\`NewXY\` e solleva errore se chiamata su una singola entità.`,
    };
    explanation = `\`${fn.name}\` è un wrapper Python NORMAL su \`${fn.dll}\` (${fmtCount(requiredCount, 'obbligatorio', 'obbligatori')}, ${fmtCount(optionalCount, 'con default', 'con default')})${pairHint}.`;
  }

  const rawQuestion: ArenaQuizQuestion = {
    id: `fn-${fn.id}-lane-${seed}`,
    category: classifyFunctionCategory(fn),
    module: fn.module,
    functionName: fn.name,
    guestFree: isFunctionQuizFreeForGuest(fn),
    sourceLabel: `ABI · ${fn.module} · ${fn.name}`,
    question: `Quale affermazione descrive esattamente il contratto ABI e la corsia di \`${fn.name}\`?`,
    options: [cSet[cTier], w1Set[d1Tier], w2Set[d2Tier]],
    correctIndex: 0,
    explanation,
  };

  return shuffleQuestionOptions(rawQuestion, `${fn.id}:lane:${seed}`);
}

function makeParamsOrRuleQuestion(
  fn: PbeFunction,
  seed: number
): ArenaQuizQuestion {
  const [cTier, d1Tier, d2Tier] = pickAntiLengthProfile(`${fn.id}:parlen:${seed}`);
  const optionalParams = fn.params.filter((p) => !p.required && p.defaultValue !== null);
  const firstOpt = optionalParams[0];

  if (firstOpt && firstOpt.defaultValue !== null) {
    const realDef = firstOpt.defaultValue;
    const altDefaults = buildPlausibleDefaultDistractors(realDef, firstOpt.type);

    const cSet: TieredStatement = {
      short: `Default \`${realDef}\`.`,
      medium: `Applica il valore di default \`${realDef}\` per \`${firstOpt.name}\`.`,
      long: `Applica il valore di default \`${realDef}\` sul parametro opzionale \`${firstOpt.name}\` (${firstOpt.type}) prima della chiamata a \`${fn.dll}\`.`,
    };
    const w1Set: TieredStatement = {
      short: `Default \`${altDefaults[0]}\`.`,
      medium: `Applica il valore di default \`${altDefaults[0]}\` per \`${firstOpt.name}\`.`,
      long: `Applica il valore di default \`${altDefaults[0]}\` sul parametro \`${firstOpt.name}\` (${firstOpt.type}), valore standard del modulo \`${fn.module}\`.`,
    };
    const w2Set: TieredStatement = {
      short: `Nessun default: \`${firstOpt.name}\` è obbligatorio (\`TypeError\`).`,
      medium: `Nessun default: omettere \`${firstOpt.name}\` solleva \`TypeError\` prima della chiamata C.`,
      long: `Nessun valore di default: \`${firstOpt.name}\` (${firstOpt.type}) è obbligatorio nella firma e ometterlo solleva \`TypeError\` prima di invocare \`${fn.dll}\`.`,
    };

    const rawQuestion: ArenaQuizQuestion = {
      id: `fn-${fn.id}-def-${seed}`,
      category: classifyFunctionCategory(fn),
      module: fn.module,
      functionName: fn.name,
      guestFree: isFunctionQuizFreeForGuest(fn),
      sourceLabel: `Parametri · ${fn.module} · ${fn.name}`,
      question: `Nella firma Python di \`${fn.name}\`, se ometti il parametro opzionale \`${firstOpt.name}\` (${firstOpt.type}), quale valore di default applica il wrapper?`,
      options: [cSet[cTier], w1Set[d1Tier], w2Set[d2Tier]],
      correctIndex: 0,
      explanation: `In \`${fn.name}\`, il parametro \`${firstOpt.name}\` è opzionale con default \`${realDef}\` (${truncateText(firstOpt.description, 140)}).`,
    };
    return shuffleQuestionOptions(rawQuestion, `${fn.id}:def:${seed}`);
  }

  const requiredCount = fn.params.filter((p) => p.required).length;
  const totalCount = fn.params.length;
  const firstParam = fn.params[0];

  if (firstParam) {
    const wrongCountA = totalCount === 0 ? 1 : totalCount + 1;
    const wrongCountB = totalCount <= 1 ? totalCount + 2 : totalCount - 1;

    const cSet: TieredStatement = {
      short: `${requiredCount}/${totalCount} obbl.; primo: \`${firstParam.name}\` (${firstParam.type}).`,
      medium: `Richiede ${fmtCount(requiredCount, 'obbligatorio', 'obbligatori')} su ${totalCount}; primo argomento \`${firstParam.name}\` (${firstParam.type}).`,
      long: `Richiede ${fmtCount(requiredCount, 'parametro obbligatorio', 'parametri obbligatori')} su ${totalCount} ${totalCount === 1 ? 'totale' : 'totali'}, con \`${firstParam.name}\` (${firstParam.type}) come primo argomento posizionale.`,
    };
    const w1Set: TieredStatement = {
      short: `${wrongCountA} obbligatori; primo argomento una tupla config.`,
      medium: `Richiede ${fmtCount(wrongCountA, 'obbligatorio', 'obbligatori')} e accetta una tupla di configurazione come primo parametro.`,
      long: `Richiede ${fmtCount(wrongCountA, 'parametro obbligatorio', 'parametri obbligatori')} in firma C ABI e raggruppa i primi campi in una singola tupla di configurazione per \`${fn.dll}\`.`,
    };
    const w2Set: TieredStatement = {
      short: `${wrongCountB} obbligatori; \`${firstParam.name}\` opzionale (\`None\`).`,
      medium: `Richiede ${fmtCount(wrongCountB, 'obbligatorio', 'obbligatori')} e consente di omettere \`${firstParam.name}\` usando \`None\` come default.`,
      long: `Richiede ${fmtCount(wrongCountB, 'parametro obbligatorio', 'parametri obbligatori')} su ${totalCount} e lascia \`${firstParam.name}\` (${firstParam.type}) opzionale con fallback automatico a \`None\`.`,
    };

    const rawQuestion: ArenaQuizQuestion = {
      id: `fn-${fn.id}-sig-${seed}`,
      category: classifyFunctionCategory(fn),
      module: fn.module,
      functionName: fn.name,
      guestFree: isFunctionQuizFreeForGuest(fn),
      sourceLabel: `Firma · ${fn.module} · ${fn.name}`,
      question: `Quale dettaglio sulla firma e sui parametri di \`${fn.name}\` è esatto?`,
      options: [cSet[cTier], w1Set[d1Tier], w2Set[d2Tier]],
      correctIndex: 0,
      explanation: `Firma esatta: \`${fn.signature}\`. Primo parametro: \`${firstParam.name}\` (${firstParam.type}) — ${truncateText(firstParam.description, 130)}.`,
    };
    return shuffleQuestionOptions(rawQuestion, `${fn.id}:sig:${seed}`);
  }

  // Zero-parameter function: test exact 0-arg contract with balanced option lengths
  const cSet: TieredStatement = {
    short: `Senza argomenti (0 parametri posizionali).`,
    medium: `Si invoca con 0 argomenti: ${truncateText(fn.description, 52)}`,
    long: `Non accetta alcun parametro (0 argomenti posizionali in \`${fn.module}\`): ${truncateText(fn.description, 88)}`,
  };
  const w1Set: TieredStatement = {
    short: `Richiede l’handle \`win\` come primo argomento.`,
    medium: `Richiede obbligatoriamente l’handle finestra \`win\` come primo argomento posizionale.`,
    long: `Richiede obbligatoriamente l’handle della finestra Win32 \`win\` come primo argomento posizionale per identificare il thread proprietario in \`${fn.dll}\`.`,
  };
  const w2Set: TieredStatement = {
    short: `Richiede l’handle \`dx\` e il delta time \`dt\`.`,
    medium: `Richiede il contesto DirectX 12 \`dx\` e il delta time \`dt\` in secondi a ogni frame.`,
    long: `Richiede il contesto DirectX 12 \`dx\` e il delta time \`dt\` in secondi (clampato a \`0.05\`) per sincronizzare lo stato interno di \`${fn.module}\`.`,
  };

  const rawQuestion: ArenaQuizQuestion = {
    id: `fn-${fn.id}-zero-${seed}`,
    category: classifyFunctionCategory(fn),
    module: fn.module,
    functionName: fn.name,
    guestFree: isFunctionQuizFreeForGuest(fn),
    sourceLabel: `Firma · ${fn.module} · ${fn.name}`,
    question: `Come va invocata correttamente \`${fn.name}\` in \`${fn.module}\`?`,
    options: [cSet[cTier], w1Set[d1Tier], w2Set[d2Tier]],
    correctIndex: 0,
    explanation: `\`${fn.name}\` ha firma \`${fn.signature}\` (0 parametri in ingresso). ${truncateText(fn.nativeBehavior, 160)}`,
  };
  return shuffleQuestionOptions(rawQuestion, `${fn.id}:zero:${seed}`);
}

function buildPlausibleDefaultDistractors(realDefault: string, typeStr: string): [string, string] {
  const trimmed = realDefault.trim();
  if (trimmed === '0' || trimmed === '0.0') return ['1', '-1'];
  if (trimmed === '1' || trimmed === '1.0') return ['0', '255'];
  if (trimmed === '255') return ['1.0', '0'];
  if (trimmed === 'True') return ['False', 'None'];
  if (trimmed === 'False') return ['True', 'None'];
  if (trimmed === 'None') return ['0', 'False'];
  if (trimmed === '-1') return ['0', '1'];
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed);
    const alt1 = Number.isInteger(n) ? String(n === 0 ? 1 : 0) : (n === 0 ? '1.0' : '0.0');
    const alt2 = Number.isInteger(n) ? String(n * 2 || 10) : String((n + 0.5).toFixed(1));
    return [alt1, alt2];
  }
  if (typeStr.includes('str')) return ['""', '"default"'];
  return ['0', 'None'];
}

function makeSiblingFunctionRoleQuestion(
  fn: PbeFunction,
  sameModuleFunctions: PbeFunction[],
  seed: number
): ArenaQuizQuestion {
  // Pick two genuinely different sibling functions in the SAME module (preferring same tier)
  // AND balance their description lengths against `fn.description` according to the anti-length profile!
  const candidates = sameModuleFunctions.filter(
    (other) =>
      other.id !== fn.id &&
      other.description.trim().toLowerCase() !== fn.description.trim().toLowerCase() &&
      other.pairedSymbol !== fn.name &&
      fn.pairedSymbol !== other.name
  );
  const sameTier = candidates.filter((other) => other.tier === fn.tier);
  const pool = sameTier.length >= 2 ? sameTier : candidates;

  const [cTier] = pickAntiLengthProfile(`${fn.id}:siblen:${seed}`);
  const optCorrect =
    cTier === 'short'
      ? truncateText(fn.description, 88)
      : cTier === 'medium'
        ? truncateText(fn.description, 112)
        : truncateText(fn.description, 134);

  const cLen = optCorrect.length;
  const longerPool = pool.filter((o) => truncateText(o.description, 140).length > cLen + 6);
  const shorterPool = pool.filter((o) => truncateText(o.description, 100).length < cLen - 6);

  const h = hashString32(`${fn.id}:sib:${seed}`);
  const norm = (s: string) => s.trim().toLowerCase();
  const pickFrom = (
    arr: PbeFunction[],
    offset: number,
    excludeId?: string,
    excludeDesc?: string
  ): PbeFunction | null => {
    const filtered = arr.filter(
      (x) =>
        (!excludeId || x.id !== excludeId) &&
        (!excludeDesc || norm(x.description) !== excludeDesc)
    );
    if (filtered.length === 0) return null;
    return filtered[(h + offset) % filtered.length];
  };

  let d1: PbeFunction | null = null;
  let d2: PbeFunction | null = null;

  if (cTier === 'short') {
    // Target: correct is shortest -> prefer 2 longer sibling descriptions
    d1 = pickFrom(longerPool, 0) ?? pickFrom(pool, 0);
    const d1Desc = d1 ? norm(d1.description) : undefined;
    d2 = pickFrom(longerPool, 3, d1?.id, d1Desc) ?? pickFrom(pool, 3, d1?.id, d1Desc);
  } else if (cTier === 'medium') {
    // Target: correct is middle -> prefer 1 longer + 1 shorter sibling description
    d1 = pickFrom(longerPool, 1) ?? pickFrom(pool, 1);
    const d1Desc = d1 ? norm(d1.description) : undefined;
    d2 = pickFrom(shorterPool, 2, d1?.id, d1Desc) ?? pickFrom(pool, 4, d1?.id, d1Desc);
  } else {
    // Target: correct is longest -> prefer 2 shorter sibling descriptions
    d1 = pickFrom(shorterPool, 0) ?? pickFrom(pool, 0);
    const d1Desc = d1 ? norm(d1.description) : undefined;
    d2 = pickFrom(shorterPool, 3, d1?.id, d1Desc) ?? pickFrom(pool, 5, d1?.id, d1Desc);
  }

  const maxW1 = cTier === 'long' ? Math.max(48, cLen - 14) : 140;
  const maxW2 = cTier === 'short' ? 140 : Math.max(42, cLen - 18);

  const optWrong1 = d1
    ? truncateText(d1.description, maxW1)
    : `Distrugge tutte le entità attive del modulo ${fn.module} e libera i relativi buffer GPU e le risorse ctypes associate.`;
  let optWrong2 =
    d2 && d2.id !== d1?.id
      ? truncateText(d2.description, maxW2)
      : `Forza un flush sincrono del backbuffer DirectX 12 fino al prossimo V-Sync.`;
  if (norm(optWrong2) === norm(optWrong1) || norm(optWrong2) === norm(optCorrect)) {
    optWrong2 = `Forza un flush sincrono del backbuffer DirectX 12 fino al prossimo V-Sync.`;
  }

  const rawQuestion: ArenaQuizQuestion = {
    id: `fn-${fn.id}-role-${seed}`,
    category: classifyFunctionCategory(fn),
    module: fn.module,
    functionName: fn.name,
    guestFree: isFunctionQuizFreeForGuest(fn),
    sourceLabel: `Ruolo · ${fn.module} · ${fn.name}`,
    question: `All’interno del modulo \`${fn.module}\`, qual è il compito esatto di \`${fn.name}\`?`,
    options: [optCorrect, optWrong1, optWrong2],
    correctIndex: 0,
    explanation: `\`${fn.name}\` (${fn.group}, corsia ${fn.tier}): ${fn.description} ${fn.nativeBehavior ? truncateText(fn.nativeBehavior, 160) : ''}`,
  };

  return shuffleQuestionOptions(rawQuestion, `${fn.id}:role:${seed}`);
}

function makeExactCallQuestion(
  fn: PbeFunction,
  seed: number
): ArenaQuizQuestion {
  const [cTier, d1Tier, d2Tier] = pickAntiLengthProfile(`${fn.id}:calllen:${seed}`);
  const reqParams = fn.params.filter((p) => p.required);
  const reqNames = reqParams.map((p) => p.name);
  const allNames = fn.params.map((p) => p.name);

  let cSet: TieredStatement;
  let w1Set: TieredStatement;
  let w2Set: TieredStatement;

  if (fn.params.length === 0) {
    cSet = {
      short: `\`${fn.name}()\``,
      medium: `\`${fn.name}()\` — chiamata diretta senza argomenti.`,
      long: `\`${fn.name}()\` — va invocata con parentesi vuote (0 parametri in ingresso in \`${fn.module}\`).`,
    };
    w1Set = {
      short: `\`${fn.name}(dx)\``,
      medium: `\`${fn.name}(dx)\` — passando il contesto DirectX 12.`,
      long: `\`${fn.name}(dx, 0)\` — passando il contesto DirectX 12 e un flag intero di sincronizzazione.`,
    };
    w2Set = {
      short: `\`${fn.name}(win, True)\``,
      medium: `\`${fn.name}(win, True)\` — passando l’handle finestra Win32.`,
      long: `\`${fn.name}(win, True)\` — passando obbligatoriamente l’handle della finestra Win32 e il flag attivo.`,
    };
  } else if (fn.tier === 'MAX') {
    const posSample = allNames.slice(0, 4).join(', ') + (allNames.length > 4 ? ', ...' : '');
    const kwSample = `${allNames[0]}=...`;
    cSet = {
      short: `\`${fn.name}(${posSample})\` (solo posizionali).`,
      medium: `\`${fn.name}(${posSample})\` — tutti posizionali C ABI, zero keyword.`,
      long: `\`${fn.name}(${posSample})\` — chiamata posizionale diretta C ABI su \`${fn.dll}\` senza argomenti keyword né valori di default.`,
    };
    w1Set = {
      short: `\`${fn.name}(${kwSample})\` con argomenti keyword.`,
      medium: `\`${fn.name}(${kwSample})\` — passando parametri opzionali per nome.`,
      long: `\`${fn.name}(${kwSample})\` — usando argomenti keyword Python per omettere i parametri opzionali con default automatico.`,
    };
    w2Set = {
      short: `\`${fn.name}()\` senza argomenti (usa i default).`,
      medium: `\`${fn.name}()\` — omettendo gli argomenti perché usa i default del modulo.`,
      long: `\`${fn.name}()\` — invocabile senza argomenti perché il wrapper applica automaticamente i valori di default di \`${fn.module}\`.`,
    };
  } else {
    const previewArgs = (reqNames.length > 0 ? reqNames : allNames.slice(0, 2))
      .slice(0, 4)
      .join(', ') + ((reqNames.length > 4) ? ', ...' : '');
    const missingDesc =
      reqNames.length > 1
        ? `\`${fn.name}(${reqNames[0]})\` omettendo \`${reqNames[1]}\``
        : `\`${fn.name}(${allNames[0]}, ..., extra_flag=99)\``;
    const wrongOrderSample =
      allNames.length >= 2
        ? `\`${fn.name}((${allNames[0]}, ${allNames[1]}))\``
        : `\`${fn.name}([${allNames[0]}])\``;

    cSet = {
      short: `\`${fn.name}(${previewArgs})\` (${reqParams.length} obbl.).`,
      medium: `\`${fn.name}(${previewArgs})\` — rispetta i ${fmtCount(reqParams.length, 'parametro obbligatorio', 'parametri obbligatori')}.`,
      long: `\`${fn.name}(${previewArgs})\` — rispetta ordine e numero dei ${fmtCount(reqParams.length, 'parametro obbligatorio', 'parametri obbligatori')} nella firma di \`${fn.module}\`.`,
    };
    w1Set = {
      short: `${missingDesc}.`,
      medium: `${missingDesc} (il wrapper ignora i campi mancanti o sconosciuti).`,
      long: `${missingDesc}: in Python il wrapper di \`${fn.module}\` accetta automaticamente parametri mancanti o nomi keyword arbitrari.`,
    };
    w2Set = {
      short: `${wrongOrderSample} (tutto in una singola tupla).`,
      medium: `${wrongOrderSample} — impacchettando tutti i parametri in una singola sequenza.`,
      long: `${wrongOrderSample} — passando tutti i parametri raggruppati dentro una singola tupla/lista invece di argomenti separati.`,
    };
  }

  const rawQuestion: ArenaQuizQuestion = {
    id: `fn-${fn.id}-call-${seed}`,
    category: classifyFunctionCategory(fn),
    module: fn.module,
    functionName: fn.name,
    guestFree: isFunctionQuizFreeForGuest(fn),
    sourceLabel: `Chiamata · ${fn.module} · ${fn.name}`,
    question: `Quale forma di chiamata rispetta la firma reale di \`${fn.name}\` (${fn.module}, ${fn.lane.toUpperCase()})?`,
    options: [cSet[cTier], w1Set[d1Tier], w2Set[d2Tier]],
    correctIndex: 0,
    explanation: `Firma verificata: \`${fn.signature}\`. ${fn.tier === 'MAX' ? 'Essendo corsia MAX, accetta solo argomenti posizionali esatti senza keyword né default.' : `Richiede ${fmtCount(reqParams.length, 'parametro obbligatorio', 'parametri obbligatori')} su ${fn.params.length} totali.`}`,
  };

  return shuffleQuestionOptions(rawQuestion, `${fn.id}:call:${seed}`);
}

/**
 * Generates a C-verified, non-trivial quiz question for ANY of the 1,420 functions
 * in `pbeCatalog.json`. Changing `variantSeed` cycles through 5 distinct technical
 * angles (Return convention, ABI/Lane contract, Signature/Defaults, Sibling Role,
 * Exact Call & Parameter Contract) and re-shuffles both option slots and option lengths.
 */
export function buildFunctionQuiz(
  fn: PbeFunction,
  allFunctions: PbeFunction[],
  variantSeed = 0
): ArenaQuizQuestion {
  const baseHash = hashString32(fn.id);
  const angle = (baseHash + Math.abs(variantSeed)) % 5;

  if (angle === 0) {
    return makeReturnConventionQuestion(fn, variantSeed);
  }
  if (angle === 1) {
    return makeLaneAndContractQuestion(fn, variantSeed);
  }
  if (angle === 2) {
    return makeParamsOrRuleQuestion(fn, variantSeed);
  }
  if (angle === 3) {
    const sameModule = allFunctions.filter((other) => other.module === fn.module);
    return makeSiblingFunctionRoleQuestion(fn, sameModule, variantSeed);
  }

  return makeExactCallQuestion(fn, variantSeed);
}

/**
 * Builds the complete per-function quiz bank covering 100% of `allFunctions`
 * (all 1,420 functions across all 12 modules) with O(N) module indexing.
 */
export function buildAllFunctionQuizzes(
  allFunctions: PbeFunction[],
  variantSeed = 0
): ArenaQuizQuestion[] {
  const byModule = new Map<string, PbeFunction[]>();
  for (const fn of allFunctions) {
    const list = byModule.get(fn.module);
    if (list) list.push(fn);
    else byModule.set(fn.module, [fn]);
  }

  return allFunctions.map((fn) => {
    const baseHash = hashString32(fn.id);
    const angle = (baseHash + Math.abs(variantSeed)) % 5;
    if (angle === 0) return makeReturnConventionQuestion(fn, variantSeed);
    if (angle === 1) return makeLaneAndContractQuestion(fn, variantSeed);
    if (angle === 2) return makeParamsOrRuleQuestion(fn, variantSeed);
    if (angle === 3) return makeSiblingFunctionRoleQuestion(fn, byModule.get(fn.module) ?? [], variantSeed);
    return makeExactCallQuestion(fn, variantSeed);
  });
}
