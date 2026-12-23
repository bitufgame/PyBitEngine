import type { PbeFunction, PbeLane } from '../types/catalog';

export type StarterPresetId =
  | 'minimal'
  | 'arcade-2d'
  | 'topdown-rpg'
  | 'arena-25d'
  | 'interactive-ui'
  | 'batch-pro';

export type StarterWindowFlag = 'PBE_WINDOWED' | 'PBE_FULL';

export interface StarterConfig {
  preset: StarterPresetId;
  title: string;
  width: number;
  height: number;
  windowFlag: StarterWindowFlag;
  manualLoop: boolean;
  hudCounter: boolean;
  hoverCursor: boolean;
  cameraFollow: boolean;
  lighting25d: boolean;
  audioXAudio2: boolean;
  memoryReserve: boolean;
  safeTeardown: boolean;
}

export interface StarterPresetMeta {
  id: StarterPresetId;
  label: string;
  levelLabel: string;
  tagline: string;
  fileName: string;
  defaults: Omit<StarterConfig, 'preset' | 'title' | 'width' | 'height' | 'windowFlag'>;
}

export interface GeneratedStarterScript {
  code: string;
  fileName: string;
  imports: Array<{ module: string; symbols: string[] }>;
  usedApis: string[];
  extraApisIncluded: string[];
  summary: string;
  lineCount: number;
}

export interface CatalogExampleParts {
  needsCtypes: boolean;
  symbols: string[];
  bodyLines: string[];
}

export const STARTER_PRESETS: StarterPresetMeta[] = [
  {
    id: 'minimal',
    label: 'Finestra Minima',
    levelLabel: 'Livello 1 · Base',
    tagline: 'Il minimo indispensabile: finestra Win32, DirectX 12, un rettangolo e chiusura pulita.',
    fileName: 'starter_minimo.py',
    defaults: {
      manualLoop: false,
      hudCounter: false,
      hoverCursor: false,
      cameraFollow: false,
      lighting25d: false,
      audioXAudio2: false,
      memoryReserve: false,
      safeTeardown: true,
    },
  },
  {
    id: 'arcade-2d',
    label: 'Gioco Arcade 2D',
    levelLabel: 'Livello 2 · Pratico',
    tagline: 'Loop manuale con delta-time (dt), movimento WASD anti-blocco Alt+Tab e punteggio HUD fisso.',
    fileName: 'starter_arcade_2d.py',
    defaults: {
      manualLoop: true,
      hudCounter: true,
      hoverCursor: false,
      cameraFollow: false,
      lighting25d: false,
      audioXAudio2: true,
      memoryReserve: false,
      safeTeardown: true,
    },
  },
  {
    id: 'topdown-rpg',
    label: 'Mondo Top-Down + Camera',
    levelLabel: 'Livello 2 · Camera',
    tagline: 'Camera 2D che insegue il giocatore con limiti della mappa e HUD ancorato allo schermo.',
    fileName: 'starter_topdown_camera.py',
    defaults: {
      manualLoop: true,
      hudCounter: true,
      hoverCursor: false,
      cameraFollow: true,
      lighting25d: false,
      audioXAudio2: false,
      memoryReserve: false,
      safeTeardown: true,
    },
  },
  {
    id: 'arena-25d',
    label: 'Arena 2.5D + Luci & Ombre',
    levelLabel: 'Livello 3 · 2.5D',
    tagline: 'Blocchi estrusi 2.5D, luce dinamica agganciata al player, ombre morbide e bloom ACES.',
    fileName: 'starter_arena_25d.py',
    defaults: {
      manualLoop: true,
      hudCounter: true,
      hoverCursor: false,
      cameraFollow: true,
      lighting25d: true,
      audioXAudio2: false,
      memoryReserve: false,
      safeTeardown: true,
    },
  },
  {
    id: 'interactive-ui',
    label: 'Menu UI & Cursore Mano',
    levelLabel: 'Livello 2 · Eventi',
    tagline: 'Pulsante cliccabile in spazio HUD con cambio cursore automatico su hover e feedback visivo.',
    fileName: 'starter_menu_ui.py',
    defaults: {
      manualLoop: false,
      hudCounter: true,
      hoverCursor: true,
      cameraFollow: false,
      lighting25d: false,
      audioXAudio2: false,
      memoryReserve: false,
      safeTeardown: true,
    },
  },
  {
    id: 'batch-pro',
    label: 'Batch & Pre-Allocazione',
    levelLabel: 'Livello 4 · Performance',
    tagline: 'Pre-allocazione RAM con FRectReserve, creazione massiva con FRectBatch e profiler attivo.',
    fileName: 'starter_batch_pro.py',
    defaults: {
      manualLoop: true,
      hudCounter: true,
      hoverCursor: false,
      cameraFollow: false,
      lighting25d: false,
      audioXAudio2: false,
      memoryReserve: true,
      safeTeardown: true,
    },
  },
];

