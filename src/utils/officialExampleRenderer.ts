import type { OfficialExampleId } from '../data/officialExamplesTypes';
import capturedScenesRaw from '../data/capturedOfficialScenes.json';
import { drawPbeExtrudedRect } from './pbeCanvasPrimitives';

export interface ExamplePreviewMode {
  id: string;
  label: string;
  keyHint?: string;
}

export interface ExamplePreviewConfig {
  id: OfficialExampleId;
  caption: string;
  defaultMode: string;
  signatureTime: number;
  modes: ExamplePreviewMode[];
}

// ---------------------------------------------------------------------------
// Captured Scene Types (100% emitted by executing the 15 real .py scripts)
// ---------------------------------------------------------------------------
interface RectExtras {
  rad?: number;
  rot?: number;
  sp?: number;
  mat?: number;
  bd?: { w: number; c: [number, number, number, number]; f: boolean };
  ex?: [number, number, number, number];
  an?: {
    mov?: [number, number];
    goto?: [number, number, number];
    fol?: [number, number];
    rnd?: [number, number];
    col?: [number, boolean, number];
    fade?: [number, number];
  };
}

// Tuple: [id, x, y, w, h, r, g, b, a, z, order, extras?]
type CapturedRectTuple = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  RectExtras?,
];

interface CapturedText {
  id: number;
  x: number;
  y: number;
  t: string;
  f: string;
  sz: number;
  c: [number, number, number, number];
  z: number;
  o: number;
  sp?: number;
  mat?: number;
  ex?: [number, number];
  an?: {
    mov?: [number, number];
    goto?: [number, number, number];
    fol?: [number, number];
    rnd?: [number, number];
    col?: [number, boolean, number];
    fade?: [number, number];
    siz?: number;
  };
}

interface CapturedSprite {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  tex: number;
  c: [number, number, number, number];
  z: number;
  o: number;
  rot?: number;
  sp?: number;
  mat?: number;
}

interface CapturedLine {
  id: number;
  w: number;
  c: [number, number, number, number];
  z: number;
  o: number;
  cap: number;
  join: number;
  cl: boolean;
  pts?: [number, number][];
  cmds?: (string | number)[][];
  dash?: number[];
  grad?: [number, number, number, number, number][];
  rot?: number;
  sx?: number;
  sy?: number;
  mat?: number;
  sp?: number;
}

interface CapturedPointLight {
  id: number;
  x: number;
  y: number;
  r: number;
  f: number;
  c: [number, number, number];
  i: number;
  att?: { k: number; id: number; ox: number; oy: number };
}

interface CapturedSpotLight {
  id: number;
  x: number;
  y: number;
  r: number;
  f: number;
  c: [number, number, number];
  i: number;
  ang: number;
  in: number;
  out: number;
}

interface CapturedShadowBlocker {
  id: number;
  type: 'attach' | 'alpha' | 'poly' | 'line';
  k?: number;
  t: number;
  v?: [number, number][];
}

interface CapturedReflectionPanel {
  id: number;
  type: 'rect' | 'attach' | 'panel';
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  kind?: number;
  target?: number;
  p0?: [number, number];
  p1?: [number, number];
  depth?: number;
  op: number;
  fade: number;
  tint: [number, number, number];
}

interface CapturedOrbit {
  ot: number;
  oid: number;
  tt: number;
  tid: number;
  r: number;
  sp: number;
  ph: number;
}

interface CapturedChain {
  id: number;
  ot: number;
  head: number;
  segs: number[];
  sp: number;
}

export interface CapturedSceneSnapshot {
  win: { w: number; h: number; title: string };
  bg: [number, number, number, number];
  rects: CapturedRectTuple[];
  texts: CapturedText[];
  sprites: CapturedSprite[];
  lines: CapturedLine[];
  pl: CapturedPointLight[];
  sl: CapturedSpotLight[];
  shd: { cfg: { enabled: number; softness: number }; blockers: CapturedShadowBlocker[] };
  ref: {
    global: { enabled: number; planeY: number; opacity: number; fade: number; tint: [number, number, number] } | null;
    panels: CapturedReflectionPanel[];
  };
  lt: { enabled: number; r: number; g: number; b: number; ambient: number };
  vig: { enabled: number; intensity: number; radius: number; softness: number; r: number; g: number; b: number };
  blm: { enabled: number; threshold: number; intensity: number; radius: number; softKnee: number };
  tm: { mode: number; exposure: number };
  cam: {
    x: number;
    y: number;
    zoom: number;
    rot: number;
    follow: { k: number; id: number; sm: number; ox: number; oy: number } | null;
    bounds: [number, number, number, number] | null;
    shake: { amp: number; dur: number; freq: number } | null;
    parallax: [number, number, number, number][];
  };
  orbits: CapturedOrbit[];
  chains: CapturedChain[];
  // Win32 RECT tuples: [left, top, right, bottom]
  trects: [number, number, number, number][];
  ysort: boolean;
  usedTex: number[];
}

interface CapturedTextureInfo {
  w: number;
  h: number;
  url?: string;
  isGif?: boolean;
  gifColors?: [string, string];
}

interface CapturedExampleBundle {
  modes: Record<string, CapturedSceneSnapshot>;
  textures: Record<string, CapturedTextureInfo>;
}

export const CAPTURED_OFFICIAL_SCENES = capturedScenesRaw as unknown as Record<
  OfficialExampleId,
  CapturedExampleBundle
>;

// ---------------------------------------------------------------------------
// Texture image cache + Offscreen Lighting Pipeline Buffers
// ---------------------------------------------------------------------------
const imageCache = new Map<string, HTMLImageElement>();
const textureListeners = new Set<() => void>();
let textureNotifyScheduled = false;

function scheduleTextureNotify(): void {
  if (textureNotifyScheduled) return;
  textureNotifyScheduled = true;
  const flush = () => {
    textureNotifyScheduled = false;
    for (const cb of textureListeners) {
      try {
        cb();
      } catch {
        // Isolate listener failures so one canvas cannot block others
      }
    }
  };
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(flush);
  } else {
    setTimeout(flush, 0);
  }
}

export function exampleHasTextures(exampleId: OfficialExampleId): boolean {
  const bundle = CAPTURED_OFFICIAL_SCENES[exampleId];
  return Boolean(bundle && Object.keys(bundle.textures).length > 0);
}

export function subscribeTextureReady(listener: () => void): () => void {
  textureListeners.add(listener);
  return () => {
    textureListeners.delete(listener);
  };
}

