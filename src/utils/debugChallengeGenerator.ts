import type { PbeFunction, PbeParam } from '../types/catalog';
import { DEBUG_CHALLENGES, DebugChallenge, DebugChallengeLevel } from '../data/debugChallengesData';
import { getReturnConvention } from './returnConvention';
import { hashString32 } from './functionQuizEngine';

/**
 * Generates a plausible realistic Python sample literal for any PyBitEngine parameter.
 */
export function sampleValueForParam(param: PbeParam): string {
  const n = param.name.toLowerCase();
  const t = param.type.toLowerCase();

  if (param.defaultValue && param.defaultValue !== 'None' && param.defaultValue.length <= 24) {
    return param.defaultValue;
  }
  if (n === 'dx') return 'dx';
  if (n === 'win' || n === 'window' || n === 'hwnd' || n === 'parent') return 'win';
  if (n === 'cursor' || n === 'cursor_id') return 'PBE_CURSOR_HAND';
  if (n === 'out_cursor_id' || n === 'out_x' || n === 'out_y') return 'out_val';
  if (n === 'object_type' || n === 'widget_type') return 'PBE_WIDGET_RECT';
  if (n === 'event' && t.includes('int')) return 'MOUSE_PRESS';
  if (n === 'button') return 'MOUSE_LEFT';
  if (n === 'user_data') return 'None';
  if (n === 'rects') return '[(24, 60, 616, 356)]';
  if (n === 'ids') return '[10, 11]';
  if (
    n === 'id' ||
    n === 'rect_id' ||
    n === 'text_id' ||
    n === 'sprite_id' ||
    n === 'gif_id' ||
    n === 'line_id' ||
    n === 'object_id' ||
    n.endsWith('_id') ||
    n === 'target_id' ||
    n === 'src_id' ||
    n === 'dst_id'
  ) {
    return '10';
  }
  if (n === 'tex_id' || n === 'texture_id' || n === 'tex') return 'tex';
  if (n === 'track' || n === 'track_id' || n === 'voice' || n === 'voice_id') return 'track';
  if (n === 'x' || n === 'x0' || n === 'x1' || n === 'cx') return '120.0';
  if (n === 'y' || n === 'y0' || n === 'y1' || n === 'cy') return '180.0';
  if (n === 'x2') return '320.0';
  if (n === 'y2') return '220.0';
  if (n === 'w' || n === 'width') return '96.0';
  if (n === 'h' || n === 'height') return '64.0';
  if (n === 'r' || n === 'red') return '0.25';
  if (n === 'g' || n === 'green') return '0.75';
  if (n === 'b' || n === 'blue') return '0.96';
  if (n === 'a' || n === 'alpha' || n === 'opacity') return '1.0';
  if (n === 'radius' || n === 'rad' || n === 'corner_radius') return '12.0';
  if (n === 'speed' || n === 'vx' || n === 'vy') return '240.0';
  if (n === 'angle' || n === 'rotation' || n === 'angle_deg' || n === 'deg') return '15.0';
  if (n === 'z' || n === 'z_order') return '10';
  if (n === 'count' || n === 'slots' || n === 'n' || n === 'size') return '64';
  if (n === 'text' || n === 'label' || n === 'title') return '"PyBitEngine"';
  if (n === 'font' || n === 'font_name') return '"Segoe UI"';
  if (n === 'path' || n === 'file' || n === 'filename') return '"asset.cur"';
  if (n.includes('callback') || n === 'cb' || n === 'fn' || n === 'func') return 'on_event';
  if (n === 'points' || n === 'pts') return '[(100.0, 100.0), (240.0, 160.0)]';
  if (n === 'stops') return '[(0.0, (0.2, 0.8, 1.0, 1.0)), (1.0, (1.0, 0.4, 0.6, 1.0))]';
  if (n === 'enabled' || n === 'visible' || n === 'loop' || n === 'filled' || t.includes('bool')) {
    return 'True';
  }
  if (t.includes('c_void_p') || t.includes('pointer') || t.includes('array') || n.includes('buf') || n.includes('ptr')) {
    return 'buf';
  }
  if (t.includes('str')) return '"demo"';
  if (t.includes('float') || t.includes('double')) return '1.0';
  if (t.includes('int') || t.includes('uint') || t.includes('dword')) return '1';
  if (t.includes('list') || t.includes('seq') || t.includes('tuple')) return '[10, 20]';
  return '0';
}