export function createStarterConfigForPreset(presetId: StarterPresetId): StarterConfig {
  const meta = STARTER_PRESETS.find((p) => p.id === presetId) ?? STARTER_PRESETS[0];
  return {
    preset: meta.id,
    title: `PyBitEngine - ${meta.label}`,
    width: 1280,
    height: 720,
    windowFlag: 'PBE_WINDOWED',
    ...meta.defaults,
  };
}

/**
 * Extracts imports and executable body lines from any catalog function's verified minimalExample
 * so ANY of the 1,420 PyBitEngine APIs (NORMAL, NORMAL·BATCH, MAX, MAX·BATCH) can be composed
 * into a syntactically valid starter script without duplicate imports.
 */
export function extractCatalogExampleParts(fn: Pick<PbeFunction, 'name' | 'minimalExample'>): CatalogExampleParts {
  let needsCtypes = false;
  const symbols = new Set<string>([fn.name]);
  const bodyLines: string[] = [];

  for (const rawLine of fn.minimalExample.split('\n')) {
    const trimmed = rawLine.trim();
    if (trimmed === 'import ctypes') {
      needsCtypes = true;
      continue;
    }
    const fromMatch = trimmed.match(/^from\s+PyBitEngine(?:\.\w+)?\s+import\s+(.+)$/);
    if (fromMatch) {
      for (const piece of fromMatch[1].split(',')) {
        const sym = piece.trim().split(/\s+as\s+/)[0].trim();
        if (sym) symbols.add(sym);
      }
      continue;
    }
    bodyLines.push(rawLine);
  }

  // Trim leading/trailing empty lines from body
  while (bodyLines.length > 0 && bodyLines[0].trim() === '') bodyLines.shift();
  while (bodyLines.length > 0 && bodyLines[bodyLines.length - 1].trim() === '') bodyLines.pop();

  return {
    needsCtypes,
    symbols: Array.from(symbols).sort(),
    bodyLines,
  };
}

export interface StarterApiPickerFilter {
  module: string;
  lane: 'all' | PbeLane;
  search: string;
}