function getCachedTextureImage(url: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.onload = () => {
      scheduleTextureNotify();
    };
    img.src = url;
    imageCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

let cachedAlbedoCanvas: HTMLCanvasElement | null = null;
let cachedLightCanvas: HTMLCanvasElement | null = null;
let cachedSingleLightCanvas: HTMLCanvasElement | null = null;

function ensureOffscreenCanvases(w: number, h: number): {
  albedo: HTMLCanvasElement;
  albedoCtx: CanvasRenderingContext2D;
  light: HTMLCanvasElement;
  lightCtx: CanvasRenderingContext2D;
  single: HTMLCanvasElement;
  singleCtx: CanvasRenderingContext2D;
  lightScale: number;
} | null {
  if (typeof document === 'undefined') return null;
  if (!cachedAlbedoCanvas) cachedAlbedoCanvas = document.createElement('canvas');
  if (!cachedLightCanvas) cachedLightCanvas = document.createElement('canvas');
  if (!cachedSingleLightCanvas) cachedSingleLightCanvas = document.createElement('canvas');
  const rw = Math.max(1, Math.round(w));
  const rh = Math.max(1, Math.round(h));
  // Half-resolution LightMap gives 4x faster soft shadows & natural bilinear penumbra smoothing
  const lightScale = 0.5;
  const lw = Math.max(1, Math.round(rw * lightScale));
  const lh = Math.max(1, Math.round(rh * lightScale));
  if (cachedAlbedoCanvas.width !== rw || cachedAlbedoCanvas.height !== rh) {
    cachedAlbedoCanvas.width = rw;
    cachedAlbedoCanvas.height = rh;
  }
  for (const c of [cachedLightCanvas, cachedSingleLightCanvas]) {
    if (c.width !== lw || c.height !== lh) {
      c.width = lw;
      c.height = lh;
    }
  }
  const albedoCtx = cachedAlbedoCanvas.getContext('2d');
  const lightCtx = cachedLightCanvas.getContext('2d');
  const singleCtx = cachedSingleLightCanvas.getContext('2d');
  if (!albedoCtx || !lightCtx || !singleCtx) return null;
  return {
    albedo: cachedAlbedoCanvas,
    albedoCtx,
    light: cachedLightCanvas,
    lightCtx,
    single: cachedSingleLightCanvas,
    singleCtx,
    lightScale,
  };
}

// ---------------------------------------------------------------------------
// Exact Preview Configurations matching each real .py script's modes & keys
// ---------------------------------------------------------------------------
export const EXAMPLE_PREVIEW_CONFIGS: Record<OfficialExampleId, ExamplePreviewConfig> = {
  'nuove-funzioni-rect': {
    id: 'nuove-funzioni-rect',
    caption: '900×600 · 4 Rect reali: GoTo (ciano), Target (magenta), Follow (menta), RandomMove+Fade (lilla).',
    defaultMode: 'default',
    signatureTime: 1.4,
    modes: [
      { id: 'default', label: 'Avvio script' },
      { id: 'moved', label: 'Target in movimento', keyHint: 'Frecce' },
    ],
  },
  'text-showcase': {
    id: 'text-showcase',
    caption: '1000×640 · 4 pannelli etichettati, 18 testi singoli animati + 120 simboli "#" in batch.',
    defaultMode: 'default',
    signatureTime: 1.6,
    modes: [
      { id: 'default', label: 'Scena iniziale' },
      { id: 'batch_color', label: 'Arcobaleno + Score', keyHint: '8+7' },
      { id: 'batch_shake', label: 'Shake Batch + Titolo', keyHint: '9+6' },
    ],
  },
  'batch-rect': {
    id: 'batch-rect',
    caption: '900×600 · 1000 rettangoli arcobaleno (griglia 40×25) con PackGrid, Coloring, Shake ed Ellisse.',
    defaultMode: 'grid',
    signatureTime: 1.5,
    modes: [
      { id: 'grid', label: 'Griglia 1000', keyHint: '6' },
      { id: 'coloring', label: 'Coloring Wave', keyHint: '1' },
      { id: 'shake', label: 'Random Shake', keyHint: '2' },
      { id: 'circle', label: 'Ellisse', keyHint: '5' },
    ],
  },
  'con-pack': {
    id: 'con-pack',
    caption: '900×600 · 1000 rettangoli generati con FPackGrid + FPackRainbow + FRectBatchRange.',
    defaultMode: 'grid',
    signatureTime: 1.5,
    modes: [
      { id: 'grid', label: 'Griglia Pack', keyHint: '4' },
      { id: 'coloring', label: 'Coloring', keyHint: '1' },
      { id: 'circle', label: 'Cerchio', keyHint: '2' },
      { id: 'shake', label: 'Shake', keyHint: '3' },
    ],
  },
  'senza-pack': {
    id: 'senza-pack',
    caption: '900×600 · Stessa griglia 1000 rettangoli costruita con cicli Python manuali (confronto Pack).',
    defaultMode: 'grid',
    signatureTime: 1.5,
    modes: [
      { id: 'grid', label: 'Griglia Manuale', keyHint: '4' },
      { id: 'coloring', label: 'Coloring', keyHint: '1' },
      { id: 'circle', label: 'Cerchio', keyHint: '2' },
      { id: 'shake', label: 'Shake', keyHint: '3' },
    ],
  },
  'vignette-gpu': {
    id: 'vignette-gpu',
    caption: '1120×720 · Paesaggio procedurale RGBA (_landscape_rgba) + 3 preset GPU Vignette e OFF.',
    defaultMode: 'preset1',
    signatureTime: 1.0,
    modes: [
      { id: 'preset1', label: 'Cinema', keyHint: '1' },
      { id: 'preset2', label: 'Notte', keyHint: '2' },
      { id: 'preset3', label: 'Allarme Rosso', keyHint: '3' },
      { id: 'off', label: 'Vignette OFF', keyHint: '0' },
    ],
  },
  'point-light': {
    id: 'point-light',
    caption: '1120×720 · Sfondo (0.42, 0.44, 0.50), 63 Rect, 6 Point Light + 3 lanterne in orbita reale.',
    defaultMode: 'default',
    signatureTime: 1.8,
    modes: [
      { id: 'default', label: 'Ambiente 0.18', keyHint: '2' },
      { id: 'dark', label: 'Buio 0.04', keyHint: '1' },
      { id: 'day', label: 'Giorno 0.85', keyHint: '3' },
      { id: 'off', label: 'Luce OFF', keyHint: 'Spazio' },
    ],
  },
  'materiali-lit-unlit': {
    id: 'materiali-lit-unlit',
    caption: '1120×720 · Confronto 4 colonne (Rect, Testo, Sprite, GIF) riga alta LIT vs riga bassa UNLIT.',
    defaultMode: 'lit',
    signatureTime: 1.2,
    modes: [
      { id: 'lit', label: 'LIT vs UNLIT', keyHint: '2' },
      { id: 'dark', label: 'Buio 0.04', keyHint: '1' },
      { id: 'all_lit', label: 'Tutto LIT', keyHint: 'M' },
      { id: 'off', label: 'Luce OFF', keyHint: 'Spazio' },
    ],
  },
  'hdr-bloom-spot': {
    id: 'hdr-bloom-spot',
    caption: '1160×740 · 75 Rect, 3 SpotLight direzionali, 1 PointLight, Bloom HDR e Tone Mapping ACES/Reinhard.',
    defaultMode: 'aces',
    signatureTime: 1.6,
    modes: [
      { id: 'aces', label: 'ACES + Bloom', keyHint: 'T' },
      { id: 'reinhard', label: 'Reinhard', keyHint: 'T' },
      { id: 'raw', label: 'No ToneMap', keyHint: 'T' },
      { id: 'nobloom', label: 'Bloom OFF', keyHint: 'B' },
    ],
  },
  'ombre-riflessi': {
    id: 'ombre-riflessi',
    caption: '1180×760 · 126 Rect, prisma 2D, Sprite alpha donut, ombre soft e 3 pannelli riflettenti (1 inclinato).',
    defaultMode: 'all',
    signatureTime: 1.4,
    modes: [
      { id: 'all', label: 'Tutto ON' },
      { id: 'noshadow', label: 'Ombre OFF', keyHint: 'O' },
      { id: 'noreflect', label: 'Riflessi OFF', keyHint: 'R' },
      { id: 'moved', label: 'Sposta Prisma+Sprite', keyHint: 'M+N' },
    ],
  },
  'camera-2d': {
    id: 'camera-2d',
    caption: '1160×740 · 71 Rect + 9 testi, navetta in orbita, Camera Follow, Zoom, Rotazione, Shake e HUD fisso.',
    defaultMode: 'follow',
    signatureTime: 2.0,
    modes: [
      { id: 'follow', label: 'Follow Orbita', keyHint: 'F' },
      { id: 'zoom_in', label: 'Zoom In', keyHint: 'E' },
      { id: 'rotated', label: 'Ruotata +20°', keyHint: 'X' },
      { id: 'shake', label: 'Camera Shake', keyHint: 'Spazio' },
    ],
  },
  'linee-dx12': {
    id: 'linee-dx12',
    caption: '1160×740 · Curva Bézier gradiente, rombo tratteggiato, 3 giunti Cap/Join, anello alpha, "O" e sonda.',
    defaultMode: 'hero_a',
    signatureTime: 1.2,
    modes: [
      { id: 'hero_a', label: 'Hero Path A' },
      { id: 'hero_b', label: 'Path B + Dash', keyHint: 'P+D' },
      { id: 'probe_hit', label: 'Sonda su Anello', keyHint: 'H' },
      { id: 'rotated', label: 'Ruota + Scala', keyHint: 'Spazio+S' },
    ],
  },
  'snake-2-5d': {
    id: 'snake-2-5d',
    caption: '1280×800 · Arena Neon 2.5D con 216 blocchi estrusi, serpente a catena, 10 luci, ombre e HUD.',
    defaultMode: 'play',
    signatureTime: 2.2,
    modes: [
      { id: 'play', label: 'Arena 2.5D Live' },
      { id: 'shake', label: 'Camera Shake', keyHint: 'Spazio' },
      { id: 'gameover', label: 'Game Over Reale' },
    ],
  },
  'presentazione-pbe': {
    id: 'presentazione-pbe',
    caption: '1360×820 · Deck interattivo 5 capitoli reali: Primitivi, Batch 4096, Orbita+Catena, Collisioni, HDR.',
    defaultMode: 'cap1',
    signatureTime: 1.8,
    modes: [
      { id: 'cap1', label: 'Cap 1 Primitivi' },
      { id: 'cap2', label: 'Cap 2 Batch', keyHint: '→' },
      { id: 'cap3', label: 'Cap 3 Catena', keyHint: '→' },
      { id: 'cap4', label: 'Cap 4 Collisioni', keyHint: '→' },
      { id: 'cap5', label: 'Cap 5 HDR', keyHint: '→' },
    ],
  },
  'esplosione-desktop': {
    id: 'esplosione-desktop',
    caption: '1280×800 · 506 Rect: cometa in ingresso, cratere con 91 strisce trasparenti desktop, crepe e detriti.',
    defaultMode: 'breach',
    signatureTime: 0.45,
    modes: [
      { id: 'breach', label: 'Varco Desktop', keyHint: 'R' },
      { id: 'incoming', label: 'Prima Impatto' },
      { id: 'dark', label: 'Ambiente Magma', keyHint: '2' },
    ],
  },
  'particelle-blend-timescale': {
    id: 'particelle-blend-timescale',
    caption: '1120×660 · Emettitori PBE_PARTICLE SoA, PBE_BLEND_ADDITIVE, Bloom HDR, Burst e Slow-Motion 0.25x.',
    defaultMode: 'default',
    signatureTime: 1.5,
    modes: [
      { id: 'default', label: 'Fiamma 1.0x' },
      { id: 'slowmo', label: 'Slow-Mo 0.25x', keyHint: 'Spazio' },
      { id: 'burst', label: 'Esplosione Burst', keyHint: 'Click' },
    ],
  },
  'tilemap-camera-wrap': {
    id: 'tilemap-camera-wrap',
    caption: '1120×660 · Tilemap 48×12 con frustum culling GPU, cielo PBE_SPRITE_WRAP e Hot-Reload F5.',
    defaultMode: 'default',
    signatureTime: 1.4,
    modes: [
      { id: 'default', label: 'Livello Tilemap' },
      { id: 'parallax', label: 'Scorrimento Wrap', keyHint: 'A/D' },
      { id: 'reload', label: 'Hot-Reload Atlas', keyHint: 'F5' },
    ],
  },
  'raycast-gerarchia-audio': {
    id: 'raycast-gerarchia-audio',
    caption: '1120×660 · Torretta FWorldAttach, drone OrbitDeg 135°/s, laser FWorldRaycast, Radar e Audio Spaziale.',
    defaultMode: 'default',
    signatureTime: 1.8,
    modes: [
      { id: 'default', label: 'Torretta + Laser' },
      { id: 'radar', label: 'Radar QueryCircle', keyHint: 'Q' },
      { id: 'spatial', label: 'Hit + Audio 2D', keyHint: 'Spazio' },
    ],
  },
  'ui-tipografia-clip-easing': {
    id: 'ui-tipografia-clip-easing',
    caption: '1120×660 · Tipografia multilinea Outline/Shadow, Clip Rect slot 1, Easing OUT_BACK e FNewCharEvent.',
    defaultMode: 'default',
    signatureTime: 1.2,
    modes: [
      { id: 'default', label: 'Clip + Outline' },
      { id: 'easing', label: 'Easing OUT_BACK', keyHint: 'E' },
      { id: 'typing', label: 'Input Unicode', keyHint: 'Tastiera' },
    ],
  },
  'video-gamepad-scene-tags': {
    id: 'video-gamepad-scene-tags',
    caption: '1120×660 · Video MP4 Media Foundation, Gamepad XInput, RawMouse FPS, Scene Tags e AlignedBuffer RAII.',
    defaultMode: 'default',
    signatureTime: 1.4,
    modes: [
      { id: 'default', label: 'Video + Tag #1' },
      { id: 'tags', label: 'Swap Tag #2', keyHint: 'T' },
      { id: 'fps', label: 'Lock FPS + RawMouse', keyHint: 'L' },
    ],
  },
};

// ---------------------------------------------------------------------------
// Color & Math Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const hh = ((h % 1) + 1) % 1;
  const i = Math.floor(hh * 6);
  const f = hh * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  switch (i % 6) {
    case 0:
      return [v, t, p];
    case 1:
      return [q, v, p];
    case 2:
      return [p, v, t];
    case 3:
      return [p, q, v];
    case 4:
      return [t, p, v];
    default:
      return [v, p, q];
  }
}

function rgbaStr(r: number, g: number, b: number, a = 1): string {
  return `rgba(${Math.round(clamp01(r) * 255)}, ${Math.round(clamp01(g) * 255)}, ${Math.round(clamp01(b) * 255)}, ${clamp01(a).toFixed(3)})`;
}

