import type { PbeFunction, PbeLane, PbeParam } from '../types/catalog';
import { sampleValueForParam } from './debugChallengeGenerator';

export type CodeDrillMode = 'name' | 'call';

export interface CodeDrillLevelMeta {
  level: number;
  slug: string;
  title: string;
  subtitle: string;
  badge: string;
  accent: 'sky' | 'emerald' | 'amber' | 'violet' | 'cyan' | 'rose';
}

export interface CodeDrillExercise {
  id: string;
  level: number;
  indexInLevel: number;
  fn: PbeFunction;
  promptIt: string;
  hint1Text: string;
  hint2Signature: string;
  exampleCall: string;
  guestFree: boolean;
}

export interface CodeDrillLevel {
  meta: CodeDrillLevelMeta;
  exercises: CodeDrillExercise[];
  guestFreeCount: number;
}

export interface CodeDrillValidationResult {
  ok: boolean;
  matchedNameOnly: boolean;
  feedback: string;
  expectedName: string;
  expectedCall: string;
}

export const CODE_DRILL_LEVEL_METAS: readonly CodeDrillLevelMeta[] = [
  {
    level: 1,
    slug: 'window-core',
    title: 'Livello 01 · Finestra & Core',
    subtitle: 'Creazione finestra Win32, titolo, dimensioni, trasparenze e costanti base.',
    badge: 'PBE_WINDOW · PBE_COMMON',
    accent: 'sky',
  },
  {
    level: 2,
    slug: 'rect-2d',
    title: 'Livello 02 · Rettangoli 2D & Fisica',
    subtitle: 'Forme rettangolari, colori, movimento, animazioni, collider e rotazioni.',
    badge: 'PBE_RECT · 2D',
    accent: 'emerald',
  },
  {
    level: 3,
    slug: 'text-sdf',
    title: 'Livello 03 · Testi SDF, Font & Contatori',
    subtitle: 'Testo vettoriale nitido, contatori punteggio/timer, font e stili.',
    badge: 'PBE_TEXT · NORMAL',
    accent: 'cyan',
  },
  {
    level: 4,
    slug: 'line-shapes',
    title: 'Livello 04 · Linee, Poligoni & Gradienti',
    subtitle: 'Segmenti, polilinee, cerchi, curve Bezier, poligoni e gradienti.',
    badge: 'PBE_LINE · NORMAL',
    accent: 'violet',
  },
  {
    level: 5,
    slug: 'sprite-textures',
    title: 'Livello 05 · Sprite, Texture & Animazioni',
    subtitle: 'Caricamento immagini, spritesheet, crop UV, tint, flip e collider.',
    badge: 'PBE_SPRITE · NORMAL',
    accent: 'amber',
  },
  {
    level: 6,
    slug: 'events-input',
    title: 'Livello 06 · Tastiera, Mouse & Eventi',
    subtitle: 'Callback tasti, click, hover, rotella mouse, widget e limiti eventi.',
    badge: 'PBE_EVENT · NORMAL',
    accent: 'rose',
  },
  {
    level: 7,
    slug: 'audio-media',
    title: 'Livello 07 · Audio XAudio2 & Media GIF',
    subtitle: 'Motore audio nativo WAV/MP3, volume/pan, GIF animate e controlli playback.',
    badge: 'PBE_AUDIO · PBE_MEDIA',
    accent: 'emerald',
  },
  {
    level: 8,
    slug: 'world-orbits',
    title: 'Livello 08 · Mondo, Particelle, Orbite & Gerarchie',
    subtitle: 'Emettitori particellari nativi, sistemi orbitali, gerarchie parent-child, raycast e query spaziali.',
    badge: 'PBE_WORLD · PBE_PARTICLE',
    accent: 'cyan',
  },
  {
    level: 9,
    slug: 'dx12-engine',
    title: 'Livello 09 · Motore DX12: Camera, Render & Post-FX',
    subtitle: 'Loop DirectX 12, camera, zoom, bloom HDR, vignette, limiti e telemetria.',
    badge: 'PBE_DX12 · 2D / CORE',
    accent: 'sky',
  },
  {
    level: 10,
    slug: 'lighting-25d',
    title: 'Livello 10 · Grafica 2.5D, Luci HDR, Ombre & Riflessi',
    subtitle: 'Estrusione 2.5D, normal map, materiali LIT/UNLIT, luci Point/Spot e ombre.',
    badge: 'TUTTI I MODULI · 2.5D',
    accent: 'amber',
  },
  {
    level: 11,
    slug: 'batch-pack-simd',
    title: 'Livello 11 · Corsie Batch & Generatori SIMD Pack',
    subtitle: 'Aggiornamenti massivi *Batch / *Range e generatori PBE_PACK ad alte prestazioni.',
    badge: 'NORMAL · BATCH & PBE_PACK',
    accent: 'violet',
  },
  {
    level: 12,
    slug: 'max-direct-c',
    title: 'Livello 12 · Corsia MAX & Puntatori C Diretti',
    subtitle: 'Chiamate C ABI dirette senza wrapper Python e allocatori ctypes zero-overhead.',
    badge: 'MAX & MAX · BATCH',
    accent: 'rose',
  },
] as const;

