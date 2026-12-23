export type OfficialExampleCategory =
  | 'basics-batch'
  | 'lighting-fx'
  | 'camera-lines'
  | 'games-showcase';

export interface ExampleLineSection {
  lineRange: [number, number];
  title: string;
  explanation: string;
  engineNote?: string;
}

export interface ExampleFunctionGuide {
  name: string;
  lines: [number, number];
  role: string;
  details: string;
}

export type OfficialExampleId =
  | 'nuove-funzioni-rect'
  | 'text-showcase'
  | 'batch-rect'
  | 'con-pack'
  | 'senza-pack'
  | 'vignette-gpu'
  | 'point-light'
  | 'materiali-lit-unlit'
  | 'hdr-bloom-spot'
  | 'ombre-riflessi'
  | 'camera-2d'
  | 'linee-dx12'
  | 'snake-2-5d'
  | 'presentazione-pbe'
  | 'esplosione-desktop'
  | 'particelle-blend-timescale'
  | 'tilemap-camera-wrap'
  | 'raycast-gerarchia-audio'
  | 'ui-tipografia-clip-easing'
  | 'video-gamepad-scene-tags';

export interface OfficialExampleGuide {
  id: OfficialExampleId;
  fileName: string;
  title: string;
  subtitle: string;
  category: OfficialExampleCategory;
  difficulty: 'Base' | 'Intermedio' | 'Avanzato' | 'Esperto';
  totalLines: number;
  summary: string;
  whatYouSee: string;
  controls: Array<{ key: string; action: string }>;
  relatedLessons: number[];
  relatedApis: string[];
  lineByLine: ExampleLineSection[];
  functionBreakdown: ExampleFunctionGuide[];
  fixesAndCaveats: string[];
  graphicsTips: string[];
  optimizations: string[];
}

export const OFFICIAL_EXAMPLE_CATEGORIES: Record<
  OfficialExampleCategory,
  { label: string; shortLabel: string; accent: string }
> = {
  'basics-batch': {
    label: 'Basi, Testo & Batch Pack',
    shortLabel: 'Basi & Batch',
    accent: 'text-sky-700 dark:text-sky-300',
  },
  'lighting-fx': {
    label: 'Luci, Materiali & Post-FX',
    shortLabel: 'Luci & FX',
    accent: 'text-amber-700 dark:text-amber-300',
  },
  'camera-lines': {
    label: 'Camera 2D & Linee DX12',
    shortLabel: 'Camera & Linee',
    accent: 'text-fuchsia-700 dark:text-fuchsia-300',
  },
  'games-showcase': {
    label: 'Giochi 2.5D & Showcase',
    shortLabel: 'Giochi & Showcase',
    accent: 'text-emerald-700 dark:text-emerald-300',
  },
};