// Matches PBE_DX12.py: PBE_TONEMAP_NONE = 0, PBE_TONEMAP_REINHARD = 1, PBE_TONEMAP_ACES = 2
function applyToneMap(v: number, mode: number, exposure: number): number {
  const x = Math.max(0, v * exposure);
  if (mode === 1) {
    return clamp01(x / (1 + x));
  }
  if (mode === 2) {
    const num = x * (2.51 * x + 0.03);
    const den = x * (2.43 * x + 0.59) + 0.14;
    return clamp01(num / den);
  }
  return clamp01(x);
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (rad <= 0.01) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// Live Scene Evaluation (Animates orbits, chains, goto, follow, random, fade)
// ---------------------------------------------------------------------------
interface LiveRect {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  g: number;
  b: number;
  a: number;
  z: number;
  o: number;
  rad: number;
  rot: number;
  sp: number;
  mat: number;
  bd?: { w: number; c: [number, number, number, number]; f: boolean };
  ex?: [number, number, number, number];
}

interface LiveText {
  id: number;
  x: number;
  y: number;
  t: string;
  f: string;
  sz: number;
  r: number;
  g: number;
  b: number;
  a: number;
  z: number;
  o: number;
  sp: number;
  mat: number;
  ex?: [number, number];
}

interface LiveSprite {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  tex: number;
  r: number;
  g: number;
  b: number;
  a: number;
  z: number;
  o: number;
  rot: number;
  sp: number;
  mat: number;
}

interface LivePointLight {
  id: number;
  x: number;
  y: number;
  r: number;
  f: number;
  c: [number, number, number];
  i: number;
}

function lineBoundsCenter(ln: CapturedLine): [number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const addPt = (px: number, py: number) => {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  };
  if (ln.pts) {
    for (const [px, py] of ln.pts) addPt(px, py);
  } else if (ln.cmds) {
    for (const cmd of ln.cmds) {
      for (let i = 1; i + 1 < cmd.length; i += 2) {
        addPt(Number(cmd[i]), Number(cmd[i + 1]));
      }
    }
  }
  if (!Number.isFinite(minX)) return [0, 0];
  return [(minX + maxX) * 0.5, (minY + maxY) * 0.5];
}

function buildLiveScene(snap: CapturedSceneSnapshot, t: number) {
  const winW = snap.win.w;
  const winH = snap.win.h;

  const rects: LiveRect[] = [];
  const rectById = new Map<number, LiveRect>();

  for (const tup of snap.rects) {
    const ext = tup[11];
    let x = tup[1];
    let y = tup[2];
    const w = tup[3];
    const h = tup[4];
    let r = tup[5];
    let g = tup[6];
    let b = tup[7];
    let a = tup[8];

    const an = ext?.an;
    if (an) {
      if (an.mov) {
        const [mask, speed] = an.mov;
        // Support RECT_MOVE_X=1, RECT_MOVE_Y=2, RECT_MOVE_X_ONLY=4, RECT_MOVE_Y_ONLY=8
        const moveX = (mask & 0x05) !== 0;
        const moveY = (mask & 0x0a) !== 0;
        const dx = moveX ? speed * t : 0;
        const dy = moveY ? speed * t : 0;
        if (dx !== 0) {
          const span = Math.max(80, winW - w - 40);
          const pos = (x + dx - 20) % (span * 2);
          const norm = pos < 0 ? pos + span * 2 : pos;
          x = 20 + (norm > span ? span * 2 - norm : norm);
        }
        if (dy !== 0) {
          const span = Math.max(80, winH - h - 40);
          const pos = (y + dy - 20) % (span * 2);
          const norm = pos < 0 ? pos + span * 2 : pos;
          y = 20 + (norm > span ? span * 2 - norm : norm);
        }
      }
      if (an.goto) {
        const [tx, ty, speed] = an.goto;
        const dist = Math.hypot(tx - x, ty - y);
        if (dist > 1) {
          const dur = Math.max(0.4, dist / Math.max(20, speed));
          const cycle = dur + 1.1;
          const u = Math.min(1, (t % cycle) / dur);
          x = x + (tx - x) * u;
          y = y + (ty - y) * u;
        }
      }
      if (an.rnd) {
        const [mask, speed] = an.rnd;
        const seed = tup[0] * 1.6180339;
        const amp = Math.min(28, Math.max(4, speed * 0.14));
        if ((mask & 0x05) !== 0) {
          x += Math.sin(t * 2.4 + seed) * amp + Math.cos(t * 4.1 + seed * 2.1) * amp * 0.35;
        }
        if ((mask & 0x0a) !== 0) {
          y += Math.cos(t * 2.1 + seed * 1.3) * amp + Math.sin(t * 3.7 + seed * 1.7) * amp * 0.35;
        }
      }
      if (an.col) {
        const [interval, stagger, idx] = an.col;
        const period = Math.max(0.25, interval * 3.2);
        const hue = (t / period + (stagger ? idx * 0.0085 : 0)) % 1;
        const [hr, hg, hb] = hsvToRgb(hue, 0.88, 1.0);
        r = hr;
        g = hg;
        b = hb;
      }
      if (an.fade) {
        const [maxA, speed] = an.fade;
        const wave = 0.5 - 0.5 * Math.cos(t * Math.max(0.5, speed * 3.2));
        a = a + (maxA - a) * wave;
      }
    }

    const lr: LiveRect = {
      id: tup[0],
      x,
      y,
      w,
      h,
      r,
      g,
      b,
      a,
      z: tup[9],
      o: tup[10],
      rad: ext?.rad ?? 0,
      rot: ext?.rot ?? 0,
      sp: ext?.sp ?? 0,
      mat: ext?.mat ?? 0,
      bd: ext?.bd,
      ex: ext?.ex,
    };
    rects.push(lr);
    rectById.set(lr.id, lr);
  }

  for (const tup of snap.rects) {
    const fol = tup[11]?.an?.fol;
    if (!fol) continue;
    const lr = rectById.get(tup[0]);
    const target = rectById.get(fol[0]);
    if (lr && target) {
      const dist = Math.hypot(target.x - lr.x, target.y - lr.y);
      const travel = Math.min(dist * 0.85, fol[1] * (t % 5.0));
      if (dist > 1) {
        lr.x += ((target.x - lr.x) / dist) * travel;
        lr.y += ((target.y - lr.y) / dist) * travel;
      }
    }
  }

  const texts: LiveText[] = [];
  const textById = new Map<number, LiveText>();
  for (const tx of snap.texts) {
    let x = tx.x;
    let y = tx.y;
    let sz = tx.sz;
    let [r, g, b, a] = tx.c;
    const an = tx.an;
    if (an) {
      if (an.mov) {
        const [mask, speed] = an.mov;
        const moveX = (mask & 0x05) !== 0;
        const moveY = (mask & 0x0a) !== 0;
        const dx = moveX ? speed * t : 0;
        const dy = moveY ? speed * t : 0;
        if (dx !== 0) {
          const span = Math.max(120, winW - 180);
          const pos = (x + dx - 30) % (span * 2);
          const norm = pos < 0 ? pos + span * 2 : pos;
          x = 30 + (norm > span ? span * 2 - norm : norm);
        }
        if (dy !== 0) {
          const span = Math.max(80, winH - 120);
          const pos = (y + dy - 30) % (span * 2);
          const norm = pos < 0 ? pos + span * 2 : pos;
          y = 30 + (norm > span ? span * 2 - norm : norm);
        }
      }
      if (an.goto) {
        const [tx, ty, speed] = an.goto;
        const dist = Math.hypot(tx - x, ty - y);
        if (dist > 1) {
          const dur = Math.max(0.4, dist / Math.max(20, speed));
          const cycle = dur + 1.2;
          const u = Math.min(1, (t % cycle) / dur);
          x = x + (tx - x) * u;
          y = y + (ty - y) * u;
        }
      }
      if (an.rnd) {
        const [mask, speed] = an.rnd;
        const seed = tx.id * 1.37;
        const amp = Math.min(18, Math.max(3, speed * 0.12));
        if ((mask & 0x05) !== 0) x += Math.sin(t * 3.1 + seed) * amp;
        if ((mask & 0x0a) !== 0) y += Math.cos(t * 2.7 + seed * 1.4) * amp;
      }
      if (an.col) {
        const [interval, stagger, idx] = an.col;
        const hue = (t / Math.max(0.3, interval * 2.6) + (stagger ? idx * 0.014 : 0)) % 1;
        [r, g, b] = hsvToRgb(hue, 0.88, 1.0);
      }
      if (an.fade) {
        const [maxA, speed] = an.fade;
        const wave = 0.5 - 0.5 * Math.cos(t * Math.max(0.5, speed * 2.8));
        a = a + (maxA - a) * wave;
      }
      if (an.siz) {
        sz = Math.max(10, sz + Math.sin(t * 2.4) * Math.min(10, an.siz * 0.45));
      }
    }
    const lt: LiveText = {
      id: tx.id,
      x,
      y,
      t: tx.t,
      f: tx.f,
      sz,
      r,
      g,
      b,
      a,
      z: tx.z,
      o: tx.o,
      sp: tx.sp ?? 0,
      mat: tx.mat ?? 0,
      ex: tx.ex,
    };
    texts.push(lt);
    textById.set(lt.id, lt);
  }

  for (const tx of snap.texts) {
    const fol = tx.an?.fol;
    if (!fol) continue;
    const lt = textById.get(tx.id);
    const target = textById.get(fol[0]);
    if (lt && target) {
      const dist = Math.hypot(target.x - lt.x, target.y - lt.y);
      const travel = Math.min(dist * 0.72, fol[1] * (t % 4.5));
      if (dist > 1) {
        lt.x += ((target.x - lt.x) / dist) * travel;
        lt.y += ((target.y - lt.y) / dist) * travel;
      }
    }
  }

  const sprites: LiveSprite[] = [];
  const spriteById = new Map<number, LiveSprite>();
  for (const s of snap.sprites) {
    const ls: LiveSprite = {
      id: s.id,
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
      tex: s.tex,
      r: s.c[0],
      g: s.c[1],
      b: s.c[2],
      a: s.c[3],
      z: s.z,
      o: s.o,
      rot: s.rot ?? 0,
      sp: s.sp ?? 0,
      mat: s.mat ?? 0,
    };
    sprites.push(ls);
    spriteById.set(ls.id, ls);
  }

  const lineById = new Map<number, CapturedLine>();
  for (const ln of snap.lines) lineById.set(ln.id, ln);

  const getEntityCenter = (kind: number, id: number): [number, number] | null => {
    if (kind === 0) {
      const r = rectById.get(id);
      return r ? [r.x + r.w * 0.5, r.y + r.h * 0.5] : null;
    }
    if (kind === 1) {
      const tx = textById.get(id);
      return tx ? [tx.x + tx.sz * 1.5, tx.y + tx.sz * 0.5] : null;
    }
    if (kind === 2) {
      const s = spriteById.get(id);
      return s ? [s.x + s.w * 0.5, s.y + s.h * 0.5] : null;
    }
    if (kind === 99) {
      const ln = lineById.get(id);
      return ln ? lineBoundsCenter(ln) : null;
    }
    return null;
  };

  for (const orb of snap.orbits) {
    const center = getEntityCenter(orb.tt, orb.tid);
    if (!center) continue;
    const ang = orb.ph + orb.sp * t;
    const ox = center[0] + Math.cos(ang) * orb.r;
    const oy = center[1] + Math.sin(ang) * orb.r;
    if (orb.ot === 0) {
      const r = rectById.get(orb.oid);
      if (r) {
        r.x = ox - r.w * 0.5;
        r.y = oy - r.h * 0.5;
      }
    } else if (orb.ot === 2) {
      const s = spriteById.get(orb.oid);
      if (s) {
        s.x = ox - s.w * 0.5;
        s.y = oy - s.h * 0.5;
      }
    }
  }

  for (const ch of snap.chains) {
    if (ch.ot !== 0) continue;
    const head = rectById.get(ch.head);
    if (!head) continue;
    let prevX = head.x + head.w * 0.5;
    let prevY = head.y + head.h * 0.5;
    for (let i = 0; i < ch.segs.length; i++) {
      const seg = rectById.get(ch.segs[i]);
      if (!seg) continue;
      const scx = seg.x + seg.w * 0.5;
      const scy = seg.y + seg.h * 0.5;
      const dx = scx - prevX;
      const dy = scy - prevY;
      const dist = Math.hypot(dx, dy);
      const sway = Math.sin(t * 3.4 - i * 0.55) * 3.0;
      if (dist > 0.01) {
        const nx = prevX + (dx / dist) * ch.sp;
        const ny = prevY + (dy / dist) * ch.sp + sway * 0.3;
        seg.x = nx - seg.w * 0.5;
        seg.y = ny - seg.h * 0.5;
        prevX = nx;
        prevY = ny;
      } else {
        const nx = prevX - ch.sp;
        const ny = prevY + sway;
        seg.x = nx - seg.w * 0.5;
        seg.y = ny - seg.h * 0.5;
        prevX = nx;
        prevY = ny;
      }
    }
  }

  const pointLights: LivePointLight[] = [];
  for (const l of snap.pl) {
    if (l.att) {
      const c = getEntityCenter(l.att.k, l.att.id);
      if (!c) continue;
      pointLights.push({
        id: l.id,
        x: c[0] + l.att.ox,
        y: c[1] + l.att.oy,
        r: l.r,
        f: l.f,
        c: l.c,
        i: l.i,
      });
    } else {
      pointLights.push({ id: l.id, x: l.x, y: l.y, r: l.r, f: l.f, c: l.c, i: l.i });
    }
  }

  // Exact PyBitEngine DX12 Camera Center Semantics:
  // FDx12CameraLookAt(dx, cx, cy) places world point (cx, cy) at viewport center (winW/2, winH/2).
  // When untouched (x===0, y===0, no follow), viewport center is (winW/2, winH/2).
  const camZoom = snap.cam.zoom || 1;
  const camRot = snap.cam.rot || 0;
  let camCenterX = snap.cam.x !== 0 || snap.cam.y !== 0 ? snap.cam.x : winW * 0.5;
  let camCenterY = snap.cam.x !== 0 || snap.cam.y !== 0 ? snap.cam.y : winH * 0.5;

  if (snap.cam.follow) {
    const fc = getEntityCenter(snap.cam.follow.k, snap.cam.follow.id);
    if (fc) {
      camCenterX = fc[0] + snap.cam.follow.ox;
      camCenterY = fc[1] + snap.cam.follow.oy;
    }
  }
  if (snap.cam.bounds) {
    const [minX, minY, maxX, maxY] = snap.cam.bounds;
    const halfW = (winW * 0.5) / camZoom;
    const halfH = (winH * 0.5) / camZoom;
    camCenterX = Math.max(minX + halfW, Math.min(Math.max(minX + halfW, maxX - halfW), camCenterX));
    camCenterY = Math.max(minY + halfH, Math.min(Math.max(minY + halfH, maxY - halfH), camCenterY));
  }
  if (snap.cam.shake) {
    const sh = snap.cam.shake;
    const phase = (t % Math.max(0.8, sh.dur * 3)) / Math.max(0.2, sh.dur);
    const decay = phase < 1 ? 1 - phase * 0.65 : 0.25;
    camCenterX += Math.sin(t * sh.freq * Math.PI * 2) * sh.amp * decay;
    camCenterY += Math.cos(t * sh.freq * Math.PI * 1.73) * sh.amp * decay;
  }

  return {
    rects,
    rectById,
    texts,
    textById,
    sprites,
    spriteById,
    lineById,
    pointLights,
    camCenterX,
    camCenterY,
    camZoom,
    camRot,
  };
}

// ---------------------------------------------------------------------------
// Primitive Drawers (Pure Albedo — Lighting is multiplied by LightMap pass!)
// ---------------------------------------------------------------------------
function drawRectEntity(
  ctx: CanvasRenderingContext2D,
  rect: LiveRect,
  tmMode: number,
  tmExp: number,
): void {
  const col = (r: number, g: number, b: number, a: number) =>
    rgbaStr(applyToneMap(r, tmMode, tmExp), applyToneMap(g, tmMode, tmExp), applyToneMap(b, tmMode, tmExp), a);

  if (rect.ex && rect.ex[0] > 0.5) {
    const [eh, leanX, shadeFront, shadeSide, bevel = 0.25] = rect.ex;
    const shouldFill = !rect.bd || rect.bd.f;
    drawPbeExtrudedRect(ctx, {
      x: rect.x,
      y: rect.y,
      w: rect.w,
      h: rect.h,
      radius: rect.rad,
      height: eh,
      leanX,
      shadeFront,
      shadeSide,
      bevel,
      rotationDeg: rect.rot,
      rgb: [
        applyToneMap(rect.r, tmMode, tmExp),
        applyToneMap(rect.g, tmMode, tmExp),
        applyToneMap(rect.b, tmMode, tmExp),
      ],
      alpha: rect.a,
      fillTop: shouldFill,
      borderWidth: rect.bd && rect.bd.w > 0 ? rect.bd.w : 0,
      borderColor:
        rect.bd && rect.bd.w > 0
          ? col(rect.bd.c[0], rect.bd.c[1], rect.bd.c[2], rect.bd.c[3])
          : undefined,
    });
    return;
  }

  ctx.save();
  const cx = rect.x + rect.w * 0.5;
  const cy = rect.y + rect.h * 0.5;
  if (rect.rot !== 0) {
    ctx.translate(cx, cy);
    ctx.rotate((rect.rot * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  roundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rect.rad);
  const shouldFill = !rect.bd || rect.bd.f;
  if (shouldFill) {
    ctx.fillStyle = col(rect.r, rect.g, rect.b, rect.a);
    ctx.fill();
  }
  if (rect.bd && rect.bd.w > 0) {
    ctx.lineWidth = rect.bd.w;
    ctx.strokeStyle = col(rect.bd.c[0], rect.bd.c[1], rect.bd.c[2], rect.bd.c[3]);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpriteEntity(
  ctx: CanvasRenderingContext2D,
  sp: LiveSprite,
  textures: Record<string, CapturedTextureInfo>,
  t: number,
  tmMode: number,
  tmExp: number,
): void {
  const tinfo = textures[String(sp.tex)];
  ctx.save();
  const cx = sp.x + sp.w * 0.5;
  const cy = sp.y + sp.h * 0.5;
  if (sp.rot !== 0) {
    ctx.translate(cx, cy);
    ctx.rotate((sp.rot * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }
  ctx.globalAlpha = clamp01(sp.a);

  if (tinfo?.isGif && tinfo.gifColors) {
    const isRed = Math.floor(t * 2.0) % 2 === 0;
    const gr = isRed ? 0.94 : 0.23;
    const gg = isRed ? 0.27 : 0.51;
    const gb = isRed ? 0.27 : 0.96;
    ctx.fillStyle = rgbaStr(
      applyToneMap(gr * sp.r, tmMode, tmExp),
      applyToneMap(gg * sp.g, tmMode, tmExp),
      applyToneMap(gb * sp.b, tmMode, tmExp),
      sp.a,
    );
    ctx.fillRect(sp.x, sp.y, sp.w, sp.h);
    ctx.restore();
    return;
  }

  if (tinfo?.url) {
    const img = getCachedTextureImage(tinfo.url);
    if (img) {
      ctx.drawImage(img, sp.x, sp.y, sp.w, sp.h);
      ctx.restore();
      return;
    }
  }

  ctx.fillStyle = rgbaStr(sp.r * 0.35, sp.g * 0.55, sp.b * 0.75, sp.a);
  ctx.fillRect(sp.x, sp.y, sp.w, sp.h);
  ctx.restore();
}

function traceLineGeometry(ctx: CanvasRenderingContext2D, ln: CapturedLine): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const track = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };
  ctx.beginPath();
  if (ln.pts && ln.pts.length > 0) {
    ctx.moveTo(ln.pts[0][0], ln.pts[0][1]);
    track(ln.pts[0][0], ln.pts[0][1]);
    for (let i = 1; i < ln.pts.length; i++) {
      ctx.lineTo(ln.pts[i][0], ln.pts[i][1]);
      track(ln.pts[i][0], ln.pts[i][1]);
    }
    if (ln.cl) ctx.closePath();
  } else if (ln.cmds && ln.cmds.length > 0) {
    for (const cmd of ln.cmds) {
      const op = String(cmd[0]).toUpperCase();
      if (op === 'M' && cmd.length >= 3) {
        const x = Number(cmd[1]);
        const y = Number(cmd[2]);
        ctx.moveTo(x, y);
        track(x, y);
      } else if (op === 'L' && cmd.length >= 3) {
        const x = Number(cmd[1]);
        const y = Number(cmd[2]);
        ctx.lineTo(x, y);
        track(x, y);
      } else if (op === 'Q' && cmd.length >= 5) {
        const cx = Number(cmd[1]);
        const cy = Number(cmd[2]);
        const x = Number(cmd[3]);
        const y = Number(cmd[4]);
        ctx.quadraticCurveTo(cx, cy, x, y);
        track(cx, cy);
        track(x, y);
      } else if (op === 'C' && cmd.length >= 7) {
        const c1x = Number(cmd[1]);
        const c1y = Number(cmd[2]);
        const c2x = Number(cmd[3]);
        const c2y = Number(cmd[4]);
        const x = Number(cmd[5]);
        const y = Number(cmd[6]);
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x, y);
        track(c1x, c1y);
        track(c2x, c2y);
        track(x, y);
      } else if (op === 'Z') {
        ctx.closePath();
      }
    }
    if (ln.cl) ctx.closePath();
  }
  return Number.isFinite(minX) ? [minX, minY, maxX, maxY] : [0, 0, 1, 1];
}

function drawLineEntity(
  ctx: CanvasRenderingContext2D,
  ln: CapturedLine,
  tmMode: number,
  tmExp: number,
): void {
  ctx.save();
  const [cx, cy] = lineBoundsCenter(ln);
  const sx = ln.sx ?? 1;
  const sy = ln.sy ?? 1;
  if ((ln.rot && ln.rot !== 0) || sx !== 1 || sy !== 1) {
    ctx.translate(cx, cy);
    if (ln.rot) ctx.rotate((ln.rot * Math.PI) / 180);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    ctx.translate(-cx, -cy);
  }

  const [minX, minY, maxX, maxY] = traceLineGeometry(ctx, ln);

  const capMap: CanvasLineCap[] = ['butt', 'round', 'square'];
  const joinMap: CanvasLineJoin[] = ['miter', 'round', 'bevel'];
  ctx.lineCap = capMap[ln.cap] ?? 'round';
  ctx.lineJoin = joinMap[ln.join] ?? 'round';
  ctx.lineWidth = Math.max(1, ln.w);
  if (ln.dash && ln.dash.length > 0) ctx.setLineDash(ln.dash);

  if (ln.grad && ln.grad.length >= 2) {
    const grad = ctx.createLinearGradient(minX, minY, maxX, maxY);
    for (const stop of ln.grad) {
      grad.addColorStop(
        clamp01(stop[0]),
        rgbaStr(
          applyToneMap(stop[1], tmMode, tmExp),
          applyToneMap(stop[2], tmMode, tmExp),
          applyToneMap(stop[3], tmMode, tmExp),
          stop[4],
        ),
      );
    }
    ctx.strokeStyle = grad;
  } else {
    ctx.strokeStyle = rgbaStr(
      applyToneMap(ln.c[0], tmMode, tmExp),
      applyToneMap(ln.c[1], tmMode, tmExp),
      applyToneMap(ln.c[2], tmMode, tmExp),
      ln.c[3],
    );
  }
  ctx.stroke();
  ctx.restore();
}

function drawTextEntity(
  ctx: CanvasRenderingContext2D,
  tx: LiveText,
  tmMode: number,
  tmExp: number,
): void {
  ctx.save();
  const fLow = tx.f.toLowerCase();
  const fontFamily =
    fLow.includes('consolas') || fLow.includes('mono') || fLow.includes('courier')
      ? '"Consolas", "JetBrains Mono", "Liberation Mono", ui-monospace, SFMono-Regular, monospace'
      : fLow.includes('arial') || fLow.includes('helvetica')
        ? '"Arial", "Helvetica Neue", "Liberation Sans", sans-serif'
        : fLow.includes('georgia') || fLow.includes('times')
          ? '"Georgia", "Times New Roman", serif'
          : '"Segoe UI", "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  // DirectWrite FText renders at normal weight (400), never forced bold
  ctx.font = `400 ${Math.max(8, tx.sz).toFixed(1)}px ${fontFamily}`;
  ctx.textBaseline = 'top';
  const lines = tx.t.split('\n');
  const lh = tx.sz * 1.24;

  if (tx.ex && tx.ex[0] > 0.5) {
    ctx.fillStyle = rgbaStr(tx.r * 0.42, tx.g * 0.42, tx.b * 0.42, tx.a);
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], tx.x + tx.ex[1], tx.y + i * lh + tx.ex[0]);
    }
  }

  ctx.fillStyle = rgbaStr(
    applyToneMap(tx.r, tmMode, tmExp),
    applyToneMap(tx.g, tmMode, tmExp),
    applyToneMap(tx.b, tmMode, tmExp),
    tx.a,
  );
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], tx.x, tx.y + i * lh);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Simulated Desktop Revealed Inside Win32 FWindowSetTransparentRects Cutout
// ---------------------------------------------------------------------------
function drawDesktopThroughTransparentRects(
  ctx: CanvasRenderingContext2D,
  trects: [number, number, number, number][],
  winW: number,
  winH: number,
): void {
  if (trects.length === 0) return;

  // Build exact serrated outline polygon from Win32 horizontal scanline rects [left, top, right, bottom]
  const sorted = [...trects].sort((a, b) => a[1] - b[1]);
  const outline: [number, number][] = [];
  let minX = winW;
  let maxX = 0;
  let minY = winH;
  let maxY = 0;
  for (const [l, top, r, bottom] of sorted) {
    outline.push([l, top], [l, bottom]);
    if (l < minX) minX = l;
    if (r > maxX) maxX = r;
    if (top < minY) minY = top;
    if (bottom > maxY) maxY = bottom;
  }
  for (let i = sorted.length - 1; i >= 0; i--) {
    const [, top, r, bottom] = sorted[i];
    outline.push([r, bottom], [r, top]);
  }

  const holeCx = (minX + maxX) * 0.5;
  const holeCy = (minY + maxY) * 0.5;

  // 1. Clip to the exact Win32 transparent region and paint a crisp, high-contrast Windows 11 Bloom desktop
  //    so the physical cutout through the dark broken window is immediately unmistakable!
  ctx.save();
  ctx.beginPath();
  for (const [left, top, right, bottom] of sorted) {
    const rw = Math.max(0, right - left);
    const rh = Math.max(0, bottom - top);
    if (rw > 0 && rh > 0) {
      ctx.rect(left, top - 0.5, rw, rh + 1.0);
    }
  }
  ctx.clip('nonzero');

  // Bright daylight Windows 11 desktop backdrop (clear tonal separation from the dark navy PyBitEngine window)
  const bgGrad = ctx.createLinearGradient(minX, minY, maxX, maxY);
  bgGrad.addColorStop(0, '#dbeafe');
  bgGrad.addColorStop(0.35, '#93c5fd');
  bgGrad.addColorStop(0.72, '#3b82f6');
  bgGrad.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, winW, winH);

  // Iconic layered Windows 11 Bloom translucent folded-glass petals centered on the desktop wallpaper
  const drawBloomPetal = (
    ox: number,
    oy: number,
    rx: number,
    ry: number,
    rotDeg: number,
    c0: string,
    c1: string,
  ) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate((rotDeg * Math.PI) / 180);
    const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
    g.addColorStop(0, c0);
    g.addColorStop(1, c1);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawBloomPetal(holeCx - 42, holeCy + 34, 210, 120, -24, 'rgba(30, 64, 175, 0.72)', 'rgba(56, 189, 248, 0.45)');
  drawBloomPetal(holeCx + 58, holeCy - 24, 195, 110, 18, 'rgba(14, 165, 233, 0.75)', 'rgba(99, 102, 241, 0.55)');
  drawBloomPetal(holeCx + 10, holeCy + 8, 140, 88, -12, 'rgba(224, 242, 254, 0.85)', 'rgba(59, 130, 246, 0.52)');
  drawBloomPetal(holeCx - 72, holeCy - 52, 135, 76, 32, 'rgba(125, 211, 252, 0.72)', 'rgba(37, 99, 235, 0.35)');

  // Subtle realistic Windows desktop folder & shortcut icons peeking through the upper-left of the cutout
  const desktopIcons: Array<{ x: number; y: number; label: string; kind: 'folder' | 'doc' }> = [
    { x: minX + 95, y: minY + 72, label: 'Progetti', kind: 'folder' },
    { x: minX + 95, y: minY + 162, label: 'main.py', kind: 'doc' },
    { x: minX + 185, y: minY + 72, label: 'Assets', kind: 'folder' },
  ];
  for (const ic of desktopIcons) {
    ctx.save();
    if (ic.kind === 'folder') {
      // Folder back tab + bright golden Windows 11 folder body
      ctx.fillStyle = '#eab308';
      roundedRectPath(ctx, ic.x, ic.y + 2, 16, 8, 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      roundedRectPath(ctx, ic.x, ic.y + 7, 38, 26, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(ic.x + 2, ic.y + 10, 34, 3);
    } else {
      ctx.fillStyle = '#f8fafc';
      roundedRectPath(ctx, ic.x + 4, ic.y + 2, 28, 32, 3);
      ctx.fill();
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(ic.x + 9, ic.y + 12, 18, 3);
      ctx.fillRect(ic.x + 9, ic.y + 18, 14, 3);
      ctx.fillRect(ic.x + 9, ic.y + 24, 16, 3);
    }
    ctx.font = '500 11px "Segoe UI", "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillText(ic.label, ic.x + 20, ic.y + 39);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ic.label, ic.x + 19, ic.y + 38);
    ctx.restore();
  }

  // Deep recessed drop-shadow cast by the broken dark PyBitEngine window onto the desktop behind it
  if (outline.length > 4) {
    ctx.save();
    ctx.translate(6, 8);
    ctx.beginPath();
    ctx.moveTo(outline[0][0], outline[0][1]);
    for (let i = 1; i < outline.length; i++) ctx.lineTo(outline[i][0], outline[i][1]);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.62)';
    ctx.lineWidth = 18;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(outline[0][0], outline[0][1]);
    for (let i = 1; i < outline.length; i++) ctx.lineTo(outline[i][0], outline[i][1]);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(2, 6, 18, 0.88)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(254, 215, 170, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Planar Reflections & Multiplicative 2D LightMap + Shadows
// ---------------------------------------------------------------------------
function drawPlanarReflections(
  ctx: CanvasRenderingContext2D,
  snap: CapturedSceneSnapshot,
  live: ReturnType<typeof buildLiveScene>,
  textures: Record<string, CapturedTextureInfo>,
  t: number,
  tmMode: number,
  tmExp: number,
): void {
  // 1. Global planar reflection (e.g., FDx12SetPlanarReflection in snake-2-5d)
  if (snap.ref.global && snap.ref.global.enabled) {
    const gr = snap.ref.global;
    const planeY = gr.planeY;
    const rh = Math.max(0, snap.win.h - planeY);
    if (rh > 2) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, planeY, snap.win.w, rh);
      ctx.clip();
      ctx.globalAlpha = clamp01(gr.opacity * 0.82);
      ctx.translate(0, planeY * 2);
      ctx.scale(1, -1);
      for (const r of live.rects) {
        if (r.sp === 1 || r.w >= snap.win.w * 0.75) continue;
        if (r.y + r.h <= planeY + 24 && r.y + r.h >= planeY - gr.fade) {
          drawRectEntity(ctx, r, tmMode, tmExp);
        }
      }
      ctx.restore();

      ctx.save();
      const gFade = ctx.createLinearGradient(0, planeY, 0, planeY + rh);
      gFade.addColorStop(0, rgbaStr(gr.tint[0], gr.tint[1], gr.tint[2], 0.16));
      gFade.addColorStop(1, rgbaStr(snap.bg[0], snap.bg[1], snap.bg[2], 0.65));
      ctx.fillStyle = gFade;
      ctx.fillRect(0, planeY, snap.win.w, rh);
      ctx.restore();
    }
  }

  // 2. Local / tilted reflection panels (esempio_ombre_riflessi, esempio_linee, presentazione Cap 5)
  const panels = snap.ref.panels;
  if (!panels || panels.length === 0) return;

  for (const panel of panels) {
    let rx = 0;
    let ry = 0;
    let rw = 0;
    let rh = 0;
    let tiltSlope = 0;

    if (panel.type === 'rect') {
      rx = panel.x ?? 0;
      ry = panel.y ?? 0;
      rw = panel.w ?? 0;
      rh = panel.h ?? 0;
    } else if (panel.target !== undefined) {
      const targetRect = live.rectById.get(panel.target);
      if (!targetRect) continue;
      rx = targetRect.x;
      ry = targetRect.y;
      rw = targetRect.w;
      rh = panel.type === 'panel' && panel.depth ? panel.depth : targetRect.h;
      if (panel.type === 'panel' && panel.p0 && panel.p1) {
        tiltSlope = (panel.p1[1] - panel.p0[1]) / Math.max(0.01, panel.p1[0] - panel.p0[0]);
      }
    } else {
      continue;
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + rw, ry + rw * tiltSlope);
    ctx.lineTo(rx + rw, ry + rw * tiltSlope + rh);
    ctx.lineTo(rx, ry + rh);
    ctx.closePath();
    ctx.clip();

    ctx.globalAlpha = clamp01(panel.op * 0.78);
    ctx.translate(0, ry * 2);
    if (Math.abs(tiltSlope) > 0.001) {
      ctx.transform(1, tiltSlope * 0.45, 0, -1, 0, 0);
    } else {
      ctx.scale(1, -1);
    }

    for (const r of live.rects) {
      if (r.id === panel.target || r.sp === 1) continue;
      if (r.y + r.h <= ry + 24 && r.x + r.w >= rx - 40 && r.x <= rx + rw + 40 && r.w < snap.win.w * 0.75) {
        drawRectEntity(ctx, r, tmMode, tmExp);
      }
    }
    for (const s of live.sprites) {
      if (s.sp === 1) continue;
      if (s.y + s.h <= ry + 24 && s.x + s.w >= rx - 40 && s.x <= rx + rw + 40) {
        drawSpriteEntity(ctx, s, textures, t, tmMode, tmExp);
      }
    }
    for (const ln of snap.lines) {
      if (ln.sp === 1) continue;
      const [, lcy] = lineBoundsCenter(ln);
      if (lcy <= ry + 20) {
        drawLineEntity(ctx, ln, tmMode, tmExp);
      }
    }
    ctx.restore();

    ctx.save();
    const fadeGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
    fadeGrad.addColorStop(0, rgbaStr(panel.tint[0], panel.tint[1], panel.tint[2], 0.14));
    fadeGrad.addColorStop(1, rgbaStr(snap.bg[0], snap.bg[1], snap.bg[2], 0.46));
    ctx.fillStyle = fadeGrad;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + rw, ry + rw * tiltSlope);
    ctx.lineTo(rx + rw, ry + rw * tiltSlope + rh);
    ctx.lineTo(rx, ry + rh);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Mirrors the already-illuminated DX12 scene target directly into each planar reflection panel
 * (and global planar reflection), faithfully preserving lit colors, shadows, and sprites.
 */
function drawLitPlanarReflections(
  ctx: CanvasRenderingContext2D,
  litSource: HTMLCanvasElement,
  snap: CapturedSceneSnapshot,
  live: ReturnType<typeof buildLiveScene>,
  winW: number,
  winH: number,
): void {
  // 1. Global planar reflection (e.g., FDx12SetPlanarReflection in snake-2-5d)
  if (snap.ref.global && snap.ref.global.enabled) {
    const gr = snap.ref.global;
    const planeY = gr.planeY;
    const rh = Math.max(0, winH - planeY);
    if (rh > 2) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, planeY, winW, rh);
      ctx.clip();
      ctx.globalAlpha = clamp01(gr.opacity * 0.72);
      ctx.translate(0, planeY * 2);
      ctx.scale(1, -1);
      ctx.drawImage(litSource, 0, 0, winW, winH);
      ctx.restore();

      ctx.save();
      const fadeGrad = ctx.createLinearGradient(0, planeY, 0, Math.min(winH, planeY + Math.max(40, gr.fade)));
      fadeGrad.addColorStop(0, rgbaStr(gr.tint[0], gr.tint[1], gr.tint[2], 0.12));
      fadeGrad.addColorStop(1, rgbaStr(snap.bg[0], snap.bg[1], snap.bg[2], 0.56));
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(0, planeY, winW, rh);
      ctx.restore();
    }
  }

  // 2. Local surface / tilted panel reflections (ombre-riflessi, linee-dx12, hdr-bloom-spot, camera-2d)
  if (!snap.ref.panels.length) return;
  for (const panel of snap.ref.panels) {
    let rx = 0;
    let ry = 0;
    let rw = 0;
    let rh = 0;
    let tiltSlope = 0;

    if (panel.type === 'rect') {
      rx = panel.x ?? 0;
      ry = panel.y ?? 0;
      rw = panel.w ?? 0;
      rh = panel.h ?? 0;
    } else if (panel.target !== undefined) {
      const targetRect = live.rectById.get(panel.target);
      if (!targetRect) continue;
      rx = targetRect.x;
      ry = targetRect.y;
      rw = targetRect.w;
      rh = panel.type === 'panel' && panel.depth ? panel.depth : targetRect.h;
      if (panel.type === 'panel' && panel.p0 && panel.p1) {
        tiltSlope = (panel.p1[1] - panel.p0[1]) / Math.max(0.01, panel.p1[0] - panel.p0[0]);
      }
    } else {
      continue;
    }
    if (rw <= 1 || rh <= 1) continue;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + rw, ry + rw * tiltSlope);
    ctx.lineTo(rx + rw, ry + rw * tiltSlope + rh);
    ctx.lineTo(rx, ry + rh);
    ctx.closePath();
    ctx.clip();

    ctx.globalAlpha = clamp01(panel.op * 0.84);
    ctx.translate(0, ry * 2);
    if (Math.abs(tiltSlope) > 0.001) {
      ctx.transform(1, tiltSlope * 0.42, 0, -1, 0, 0);
    } else {
      ctx.scale(1, -1);
    }
    ctx.drawImage(litSource, 0, 0, winW, winH);
    ctx.restore();

    // Subtle reflective surface tint + distance fade along the mirror plane
    ctx.save();
    const fadeLen = Math.max(40, Math.min(rh, panel.fade || rh));
    const fadeGrad = ctx.createLinearGradient(rx, ry, rx, ry + fadeLen);
    fadeGrad.addColorStop(0, rgbaStr(panel.tint[0], panel.tint[1], panel.tint[2], 0.14));
    fadeGrad.addColorStop(0.55, rgbaStr(panel.tint[0] * 0.25, panel.tint[1] * 0.3, panel.tint[2] * 0.4, 0.34));
    fadeGrad.addColorStop(1, rgbaStr(snap.bg[0], snap.bg[1], snap.bg[2], 0.72));
    ctx.fillStyle = fadeGrad;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + rw, ry + rw * tiltSlope);
    ctx.lineTo(rx + rw, ry + rw * tiltSlope + rh);
    ctx.lineTo(rx, ry + rh);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Exact Shadow Blocker Geometry Helpers (Polygons, Hollow Rings, Bézier Lines)