export const GUEST_FREE_DRILL_LIMIT = 5;

/**
 * Total, deterministic partition of ALL 1,891 PyBitEngine functions into 12 progressive levels.
 * Guarantees 100% coverage with zero overlaps and zero dropped functions.
 */
export function classifyCodeDrillLevel(fn: PbeFunction): number {
  if (fn.tier === 'MAX') return 12;
  if (fn.isBatch || fn.module === 'PBE_PACK') return 11;
  if (fn.dimension === '2.5d') return 10;

  switch (fn.module) {
    case 'PBE_WINDOW':
    case 'PBE_COMMON':
      return 1;
    case 'PBE_RECT':
      return 2;
    case 'PBE_TEXT':
      return 3;
    case 'PBE_LINE':
      return 4;
    case 'PBE_SPRITE':
      return 5;
    case 'PBE_EVENT':
      return 6;
    case 'PBE_AUDIO':
    case 'PBE_MEDIA':
      return 7;
    case 'PBE_WORLD':
    case 'PBE_PARTICLE':
      return 8;
    case 'PBE_DX12':
      return 9;
    default:
      return 9;
  }
}

const STARTER_PRIORITY_NAMES: Record<string, number> = {
  // Level 1 starters (first 5 are free for guests!)
  FWindow: 1,
  FNewWinTitle: 2,
  FNewWinSize: 3,
  FNewWinPos: 4,
  FWindowClose: 5,
  FNewWinFlags: 6,
  FWindowSetCursor: 7,
  FWindowResetCursor: 8,
  FWindowGetCursor: 9,
  FWindowSetTransparentRects: 10,
  FWindowReserve: 11,
  // Level 2 starters
  FRect: 1,
  FRectMove: 2,
  FRectColor: 3,
  FRectSize: 4,
  FRectRotate: 5,
  FRectRounded: 6,
  FRectZ: 7,
  FRectCollider: 8,
  // Level 3 starters
  FText: 1,
  FTextSet: 2,
  FTextColor: 3,
  FTextMove: 4,
  FTextCounter: 5,
  // Level 4 starters
  FLine: 1,
  FLinePolyline: 2,
  FLineCircle: 3,
  FLineGradient: 4,
  FLinePolygon: 5,
  // Level 5 starters
  FSpriteLoad: 1,
  FSprite: 2,
  FSpriteMove: 3,
  FSpriteSize: 4,
  FSpriteColor: 5,
  // Level 6 starters
  FNewKeyEvent: 1,
  FNewMouseEvent: 2,
  FNewMouseMoveEvent: 3,
  FEventMousePos: 4,
  FNewRectMouseEvent: 5,
  FNewRectMouseEnterEvent: 6,
  FNewRectMouseLeaveEvent: 7,
  FEventWidgetHitTest: 8,
  FEventWidgetIsHovered: 9,
  FRemoveEvent: 10,
  // Level 7 starters
  FAudioInit: 1,
  FAudioLoadWav: 2,
  FAudioStart: 3,
  FAudioPlayOneShot: 4,
  FMediaGifLoad: 5,
  FMediaGifSprite: 6,
  // Level 8 starters
  FParticleEmitterCreate: 1,
  FParticleEmitterStart: 2,
  FParticleEmitterBurst: 3,
  FWorldOrbit: 4,
  FWorldChain: 5,
  FWorldAttach: 6,
  FWorldRaycast: 7,
  // Level 9 starters
  FDx12Init: 1,
  FDx12Loop: 2,
  FDx12Free: 3,
  FDx12CameraMove: 4,
  FDx12CameraZoom: 5,
  FDx12SetBloom: 6,
  FDx12SetTimeScale: 7,
  FDx12ClipRect: 8,
  // Level 10 starters
  FRectExtrude: 1,
  FDx12SetLighting: 2,
  FDx12PointLight: 3,
  FDx12SpotLight: 4,
  FDx12SetShadows: 5,
  FDx12PlanarReflectionRect: 6,
  // Level 11 starters
  FPackGrid: 1,
  FPackIdRange: 2,
  FRectBatch: 3,
  FRectMoveBatch: 4,
  // Level 12 starters
  RectMove: 1,
  RectColor: 2,
  NewIds: 3,
  NewFloats: 4,
};