function classifyDebugLevel(fn: PbeFunction): DebugChallengeLevel {
  if (fn.tier === 'MAX' || fn.isBatch || fn.module === 'PBE_PACK') return 'Avanzato';
  if (fn.dimension === '2.5d' || fn.module === 'PBE_DX12' || fn.module === 'PBE_WORLD' || fn.module === 'PBE_PARTICLE') {
    return 'Intermedio';
  }
  return 'Base';
}

function shuffle4(
  options: [string, string, string, string],
  correctIndex: 0 | 1 | 2 | 3,
  salt: string,
): { options: [string, string, string, string]; correctIndex: 0 | 1 | 2 | 3 } {
  const perms: ReadonlyArray<[0 | 1 | 2 | 3, 0 | 1 | 2 | 3, 0 | 1 | 2 | 3, 0 | 1 | 2 | 3]> = [
    [0, 1, 2, 3],
    [1, 0, 3, 2],
    [2, 3, 0, 1],
    [3, 2, 1, 0],
    [1, 2, 3, 0],
    [2, 0, 3, 1],
    [3, 1, 0, 2],
    [0, 3, 1, 2],
  ];
  const h = hashString32(salt);
  const perm = perms[h % perms.length];
  return {
    options: [options[perm[0]], options[perm[1]], options[perm[2]], options[perm[3]]],
    correctIndex: perm.indexOf(correctIndex) as 0 | 1 | 2 | 3,
  };
}

/**
 * Builds ALL applicable real-API debugging challenge cases for a single PyBitEngine function:
 * - Case 1 (`maxkw`): MAX direct DLL pointer passed keyword arguments
 * - Case 2 (`rgb255`): Normalized float RGBA color parameter passed 0..255 values
 * - Case 3 (`arity`): Missing required parameter (`dx` or last required arg)
 * - Case 4 (`kwonly`): Keyword-only parameter passed positionally
 * - Case 5 (`ret`): Return value convention inversion (always generated for every API)
 */