// ---------------------------------------------------------------------------
type ShadowShape =
  | { kind: 'poly'; pts: [number, number][]; cx: number; cy: number; rad: number }
  | { kind: 'ring'; cx: number; cy: number; outerR: number; innerR: number }
  | { kind: 'segments'; pts: [number, number][]; cx: number; cy: number; rad: number };

function sampleLinePolyline(ln: CapturedLine): [number, number][] {
  const raw: [number, number][] = [];
  if (ln.pts && ln.pts.length > 0) {
    for (const p of ln.pts) raw.push([p[0], p[1]]);
    if (ln.cl && raw.length > 2) raw.push(raw[0]);
  } else if (ln.cmds && ln.cmds.length > 0) {
    let cx = 0;
    let cy = 0;
    for (const cmd of ln.cmds) {
      const op = String(cmd[0]).toUpperCase();
      if (op === 'M' && cmd.length >= 3) {
        cx = Number(cmd[1]);
        cy = Number(cmd[2]);
        raw.push([cx, cy]);
      } else if (op === 'L' && cmd.length >= 3) {
        cx = Number(cmd[1]);
        cy = Number(cmd[2]);
        raw.push([cx, cy]);
      } else if (op === 'Q' && cmd.length >= 5) {
        const qx = Number(cmd[1]);
        const qy = Number(cmd[2]);
        const ex = Number(cmd[3]);
        const ey = Number(cmd[4]);
        for (let s = 1; s <= 5; s++) {
          const u = s / 5;
          const mu = 1 - u;
          raw.push([
            mu * mu * cx + 2 * mu * u * qx + u * u * ex,
            mu * mu * cy + 2 * mu * u * qy + u * u * ey,
          ]);
        }
        cx = ex;
        cy = ey;
      } else if (op === 'C' && cmd.length >= 7) {
        const c1x = Number(cmd[1]);
        const c1y = Number(cmd[2]);
        const c2x = Number(cmd[3]);
        const c2y = Number(cmd[4]);
        const ex = Number(cmd[5]);
        const ey = Number(cmd[6]);
        for (let s = 1; s <= 6; s++) {
          const u = s / 6;
          const mu = 1 - u;
          raw.push([
            mu * mu * mu * cx + 3 * mu * mu * u * c1x + 3 * mu * u * u * c2x + u * u * u * ex,
            mu * mu * mu * cy + 3 * mu * mu * u * c1y + 3 * mu * u * u * c2y + u * u * u * ey,
          ]);
        }
        cx = ex;
        cy = ey;
      }
    }
  }
  const [centerX, centerY] = lineBoundsCenter(ln);
  const sx = ln.sx ?? 1;
  const sy = ln.sy ?? 1;
  const rotRad = ((ln.rot ?? 0) * Math.PI) / 180;
  if (rotRad === 0 && sx === 1 && sy === 1) return raw;
  const cos = Math.cos(rotRad);
  const sin = Math.sin(rotRad);
  return raw.map(([px, py]) => {
    const dx = (px - centerX) * sx;
    const dy = (py - centerY) * sy;
    return [centerX + dx * cos - dy * sin, centerY + dx * sin + dy * cos];
  });
}

