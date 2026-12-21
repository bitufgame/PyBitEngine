export type ScalingStrategy = 'fit' | 'fixed-height' | 'pixel-perfect';

export interface MonitorPreset {
  id: string;
  label: string;
  width: number;
  height: number;
  dpiPercent: number;
  aspect: string;
  note: string;
}

export const MONITOR_PRESETS: MonitorPreset[] = [
  {
    id: 'hd',
    label: '1280×720 HD',
    width: 1280,
    height: 720,
    dpiPercent: 100,
    aspect: '16:9',
    note: 'Risoluzione di design base (1:1 esatto).',
  },
  {
    id: 'laptop',
    label: '1366×768 Laptop',
    width: 1366,
    height: 768,
    dpiPercent: 100,
    aspect: '16:9',
    note: 'Portatile economico diffuso: margine leggermente più stretto.',
  },
  {
    id: 'fhd',
    label: '1920×1080 Full HD',
    width: 1920,
    height: 1080,
    dpiPercent: 100,
    aspect: '16:9',
    note: 'Standard desktop più diffuso (zoom 1.5× rispetto a 720p).',
  },
  {
    id: 'qhd',
    label: '2560×1440 QHD',
    width: 2560,
    height: 1440,
    dpiPercent: 125,
    aspect: '16:9',
    note: 'Monitor 2K gaming: Per-Monitor DPI v2 usa i pixel reali 2560×1440.',
  },
  {
    id: 'uhd',
    label: '3840×2160 4K',
    width: 3840,
    height: 2160,
    dpiPercent: 150,
    aspect: '16:9',
    note: '4K con DPI 150%: senza scaling il gioco apparirebbe minuscolo in un angolo!',
  },
  {
    id: 'ultrawide',
    label: '2560×1080 Ultrawide',
    width: 2560,
    height: 1080,
    dpiPercent: 100,
    aspect: '21:9',
    note: 'Monitor panoramico 21:9: mostra più mondo ai lati se usi Altezza Fissa o Fit.',
  },
  {
    id: 'aspect43',
    label: '1024×768 (4:3)',
    width: 1024,
    height: 768,
    dpiPercent: 100,
    aspect: '4:3',
    note: 'Monitor vecchio o finestra quadrata: Fit protegge i bordi laterali.',
  },
];

export interface ResponsiveViewportResult {
  designWidth: number;
  designHeight: number;
  screenWidth: number;
  screenHeight: number;
  strategy: ScalingStrategy;
  zoom: number;
  hudScale: number;
  visibleWorldWidth: number;
  visibleWorldHeight: number;
  designBoxScreenW: number;
  designBoxScreenH: number;
  offsetX: number;
  offsetY: number;
  extraWorldLeftRight: number;
  extraWorldTopBottom: number;
  hudFontPx: number;
  hudMarginPx: number;
  cameraCenterX: number;
  cameraCenterY: number;
}

/**
 * Pure viewport & camera math matching pbe_dx12.c CameraRecompute:
 * cx = cam_x + vw * 0.5, cy = cam_y + vh * 0.5,
 * world_visible = (vw / zoom) x (vh / zoom).
 */
export function computeResponsiveViewport(
  screenWidth: number,
  screenHeight: number,
  strategy: ScalingStrategy,
  designWidth = 1280,
  designHeight = 720
): ResponsiveViewportResult {
  const sw = Math.max(320, Math.round(screenWidth));
  const sh = Math.max(200, Math.round(screenHeight));
  const dw = Math.max(160, designWidth);
  const dh = Math.max(120, designHeight);

  const sx = sw / dw;
  const sy = sh / dh;

  let zoom: number;
  if (strategy === 'fit') {
    zoom = Math.min(sx, sy);
  } else if (strategy === 'fixed-height') {
    zoom = sy;
  } else {
    // Pixel-perfect integer scaling: clamp to >= 1.0 when monitor >= design, else graceful min fit
    const minScale = Math.min(sx, sy);
    zoom = minScale >= 1.0 ? Math.max(1, Math.floor(minScale)) : minScale;
  }

  const hudScale = Math.min(sx, sy);
  const visibleWorldWidth = sw / zoom;
  const visibleWorldHeight = sh / zoom;
  const designBoxScreenW = dw * zoom;
  const designBoxScreenH = dh * zoom;
  const offsetX = (sw - designBoxScreenW) * 0.5;
  const offsetY = (sh - designBoxScreenH) * 0.5;

  return {
    designWidth: dw,
    designHeight: dh,
    screenWidth: sw,
    screenHeight: sh,
    strategy,
    zoom: Number(zoom.toFixed(3)),
    hudScale: Number(hudScale.toFixed(3)),
    visibleWorldWidth: Math.round(visibleWorldWidth),
    visibleWorldHeight: Math.round(visibleWorldHeight),
    designBoxScreenW: Math.round(designBoxScreenW),
    designBoxScreenH: Math.round(designBoxScreenH),
    offsetX: Math.round(offsetX),
    offsetY: Math.round(offsetY),
    extraWorldLeftRight: Math.round((visibleWorldWidth - dw) * 0.5),
    extraWorldTopBottom: Math.round((visibleWorldHeight - dh) * 0.5),
    hudFontPx: Math.max(14, Math.round(26 * hudScale)),
    hudMarginPx: Math.max(12, Math.round(24 * hudScale)),
    cameraCenterX: dw * 0.5,
    cameraCenterY: dh * 0.5,
  };
}