function sanitizeDescriptionForPrompt(fn: PbeFunction): string {
  const escapedName = fn.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const nameRegex = new RegExp(`\\b${escapedName}\\b`, 'g');
  let clean = (fn.description || '').replace(/\s+/g, ' ').trim();
  clean = clean.replace(nameRegex, 'questa funzione');
  if (fn.pairedSymbol) {
    const escapedPair = fn.pairedSymbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    clean = clean.replace(new RegExp(`\\b${escapedPair}\\b`, 'g'), 'la sua controparte');
  }
  if (!clean) {
    clean = `esegue l’operazione ${fn.group} nel modulo ${fn.module}`;
  }
  return clean;
}

export function buildExampleCall(fn: PbeFunction): string {
  const requiredParams = fn.params.filter((p) => p.required);
  if (requiredParams.length === 0) {
    // Include first 2 optional params if helpful for iconic constructors like FWindow
    if (fn.name === 'FWindow') {
      return 'FWindow(None, "Gioco", 100, 100, 1280, 720, PBE_WINDOWED)';
    }
    return `${fn.name}()`;
  }
  const args = requiredParams.map((p) =>
    p.keywordOnly ? `${p.name}=${sampleValueForParam(p)}` : sampleValueForParam(p)
  );
  return `${fn.name}(${args.join(', ')})`;
}

function buildDrillPrompt(fn: PbeFunction): string {
  const cleanDesc = sanitizeDescriptionForPrompt(fn);
  const laneHint =
    fn.tier === 'MAX'
      ? fn.isBatch
        ? 'corsia MAX · BATCH (puntatore C diretto senza prefisso F)'
        : 'corsia MAX (puntatore C diretto senza prefisso F)'
      : fn.isBatch
        ? 'corsia NORMAL · BATCH (prefisso F)'
        : 'corsia NORMAL (prefisso F)';

  const reqCount = fn.params.filter((p) => p.required).length;
  const paramSummary =
    fn.params.length === 0
      ? '0 parametri'
      : reqCount === fn.params.length
        ? `${reqCount} ${reqCount === 1 ? 'parametro obbligatorio' : 'parametri obbligatori'}`
        : `${reqCount} obbl. su ${fn.params.length} totali`;

  return `Modulo ${fn.module} (${laneHint}, ${paramSummary}): ${cleanDesc}`;
}

function buildHint1(fn: PbeFunction): string {
  const prefixLen = fn.name.length <= 6 ? 2 : Math.min(5, Math.ceil(fn.name.length * 0.35));
  const masked = `${fn.name.slice(0, prefixLen)}${'•'.repeat(Math.max(2, fn.name.length - prefixLen))}`;
  const reqNames = fn.params
    .filter((p) => p.required)
    .map((p) => `${p.name}: ${p.type}`)
    .join(', ');
  const optCount = fn.params.filter((p) => !p.required).length;
  return `Inizia con \`${masked}\` (${fn.name.length} caratteri, gruppo «${fn.group}»). Parametri richiesti: ${
    reqNames || 'nessuno (0 obbligatori)'
  }${optCount > 0 ? ` (+${optCount} opzionali)` : ''}.`;
}