function buildShadowShapes(
  snap: CapturedSceneSnapshot,
  live: ReturnType<typeof buildLiveScene>,
): ShadowShape[] {
  const shapes: ShadowShape[] = [];
  for (const blk of snap.shd.blockers) {
    if (blk.type === 'poly' && blk.v && blk.v.length >= 3) {
      const r = live.rectById.get(blk.t);
      if (!r) continue;
      const pts: [number, number][] = blk.v.map(([vx, vy]) => [r.x + vx * r.w, r.y + vy * r.h]);
      shapes.push({
        kind: 'poly',
        pts,
        cx: r.x + r.w * 0.5,
        cy: r.y + r.h * 0.5,
        rad: Math.hypot(r.w, r.h) * 0.5,
      });
    } else if (blk.type === 'attach' && (blk.k ?? 0) === 0) {
      const r = live.rectById.get(blk.t);
      if (!r) continue;
      const cx = r.x + r.w * 0.5;
      const cy = r.y + r.h * 0.5;
      const base: [number, number][] = [
        [r.x, r.y],
        [r.x + r.w, r.y],
        [r.x + r.w, r.y + r.h],
        [r.x, r.y + r.h],
      ];
      const pts =
        r.rot !== 0
          ? base.map(([px, py]): [number, number] => {
              const rad = (r.rot * Math.PI) / 180;
              const dx = px - cx;
              const dy = py - cy;
              return [cx + dx * Math.cos(rad) - dy * Math.sin(rad), cy + dx * Math.sin(rad) + dy * Math.cos(rad)];
            })
          : base;
      shapes.push({ kind: 'poly', pts, cx, cy, rad: Math.hypot(r.w, r.h) * 0.5 });
    } else if (blk.type === 'alpha' || (blk.type === 'attach' && blk.k === 2)) {
      const s = live.spriteById.get(blk.t);
      if (!s) continue;
      // Alpha-ring sprite occluder with central hollow hole (light passes through the hole!)
      const size = Math.min(s.w, s.h);
      shapes.push({
        kind: 'ring',
        cx: s.x + s.w * 0.5,
        cy: s.y + s.h * 0.5,
        outerR: size * 0.43,
        innerR: size * 0.18,
      });
    } else if (blk.type === 'line') {
      const ln = live.lineById.get(blk.t);
      if (!ln) continue;
      const pts = sampleLinePolyline(ln);
      if (pts.length >= 2) {
        const [cx, cy] = lineBoundsCenter(ln);
        let maxD = 16;
        for (const [px, py] of pts) {
          const d = Math.hypot(px - cx, py - cy);
          if (d > maxD) maxD = d;
        }
        shapes.push({ kind: 'segments', pts, cx, cy, rad: maxD });
      }
    }
  }
  return shapes;
}