export function buildApiDebugChallengesForFunction(fn: PbeFunction): DebugChallenge[] {
  const reqParams = fn.params.filter((p) => p.required);
  const reqArgs = reqParams.map((p) => sampleValueForParam(p));
  const goodCall = `${fn.name}(${reqArgs.join(', ')})`;
  const level = classifyDebugLevel(fn);
  const conv = getReturnConvention(fn);
  const cases: DebugChallenge[] = [];

  // Case 1: MAX direct DLL function called with Python keyword arguments
  if (fn.tier === 'MAX' && reqParams.length >= 1) {
    const kwArgs = reqParams.map((p, idx) => `${p.name}=${reqArgs[idx]}`).join(', ');
    const buggyCode = `from PyBitEngine import ${fn.name}\n\n# Chiamata corsia MAX diretta alla DLL ${fn.dll}\nres = ${fn.name}(${kwArgs})`;
    const fixedCode = `from PyBitEngine import ${fn.name}\n\n# Corsia MAX: argomenti posizionali puri secondo ABI C\nres = ${goodCall}`;
    const rawOpts: [string, string, string, string] = [
      `${fn.name} è un puntatore ctypes diretto della corsia MAX (${fn.dll}): accetta solo argomenti posizionali nell’ordine C ABI, mai keyword arguments.`,
      `Manca l’import di PBE_OK nella prima riga.`,
      `I puntatori della corsia MAX non possono salvare il risultato nella variabile res.`,
      `La funzione ${fn.name} richiede obbligatoriamente una tupla annidata come unico argomento.`,
    ];
    const sh = shuffle4(rawOpts, 0, `${fn.id}:maxkw`);
    cases.push({
      id: `api-dbg-${fn.id}-maxkw`,
      title: `${fn.name} · Trappola ABI MAX`,
      level,
      module: fn.module,
      cSourceRef: `${fn.dll} · ${fn.cExport || fn.name}`,
      guestFree: false,
      curated: false,
      symptom: `Python solleva TypeError ("takes no keyword arguments") quando chiami ${fn.name}.`,
      buggyCode,
      bugLineIndex: 3,
      question: `Perché la chiamata a \`${fn.name}\` solleva TypeError in corsia MAX?`,
      options: sh.options,
      correctIndex: sh.correctIndex,
      explanation: `In ${fn.module}, \`${fn.name}\` è esposta come puntatore diretto C (${fn.dll}) per eliminare l’overhead Python: devi passare i ${reqParams.length} parametri solo in modo posizionale (${goodCall})${fn.pairedSymbol ? `, oppure usare il wrapper NORMAL \`${fn.pairedSymbol}\`` : ''}.`,
      fixedCode,
      relatedApi: fn.name,
    });
  }

  // Case 2: Color parameter r/g/b passed 255 instead of 0.0..1.0
  const colorIdx = reqParams.findIndex(
    (p) => (p.name === 'r' || p.name === 'g' || p.name === 'b') && p.type.toLowerCase().includes('float'),
  );
  if (colorIdx !== -1) {
    const badArgs = [...reqArgs];
    for (let i = colorIdx; i < Math.min(reqParams.length, colorIdx + 3); i++) {
      if (['r', 'g', 'b'].includes(reqParams[i].name)) {
        badArgs[i] = i === colorIdx ? '255.0' : i === colorIdx + 1 ? '180.0' : '64.0';
      }
    }
    const buggyCode = `from PyBitEngine import ${fn.name}\n\n# Tentativo di colore arancione RGB 0..255\n${fn.name}(${badArgs.join(', ')})`;
    const fixedCode = `from PyBitEngine import ${fn.name}\n\n# Canali colore normalizzati DirectX 12 [0.0 .. 1.0]\n${goodCall}`;
    const rawOpts: [string, string, string, string] = [
      `I canali colore RGB in ${fn.name} sono float normalizzati [0.0..1.0], non [0..255]: passare 255.0/180.0/64.0 satura a bianco HDR.`,
      `${fn.name} accetta solo codici esadecimali come "#FFAA40".`,
      `I parametri colore devono essere sempre numeri negativi.`,
      `Bisogna passare prima alpha e poi r, g, b.`,
    ];
    const sh = shuffle4(rawOpts, 0, `${fn.id}:rgb255`);
    cases.push({
      id: `api-dbg-${fn.id}-rgb255`,
      title: `${fn.name} · Canali RGB 0–255`,
      level,
      module: fn.module,
      cSourceRef: `${fn.dll} · ${fn.cExport || fn.name}`,
      guestFree: false,
      curated: false,
      symptom: `Il colore applicato da ${fn.name} appare bruciato / bianco accecante sullo schermo.`,
      buggyCode,
      bugLineIndex: 3,
      question: `Qual è l’errore nei valori passati a \`${fn.name}\`?`,
      options: sh.options,
      correctIndex: sh.correctIndex,
      explanation: `DirectX 12 lavora con canali colore float normalizzati tra 0.0 e 1.0 (valori > 1.0 entrano in regime HDR). Dividi sempre i valori 0–255 per 255.0 prima di passarli a \`${fn.name}\`.`,
      fixedCode,
      relatedApi: fn.name,
    });
  }

  // Case 3: Missing required parameter (omitting `dx` or last required parameter)
  if (reqParams.length >= 2) {
    const omitsDx = reqParams[0].name === 'dx';
    const missingParam = omitsDx ? reqParams[0] : reqParams[reqParams.length - 1];
    const badArgs = omitsDx ? reqArgs.slice(1) : reqArgs.slice(0, -1);
    const buggyCode = `from PyBitEngine import ${fn.name}\n\n# Chiamata incompleta su ${fn.module}\nres = ${fn.name}(${badArgs.join(', ')})`;
    const fixedCode = `from PyBitEngine import ${fn.name}\n\n# Tutti i ${reqParams.length} parametri obbligatori presenti\nres = ${goodCall}`;
    const rawOpts: [string, string, string, string] = [
      omitsDx
        ? `Manca il primo parametro obbligatorio \`dx\` (handle del renderer DirectX 12 restituito da FDx12Init).`
        : `Manca il parametro obbligatorio \`${missingParam.name}\` (${missingParam.type}): \`${fn.name}\` richiede almeno ${reqParams.length} argomenti.`,
      `I parametri opzionali vanno sempre passati prima di quelli obbligatori.`,
      `${fn.name} va importata da PyBitEngine.internal invece che da PyBitEngine.`,
      `Il valore di ritorno di ${fn.name} non può essere assegnato a una variabile.`,
    ];
    const sh = shuffle4(rawOpts, 0, `${fn.id}:arity`);
    cases.push({
      id: `api-dbg-${fn.id}-arity`,
      title: `${fn.name} · Parametro \`${missingParam.name}\` mancante`,
      level,
      module: fn.module,
      cSourceRef: `${fn.dll} · ${fn.cExport || fn.name}`,
      guestFree: false,
      curated: false,
      symptom: `Python solleva TypeError: missing required positional argument '${missingParam.name}'.`,
      buggyCode,
      bugLineIndex: 3,
      question: `Perché la chiamata a \`${fn.name}\` solleva TypeError?`,
      options: sh.options,
      correctIndex: sh.correctIndex,
      explanation: `La firma esatta è \`${fn.signature}\`: \`${missingParam.name}\` (${missingParam.type}) è obbligatorio (${missingParam.description}).`,
      fixedCode,
      relatedApi: fn.name,
    });
  }

  // Case 4: Keyword-only parameter passed positionally on NORMAL wrappers
  const kwOnlyParam = fn.tier !== 'MAX' ? fn.params.find((p) => p.keywordOnly) : undefined;
  if (kwOnlyParam) {
    const posParams = fn.params.filter((p) => !p.keywordOnly);
    const posArgs = posParams.map((p) => sampleValueForParam(p));
    const kwVal = sampleValueForParam(kwOnlyParam);
    const buggyCode = `from PyBitEngine import ${fn.name}\n\n# Passaggio posizionale di un parametro keyword-only (*, ${kwOnlyParam.name}=...)\nres = ${fn.name}(${[...posArgs, kwVal].join(', ')})`;
    const fixedCode = `from PyBitEngine import ${fn.name}\n\n# Il parametro dopo \`*\` va passato esplicitamente per nome\nres = ${fn.name}(${[...posArgs, `${kwOnlyParam.name}=${kwVal}`].join(', ')})`;
    const rawOpts: [string, string, string, string] = [
      `Nella firma Python di \`${fn.name}\`, \`${kwOnlyParam.name}\` compare dopo \`*\` (keyword-only): va passato per nome (\`${kwOnlyParam.name}=...\`), mai posizionalmente.`,
      `${fn.name} accetta solo argomenti stringa UTF-8.`,
      `I parametri dopo \`*\` vanno racchiusi dentro una lista Python.`,
      `${fn.name} non supporta alcun argomento keyword.`,
    ];
    const sh = shuffle4(rawOpts, 0, `${fn.id}:kwonly`);
    cases.push({
      id: `api-dbg-${fn.id}-kwonly`,
      title: `${fn.name} · Parametro keyword-only \`${kwOnlyParam.name}\``,
      level,
      module: fn.module,
      cSourceRef: `${fn.dll} · ${fn.cExport || fn.name}`,
      guestFree: false,
      curated: false,
      symptom: `Python solleva TypeError: ${fn.name}() takes ${posParams.length} positional arguments but ${posParams.length + 1} were given.`,
      buggyCode,
      bugLineIndex: 3,
      question: `Perché l’argomento extra per \`${kwOnlyParam.name}\` solleva TypeError in \`${fn.name}\`?`,
      options: sh.options,
      correctIndex: sh.correctIndex,
      explanation: `Firma reale: \`${fn.signature}\`. Ogni parametro dopo \`*\` in Python è keyword-only e deve essere passato come \`${kwOnlyParam.name}=${kwVal}\`.`,
      fixedCode,
      relatedApi: fn.name,
    });
  }

  // Case 5: Return convention bug (always applicable to EVERY API)
  let buggyCheckLine: string;
  let fixedCheckLine: string;
  let symptom: string;
  let correctReason: string;
  let extraImport = '';

  if (conv.id === 'dx12_bool_1_ok' || conv.id === 'c_bool_1_0') {
    extraImport = ', PBE_OK';
    buggyCheckLine = `if res != PBE_OK:\n    print("Errore!")`;
    fixedCheckLine = `if not res:\n    print("Errore!")`;
    symptom = `Il codice stampa "Errore!" proprio quando \`${fn.name}\` riesce (res = 1).`;
    correctReason = `${fn.name} usa la convenzione booleana 1 = OK / 0 = fallimento (${conv.label}), NON PBE_OK = 0: controlla con \`if not res:\`.`;
  } else if (conv.id === 'pbe_ok_0') {
    buggyCheckLine = `if not res:\n    print("Errore!")`;
    fixedCheckLine = `if res != PBE_OK:\n    print("Errore:", res)`;
    symptom = `Il ramo di errore scatta anche quando \`${fn.name}\` ha avuto successo (res = 0).`;
    correctReason = `${fn.name} restituisce 0 (PBE_OK) in caso di successo e < 0 su errore: in Python 0 è falsy, quindi \`if not res:\` inverte successo ed errore!`;
  } else if (conv.id === 'win32_error_0') {
    buggyCheckLine = `if res < 0:\n    print("Errore Win32!")`;
    fixedCheckLine = `if res != 0:\n    print("Errore Win32:", res)`;
    symptom = `Il controllo \`res < 0\` non intercetta mai gli errori Win32 restituiti da \`${fn.name}\`.`;
    correctReason = `${fn.name} restituisce un codice Win32 (\`DWORD\`): 0 = ERROR_SUCCESS e > 0 = errore (mai negativo). Controlla con \`if res != 0:\`.`;
  } else if (conv.id === 'bool_predicate') {
    extraImport = ', PBE_OK';
    buggyCheckLine = `if res == PBE_OK:\n    print("Condizione vera!")`;
    fixedCheckLine = `if res:\n    print("Condizione vera!")`;
    symptom = `Il ramo \`if res == PBE_OK:\` scatta quando \`${fn.name}\` restituisce False (perché False == 0 in Python!).`;
    correctReason = `${fn.name} restituisce un booleano Python (\`True\` / \`False\`): poiché \`False == 0\` (\`PBE_OK\`), confrontarlo con \`PBE_OK\` inverte completamente il predicato! Usa \`if res:\`.`;
  } else if (conv.id === 'batch_count') {
    extraImport = ', PBE_OK';
    buggyCheckLine = `if res != PBE_OK:\n    print("Batch fallito!")`;
    fixedCheckLine = `if res < 0:\n    print("Batch fallito:", res)`;
    symptom = `Il controllo segnala errore anche quando il batch ha aggiornato correttamente tutti gli elementi (res > 0).`;
    correctReason = `${fn.name} restituisce il conteggio >= 0 degli elementi applicati (oppure < 0 su errore): confrontare con PBE_OK (0) segnala errore su ogni batch valido!`;
  } else if (conv.id === 'handle' || conv.id === 'event_id') {
    extraImport = ', PBE_OK';
    buggyCheckLine = `if res != PBE_OK:\n    print("Creazione fallita!")`;
    fixedCheckLine = `if not res:\n    print("Creazione fallita!")`;
    symptom = `Il programma pensa che \`${fn.name}\` sia fallita anche quando restituisce un handle/ID valido non nullo.`;
    correctReason = `${fn.name} restituisce un handle/ID valido non nullo (${conv.label}) e None/0 in caso di errore: controlla con \`if not res:\`, non \`res != PBE_OK\`.`;
  } else if (conv.id === 'void') {
    extraImport = ', PBE_OK';
    buggyCheckLine = `if res != PBE_OK:\n    print("Operazione fallita!")`;
    fixedCheckLine = `# ${fn.name} restituisce None (void): nessun codice numerico da confrontare`;
    symptom = `Il ramo di errore viene eseguito sempre perché res vale None.`;
    correctReason = `${fn.name} ha ritorno void/None (${conv.label}): confrontare None con PBE_OK (0) è sempre True!`;
  } else if (conv.id === 'hresult') {
    buggyCheckLine = `if not res:\n    print("Errore DXGI!")`;
    fixedCheckLine = `if res < 0:\n    print("Errore HRESULT:", hex(res))`;
    symptom = `Il ramo di errore scatta proprio quando \`${fn.name}\` restituisce S_OK (0).`;
    correctReason = `${fn.name} restituisce un HRESULT Win32/DXGI (0 = S_OK, < 0 = errore): in Python 0 è falsy, quindi usa \`if res < 0:\` (o \`res != 0\`).`;
  } else {
    buggyCheckLine = `if not res:\n    print("Errore o valore mancante!")`;
    fixedCheckLine = `# Verifica secondo contratto reale (${conv.label}): ${conv.checkSnippet}`;
    symptom = `Il controllo falsy \`if not res:\` su \`${fn.name}\` può confondere valori validi (es. 0 o lista vuota) con un fallimento.`;
    correctReason = `${fn.name} restituisce direttamente \`${fn.returnType}\` (${conv.label}): il controllo sicuro è \`${conv.checkSnippet}\`.`;
  }

  const fixedExtraImport = conv.id === 'pbe_ok_0' ? ', PBE_OK' : '';
  const buggyCode = `from PyBitEngine import ${fn.name}${extraImport}\n\nres = ${goodCall}\n${buggyCheckLine}`;
  const fixedCode = `from PyBitEngine import ${fn.name}${fixedExtraImport}\n\nres = ${goodCall}\n${fixedCheckLine}`;

  const rawOpts: [string, string, string, string] = [
    correctReason,
    `Devi chiamare ${fn.name} due volte di fila prima di controllare res.`,
    `${fn.name} appartiene a ${fn.module === 'PBE_DX12' ? 'PBE_AUDIO' : 'PBE_DX12'} e non può essere importata da PyBitEngine.`,
    `Il risultato di ${fn.name} è sempre una stringa JSON da decodificare.`,
  ];
  const sh = shuffle4(rawOpts, 0, `${fn.id}:ret`);

  cases.push({
    id: `api-dbg-${fn.id}-ret`,
    title: `${fn.name} · Controllo Ritorno`,
    level,
    module: fn.module,
    cSourceRef: `${fn.dll} · ${fn.cExport || fn.name}`,
    guestFree: false,
    curated: false,
    symptom,
    buggyCode,
    bugLineIndex: 3,
    question: `Qual è il bug nel controllo del valore restituito da \`${fn.name}\`?`,
    options: sh.options,
    correctIndex: sh.correctIndex,
    explanation: `\`${fn.name}\` (${fn.module}) restituisce \`${fn.returnType}\` — ${conv.label}. Controllo consigliato: \`${conv.checkSnippet}\`. ${fn.returnDescription}`,
    fixedCode,
    relatedApi: fn.name,
  });

  return cases;
}

/**
 * Builds the primary C-verified real-API debugging challenge for ANY of the 1,420 PyBitEngine functions.
 * Deterministically selects the most authentic primary bug case for the UI deck while
 * `buildApiDebugChallengesForFunction(fn)` exposes every applicable case for exhaustive testing.
 */
export function buildApiDebugChallenge(fn: PbeFunction): DebugChallenge {
  const allCases = buildApiDebugChallengesForFunction(fn);
  const h = hashString32(`dbg:${fn.id}`);

  const maxKw = allCases.find((c) => c.id.endsWith('-maxkw'));
  if (maxKw) return { ...maxKw, id: `api-dbg-${fn.id}` };

  const rgb = allCases.find((c) => c.id.endsWith('-rgb255'));
  if (rgb && h % 2 === 0) return { ...rgb, id: `api-dbg-${fn.id}` };

  const kwOnly = allCases.find((c) => c.id.endsWith('-kwonly'));
  if (kwOnly && h % 3 === 1) return { ...kwOnly, id: `api-dbg-${fn.id}` };

  const arity = allCases.find((c) => c.id.endsWith('-arity'));
  if (arity && h % 3 === 0) return { ...arity, id: `api-dbg-${fn.id}` };

  const ret = allCases[allCases.length - 1];
  return { ...ret, id: `api-dbg-${fn.id}` };
}

/**
 * Returns the complete expanded Debug Challenge bank for the Palestra UI:
 * 28 curated real-C deep traps + 1,420 primary per-API debug challenges = 1,448 total challenges!
 */
export function buildAllDebugChallenges(allFunctions: PbeFunction[]): DebugChallenge[] {
  const generated = allFunctions.map((fn) => buildApiDebugChallenge(fn));
  return [...DEBUG_CHALLENGES, ...generated];
}

/**
 * Returns the exhaustive multi-case Debug Challenge bank across ALL applicable bug patterns
 * for EVERY function in `allFunctions` (curated + all per-API cases).
 */
export function buildExhaustiveDebugChallenges(allFunctions: PbeFunction[]): DebugChallenge[] {
  const generated = allFunctions.flatMap((fn) => buildApiDebugChallengesForFunction(fn));
  return [...DEBUG_CHALLENGES, ...generated];
}