function buildHint2Signature(fn: PbeFunction): string {
  const paramList = fn.params
    .map((p) =>
      p.required
        ? `${p.name}: ${p.type}`
        : `${p.name}: ${p.type} = ${p.defaultValue ?? 'None'}`
    )
    .join(', ');
  return `(${paramList}) -> ${fn.returnType}`;
}

/**
 * Builds all 12 progressive levels covering 100% of `allFunctions`.
 */
export function buildCodeDrillLevels(allFunctions: PbeFunction[]): CodeDrillLevel[] {
  const buckets = new Map<number, PbeFunction[]>();
  for (let lvl = 1; lvl <= 12; lvl++) {
    buckets.set(lvl, []);
  }

  for (const fn of allFunctions) {
    const lvl = classifyCodeDrillLevel(fn);
    buckets.get(lvl)!.push(fn);
  }

  return CODE_DRILL_LEVEL_METAS.map((meta) => {
    const list = buckets.get(meta.level) ?? [];
    list.sort((a, b) => {
      const pa = STARTER_PRIORITY_NAMES[a.name] ?? 9999;
      const pb = STARTER_PRIORITY_NAMES[b.name] ?? 9999;
      if (pa !== pb) return pa - pb;
      if (a.module !== b.module) return a.module.localeCompare(b.module);
      if (a.name.length !== b.name.length) return a.name.length - b.name.length;
      return a.name.localeCompare(b.name);
    });

    const exercises: CodeDrillExercise[] = list.map((fn, idx) => ({
      id: `drill-L${String(meta.level).padStart(2, '0')}-${fn.id}`,
      level: meta.level,
      indexInLevel: idx,
      fn,
      promptIt: buildDrillPrompt(fn),
      hint1Text: buildHint1(fn),
      hint2Signature: buildHint2Signature(fn),
      exampleCall: buildExampleCall(fn),
      guestFree: meta.level === 1 && idx < GUEST_FREE_DRILL_LIMIT,
    }));

    return {
      meta,
      exercises,
      guestFreeCount: exercises.filter((e) => e.guestFree).length,
    };
  });
}

export function isExerciseUnlocked(
  exercise: Pick<CodeDrillExercise, 'guestFree'>,
  isCloudSignedIn: boolean
): boolean {
  return isCloudSignedIn || exercise.guestFree;
}

/**
 * Splits a Python argument list respecting nested (), [], {} and single/double quotes.
 */