function appendShadowQuadToPath(
  ctx: CanvasRenderingContext2D,
  lx: number,
  ly: number,
  p1: [number, number],
  p2: [number, number],
  proj: number,
): void {
  const d1 = Math.max(1, Math.hypot(p1[0] - lx, p1[1] - ly));
  const d2 = Math.max(1, Math.hypot(p2[0] - lx, p2[1] - ly));
  ctx.moveTo(p1[0], p1[1]);
  ctx.lineTo(p2[0], p2[1]);
  ctx.lineTo(p2[0] + ((p2[0] - lx) / d2) * proj, p2[1] + ((p2[1] - ly) / d2) * proj);
  ctx.lineTo(p1[0] + ((p1[0] - lx) / d1) * proj, p1[1] + ((p1[1] - ly) / d1) * proj);
  ctx.closePath();
}

function carveLightShadows(
  sctx: CanvasRenderingContext2D,
  lx: number,
  ly: number,
  lightRadius: number,
  shapes: ShadowShape[],
): void {
  const proj = lightRadius * 1.25;
  // Accumulate EVERY shadow quad for this light into ONE single Canvas path and execute
  // ONE single fill() call so Gaussian blur runs once per light instead of 20-50 times!
  sctx.beginPath();
  let hasShadowGeometry = false;
  for (const sh of shapes) {
    if (sh.kind === 'poly') {
      const dist = Math.hypot(sh.cx - lx, sh.cy - ly);
      if (dist > lightRadius + sh.rad || dist < 6) continue;
      // Project shadows strictly from back-facing polygon edges so the blocker's own face stays cleanly lit!
      const n = sh.pts.length;
      // Determine winding sign (positive = clockwise in Y-down screen coords)
      let area2 = 0;
      for (let i = 0; i < n; i++) {
        const a = sh.pts[i];
        const b = sh.pts[(i + 1) % n];
        area2 += a[0] * b[1] - b[0] * a[1];
      }
      const cwSign = area2 >= 0 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const p1 = sh.pts[i];
        const p2 = sh.pts[(i + 1) % n];
        const ex = p2[0] - p1[0];
        const ey = p2[1] - p1[1];
        // Outward normal for clockwise Y-down polygon is (ey, -ex)
        const nx = ey * cwSign;
        const ny = -ex * cwSign;
        const mx = (p1[0] + p2[0]) * 0.5;
        const my = (p1[1] + p2[1]) * 0.5;
        const toLightDot = nx * (lx - mx) + ny * (ly - my);
        if (toLightDot < 0) {
          appendShadowQuadToPath(sctx, lx, ly, p1, p2, proj);
          hasShadowGeometry = true;
        }
      }
    } else if (sh.kind === 'ring') {
      // Hollow ring blocker: cast TWO crisp parallel shadow arms from the back side of the two solid ring walls,
      // keeping the ring body brightly lit while a distinct light beam shoots straight through the center hole!
      const dist = Math.hypot(sh.cx - lx, sh.cy - ly);
      if (dist > lightRadius + sh.outerR || dist < sh.outerR * 0.55) continue;
      const dx = (sh.cx - lx) / dist;
      const dy = (sh.cy - ly) / dist;
      const px = -dy;
      const py = dx;
      const backShift = sh.outerR * 0.34;
      const ox = sh.cx + dx * backShift;
      const oy = sh.cy + dy * backShift;
      const innerEdge = sh.innerR * 0.96;
      const outerEdge = sh.outerR * 1.03;
      const wallA1: [number, number] = [ox + px * innerEdge, oy + py * innerEdge];
      const wallA2: [number, number] = [ox + px * outerEdge, oy + py * outerEdge];
      const wallB1: [number, number] = [ox - px * innerEdge, oy - py * innerEdge];
      const wallB2: [number, number] = [ox - px * outerEdge, oy - py * outerEdge];
      appendShadowQuadToPath(sctx, lx, ly, wallA1, wallA2, proj);
      appendShadowQuadToPath(sctx, lx, ly, wallB1, wallB2, proj);
      hasShadowGeometry = true;
    } else if (sh.kind === 'segments') {
      const dist = Math.hypot(sh.cx - lx, sh.cy - ly);
      if (dist > lightRadius + sh.rad) continue;
      for (let i = 0; i < sh.pts.length - 1; i++) {
        const p1 = sh.pts[i];
        const p2 = sh.pts[i + 1];
        const d1 = Math.max(1, Math.hypot(p1[0] - lx, p1[1] - ly));
        const d2 = Math.max(1, Math.hypot(p2[0] - lx, p2[1] - ly));
        // Offset start slightly past the curve's own stroke width so the lit line stays vibrant
        const q1: [number, number] = [p1[0] + ((p1[0] - lx) / d1) * 8, p1[1] + ((p1[1] - ly) / d1) * 8];
        const q2: [number, number] = [p2[0] + ((p2[0] - lx) / d2) * 8, p2[1] + ((p2[1] - ly) / d2) * 8];
        appendShadowQuadToPath(sctx, lx, ly, q1, q2, proj);
        hasShadowGeometry = true;
      }
    }
  }
  if (hasShadowGeometry) {
    sctx.fill();
  }
}

