export type ApiLane = 'normal' | 'normal-batch' | 'max' | 'max-batch';
export type PbeLane = ApiLane;

export type LaneFilter = 'all' | ApiLane;

export type ApiDimension = '2d' | '2.5d' | 'core';

export type DimensionFilter = 'all' | ApiDimension;

export interface PbeParam {
  name: string;
  type: string;
  required: boolean;
  defaultValue: string | null;
  description: string;
  keywordOnly?: boolean;
}

export interface PbeFunction {
  id: string;
  name: string;
  module: string;
  dll: string;
  lane: ApiLane;
  tier: 'NORMAL' | 'MAX';
  isBatch: boolean;
  dimension: ApiDimension;
  group: string;
  wrapperKind: 'normal-wrapper' | 'max-pointer' | 'max-allocator';
  wrapperNote: string;
  pairedSymbol: string | null;
  cExport: string | null;
  signature: string;
  description: string;
  params: PbeParam[];
  returnType: string;
  returnDescription: string;
  minimalExample: string;
  fullExample: string;
  cSignature: string | null;
  nativeBehavior: string;
  validationRules: string[];
  errorCodes: string[];
  tips: string[];
  warnings: string[];
  limits: string[];
}

export interface PbeConstant {
  name: string;
  value: string;
  module: string;
  group: string;
  description: string;
}

export interface PbeModuleCounts {
  total: number;
  normal: number;
  normalBatch: number;
  max: number;
  maxBatch: number;
  constants: number;
  dim2d: number;
  dim25d: number;
  dimCore: number;
}

export interface PbeModule {
  id: string;
  title: string;
  shortTitle: string;
  dll: string;
  summary: string;
  architectureNotes: string[];
  counts: PbeModuleCounts;
  groups: string[];
  constants: PbeConstant[];
}

export interface PbeCatalogStats {
  totalModules: number;
  totalFunctions: number;
  normal: number;
  normalBatch: number;
  max: number;
  maxBatch: number;
  totalConstants: number;
  dim2d: number;
  dim25d: number;
  dimCore: number;
}

export interface PbeCatalog {
  stats: PbeCatalogStats;
  modules: PbeModule[];
  functions: PbeFunction[];
}

export const DIMENSION_META: Record<
  ApiDimension,
  {
    id: ApiDimension;
    label: string;
    shortLabel: string;
    description: string;
    accentText: string;
  }
> = {
  '2d': {
    id: '2d',
    label: 'Solo 2D',
    shortLabel: '2D',
    description: 'Disegno 2D puro, trasformazioni, animazioni native, collisioni, camera 2D base e post-processing.',
    accentText: 'text-sky-700 dark:text-sky-300',
  },
  '2.5d': {
    id: '2.5d',
    label: '2.5D & Profondità',
    shortLabel: '2.5D',
    description: 'Estrusione 2.5D, luci dinamiche, ombre PCF, normal map, riflessi planari, parallasse, materiali LIT/UNLIT, Z-order e Y-Sort.',
    accentText: 'text-fuchsia-700 dark:text-fuchsia-300',
  },
  core: {
    id: 'core',
    label: 'Core & Sistema',
    shortLabel: 'Core',
    description: 'Finestre Win32, input/eventi, audio XAudio2, generatori SIMD Pack/Buffer e ciclo di vita DirectX 12.',
    accentText: 'text-slate-700 dark:text-slate-300',
  },
};

export const LANE_META: Record<
  ApiLane,
  {
    id: ApiLane;
    label: string;
    shortLabel: string;
    subtitle: string;
    accentText: string;
    accentDot: string;
    accentBorder: string;
    accentBg: string;
  }
> = {
  normal: {
    id: 'normal',
    label: 'NORMAL · Wrapper Python',
    shortLabel: 'NORMAL',
    subtitle: 'Funzioni F* con valori di default, validazione e conversione automatica verso la DLL.',
    accentText: 'text-sky-700 dark:text-sky-400',
    accentDot: 'bg-sky-500 dark:bg-sky-400',
    accentBorder: 'border-sky-200 dark:border-sky-500/30',
    accentBg: 'bg-sky-50/80 dark:bg-sky-500/10',
  },
  'normal-batch': {
    id: 'normal-batch',
    label: 'NORMAL · Batch',
    shortLabel: 'NORMAL · BATCH',
    subtitle: 'Operazioni F*Batch / F*Range / FPack* su liste e tuple Python in una singola chiamata nativa.',
    accentText: 'text-teal-700 dark:text-teal-400',
    accentDot: 'bg-teal-500 dark:bg-teal-400',
    accentBorder: 'border-teal-200 dark:border-teal-500/30',
    accentBg: 'bg-teal-50/80 dark:bg-teal-500/10',
  },
  max: {
    id: 'max',
    label: 'MAX · Puntatori diretti DLL',
    shortLabel: 'MAX',
    subtitle: 'Puntatori ctypes diretti alla DLL (zero overhead Python, argomenti posizionali C ABI senza default) e allocatori New*.',
    accentText: 'text-amber-700 dark:text-amber-400',
    accentDot: 'bg-amber-500 dark:bg-amber-400',
    accentBorder: 'border-amber-200 dark:border-amber-500/30',
    accentBg: 'bg-amber-50/80 dark:bg-amber-500/10',
  },
  'max-batch': {
    id: 'max-batch',
    label: 'MAX · Batch & Buffer C',
    shortLabel: 'MAX · BATCH',
    subtitle: 'Corsie C dirette ad altissima densità (BatchRange, XYFast, SoA, Borrow*) e generatori Pack* su buffer ctypes.',
    accentText: 'text-violet-700 dark:text-violet-400',
    accentDot: 'bg-violet-500 dark:bg-violet-400',
    accentBorder: 'border-violet-200 dark:border-violet-500/30',
    accentBg: 'bg-violet-50/80 dark:bg-violet-500/10',
  },
};

export const ORDERED_LANES: ApiLane[] = ['normal', 'normal-batch', 'max', 'max-batch'];