export function filterStarterCatalogApis(
  allFunctions: PbeFunction[],
  filter: StarterApiPickerFilter
): PbeFunction[] {
  const q = filter.search.trim().toLowerCase();
  const matched = allFunctions.filter((fn) => {
    if (filter.module !== 'all' && fn.module !== filter.module) return false;
    if (filter.lane !== 'all' && fn.lane !== filter.lane) return false;
    if (q) {
      const hay = `${fn.name} ${fn.module} ${fn.group} ${fn.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (!q) return matched;
  const rank = (name: string): number => {
    const low = name.toLowerCase();
    if (low === q) return 0;
    if (low.startsWith(q)) return 1;
    if (low.includes(q)) return 2;
    return 3;
  };
  return matched.sort((a, b) => rank(a.name) - rank(b.name));
}

function sanitizePythonString(raw: string): string {
  const cleaned = raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\\/g, '')
    .replace(/"/g, "'")
    .trim();
  return cleaned.slice(0, 64) || 'PyBitEngine App';
}

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Generates a syntactically valid, 100% API-verified PyBitEngine Python starter script
 * tailored to the chosen preset, interactive feature toggles, and ANY additional catalog APIs
 * (supporting all 1,420 functions across NORMAL, NORMAL·BATCH, MAX, and MAX·BATCH).
 */
export function generateStarterScript(
  rawConfig: StarterConfig,
  extraApis: PbeFunction[] = []
): GeneratedStarterScript {
  const presetMeta = STARTER_PRESETS.find((p) => p.id === rawConfig.preset) ?? STARTER_PRESETS[0];
  const title = sanitizePythonString(rawConfig.title);
  const width = clampInt(rawConfig.width, 320, 3840, 1280);
  const height = clampInt(rawConfig.height, 240, 2160, 720);
  const windowFlag: StarterWindowFlag =
    rawConfig.windowFlag === 'PBE_FULL' ? 'PBE_FULL' : 'PBE_WINDOWED';

  const isBatch = rawConfig.preset === 'batch-pro';

  const moduleImports = new Map<string, Set<string>>();
  const allImportedSymbols = new Set<string>();
  const usedApis = new Set<string>();

  const addImport = (mod: string, symbol: string, isApi = false) => {
    let set = moduleImports.get(mod);
    if (!set) {
      set = new Set<string>();
      moduleImports.set(mod, set);
    }
    set.add(symbol);
    allImportedSymbols.add(symbol);
    if (isApi) usedApis.add(symbol);
  };

  // Core Window & DX12
  addImport('PyBitEngine.PBE_WINDOW', 'FWindow', true);
  addImport('PyBitEngine.PBE_WINDOW', 'FWindowClose', true);
  addImport('PyBitEngine.PBE_WINDOW', windowFlag, false);

  addImport('PyBitEngine.PBE_DX12', 'FDx12Init', true);
  addImport('PyBitEngine.PBE_DX12', 'FDx12Free', true);
  if (rawConfig.safeTeardown) {
    addImport('PyBitEngine.PBE_DX12', 'FDx12WaitIdle', true);
  }
  if (rawConfig.manualLoop) {
    addImport('PyBitEngine.PBE_DX12', 'FDx12Alive', true);
    addImport('PyBitEngine.PBE_DX12', 'FDx12PollEvents', true);
    addImport('PyBitEngine.PBE_DX12', 'FDx12Draw', true);
    addImport('PyBitEngine.PBE_DX12', 'FDx12SetFps', true);
  } else {
    addImport('PyBitEngine.PBE_DX12', 'FDx12Loop', true);
  }

  // Rectangles
  addImport('PyBitEngine.PBE_RECT', 'FRect', true);
  addImport('PyBitEngine.PBE_RECT', 'FRectCornerRadius', true);
  if (rawConfig.manualLoop) {
    addImport('PyBitEngine.PBE_RECT', 'FRectMove', true);
  }
  if (rawConfig.hoverCursor) {
    addImport('PyBitEngine.PBE_RECT', 'FRectColor', true);
    addImport('PyBitEngine.PBE_RECT', 'FRectSpace', true);
    addImport('PyBitEngine.PBE_COMMON', 'PBE_SPACE_HUD', false);
  }
  if (rawConfig.memoryReserve) {
    addImport('PyBitEngine.PBE_RECT', 'FRectReserve', true);
    addImport('PyBitEngine.PBE_RECT', 'FRectMemoryStats', true);
  }
  if (isBatch) {
    addImport('PyBitEngine.PBE_RECT', 'FRectBatch', true);
    addImport('PyBitEngine.PBE_DX12', 'FDx12SetProfiling', true);
  }

  // Events (Keyboard for manualLoop, Mouse/Hover for hoverCursor, Window cleanup for teardown)
  if (rawConfig.manualLoop) {
    addImport('PyBitEngine.PBE_EVENT', 'FNewKeyEvent', true);
    addImport('PyBitEngine.PBE_EVENT', 'FNewWindowEvent', true);
    addImport('PyBitEngine.PBE_EVENT', 'EVENT_PRESS', false);
    addImport('PyBitEngine.PBE_EVENT', 'EVENT_RELEASE', false);
    addImport('PyBitEngine.PBE_EVENT', 'WINDOW_INACTIVE', false);
    addImport('PyBitEngine.PBE_EVENT', 'KEY_W', false);
    addImport('PyBitEngine.PBE_EVENT', 'KEY_A', false);
    addImport('PyBitEngine.PBE_EVENT', 'KEY_S', false);
    addImport('PyBitEngine.PBE_EVENT', 'KEY_D', false);
  }
  if (rawConfig.hoverCursor) {
    addImport('PyBitEngine.PBE_WINDOW', 'FWindowSetCursor', true);
    addImport('PyBitEngine.PBE_WINDOW', 'FWindowResetCursor', true);
    addImport('PyBitEngine.PBE_WINDOW', 'PBE_CURSOR_HAND', false);
    addImport('PyBitEngine.PBE_EVENT', 'FNewRectMouseEnterEvent', true);
    addImport('PyBitEngine.PBE_EVENT', 'FNewRectMouseLeaveEvent', true);
    addImport('PyBitEngine.PBE_EVENT', 'FNewRectMouseEvent', true);
    addImport('PyBitEngine.PBE_EVENT', 'MOUSE_CLICKED', false);
    addImport('PyBitEngine.PBE_EVENT', 'MOUSE_LEFT', false);
  }
  if (rawConfig.safeTeardown && (rawConfig.manualLoop || rawConfig.hoverCursor)) {
    addImport('PyBitEngine.PBE_EVENT', 'FRemoveWindowEvents', true);
  }

  // HUD Counter
  if (rawConfig.hudCounter) {
    addImport('PyBitEngine.PBE_TEXT', 'FText', true);
    addImport('PyBitEngine.PBE_TEXT', 'FTextSpace', true);
    addImport('PyBitEngine.PBE_TEXT', 'FTextCounter', true);
    addImport('PyBitEngine.PBE_TEXT', 'FTextCounterAdd', true);
    addImport('PyBitEngine.PBE_COMMON', 'PBE_SPACE_HUD', false);
  }

  // Camera 2D Follow & Bounds
  if (rawConfig.cameraFollow) {
    addImport('PyBitEngine.PBE_DX12', 'FDx12CameraFollow', true);
    addImport('PyBitEngine.PBE_DX12', 'FDx12CameraBounds', true);
    addImport('PyBitEngine.PBE_WORLD', 'PBE_WORLD_RECT', false);
  }

  // 2.5D Extrude & Lighting
  if (rawConfig.lighting25d) {
    addImport('PyBitEngine.PBE_RECT', 'FRectExtrude', true);
    addImport('PyBitEngine.PBE_RECT', 'FRectMaterial', true);
    addImport('PyBitEngine.PBE_COMMON', 'PBE_MATERIAL_LIT', false);
    addImport('PyBitEngine.PBE_COMMON', 'PBE_MATERIAL_UNLIT', false);
    addImport('PyBitEngine.PBE_DX12', 'FDx12SetLighting', true);
    addImport('PyBitEngine.PBE_DX12', 'FDx12PointLight', true);
    addImport('PyBitEngine.PBE_DX12', 'FDx12PointLightAttach', true);
    addImport('PyBitEngine.PBE_DX12', 'FDx12SetShadows', true);
    addImport('PyBitEngine.PBE_DX12', 'FDx12ShadowBlockerAttach', true);
    addImport('PyBitEngine.PBE_DX12', 'FDx12SetBloom', true);
    addImport('PyBitEngine.PBE_DX12', 'FDx12SetToneMapping', true);
    addImport('PyBitEngine.PBE_DX12', 'PBE_TONEMAP_ACES', false);
    addImport('PyBitEngine.PBE_WORLD', 'PBE_WORLD_RECT', false);
  }

  // Audio XAudio2
  if (rawConfig.audioXAudio2) {
    addImport('PyBitEngine.PBE_AUDIO', 'FAudioInit', true);
    addImport('PyBitEngine.PBE_AUDIO', 'FAudioLoadWav', true);
    addImport('PyBitEngine.PBE_AUDIO', 'FAudioPlayOneShot', true);
    addImport('PyBitEngine.PBE_AUDIO', 'FAudioShutdown', true);
  }

  // Process ANY extra APIs chosen from the full 1,420-API catalog
  const dedupedExtras: PbeFunction[] = [];
  const seenExtraNames = new Set<string>();
  let needsCtypes = false;
  const extraRootSymbols = new Set<string>();
  const extraParsedSnippets: Array<{ fn: PbeFunction; bodyLines: string[] }> = [];

  for (const fn of extraApis) {
    if (seenExtraNames.has(fn.name)) continue;
    seenExtraNames.add(fn.name);
    dedupedExtras.push(fn);
    usedApis.add(fn.name);

    const parsed = extractCatalogExampleParts(fn);
    if (parsed.needsCtypes) needsCtypes = true;
    for (const sym of parsed.symbols) {
      if (!allImportedSymbols.has(sym)) {
        extraRootSymbols.add(sym);
      }
    }
    extraParsedSnippets.push({ fn, bodyLines: parsed.bodyLines });
  }

  // Build sorted import block
  const orderedModules = [
    'PyBitEngine.PBE_WINDOW',
    'PyBitEngine.PBE_DX12',
    'PyBitEngine.PBE_RECT',
    'PyBitEngine.PBE_TEXT',
    'PyBitEngine.PBE_EVENT',
    'PyBitEngine.PBE_WORLD',
    'PyBitEngine.PBE_AUDIO',
    'PyBitEngine.PBE_COMMON',
  ];

  const importsList: Array<{ module: string; symbols: string[] }> = [];
  const lines: string[] = [];

  lines.push(`# ${presetMeta.label} — generato con lo Starter PyBitEngine`);
  lines.push(
    `# Finestra ${width}x${height} (${windowFlag}) · ${usedApis.size} API reali verificate`
  );
  if (needsCtypes) {
    lines.push('import ctypes');
  }
  if (rawConfig.manualLoop) {
    lines.push('import math');
    lines.push('import time');
  }
  lines.push('');

  for (const mod of orderedModules) {
    const syms = moduleImports.get(mod);
    if (!syms || syms.size === 0) continue;
    const sorted = Array.from(syms).sort();
    importsList.push({ module: mod, symbols: sorted });
    if (sorted.length <= 4) {
      lines.push(`from ${mod} import ${sorted.join(', ')}`);
    } else {
      lines.push(`from ${mod} import (`);
      for (const s of sorted) {
        lines.push(`    ${s},`);
      }
      lines.push(')');
    }
  }

  if (extraRootSymbols.size > 0) {
    const sortedExtra = Array.from(extraRootSymbols).sort();
    importsList.push({ module: 'PyBitEngine', symbols: sortedExtra });
    if (sortedExtra.length <= 4) {
      lines.push(`from PyBitEngine import ${sortedExtra.join(', ')}`);
    } else {
      lines.push('from PyBitEngine import (');
      for (const s of sortedExtra) {
        lines.push(`    ${s},`);
      }
      lines.push(')');
    }
  }

  lines.push('');
  lines.push('# 1. Crea la finestra e inizializza il motore DirectX 12');
  lines.push(
    `win = FWindow(None, "${title}", 100, 100, ${width}, ${height}, ${windowFlag})`
  );
  lines.push('dx = FDx12Init(win, 0.05, 0.08, 0.14, 1.0)');
  if (rawConfig.manualLoop) {
    lines.push('FDx12SetFps(dx, 60)');
  }
  if (isBatch) {
    lines.push('FDx12SetProfiling(dx, 1)');
  }
  lines.push('');

  // Optional audio init
  if (rawConfig.audioXAudio2) {
    lines.push('# Audio XAudio2 (opzionale: carica un file WAV se presente su disco)');
    lines.push('audio_ready = (FAudioInit() == 0)');
    lines.push('sfx_click = FAudioLoadWav("assets/click.wav") if audio_ready else -1');
    lines.push('');
  }

  // Optional RAM pre-allocation
  if (rawConfig.memoryReserve) {
    lines.push('# Pre-allocazione RAM: evita riallocazioni mentre giochi');
    lines.push('FRectReserve(slots=2048)');
    lines.push('print("Statistiche RAM rettangoli:", FRectMemoryStats())');
    lines.push('');
  }

  const indent = rawConfig.safeTeardown ? '    ' : '';
  if (rawConfig.safeTeardown) {
    lines.push('try:');
  }

  // 2. Scene objects
  const playerX = Math.round(width * 0.45);
  const playerY = Math.round(height * 0.45);
  lines.push(`${indent}# 2. Oggetti principali della scena (ID univoci per modulo)`);
  lines.push(`${indent}PLAYER_ID = 1`);
  lines.push(`${indent}OBSTACLE_ID = 2`);
  lines.push(`${indent}FRect(PLAYER_ID, ${playerX}.0, ${playerY}.0, 56.0, 56.0, 0.22, 0.74, 0.97, 1.0)`);
  lines.push(`${indent}FRectCornerRadius(PLAYER_ID, 12.0)`);
  lines.push(
    `${indent}FRect(OBSTACLE_ID, ${Math.min(width - 180, playerX + 180)}.0, ${Math.max(80, playerY - 40)}.0, 110.0, 110.0, 0.96, 0.62, 0.04, 1.0)`
  );
  lines.push(`${indent}FRectCornerRadius(OBSTACLE_ID, 10.0)`);

  if (isBatch) {
    lines.push('');
    lines.push(`${indent}# Creazione massiva in una singola chiamata C (FRectBatch)`);
    lines.push(`${indent}cols, rows = 16, 8`);
    lines.push(`${indent}ids = [100 + i for i in range(cols * rows)]`);
    lines.push(
      `${indent}xy = [(80.0 + (i % cols) * 68.0, 140.0 + (i // cols) * 62.0) for i in range(cols * rows)]`
    );
    lines.push(`${indent}wh = [(44.0, 44.0)] * (cols * rows)`);
    lines.push(
      `${indent}colors = [(0.15 + (i % cols) / 24.0, 0.45, 0.85, 0.92) for i in range(cols * rows)]`
    );
    lines.push(`${indent}FRectBatch(ids, xy, wh, colors)`);
  }

  if (rawConfig.lighting25d) {
    lines.push('');
    lines.push(`${indent}# 2.5D: estrusione blocchi, luce dinamica, ombre e bloom ACES`);
    lines.push(`${indent}FRectExtrude(PLAYER_ID, 24.0, 6.0, 0.72, 0.50, 0.35)`);
    lines.push(`${indent}FRectMaterial(PLAYER_ID, PBE_MATERIAL_UNLIT)  # il player brilla anche al buio`);
    lines.push(`${indent}FRectExtrude(OBSTACLE_ID, 42.0, 8.0, 0.65, 0.42, 0.30)`);
    lines.push(`${indent}FRectMaterial(OBSTACLE_ID, PBE_MATERIAL_LIT)`);
    lines.push(`${indent}FDx12SetLighting(dx, 1, 0.92, 0.95, 1.0, 0.22)`);
    lines.push(
      `${indent}FDx12PointLight(dx, 1, ${playerX}.0, ${playerY}.0, 320.0, 1.8, 0.35, 0.85, 1.0, 1.4)`
    );
    lines.push(`${indent}FDx12PointLightAttach(dx, 1, PBE_WORLD_RECT, PLAYER_ID, 28.0, 28.0)`);
    lines.push(`${indent}FDx12SetShadows(dx, 1, 10.0)`);
    lines.push(`${indent}FDx12ShadowBlockerAttach(dx, 1, PBE_WORLD_RECT, OBSTACLE_ID)`);
    lines.push(`${indent}FDx12SetBloom(dx, 1, 0.82, 0.55, 1.1, 0.5)`);
    lines.push(`${indent}FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.05)`);
  }

  if (rawConfig.cameraFollow) {
    lines.push('');
    lines.push(`${indent}# Camera 2D morbida con confini del mondo`);
    lines.push(`${indent}FDx12CameraFollow(dx, PBE_WORLD_RECT, PLAYER_ID, 6.0, 0.0, 0.0)`);
    lines.push(`${indent}FDx12CameraBounds(dx, 1, 0.0, 0.0, 2400.0, 1600.0)`);
  }

  if (rawConfig.hudCounter) {
    lines.push('');
    lines.push(`${indent}# HUD ancorato allo schermo (PBE_SPACE_HUD: non si sposta con la camera)`);
    lines.push(`${indent}SCORE_TEXT_ID = 1`);
    lines.push(
      `${indent}FText(SCORE_TEXT_ID, 24.0, 20.0, "Punti: 0", "Segoe UI", 24.0, 0.96, 0.98, 1.0, 1.0)`
    );
    lines.push(`${indent}FTextSpace(SCORE_TEXT_ID, PBE_SPACE_HUD)`);
    lines.push(`${indent}FTextCounter(SCORE_TEXT_ID, "Punti: %d", 0)`);
  }

  if (rawConfig.hoverCursor) {
    lines.push('');
    lines.push(`${indent}# Pulsante UI interattivo con cursore mano su hover`);
    lines.push(`${indent}BTN_ID = 50`);
    lines.push(`${indent}FRect(BTN_ID, 24.0, 68.0, 190.0, 44.0, 0.10, 0.48, 0.86, 1.0)`);
    lines.push(`${indent}FRectCornerRadius(BTN_ID, 10.0)`);
    lines.push(`${indent}FRectSpace(BTN_ID, PBE_SPACE_HUD)`);
    lines.push(`${indent}def on_btn_enter(mx, my):`);
    lines.push(`${indent}    FWindowSetCursor(win, PBE_CURSOR_HAND)`);
    lines.push(`${indent}    FRectColor(BTN_ID, 0.22, 0.68, 0.98, 1.0)`);
    lines.push(`${indent}def on_btn_leave():`);
    lines.push(`${indent}    FWindowResetCursor(win)`);
    lines.push(`${indent}    FRectColor(BTN_ID, 0.10, 0.48, 0.86, 1.0)`);
    lines.push(`${indent}def on_btn_click(mx, my):`);
    if (rawConfig.hudCounter) {
      lines.push(`${indent}    FTextCounterAdd(SCORE_TEXT_ID, 10)`);
    } else {
      lines.push(`${indent}    print("Pulsante cliccato a:", mx, my)`);
    }
    if (rawConfig.audioXAudio2) {
      lines.push(`${indent}    if sfx_click >= 0:`);
      lines.push(`${indent}        FAudioPlayOneShot(sfx_click, 0.8, 0.0)`);
    }
    lines.push(`${indent}FNewRectMouseEnterEvent(BTN_ID, on_btn_enter)`);
    lines.push(`${indent}FNewRectMouseLeaveEvent(BTN_ID, on_btn_leave)`);
    lines.push(`${indent}FNewRectMouseEvent(BTN_ID, MOUSE_CLICKED, MOUSE_LEFT, on_btn_click)`);
  }

  // Extra APIs selected from the full 1,420-API catalog
  if (extraParsedSnippets.length > 0) {
    lines.push('');
    lines.push(
      `${indent}# --- API extra aggiunte dal catalogo completo (${extraParsedSnippets.length}) ---`
    );
    for (const { fn, bodyLines } of extraParsedSnippets) {
      const safeHelperName = `usa_${fn.name.replace(/[^a-zA-Z0-9_]/g, '_')}`;
      lines.push(`${indent}def ${safeHelperName}():`);
      lines.push(`${indent}    # ${fn.module} · ${fn.lane.toUpperCase()} · ${fn.signature}`);
      if (bodyLines.length === 0) {
        lines.push(`${indent}    pass`);
      } else {
        for (const bLine of bodyLines) {
          lines.push(bLine.trim() === '' ? '' : `${indent}    ${bLine}`);
        }
      }
    }
  }

  lines.push('');
  if (rawConfig.manualLoop) {
    lines.push(`${indent}# 3. Input WASD fluido + protezione Alt+Tab (WINDOW_INACTIVE)`);
    lines.push(`${indent}keys_held = set()`);
    lines.push(`${indent}px, py = ${playerX}.0, ${playerY}.0`);
    lines.push(`${indent}SPEED = 320.0`);
    lines.push('');
    lines.push(`${indent}for k in (KEY_W, KEY_A, KEY_S, KEY_D):`);
    lines.push(`${indent}    FNewKeyEvent(EVENT_PRESS, k, win, lambda key=k: keys_held.add(key))`);
    lines.push(`${indent}    FNewKeyEvent(EVENT_RELEASE, k, win, lambda key=k: keys_held.discard(key))`);
    lines.push(`${indent}FNewWindowEvent(WINDOW_INACTIVE, win, lambda: keys_held.clear())`);
    lines.push('');
    lines.push(`${indent}# 4. Game Loop manuale indipendente dagli FPS (delta-time dt)`);
    lines.push(`${indent}last_t = time.perf_counter()`);
    lines.push(`${indent}while FDx12Alive():`);
    lines.push(`${indent}    if not FDx12PollEvents(dx):`);
    lines.push(`${indent}        break`);
    lines.push(`${indent}    now = time.perf_counter()`);
    lines.push(`${indent}    dt = min(now - last_t, 0.05)  # clamp anti-salto se sposti la finestra`);
    lines.push(`${indent}    last_t = now`);
    lines.push('');
    lines.push(
      `${indent}    vx = (1.0 if KEY_D in keys_held else 0.0) - (1.0 if KEY_A in keys_held else 0.0)`
    );
    lines.push(
      `${indent}    vy = (1.0 if KEY_S in keys_held else 0.0) - (1.0 if KEY_W in keys_held else 0.0)`
    );
    lines.push(`${indent}    mag = math.hypot(vx, vy)`);
    lines.push(`${indent}    if mag > 0.0:`);
    lines.push(`${indent}        px += (vx / mag) * SPEED * dt`);
    lines.push(`${indent}        py += (vy / mag) * SPEED * dt`);
    lines.push(`${indent}        FRectMove(PLAYER_ID, px, py)`);
    if (rawConfig.hudCounter && !rawConfig.hoverCursor) {
      lines.push(`${indent}        FTextCounterAdd(SCORE_TEXT_ID, 1)`);
    }
    lines.push(`${indent}    FDx12Draw(dx)`);
  } else {
    lines.push(`${indent}# 3. Avvia il loop grafico automatico DirectX 12`);
    lines.push(`${indent}FDx12Loop(dx)`);
  }

  if (rawConfig.safeTeardown) {
    lines.push('finally:');
    lines.push('    # 5. Chiusura pulita garantita (ordine sicuro C/DX12)');
    if (rawConfig.manualLoop || rawConfig.hoverCursor) {
      lines.push('    FRemoveWindowEvents(win)');
    }
    if (rawConfig.audioXAudio2) {
      lines.push('    if audio_ready:');
      lines.push('        FAudioShutdown()');
    }
    lines.push('    FDx12WaitIdle(dx)');
    lines.push('    FDx12Free(dx)');
    lines.push('    FWindowClose(win)');
  } else {
    lines.push('');
    lines.push('FDx12Free(dx)');
    lines.push('FWindowClose(win)');
  }

  const code = lines.join('\n');
  const activeFeatures: string[] = [];
  if (rawConfig.manualLoop) activeFeatures.push('loop manuale dt + WASD');
  if (rawConfig.hudCounter) activeFeatures.push('HUD PBE_SPACE_HUD');
  if (rawConfig.hoverCursor) activeFeatures.push('hover pulsante + cursore mano');
  if (rawConfig.cameraFollow) activeFeatures.push('camera follow + bounds');
  if (rawConfig.lighting25d) activeFeatures.push('luci/ombre 2.5D + bloom ACES');
  if (rawConfig.audioXAudio2) activeFeatures.push('audio XAudio2');
  if (rawConfig.memoryReserve) activeFeatures.push('pre-allocazione RAM');
  if (rawConfig.safeTeardown) activeFeatures.push('teardown sicuro try/finally');
  if (dedupedExtras.length > 0) {
    activeFeatures.push(
      `+${dedupedExtras.length} ${dedupedExtras.length === 1 ? 'API extra dal catalogo' : 'API extra dal catalogo'}`
    );
  }

  const summary =
    activeFeatures.length > 0
      ? `Include: ${activeFeatures.join(', ')}.`
      : 'Scheletro minimo pronto da eseguire con solo finestra e DirectX 12.';

  return {
    code,
    fileName: presetMeta.fileName,
    imports: importsList,
    usedApis: Array.from(usedApis).sort(),
    extraApisIncluded: dedupedExtras.map((f) => f.name),
    summary,
    lineCount: lines.length,
  };
}