function drawPointLightShape(lctx: CanvasRenderingContext2D, pl: LivePointLight): void {
  const falloff = Math.max(0.5, pl.f || 1.5);
  const peak = clamp01(pl.i * 0.68);
  const grad = lctx.createRadialGradient(pl.x, pl.y, 0, pl.x, pl.y, pl.r);
  const stops = [0, 0.14, 0.28, 0.45, 0.64, 0.82, 1.0];
  for (const s of stops) {
    const att = Math.pow(Math.max(0, 1 - s), falloff);
    const alpha = Math.min(1, peak * att * 1.18);
    grad.addColorStop(s, rgbaStr(pl.c[0], pl.c[1], pl.c[2], alpha));
  }
  lctx.fillStyle = grad;
  lctx.beginPath();
  lctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
  lctx.fill();
}

function drawSpotLightShape(lctx: CanvasRenderingContext2D, sl: CapturedSpotLight): void {
  const radAng = (sl.ang * Math.PI) / 180;
  const outerRad = (sl.out * Math.PI) / 180;
  const innerRad = Math.min(outerRad, (sl.in * Math.PI) / 180);
  const falloff = Math.max(0.6, sl.f || 1.4);
  const baseStrength = clamp01(sl.i * 0.42);

  // Smooth DX12-faithful angular smoothstep penumbra: 12 feathered layers from outerRad -> innerRad
  // Outermost layers start near-zero so the cone dissolves organically with zero hard geometric edge
  const layers = 12;
  const stops = [0, 0.16, 0.36, 0.58, 0.78, 0.92, 1.0];
  lctx.save();
  lctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < layers; k++) {
    const u = k / (layers - 1); // 0 = widest outer penumbra, 1 = tight inner core
    const halfAngle = outerRad + (innerRad - outerRad) * u;
    const smoothWeight = 0.025 + 0.135 * (u * u * (3 - 2 * u));
    const layerWeight = smoothWeight * baseStrength;
    const grad = lctx.createRadialGradient(sl.x, sl.y, 0, sl.x, sl.y, sl.r);
    for (const s of stops) {
      const att = Math.pow(Math.max(0, 1 - s), falloff);
      const a = Math.min(0.42, layerWeight * att * 1.25);
      grad.addColorStop(s, rgbaStr(sl.c[0], sl.c[1], sl.c[2], a));
    }
    lctx.fillStyle = grad;
    lctx.beginPath();
    lctx.moveTo(sl.x, sl.y);
    lctx.arc(sl.x, sl.y, sl.r, radAng - halfAngle, radAng + halfAngle);
    lctx.closePath();
    lctx.fill();
  }
  lctx.restore();
}

function renderLightMapPass(
  lctx: CanvasRenderingContext2D,
  single: HTMLCanvasElement,
  sctx: CanvasRenderingContext2D,
  snap: CapturedSceneSnapshot,
  live: ReturnType<typeof buildLiveScene>,
  winW: number,
  winH: number,
  lightScale: number,
): void {
  const lw = single.width;
  const lh = single.height;

  // Base ambient illumination with DX12-faithful per-channel sRGB swapchain brightness response
  const ambR = Math.pow(clamp01(snap.lt.r * snap.lt.ambient), 0.65);
  const ambG = Math.pow(clamp01(snap.lt.g * snap.lt.ambient), 0.65);
  const ambB = Math.pow(clamp01(snap.lt.b * snap.lt.ambient), 0.65);
  lctx.save();
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = rgbaStr(ambR, ambG, ambB, 1.0);
  lctx.fillRect(0, 0, lw, lh);

  const hasCamera =
    Math.abs(live.camCenterX - winW * 0.5) > 0.1 ||
    Math.abs(live.camCenterY - winH * 0.5) > 0.1 ||
    live.camZoom !== 1 ||
    live.camRot !== 0;

  const applyScaledCam = (target: CanvasRenderingContext2D) => {
    target.scale(lightScale, lightScale);
    if (!hasCamera) return;
    target.translate(winW * 0.5, winH * 0.5);
    target.scale(live.camZoom, live.camZoom);
    if (live.camRot !== 0) target.rotate((live.camRot * Math.PI) / 180);
    target.translate(-live.camCenterX, -live.camCenterY);
  };

  const shadowsActive = snap.shd.cfg.enabled === 1 && snap.shd.blockers.length > 0;
  const shapes = shadowsActive ? buildShadowShapes(snap, live) : [];
  const totalLights = live.pointLights.length + snap.sl.length;
  // Soft Gaussian penumbra at half-res (kept crisp enough that hollow-ring light beams stay distinct!)
  const useBlur = totalLights <= 4;
  const blurPx = Math.min(2.6, Math.max(0.8, (snap.shd.cfg.softness || 8) * 0.18 * lightScale));

  const hasNearbyBlocker = (lx: number, ly: number, lr: number) => {
    for (const sh of shapes) {
      const r = sh.kind === 'ring' ? sh.outerR : sh.rad;
      if (Math.hypot(sh.cx - lx, sh.cy - ly) <= lr + r) return true;
    }
    return false;
  };

  // True per-light accumulation: each light casts its OWN soft shadow into half-res singleLightCanvas
  // via destination-out BEFORE additive blending onto LightMap -> authentic multi-colored shadows!
  if (shadowsActive && shapes.length > 0) {
    const accumulateShadowedLight = (
      lx: number,
      ly: number,
      lr: number,
      drawLight: (target: CanvasRenderingContext2D) => void,
    ) => {
      if (!hasNearbyBlocker(lx, ly, lr)) {
        lctx.save();
        applyScaledCam(lctx);
        lctx.globalCompositeOperation = 'lighter';
        drawLight(lctx);
        lctx.restore();
        return;
      }
      sctx.save();
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.globalCompositeOperation = 'source-over';
      sctx.filter = 'none';
      sctx.clearRect(0, 0, lw, lh);
      applyScaledCam(sctx);
      drawLight(sctx);

      sctx.globalCompositeOperation = 'destination-out';
      sctx.fillStyle = 'rgba(0, 0, 0, 0.96)';
      if (useBlur) {
        sctx.filter = `blur(${blurPx.toFixed(1)}px)`;
      }
      carveLightShadows(sctx, lx, ly, lr, shapes);
      sctx.filter = 'none';
      sctx.restore();

      lctx.globalCompositeOperation = 'lighter';
      lctx.drawImage(single, 0, 0, lw, lh);
    };

    for (const pl of live.pointLights) {
      accumulateShadowedLight(pl.x, pl.y, pl.r, (target) => drawPointLightShape(target, pl));
    }
    for (const sl of snap.sl) {
      accumulateShadowedLight(sl.x, sl.y, sl.r, (target) => drawSpotLightShape(target, sl));
    }
  } else {
    // Fast direct additive pass when no shadows are active
    applyScaledCam(lctx);
    lctx.globalCompositeOperation = 'lighter';
    for (const pl of live.pointLights) drawPointLightShape(lctx, pl);
    for (const sl of snap.sl) drawSpotLightShape(lctx, sl);
  }

  lctx.restore();
}

