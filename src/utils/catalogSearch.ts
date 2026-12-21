import {
  ApiLane,
  DimensionFilter,
  LaneFilter,
  ORDERED_LANES,
  PbeFunction,
} from '../types/catalog';

const SEMANTIC_RULES: Array<{ re: RegExp; words: string[] }> = [
  { re: /tanti|molti|sacco|grupp|raggrupp|massa|batch|migliaia/, words: ['batch', 'range', 'pack', 'soa', 'xyfast'] },
  { re: /rect|rettangol|quadr/, words: ['rect', 'frect', 'border', 'rounded', 'extrude'] },
  { re: /immagin|foto|texture|png|jpeg|personagg|sprite/, words: ['sprite', 'load', 'tex', 'uv', 'crop', 'gif'] },
  { re: /linea|linee|bezier|curv|vettor|trattegg|frecc/, words: ['line', 'fline', 'bezier', 'dash', 'cap', 'join', 'polyline'] },
  { re: /testo|font|scritt|caratter/, words: ['text', 'ftext', 'font', 'content', 'size'] },
  { re: /tasto|tastier|mouse|prem|click|input|event/, words: ['event', 'key', 'mouse', 'wheel', 'cursor'] },
  { re: /suon|musica|audio|wav|mp3|volum|pan/, words: ['audio', 'faudio', 'wav', 'mp3', 'volume', 'pan', 'oneshot'] },
  { re: /desktop|scrivania|trasparent|vedere attraverso|foro|buc/, words: ['window', 'transparentrects', 'overlay'] },
  { re: /fullscreen|schermo intero|massimizz|bord/, words: ['window', 'flags', 'fullscreen', 'borderless'] },
  { re: /ruot|rotaz|angol/, words: ['rotation', 'rectrotation', 'spriterotation', 'textrotation', 'linerotation'] },
  { re: /davanti|dietro|profond|livell|ordine z|ysort/, words: ['z', 'ysort', 'extrude', 'parallax', 'rectz', 'spritez'] },
  { re: /2\.5d|25d|estrus|riliev|normal map|spessor/, words: ['extrude', 'normalmap', 'ysort', 'parallax', 'shadow', 'reflection'] },
  { re: /proporzion|risoluzion|scherm|dpi|adatt|scal/, words: ['camera', 'zoom', 'screentoworld', 'worldtoscreen', 'space', 'window'] },
  { re: /luce|luci|illumin|ombra|ombre|rifless|bloom|vignett|material|camera/, words: ['dx12', 'light', 'pointlight', 'spotlight', 'shadow', 'reflection', 'bloom', 'vignette', 'material', 'camera'] },
  { re: /orbita|orbitar|segu|scia|serpente|catena/, words: ['world', 'orbit', 'follow', 'chain'] },
  { re: /collis|urto|hit|tocca|hitbox/, words: ['collider', 'hittest', 'windowcollider'] },
  { re: /gif|animaz|frame/, words: ['mediagif', 'gif', 'frame', 'speed', 'loop'] },
  { re: /buffer|ctypes|puntator|zero overhead|alloc/, words: ['newids', 'newfloats', 'newcolors', 'pack', 'borrow'] },
];

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function expandSemanticTerms(query: string): string[] {
  const norm = normalizeText(query);
  if (!norm) return [];
  const extra = new Set<string>();
  for (const rule of SEMANTIC_RULES) {
    if (rule.re.test(norm)) {
      for (const word of rule.words) {
        extra.add(word);
      }
    }
  }
  return Array.from(extra);
}

