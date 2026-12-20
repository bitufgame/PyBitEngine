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
 * without depending on Math.random() during render or tests.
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
  const h = hashString32(`${salt}|${question.options[0]}|${question.options[1]}|${question.options[2]}`);
  // Mix upper & lower bits so sequential numeric salts spread evenly over all 6 permutations
  const permIndex = ((h ^ (h >>> 13) ^ (h >>> 7)) >>> 0) % PERMUTATIONS_3.length;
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
 * NORMAL non-batch APIs; signing in with Google unlocks all 1,280 functions.
 */
export function isFunctionQuizFreeForGuest(fn: Pick<PbeFunction, 'module' | 'tier' | 'isBatch'>): boolean {
  return (
    fn.tier === 'NORMAL' &&
    !fn.isBatch &&
    (fn.module === 'PBE_WINDOW' || fn.module === 'PBE_RECT')
  );
}

const RETURN_CONVENTION_STATEMENTS: Record<ReturnConventionId, string> = {
  void: 'Non restituisce alcun valore utile (None / void): l’esito non va confrontato con un codice numerico.',
  dx12_bool_1_ok: 'Usa la convenzione booleana DX12: restituisce 1 in caso di successo e 0 in caso di errore (opposto a PBE_OK = 0).',
  pbe_ok_0: 'Usa la convenzione PBE C: restituisce 0 (PBE_OK) in caso di successo e un intero negativo PBE_ERR_* in caso di errore.',
  batch_count: 'Restituisce un intero >= 0 con il numero di elementi applicati correttamente, oppure un intero negativo (< 0) su errore di validazione.',
  win32_error_0: 'Usa i codici Win32: restituisce 0 (ERROR_SUCCESS) su successo e un codice errore positivo (> 0) su fallimento.',
  bool_predicate: 'Restituisce un booleano Python (True / False) verificabile direttamente in un if.',
  c_bool_1_0: 'Usa un predicato intero C: restituisce 1 quando la condizione è vera e 0 quando è falsa.',
  event_id: 'Restituisce un ID uint64 > 0 dell’evento registrato (da usare poi per rimuoverlo), oppure 0 se la registrazione fallisce.',
  handle: 'Restituisce un handle nativo opaco non nullo (truthy) se la creazione riesce, oppure None / 0 (NULL) in caso di errore.',
  hresult: 'Restituisce un codice HRESULT Win32 / DXGI (0 = S_OK; valori negativi o con bit alto = fallimento DXGI).',
  buffer_or_value: 'Restituisce direttamente il dato, valore calcolato o buffer allocato invece di un codice stato PBE_OK.',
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

  const correctOption =
    conv.id === 'buffer_or_value'
      ? `Restituisce direttamente il dato di tipo ${fn.returnType}: ${truncateText(fn.returnDescription, 96)}`
      : RETURN_CONVENTION_STATEMENTS[conv.id];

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
      RETURN_CONVENTION_STATEMENTS[d1],
      RETURN_CONVENTION_STATEMENTS[d2],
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

  let correct = '';
  let wrong1 = '';
  let wrong2 = '';
  let explanation = '';

  if (fn.wrapperKind === 'max-allocator') {
    correct = `È un allocatore MAX ctypes: crea un buffer nativo riutilizzabile fuori dal game loop senza allocazioni per-frame.`;
    wrong1 = `È un wrapper NORMAL ad alto livello che converte automaticamente liste Python e applica valori di default.`;
    wrong2 = `È una funzione di disegno immediato che invia direttamente una draw call DirectX 12 al backbuffer.`;
    explanation = `\`${fn.name}\` appartiene agli allocatori MAX (\`${fn.module}\`): prepara un buffer ctypes riutilizzabile una sola volta prima del loop per alimentare le corsie Batch/MAX a zero allocazioni.`;
  } else if (fn.tier === 'MAX' && fn.isBatch) {
    correct = `Corsia MAX · BATCH: puntatore ctypes diretto (${fmtCount(fn.params.length, 'argomento posizionale', 'argomenti posizionali')} ABI C, 0 default) pensato per buffer contigui senza overhead Python.`;
    wrong1 = `Corsia NORMAL · BATCH: accetta liste Python eterogenee, argomenti keyword opzionali e converte automaticamente float e tuple.`;
    wrong2 = `Corsia MAX singola: opera su un solo ID per chiamata e richiede un ciclo for Python per aggiornare più entità.`;
    explanation = `\`${fn.name}\` è una corsia MAX · BATCH in \`${fn.dll}\`${fn.pairedSymbol ? ` (abbinata al wrapper \`${fn.pairedSymbol}\`)` : ''}: elimina il wrapper Python e accetta solo ${fmtCount(fn.params.length, 'parametro posizionale', 'parametri posizionali')} C ABI senza default.`;
  } else if (fn.tier === 'MAX') {
    correct = `Puntatore ctypes diretto MAX alla DLL (${fmtCount(fn.params.length, 'argomento posizionale', 'argomenti posizionali')} C ABI, 0 valori di default, nessun overhead del wrapper Python).`;
    wrong1 = `Wrapper Python NORMAL con parametri opzionali precompilati e argomenti keyword per tutti i campi secondari.`;
    wrong2 = `Funzione Batch vettoriale che accetta esclusivamente array contigui di centinaia di entità per chiamata.`;
    explanation = `\`${fn.name}\` è esposta come puntatore diretto MAX su \`${fn.dll}\`${fn.pairedSymbol ? ` (versione comoda: \`${fn.pairedSymbol}\`)` : ''}: devi passare ${fn.params.length === 1 ? 'il parametro posizionale' : `tutti i ${fn.params.length} parametri posizionali`} rispettando i tipi C ABI.`;
  } else if (fn.isBatch) {
    correct = `Corsia NORMAL · BATCH: esegue l’operazione su sequenze/liste Python in una singola chiamata nativa (${fmtCount(requiredCount, 'obbligatorio', 'obbligatori')}, ${fmtCount(optionalCount, 'con default', 'con default')}).`;
    wrong1 = `Puntatore C diretto MAX senza valori di default: rifiuta liste Python e accetta esclusivamente puntatori ctypes grezzi.`;
    wrong2 = `Funzione singola che esegue il flush della GPU e presenta il frame su schermo al termine della chiamata.`;
    explanation = `\`${fn.name}\` è un wrapper NORMAL · BATCH (${fmtCount(requiredCount, 'parametro obbligatorio', 'parametri obbligatori')}, ${fmtCount(optionalCount, 'opzionale', 'opzionali')})${fn.pairedSymbol ? ` con controparte diretta \`${fn.pairedSymbol}\`` : ''}: abbatte l’overhead del loop Python elaborando più elementi in un solo passaggio C.`;
  } else {
    const pairHint = fn.pairedSymbol
      ? ` ed è abbinata al puntatore diretto MAX \`${fn.pairedSymbol}\``
      : '';
    correct = `Wrapper Python NORMAL con ${fmtCount(requiredCount, 'parametro obbligatorio', 'parametri obbligatori')} e ${fmtCount(optionalCount, 'opzionale', 'opzionali')} con stato di default (validazione e conversione verso ${fn.dll}).`;
    wrong1 = `Puntatore ctypes diretto MAX: non supporta valori di default né argomenti keyword e richiede buffer C pre-allocati.`;
    wrong2 = `Operazione BATCH multi-entità: accetta solo array ctypes di ID e non può essere chiamata su una singola entità.`;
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
    options: [correct, wrong1, wrong2],
    correctIndex: 0,
    explanation,
  };

  return shuffleQuestionOptions(rawQuestion, `${fn.id}:lane:${seed}`);
}