export function splitPythonArguments(rawInside: string): { ok: boolean; parts: string[]; error?: string } {
  const trimmed = rawInside.trim();
  if (!trimmed) return { ok: true, parts: [] };

  const parts: string[] = [];
  let current = '';
  let depthParen = 0;
  let depthBracket = 0;
  let depthBrace = 0;
  let inQuote: '"' | "'" | null = null;
  let escaped = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (inQuote) {
      current += ch;
      if (ch === '\\') {
        escaped = true;
      } else if (ch === inQuote) {
        inQuote = null;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      inQuote = ch;
      current += ch;
    } else if (ch === '(') {
      depthParen++;
      current += ch;
    } else if (ch === ')') {
      depthParen--;
      if (depthParen < 0) return { ok: false, parts: [], error: 'Parentesi tonda `)` chiusa senza apertura.' };
      current += ch;
    } else if (ch === '[') {
      depthBracket++;
      current += ch;
    } else if (ch === ']') {
      depthBracket--;
      if (depthBracket < 0) return { ok: false, parts: [], error: 'Parentesi quadra `]` chiusa senza apertura.' };
      current += ch;
    } else if (ch === '{') {
      depthBrace++;
      current += ch;
    } else if (ch === '}') {
      depthBrace--;
      if (depthBrace < 0) return { ok: false, parts: [], error: 'Parentesi graffa `}` chiusa senza apertura.' };
      current += ch;
    } else if (ch === ',' && depthParen === 0 && depthBracket === 0 && depthBrace === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  if (inQuote) {
    return { ok: false, parts: [], error: `Stringa non chiusa (${inQuote}).` };
  }
  if (depthParen !== 0 || depthBracket !== 0 || depthBrace !== 0) {
    return { ok: false, parts: [], error: 'Parentesi non bilanciate negli argomenti.' };
  }

  // Allow trailing comma in Python calls like FRect(1, 2,)
  if (current.trim().length > 0) {
    parts.push(current.trim());
  }

  if (parts.some((p) => p.length === 0)) {
    return { ok: false, parts: [], error: 'C’è un argomento vuoto tra due virgole (es. `, ,`).' };
  }

  return { ok: true, parts };
}

function parseTopLevelKeyword(arg: string): { key: string; value: string } | null {
  // Match identifier = expr (not ==, !=, <=, >=)
  const match = arg.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=(?!=)\s*([\s\S]+)$/);
  if (!match) return null;
  return { key: match[1], value: match[2].trim() };
}

function isColorChannelParam(param: PbeParam): boolean {
  const n = param.name.toLowerCase();
  const t = param.type.toLowerCase();
  return (n === 'r' || n === 'g' || n === 'b' || n === 'a') && (t.includes('float') || t.includes('c_float'));
}

function looksLike255ColorLiteral(valueStr: string): boolean {
  if (!/^\d+(\.\d+)?$/.test(valueStr.trim())) return false;
  const num = Number(valueStr.trim());
  return Number.isFinite(num) && num > 10 && num <= 255;
}

function checkNameMismatchFeedback(typedName: string, fn: PbeFunction): string {
  if (typedName.toLowerCase() === fn.name.toLowerCase()) {
    return `Quasi! Il nome è giusto ma rispetta le maiuscole/minuscole esatte (CamelCase): \`${fn.name}\`.`;
  }
  if (`F${typedName}` === fn.name) {
    return `Attenzione alla corsia! Hai scritto la variante MAX (\`${typedName}\`) senza prefisso \`F\`, ma qui serve il wrapper NORMAL \`${fn.name}\`.`;
  }
  if (typedName === `F${fn.name}`) {
    return `Attenzione alla corsia! Hai aggiunto il prefisso \`F\` (corsia NORMAL), ma questa sfida richiede il puntatore diretto MAX \`${fn.name}\`.`;
  }
  const hintPrefix = fn.name.slice(0, Math.min(5, fn.name.length));
  return `Funzione non corretta (\`${typedName}\`). Suggerimento: cerca nel modulo \`${fn.module}\` (inizia per \`${hintPrefix}...\`, corsia ${fn.tier}).`;
}

/**
 * Validates the user's typed Python function name OR full Python call with parameters
 * against the real C/Python signature of `fn`.
 */
export function validateCodeDrillAnswer(
  rawInput: string,
  fn: PbeFunction,
  mode: CodeDrillMode
): CodeDrillValidationResult {
  const expectedCall = buildExampleCall(fn);
  const trimmed = rawInput.trim().replace(/;$/, '').trim();

  if (!trimmed) {
    return {
      ok: false,
      matchedNameOnly: false,
      feedback:
        mode === 'name'
          ? 'Scrivi il nome esatto della funzione PyBitEngine (es. FRect o FDx12Init).'
          : 'Scrivi la chiamata completa con funzione e parametri (es. FRect(1, 100.0, 100.0, 64.0, 64.0, 0.2, 0.8, 1.0, 1.0)).',
      expectedName: fn.name,
      expectedCall,
    };
  }

  // Strip optional assignment like `res = FRect(...)`
  const cleaned = trimmed.replace(/^[A-Za-z_][A-Za-z0-9_]*\s*=\s*/, '').trim();

  if (mode === 'name') {
    const nameOnly = cleaned.replace(/\([\s\S]*\)$/, '').trim();
    if (nameOnly === fn.name) {
      return {
        ok: true,
        matchedNameOnly: true,
        feedback: `Perfetto! \`${fn.name}\` è la funzione esatta in \`${fn.module}\` (${fn.lane.toUpperCase()}).`,
        expectedName: fn.name,
        expectedCall,
      };
    }
    return {
      ok: false,
      matchedNameOnly: false,
      feedback: checkNameMismatchFeedback(nameOnly, fn),
      expectedName: fn.name,
      expectedCall,
    };
  }

  // MODE === 'call': must be Name(...)
  const openIdx = cleaned.indexOf('(');
  if (openIdx === -1 || !cleaned.endsWith(')')) {
    const bareName = cleaned.split(/\s+/)[0];
    if (bareName === fn.name) {
      return {
        ok: false,
        matchedNameOnly: true,
        feedback: `Il nome \`${fn.name}\` è esatto! Ora aggiungi le parentesi tonde e i parametri richiesti, ad es. \`${expectedCall}\`.`,
        expectedName: fn.name,
        expectedCall,
      };
    }
    return {
      ok: false,
      matchedNameOnly: false,
      feedback: `In modalità «Funzione + Parametri» devi scrivere una chiamata Python valida con parentesi tonde, ad esempio \`NomeFunzione(arg1, arg2)\`.`,
      expectedName: fn.name,
      expectedCall,
    };
  }

  const typedName = cleaned.slice(0, openIdx).trim();
  const inside = cleaned.slice(openIdx + 1, -1);

  if (typedName !== fn.name) {
    return {
      ok: false,
      matchedNameOnly: false,
      feedback: checkNameMismatchFeedback(typedName, fn),
      expectedName: fn.name,
      expectedCall,
    };
  }

  const splitRes = splitPythonArguments(inside);
  if (!splitRes.ok) {
    return {
      ok: false,
      matchedNameOnly: true,
      feedback: `Nome \`${fn.name}\` corretto, ma sintassi argomenti non valida: ${splitRes.error}`,
      expectedName: fn.name,
      expectedCall,
    };
  }

  const hasVarArgs = fn.params.some((p) => p.name.startsWith('*'));
  const normalizedParams = fn.params.map((p) => ({
    ...p,
    cleanName: p.name.replace(/^\*+/, ''),
  }));
  const paramByName = new Map(normalizedParams.map((p) => [p.cleanName, p]));

  const positionalValues: string[] = [];
  const keywordMap = new Map<string, string>();
  let seenKeyword = false;

  for (const part of splitRes.parts) {
    const kw = parseTopLevelKeyword(part);
    if (kw) {
      seenKeyword = true;
      if (fn.tier === 'MAX') {
        return {
          ok: false,
          matchedNameOnly: true,
          feedback: `Nome \`${fn.name}\` corretto, ma errore ABI MAX! Le funzioni MAX sono puntatori ctypes diretti alla DLL C: NON accettano argomenti keyword (\`${kw.key}=\`), ma solo parametri posizionali esatti.`,
          expectedName: fn.name,
          expectedCall,
        };
      }
      if (!paramByName.has(kw.key)) {
        const validNames = normalizedParams.map((p) => p.cleanName).join(', ');
        return {
          ok: false,
          matchedNameOnly: true,
          feedback: `Nome \`${fn.name}\` corretto, ma il parametro keyword \`${kw.key}\` non esiste nella firma! Parametri validi: \`${validNames || 'nessuno'}\`.`,
          expectedName: fn.name,
          expectedCall,
        };
      }
      if (keywordMap.has(kw.key)) {
        return {
          ok: false,
          matchedNameOnly: true,
          feedback: `Parametro keyword \`${kw.key}\` passato due volte nella stessa chiamata.`,
          expectedName: fn.name,
          expectedCall,
        };
      }
      keywordMap.set(kw.key, kw.value);
    } else {
      if (seenKeyword) {
        return {
          ok: false,
          matchedNameOnly: true,
          feedback: `Errore di sintassi Python: non puoi mettere un argomento posizionale (\`${part}\`) dopo un argomento keyword.`,
          expectedName: fn.name,
          expectedCall,
        };
      }
      positionalValues.push(part);
    }
  }

  // Check too many arguments (unless *args)
  const totalProvided = positionalValues.length + keywordMap.size;
  if (!hasVarArgs && totalProvided > normalizedParams.length) {
    return {
      ok: false,
      matchedNameOnly: true,
      feedback: `Troppi argomenti per \`${fn.name}\`: ne hai passati ${totalProvided}, ma la firma ne accetta al massimo ${normalizedParams.length}.`,
      expectedName: fn.name,
      expectedCall,
    };
  }

  // Bind positional args and check keyword-only violations + RGB 0..255 trap
  const positionalParams = normalizedParams.filter((p) => !p.keywordOnly);
  if (!hasVarArgs && positionalValues.length > positionalParams.length) {
    const firstKwOnly = normalizedParams.find((p) => p.keywordOnly);
    return {
      ok: false,
      matchedNameOnly: true,
      feedback: firstKwOnly
        ? `Errore parametri keyword-only! \`${fn.name}\` accetta al massimo ${positionalParams.length} argomenti posizionali; parametri come \`${firstKwOnly.cleanName}\` (dopo \`*\`) vanno passati per nome (\`${firstKwOnly.cleanName}=...\`).`
        : `Troppi argomenti posizionali per \`${fn.name}\`: ne hai passati ${positionalValues.length}, ma la firma ne accetta al massimo ${positionalParams.length}.`,
      expectedName: fn.name,
      expectedCall,
    };
  }

  const bound = new Map<string, string>();
  for (let i = 0; i < positionalValues.length; i++) {
    const param = positionalParams[Math.min(i, positionalParams.length - 1)];
    if (!param) break;
    if (!param.name.startsWith('*')) {
      bound.set(param.cleanName, positionalValues[i]);
    }
    if (isColorChannelParam(param) && looksLike255ColorLiteral(positionalValues[i])) {
      return {
        ok: false,
        matchedNameOnly: true,
        feedback: `Trappola colori RGB! Per \`${param.cleanName}\` hai scritto \`${positionalValues[i]}\`, ma PyBitEngine usa float normalizzati \`0.0..1.0\` (non 0..255).`,
        expectedName: fn.name,
        expectedCall,
      };
    }
  }

  for (const [k, v] of keywordMap.entries()) {
    if (bound.has(k)) {
      return {
        ok: false,
        matchedNameOnly: true,
        feedback: `Il parametro \`${k}\` è già stato riempito posizionalmente: non ripeterlo come keyword.`,
        expectedName: fn.name,
        expectedCall,
      };
    }
    bound.set(k, v);
    const param = paramByName.get(k);
    if (param && isColorChannelParam(param) && looksLike255ColorLiteral(v)) {
      return {
        ok: false,
        matchedNameOnly: true,
        feedback: `Trappola colori RGB! Per \`${k}\` hai scritto \`${v}\`, ma PyBitEngine usa float normalizzati \`0.0..1.0\` (non 0..255).`,
        expectedName: fn.name,
        expectedCall,
      };
    }
  }

  // Check missing required parameters
  const missingRequired = normalizedParams.filter((p) => p.required && !p.name.startsWith('*') && !bound.has(p.cleanName));
  if (missingRequired.length > 0) {
    const missingNames = missingRequired.map((p) => `\`${p.cleanName}\` (${p.type})`).join(', ');
    return {
      ok: false,
      matchedNameOnly: true,
      feedback: `Nome \`${fn.name}\` corretto, ma mancano ${missingRequired.length} parametri obbligatori: ${missingNames}.`,
      expectedName: fn.name,
      expectedCall,
    };
  }

  return {
    ok: true,
    matchedNameOnly: true,
    feedback: `Eccellente! Chiamata valida per \`${fn.name}\` (${fn.module} · ${fn.lane.toUpperCase()}): nome, numero di argomenti e contratto ABI rispettati al 100%.`,
    expectedName: fn.name,
    expectedCall,
  };
}

export function filterCodeDrillExercises(
  exercises: CodeDrillExercise[],
  search: string,
  lane: 'all' | PbeLane
): CodeDrillExercise[] {
  const q = search.trim().toLowerCase();
  return exercises.filter((ex) => {
    if (lane !== 'all' && ex.fn.lane !== lane) return false;
    if (q) {
      const hay = `${ex.fn.name} ${ex.fn.module} ${ex.fn.group} ${ex.fn.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