export function scoreFunction(fn: PbeFunction, query: string, expanded: string[]): number {
  const normQuery = normalizeText(query);
  if (!normQuery) return 0;

  const nameLower = fn.name.toLowerCase();
  const groupLower = normalizeText(fn.group);
  const descLower = normalizeText(fn.description);
  const modLower = fn.module.toLowerCase();
  const paramNames = fn.params.map((p) => p.name.toLowerCase()).join(' ');
  const haystack = `${nameLower} ${modLower} ${groupLower} ${descLower} ${paramNames}`;

  let score = 0;

  if (nameLower === normQuery) {
    score += 120;
  } else if (nameLower.startsWith(normQuery)) {
    score += 70;
  } else if (nameLower.includes(normQuery)) {
    score += 45;
  }

  const tokens = normQuery.split(/[^a-z0-9_.]+/).filter((t) => t.length >= 2);
  let matchedTokens = 0;
  for (const tok of tokens) {
    if (nameLower === tok) {
      score += 36;
      matchedTokens++;
    } else if (nameLower.includes(tok)) {
      score += 18;
      matchedTokens++;
    } else if (modLower.includes(tok) || groupLower.includes(tok)) {
      score += 8;
      matchedTokens++;
    } else if (haystack.includes(tok)) {
      score += 4;
      matchedTokens++;
    }
  }

  if (tokens.length > 1 && matchedTokens === tokens.length) {
    score += 16;
  }

  for (const term of expanded) {
    if (nameLower.includes(term)) {
      score += 10;
    } else if (haystack.includes(term)) {
      score += 2;
    }
  }

  // Dimension intent boosts
  if (/2\.5d|25d|estrus|profond|ysort|parallass/.test(normQuery) && fn.dimension === '2.5d') {
    score += 20;
  }
  if (/solo 2d|\b2d\b/.test(normQuery) && fn.dimension === '2d') {
    score += 12;
  }

  // Lane intent boosts matching PyBitEngine philosophy
  if (/tanti|molti|grupp|batch|sacco|massa|migliaia/.test(normQuery) && fn.isBatch) {
    score += 12;
  }
  if (/\bnormal\b|normale|wrapper|default/.test(normQuery) && fn.tier === 'NORMAL') {
    score += 8;
  }
  if (/\bmax\b|dirett|buffer|ctypes|puntator/.test(normQuery) && fn.tier === 'MAX') {
    score += 8;
  }

  return score;
}

export interface SearchOptions {
  query: string;
  moduleId?: string | 'all';
  lane?: LaneFilter;
  dimension?: DimensionFilter;
  limit?: number;
}