function drawHdrBloomPass(
  ctx: CanvasRenderingContext2D,
  snap: CapturedSceneSnapshot,
  live: ReturnType<typeof buildLiveScene>,
  worldItems: RenderItem[],
): void {
  if (!snap.lt.enabled || snap.blm.enabled !== 1) return;
  const bloomStrength = clamp01(snap.blm.intensity * (snap.tm.exposure || 1.0));
  if (bloomStrength <= 0.02) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Tight hot-core specular flare ONLY at light source origins (never bleeds over cast shadows!)
  for (const pl of live.pointLights) {
    if (pl.i < 1.2) continue;
    const rad = pl.r * 0.16;
    const alpha = clamp01(pl.i * bloomStrength * 0.14);
    const grad = ctx.createRadialGradient(pl.x, pl.y, 0, pl.x, pl.y, rad);
    grad.addColorStop(0, rgbaStr(pl.c[0], pl.c[1], pl.c[2], Math.min(0.55, alpha * 1.4)));
    grad.addColorStop(1, rgbaStr(pl.c[0], pl.c[1], pl.c[2], 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Authentic HDR Bloom halo around bright emissive UNLIT neon bars & neon lines!
  const glowAlpha = clamp01(bloomStrength * 0.32);
  ctx.filter = `blur(${Math.min(10, Math.max(4, (snap.blm.radius || 1.2) * 5)).toFixed(1)}px)`;
  ctx.globalAlpha = glowAlpha;
  for (const it of worldItems) {
    if (it.mat !== 1) continue;
    if (it.kind === 'rect') {
      const r = it.ref;
      if (Math.max(r.r, r.g, r.b) > 0.72 && r.w * r.h < 25000) {
        drawRectEntity(ctx, r, 0, 1.0);
      }
    } else if (it.kind === 'line') {
      const ln = it.ref;
      if (Math.max(ln.c[0], ln.c[1], ln.c[2]) > 0.72) {
        drawLineEntity(ctx, ln, 0, 1.0);
      }
    }
  }
  ctx.filter = 'none';
  ctx.restore();
}

function drawVignettePass(ctx: CanvasRenderingContext2D, snap: CapturedSceneSnapshot): void {
  if (!snap.vig.enabled || snap.vig.intensity <= 0.001) return;
  const w = snap.win.w;
  const h = snap.win.h;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const maxR = Math.hypot(cx, cy);
  const innerR = clamp01(snap.vig.radius * 0.85) * maxR;
  const outerR = Math.max(innerR + 12, maxR * (0.95 + snap.vig.softness * 0.25));

  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  grad.addColorStop(0, rgbaStr(snap.vig.r, snap.vig.g, snap.vig.b, 0));
  grad.addColorStop(0.62, rgbaStr(snap.vig.r, snap.vig.g, snap.vig.b, clamp01(snap.vig.intensity * 0.42)));
  grad.addColorStop(1, rgbaStr(snap.vig.r, snap.vig.g, snap.vig.b, clamp01(snap.vig.intensity * 0.96)));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Universal Code-Faithful Scene Renderer
// ---------------------------------------------------------------------------
type RenderItem =
  | { kind: 'rect'; z: number; ySortKey: number; o: number; sp: number; mat: number; ref: LiveRect }
  | { kind: 'sprite'; z: number; ySortKey: number; o: number; sp: number; mat: number; ref: LiveSprite }
  | { kind: 'line'; z: number; ySortKey: number; o: number; sp: number; mat: number; ref: CapturedLine }
  | { kind: 'text'; z: number; ySortKey: number; o: number; sp: number; mat: number; ref: LiveText };

export function renderOfficialExampleFrame(
  ctx: CanvasRenderingContext2D,
  exampleId: OfficialExampleId,
  width: number,
  height: number,
  timeSec: number,
  mode?: string,
): void {
  const bundle = CAPTURED_OFFICIAL_SCENES[exampleId];
  const cfg = EXAMPLE_PREVIEW_CONFIGS[exampleId];
  if (!bundle) {
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const chosenMode = mode && bundle.modes[mode] ? mode : cfg.defaultMode;
  const snap = bundle.modes[chosenMode] ?? Object.values(bundle.modes)[0];
  if (!snap) {
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, width, height);
    return;
  }
  const winW = snap.win.w;
  const winH = snap.win.h;

  ctx.save();
  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, width, height);

  const scale = Math.min(width / winW, height / winH);
  const drawW = winW * scale;
  const drawH = winH * scale;
  const offX = (width - drawW) * 0.5;
  const offY = (height - drawH) * 0.5;

  ctx.translate(offX, offY);
  ctx.scale(scale, scale);

  ctx.beginPath();
  ctx.rect(0, 0, winW, winH);
  ctx.clip();

  const live = buildLiveScene(snap, timeSec);
  const ltOn = snap.lt.enabled === 1;
  const tmMode = snap.tm.mode || 0;
  const tmExp = snap.tm.exposure || 1.0;

  // Partition primitives into WORLD vs HUD, sorted by (z, ySortKey, insertion order)
  const worldItems: RenderItem[] = [];
  const hudItems: RenderItem[] = [];

  for (const r of live.rects) {
    const it: RenderItem = {
      kind: 'rect',
      z: r.z,
      ySortKey: r.y + r.h,
      o: r.o,
      sp: r.sp,
      mat: r.mat,
      ref: r,
    };
    (r.sp === 1 ? hudItems : worldItems).push(it);
  }
  for (const s of live.sprites) {
    const it: RenderItem = {
      kind: 'sprite',
      z: s.z,
      ySortKey: s.y + s.h,
      o: s.o,
      sp: s.sp,
      mat: s.mat,
      ref: s,
    };
    (s.sp === 1 ? hudItems : worldItems).push(it);
  }
  for (const ln of snap.lines) {
    const [, lcy] = lineBoundsCenter(ln);
    const it: RenderItem = {
      kind: 'line',
      z: ln.z,
      ySortKey: lcy,
      o: ln.o,
      sp: ln.sp ?? 0,
      mat: ln.mat ?? 0,
      ref: ln,
    };
    (it.sp === 1 ? hudItems : worldItems).push(it);
  }
  for (const tx of live.texts) {
    const it: RenderItem = {
      kind: 'text',
      z: tx.z,
      ySortKey: tx.y + tx.sz,
      o: tx.o,
      sp: tx.sp,
      mat: tx.mat,
      ref: tx,
    };
    (tx.sp === 1 ? hudItems : worldItems).push(it);
  }

  const sortFn = (a: RenderItem, b: RenderItem) => {
    if (a.z !== b.z) return a.z - b.z;
    if (snap.ysort && Math.abs(a.ySortKey - b.ySortKey) > 0.5) return a.ySortKey - b.ySortKey;
    return a.o - b.o;
  };
  worldItems.sort(sortFn);
  hudItems.sort(sortFn);

  const hasCamera =
    Math.abs(live.camCenterX - winW * 0.5) > 0.1 ||
    Math.abs(live.camCenterY - winH * 0.5) > 0.1 ||
    live.camZoom !== 1 ||
    live.camRot !== 0;

  const applyCamera = (targetCtx: CanvasRenderingContext2D) => {
    if (!hasCamera) return;
    targetCtx.translate(winW * 0.5, winH * 0.5);
    targetCtx.scale(live.camZoom, live.camZoom);
    if (live.camRot !== 0) targetCtx.rotate((live.camRot * Math.PI) / 180);
    targetCtx.translate(-live.camCenterX, -live.camCenterY);
  };

  const drawItem = (targetCtx: CanvasRenderingContext2D, it: RenderItem, useToneMap: boolean) => {
    const mode = useToneMap ? tmMode : 0;
    const exp = useToneMap ? tmExp : 1.0;
    if (it.kind === 'rect') drawRectEntity(targetCtx, it.ref, mode, exp);
    else if (it.kind === 'sprite') drawSpriteEntity(targetCtx, it.ref, bundle.textures, timeSec, mode, exp);
    else if (it.kind === 'line') drawLineEntity(targetCtx, it.ref, mode, exp);
    else drawTextEntity(targetCtx, it.ref, mode, exp);
  };

  // True GPU-equivalent Multiplicative Lighting Pipeline (`albedo * (ambient + sum(lights))`)
  const hasLitWorldItems = worldItems.some((it) => it.mat !== 1);
  const buffers = ltOn ? ensureOffscreenCanvases(winW, winH) : null;

  if (ltOn && buffers) {
    const { albedo, albedoCtx, light, lightCtx, single, singleCtx, lightScale } = buffers;

    // 1. Render pure un-darkened albedo (bg + LIT world items)
    albedoCtx.save();
    albedoCtx.globalCompositeOperation = 'source-over';
    albedoCtx.fillStyle = rgbaStr(snap.bg[0], snap.bg[1], snap.bg[2], snap.bg[3]);
    albedoCtx.fillRect(0, 0, winW, winH);
    applyCamera(albedoCtx);
    for (const it of worldItems) {
      if (it.mat === 1) continue; // UNLIT drawn after lighting multiply!
      drawItem(albedoCtx, it, true);
    }
    albedoCtx.restore();

    // 2. Render 2D LightMap (half-res ambient + per-light shadowed PointLights & SpotLights)
    renderLightMapPass(lightCtx, single, singleCtx, snap, live, winW, winH, lightScale);

    // 3. Multiply Albedo * LightMap (bilinear upscaled for silky penumbra)
    albedoCtx.save();
    albedoCtx.imageSmoothingEnabled = true;
    albedoCtx.globalCompositeOperation = 'multiply';
    albedoCtx.drawImage(light, 0, 0, winW, winH);

    // 4. Shadow-respecting HDR Overbright Pass for lights with intensity > 1.0:
    //    Uses the ALREADY-SHADOWED LightMap so lit surfaces glow vividly while cast shadows stay deep & crisp!
    let maxIntensity = 0;
    for (const pl of live.pointLights) {
      if (pl.i > maxIntensity) maxIntensity = pl.i;
    }
    for (const sl of snap.sl) {
      if (sl.i > maxIntensity) maxIntensity = sl.i;
    }
    if (hasLitWorldItems && maxIntensity > 1.05) {
      const overAlpha = clamp01((maxIntensity - 1.0) * 0.11 * tmExp);
      albedoCtx.globalCompositeOperation = 'lighter';
      albedoCtx.globalAlpha = Math.min(0.24, overAlpha);
      albedoCtx.drawImage(light, 0, 0, winW, winH);
    }
    albedoCtx.restore();

    // 5. Blit illuminated LIT layer onto main canvas
    ctx.drawImage(albedo, 0, 0, winW, winH);

    // 6. Planar Reflections mirror the ALREADY-ILLUMINATED scene (matching DX12 render-target reflections!)
    if (snap.ref.panels.length > 0 || (snap.ref.global && snap.ref.global.enabled)) {
      ctx.save();
      applyCamera(ctx);
      drawLitPlanarReflections(ctx, albedo, snap, live, winW, winH);
      ctx.restore();
    }

    // 7. Add authentic HDR Bloom (emissive UNLIT halos + tight source cores), then UNLIT world items
    ctx.save();
    applyCamera(ctx);
    if (hasLitWorldItems) {
      drawHdrBloomPass(ctx, snap, live, worldItems);
    }
    for (const it of worldItems) {
      if (it.mat === 1) drawItem(ctx, it, false);
    }
    ctx.restore();
  } else {
    // Lighting OFF: direct crisp draw of exact bg + all world items + reflections
    ctx.fillStyle = rgbaStr(snap.bg[0], snap.bg[1], snap.bg[2], snap.bg[3]);
    ctx.fillRect(0, 0, winW, winH);
    ctx.save();
    applyCamera(ctx);
    for (const it of worldItems) {
      drawItem(ctx, it, it.mat !== 1);
    }
    drawPlanarReflections(ctx, snap, live, bundle.textures, timeSec, tmMode, tmExp);
    ctx.restore();
  }

  // 8. Fullscreen Vignette pass applies ONLY to the DX12 window (NEVER over the Win32 desktop cutout!)
  drawVignettePass(ctx, snap);

  // 9. Win32 Transparent Desktop Breach Cutout (demo_esplosione_desktop.py!)
  if (snap.trects.length > 0) {
    drawDesktopThroughTransparentRects(ctx, snap.trects, winW, winH);
  }

  // 10. HUD space items (PBE_SPACE_HUD === 1) razor-fixed on screen (never tonemapped)
  for (const it of hudItems) {
    drawItem(ctx, it, false);
  }

  if (offX > 1 || offY > 1) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1 / scale;
    ctx.strokeRect(0, 0, winW, winH);
  }

  ctx.restore();
}