function makeParamsOrRuleQuestion(
  fn: PbeFunction,
  seed: number
): ArenaQuizQuestion {
  const optionalParams = fn.params.filter((p) => !p.required && p.defaultValue !== null);
  const firstOpt = optionalParams[0];

  if (firstOpt && firstOpt.defaultValue !== null) {
    const realDef = firstOpt.defaultValue;
    const altDefaults = buildPlausibleDefaultDistractors(realDef, firstOpt.type);
    const rawQuestion: ArenaQuizQuestion = {
      id: `fn-${fn.id}-def-${seed}`,
      category: classifyFunctionCategory(fn),
      module: fn.module,
      functionName: fn.name,
      guestFree: isFunctionQuizFreeForGuest(fn),
      sourceLabel: `Parametri · ${fn.module} · ${fn.name}`,
      question: `Nella firma Python di \`${fn.name}\`, se ometti il parametro opzionale \`${firstOpt.name}\` (${firstOpt.type}), quale valore di default applica il wrapper?`,
      options: [
        `Usa il valore di default ${realDef}.`,
        `Usa il valore di default ${altDefaults[0]}.`,
        `Nessun default: \`${firstOpt.name}\` è obbligatorio e solleva TypeError se omesso.`,
      ],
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
    const rawQuestion: ArenaQuizQuestion = {
      id: `fn-${fn.id}-sig-${seed}`,
      category: classifyFunctionCategory(fn),
      module: fn.module,
      functionName: fn.name,
      guestFree: isFunctionQuizFreeForGuest(fn),
      sourceLabel: `Firma · ${fn.module} · ${fn.name}`,
      question: `Quale dettaglio sulla firma e sui parametri di \`${fn.name}\` è esatto?`,
      options: [
        `Richiede ${fmtCount(requiredCount, 'parametro obbligatorio', 'parametri obbligatori')} su ${totalCount} ${totalCount === 1 ? 'totale' : 'totali'}; il primo parametro è \`${firstParam.name}\` (${firstParam.type}).`,
        `Richiede ${fmtCount(wrongCountA, 'parametro obbligatorio', 'parametri obbligatori')} e accetta solo una tupla configurazione come primo argomento.`,
        `Richiede ${fmtCount(wrongCountB, 'parametro obbligatorio', 'parametri obbligatori')} e consente di omettere \`${firstParam.name}\` usando None come default.`,
      ],
      correctIndex: 0,
      explanation: `Firma esatta: \`${fn.signature}\`. Primo parametro: \`${firstParam.name}\` (${firstParam.type}) — ${truncateText(firstParam.description, 130)}.`,
    };
    return shuffleQuestionOptions(rawQuestion, `${fn.id}:sig:${seed}`);
  }

  // Zero-parameter function: test paired symbol / native behavior / zero-arg contract
  const rawQuestion: ArenaQuizQuestion = {
    id: `fn-${fn.id}-zero-${seed}`,
    category: classifyFunctionCategory(fn),
    module: fn.module,
    functionName: fn.name,
    guestFree: isFunctionQuizFreeForGuest(fn),
    sourceLabel: `Firma · ${fn.module} · ${fn.name}`,
    question: `Come va invocata correttamente \`${fn.name}\` in \`${fn.module}\`?`,
    options: [
      `Senza alcun parametro (0 argomenti): ${truncateText(fn.description, 95)}`,
      `Passando obbligatoriamente l’handle della finestra win come primo argomento posizionale.`,
      `Passando l’handle DX12 e il delta time dt in secondi ad ogni frame.`,
    ],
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
  // so distractors look realistic and cannot be ruled out just by prefix!
  const candidates = sameModuleFunctions.filter(
    (other) =>
      other.id !== fn.id &&
      other.description.trim().toLowerCase() !== fn.description.trim().toLowerCase() &&
      other.pairedSymbol !== fn.name &&
      fn.pairedSymbol !== other.name
  );
  const sameTier = candidates.filter((other) => other.tier === fn.tier);
  const pool = sameTier.length >= 2 ? sameTier : candidates;

  const h = hashString32(`${fn.id}:sib:${seed}`);
  const d1 = pool.length > 0 ? pool[h % pool.length] : null;
  const d2 =
    pool.length > 1
      ? pool[(h + 1 + ((h >>> 8) % Math.max(1, pool.length - 1))) % pool.length]
      : null;

  const optCorrect = truncateText(fn.description, 128);
  const optWrong1 = d1
    ? truncateText(d1.description, 128)
    : `Distrugge tutte le entità attive del modulo ${fn.module} e libera i relativi buffer GPU.`;
  const optWrong2 =
    d2 && d2.id !== d1?.id
      ? truncateText(d2.description, 128)
      : `Forza un flush sincrono del backbuffer DirectX 12 bloccando il thread fino al prossimo V-Sync.`;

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

/**
 * Generates a C-verified, non-trivial quiz question for ANY of the 1,280 functions
 * in `pbeCatalog.json`. Changing `variantSeed` cycles through 4 distinct technical
 * angles (Return convention, ABI/Lane contract, Signature/Defaults, Sibling Role)
 * and re-shuffles the option slots.
 */
export function buildFunctionQuiz(
  fn: PbeFunction,
  allFunctions: PbeFunction[],
  variantSeed = 0
): ArenaQuizQuestion {
  const baseHash = hashString32(fn.id);
  const angle = (baseHash + Math.abs(variantSeed)) % 4;

  if (angle === 0) {
    return makeReturnConventionQuestion(fn, variantSeed);
  }
  if (angle === 1) {
    return makeLaneAndContractQuestion(fn, variantSeed);
  }
  if (angle === 2) {
    return makeParamsOrRuleQuestion(fn, variantSeed);
  }

  const sameModule = allFunctions.filter((other) => other.module === fn.module);
  return makeSiblingFunctionRoleQuestion(fn, sameModule, variantSeed);
}

/**
 * Builds the complete per-function quiz bank covering 100% of `allFunctions`
 * (all 1,280 functions across all 12 modules) with O(N) module indexing.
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
    const angle = (baseHash + Math.abs(variantSeed)) % 4;
    if (angle === 0) return makeReturnConventionQuestion(fn, variantSeed);
    if (angle === 1) return makeLaneAndContractQuestion(fn, variantSeed);
    if (angle === 2) return makeParamsOrRuleQuestion(fn, variantSeed);
    return makeSiblingFunctionRoleQuestion(fn, byModule.get(fn.module) ?? [], variantSeed);
  });
}