export function searchFunctions(
  functions: PbeFunction[],
  options: SearchOptions
): PbeFunction[] {
  const { query, moduleId = 'all', lane = 'all', dimension = 'all', limit } = options;
  const trimmed = query.trim();

  const pool = functions.filter((fn) => {
    if (moduleId !== 'all' && fn.module !== moduleId) return false;
    if (lane !== 'all' && fn.lane !== lane) return false;
    if (dimension !== 'all' && fn.dimension !== dimension) return false;
    return true;
  });

  if (!trimmed) {
    return typeof limit === 'number' ? pool.slice(0, limit) : pool;
  }

  const expanded = expandSemanticTerms(trimmed);
  const scored = pool
    .map((fn) => ({ fn, score: scoreFunction(fn, trimmed, expanded) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      // Prefer NORMAL before MAX on tie for clarity, then alphabetical
      const laneDiff = ORDERED_LANES.indexOf(a.fn.lane) - ORDERED_LANES.indexOf(b.fn.lane);
      if (laneDiff !== 0) return laneDiff;
      return a.fn.name.localeCompare(b.fn.name);
    })
    .map((entry) => entry.fn);

  return typeof limit === 'number' ? scored.slice(0, limit) : scored;
}

export interface LaneBucket {
  lane: ApiLane;
  total: number;
  groups: Array<{
    group: string;
    functions: PbeFunction[];
  }>;
}

const GROUP_DISPLAY_RANK: Record<string, number> = {
  'Creazione e Chiusura': 10,
  'Ciclo Vita e Frame': 10,
  'Inizializzazione Backend': 10,
  'Asset GIF e Playback': 12,
  'Creazione e Ciclo di Vita': 15,
  'Caricamento Tracce': 18,
  'Contenuto e Contatori': 20,
  'Riproduzione e Stato': 20,
  'Proprietà Finestra': 22,
  'Tastiera': 20,
  'Mouse su Finestra': 25,
  'Eventi Mouse su Widget': 30,
  'Finestra e Bordi Rect': 35,
  'Trasformazioni e Geometria': 25,
  'Aspetto, Stile e Colore': 30,
  'Mixaggio e Stereo': 30,
  'Texture, Normal Map e UV': 35,
  'Gestione e Diagnostica': 40,
  'Animazioni Native': 45,
  'Collisioni e Hit-Test': 50,
  'Intersezioni Universali': 50,
  'Camera 2D e Parallasse': 55,
  'Visibilità, Spazio, Materiali e 2.5D': 60,
  'Illuminazione 2D': 65,
  'Ombre 2D e Blocker': 70,
  'Riflessi Planari': 75,
  'Post-Processing GPU': 80,
  'Integrazione DX12 (Luci, Ombre, Riflessi)': 82,
  'Orbite Cross-Tipo': 65,
  'Catene e Scie': 70,
  'Trasparenza e Ritagli': 75,
  'Corsie GPU e Griglia': 90,
  'Corsie Dati Ad Alte Prestazioni': 92,
  'Profiler e Diagnostica': 95,
};

export function bucketFunctionsByLaneAndGroup(
  functions: PbeFunction[],
  activeLane: LaneFilter = 'all'
): LaneBucket[] {
  const lanesToInclude: ApiLane[] =
    activeLane === 'all' ? ORDERED_LANES : [activeLane];

  const buckets: LaneBucket[] = [];

  for (const lane of lanesToInclude) {
    const inLane = functions.filter((fn) => fn.lane === lane);
    if (inLane.length === 0) continue;

    const groupMap = new Map<string, PbeFunction[]>();
    for (const fn of inLane) {
      const existing = groupMap.get(fn.group);
      if (existing) {
        existing.push(fn);
      } else {
        groupMap.set(fn.group, [fn]);
      }
    }

    const groups = Array.from(groupMap.entries())
      .sort(([a], [b]) => {
        const ra = GROUP_DISPLAY_RANK[a] ?? 50;
        const rb = GROUP_DISPLAY_RANK[b] ?? 50;
        if (ra !== rb) return ra - rb;
        return a.localeCompare(b, 'it');
      })
      .map(([group, fns]) => ({
        group,
        functions: fns.sort((a, b) => a.name.localeCompare(b.name)),
      }));

    buckets.push({
      lane,
      total: inLane.length,
      groups,
    });
  }

  return buckets;
}

export function findPairedFunction(
  fn: PbeFunction,
  allFunctions: PbeFunction[]
): PbeFunction | null {
  if (!fn.pairedSymbol) return null;
  const sameModule = allFunctions.find(
    (candidate) => candidate.module === fn.module && candidate.name === fn.pairedSymbol
  );
  if (sameModule) return sameModule;
  return allFunctions.find((candidate) => candidate.name === fn.pairedSymbol) ?? null;
}

export type PyTokenKind =
  | 'plain'
  | 'comment'
  | 'string'
  | 'keyword'
  | 'number'
  | 'constant'
  | 'call';

export interface PyToken {
  kind: PyTokenKind;
  text: string;
}

const PY_KEYWORDS = new Set([
  'from',
  'import',
  'def',
  'return',
  'if',
  'not',
  'else',
  'elif',
  'pass',
  'raise',
  'for',
  'in',
  'True',
  'False',
  'None',
  'lambda',
  'as',
]);

/**
 * Pure, safe Python line tokenizer for React JSX rendering (zero raw HTML injection).
 */
export function tokenizePythonLine(line: string): PyToken[] {
  const tokens: PyToken[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];

    // Comment to end of line
    if (ch === '#') {
      tokens.push({ kind: 'comment', text: line.slice(i) });
      break;
    }

    // String literals ("..." or '...')
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === '\\' && j + 1 < line.length) {
          j += 2;
          continue;
        }
        if (line[j] === quote) {
          j++;
          break;
        }
        j++;
      }
      tokens.push({ kind: 'string', text: line.slice(i, j) });
      i = j;
      continue;
    }

    // Numbers (hex, float, int with underscores)
    if (/[0-9]/.test(ch) || (ch === '-' && i + 1 < line.length && /[0-9]/.test(line[i + 1]) && (i === 0 || /[\s(,=[\]:]/.test(line[i - 1])))) {
      let j = i + 1;
      while (j < line.length && /[0-9a-fA-FxX._]/.test(line[j])) {
        j++;
      }
      tokens.push({ kind: 'number', text: line.slice(i, j) });
      i = j;
      continue;
    }

    // Identifiers / keywords / constants / function calls
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j])) {
        j++;
      }
      const word = line.slice(i, j);
      if (PY_KEYWORDS.has(word)) {
        tokens.push({ kind: 'keyword', text: word });
      } else if (/^[A-Z][A-Z0-9_]{2,}$/.test(word)) {
        tokens.push({ kind: 'constant', text: word });
      } else if (j < line.length && line[j] === '(') {
        tokens.push({ kind: 'call', text: word });
      } else {
        tokens.push({ kind: 'plain', text: word });
      }
      i = j;
      continue;
    }

    // Everything else (operators, whitespace, punctuation)
    let j = i + 1;
    while (j < line.length && !/[#"'0-9A-Za-z_-]/.test(line[j])) {
      j++;
    }
    tokens.push({ kind: 'plain', text: line.slice(i, j) });
    i = j;
  }

  return tokens;
}

const C_KEYWORDS = new Set([
  'const',
  'void',
  'int',
  'float',
  'double',
  'unsigned',
  'signed',
  'struct',
  'int32_t',
  'int64_t',
  'uint32_t',
  'uint64_t',
  'uint8_t',
  'intptr_t',
  'size_t',
  'wchar_t',
  'char',
  'BOOL',
  'UINT',
  'UINT32',
  'INT32',
  'HWND',
  'RECT',
  'DX',
  'PbeColliderFn',
]);

/**
 * Pure, safe C prototype tokenizer for React JSX rendering (zero raw HTML injection).
 */
export function tokenizeCLine(line: string): PyToken[] {
  const tokens: PyToken[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];

    // Block comment /* ... */ or // comment
    if (ch === '/' && line[i + 1] === '*') {
      const end = line.indexOf('*/', i + 2);
      const stop = end === -1 ? line.length : end + 2;
      tokens.push({ kind: 'comment', text: line.slice(i, stop) });
      i = stop;
      continue;
    }
    if (ch === '/' && line[i + 1] === '/') {
      tokens.push({ kind: 'comment', text: line.slice(i) });
      break;
    }

    // Numbers
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[0-9a-fA-FxX._uUlLfF]/.test(line[j])) j++;
      tokens.push({ kind: 'number', text: line.slice(i, j) });
      i = j;
      continue;
    }

    // Identifiers / C types / function names
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j])) j++;
      const word = line.slice(i, j);
      if (C_KEYWORDS.has(word)) {
        tokens.push({ kind: 'keyword', text: word });
      } else if (j < line.length && line[j] === '(') {
        tokens.push({ kind: 'call', text: word });
      } else if (/^[A-Z][A-Z0-9_]{2,}$/.test(word)) {
        tokens.push({ kind: 'constant', text: word });
      } else {
        tokens.push({ kind: 'plain', text: word });
      }
      i = j;
      continue;
    }

    let j = i + 1;
    while (j < line.length && !/[0-9A-Za-z_/]/.test(line[j])) j++;
    tokens.push({ kind: 'plain', text: line.slice(i, j) });
    i = j;
  }

  return tokens;
}
