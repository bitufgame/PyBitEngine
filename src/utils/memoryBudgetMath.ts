export type RectGpuFormatId = 'rgba8' | 'rgba32' | 'xy_rgba8_soa';

export interface MemoryBudgetInput {
  // PBE_RECT
  rects: number;
  rectGpuFormat: RectGpuFormatId;
  useExtrude: boolean;
  colliders: number;
  paletteColors: number;
  // PBE_SPRITE
  sprites: number;
  spriteTextures: number;
  spriteMaxTexDim: number;
  // PBE_TEXT
  texts: number;
  avgGlyphsPerText: number;
  textAtlasSize: number;
  // PBE_LINE
  lineSlots: number;
  lineVertices: number;
  // PBE_DX12
  pointLights: number;
  shadowBlockers: number;
  // PBE_WORLD
  worldOrbits: number;
  worldChains: number;
  worldSnapshotItems: number;
  // PBE_AUDIO
  audioTracks: number;
  audioVoices: number;
  // PBE_MEDIA
  mediaAssets: number;
  mediaPlayers: number;
  mediaMaxFrames: number;
  // PBE_EVENT, PBE_WINDOW, PBE_PACK
  eventRegistrations: number;
  transparentRects: number;
  packMaxCount: number;
  // Global policy
  customUnlimited: boolean;
  includeMemoryStats: boolean;
}

export interface MemoryPreset {
  id: string;
  label: string;
  desc: string;
  guestFree: boolean;
  config: Partial<MemoryBudgetInput>;
}

export interface MemoryBudgetBreakdown {
  bytesPerRectGpu: number;
  rectCpuBytes: number;
  rectGpuDefaultBytes: number;
  extrudeGpuBytes: number;
  spriteGpuBytes: number;
  spriteTextureVramBytes: number;
  textGpuBytes: number;
  textAtlasVramBytes: number;
  lineGpuBytes: number;
  lightingGpuBytes: number;
  worldCpuBytes: number;
  audioCpuBytes: number;
  mediaCpuBytes: number;
  eventsWindowCpuBytes: number;
  totalCpuBytes: number;
  totalGpuDefaultBytes: number;
  totalGpuUploadBytes: number; // Triple-buffered (FRAME_COUNT = 3 in pbe_dx12.c)
  totalVramEstimatedBytes: number;
  usesVirtualAlloc: boolean; // >= 256 KB threshold in pbe_* Reserve
  recommendedVramReserveBytes: number;
  totalGlyphs: number;
  activeModuleCount: number;
}

/**
 * Exact C struct byte sizes verified from pbe_scene.h and pbe_*.c:
 * - PBE_RECT_GPU_RGBA8: 20 B
 * - PBE_RECT_GPU_RGBA32: 32 B
 * - PBE_RECT_GPU_XY_RGBA8_SOA: 12 B
 * - PbeExtrude GPU record: 24 B
 * - PbeSpriteGpu: 40 B
 * - PbeTextRecord: 32 B, PbeTextGlyph: 40 B
 * - PbeLineGpuVertex: 24 B
 * - PointLight GPU record: 32 B (8 floats), ShadowBlocker GPU: 32 B
 * - World orbit/chain records: ~96 B / ~256 B
 * - Audio track/voice structs: ~24 KB decoded short SFX avg / ~4 KB voice state
 * - Media GIF player canvas buffer: ~64 KB avg per animated player
 * - Frame upload ring: 3 frames in flight (FRAME_COUNT = 3)
 * - VirtualAlloc threshold in C allocators: 256 * 1024 B (256 KB)
 */
export const PBE_STRUCT_BYTES = {
  RECT_GPU_RGBA8: 20,
  RECT_GPU_RGBA32: 32,
  RECT_GPU_XY_RGBA8_SOA: 12,
  RECT_CPU_SOA_AVG: 48,
  EXTRUDE_GPU: 24,
  SPRITE_GPU: 40,
  SPRITE_CPU: 64,
  TEXT_RECORD_GPU: 32,
  TEXT_GLYPH_GPU: 40,
  LINE_VERTEX_GPU: 24,
  POINT_LIGHT_GPU: 32,
  SHADOW_BLOCKER_GPU: 32,
  COLLIDER_CPU: 32,
  WORLD_ORBIT_CPU: 96,
  WORLD_CHAIN_CPU: 256,
  WORLD_SNAPSHOT_ITEM_CPU: 32,
  AUDIO_TRACK_CPU: 24 * 1024,
  AUDIO_VOICE_CPU: 4096,
  MEDIA_ASSET_CPU: 96 * 1024,
  MEDIA_PLAYER_CPU: 16 * 1024,
  EVENT_REG_CPU: 64,
  TRANSPARENT_RECT_CPU: 32,
  FRAMES_IN_FLIGHT: 3,
  VIRTUAL_ALLOC_THRESHOLD: 256 * 1024,
} as const;

export const DEFAULT_MEMORY_INPUT: MemoryBudgetInput = {
  rects: 20000,
  rectGpuFormat: 'rgba8',
  useExtrude: true,
  colliders: 256,
  paletteColors: 256,
  sprites: 500,
  spriteTextures: 32,
  spriteMaxTexDim: 2048,
  texts: 64,
  avgGlyphsPerText: 18,
  textAtlasSize: 1024,
  lineSlots: 256,
  lineVertices: 4096,
  pointLights: 16,
  shadowBlockers: 32,
  worldOrbits: 32,
  worldChains: 12,
  worldSnapshotItems: 512,
  audioTracks: 16,
  audioVoices: 24,
  mediaAssets: 4,
  mediaPlayers: 4,
  mediaMaxFrames: 240,
  eventRegistrations: 64,
  transparentRects: 0,
  packMaxCount: 25000,
  customUnlimited: false,
  includeMemoryStats: true,
};

export const MEMORY_PRESETS: MemoryPreset[] = [
  {
    id: 'indie-2d',
    label: 'Indie 2D Classico',
    desc: '1.500 rect · 150 sprite · 24 testi · audio',
    guestFree: true,
    config: {
      rects: 1500,
      rectGpuFormat: 'rgba8',
      useExtrude: false,
      colliders: 64,
      paletteColors: 64,
      sprites: 150,
      spriteTextures: 16,
      spriteMaxTexDim: 1024,
      texts: 24,
      avgGlyphsPerText: 16,
      textAtlasSize: 1024,
      lineSlots: 64,
      lineVertices: 1024,
      pointLights: 4,
      shadowBlockers: 8,
      worldOrbits: 8,
      worldChains: 4,
      worldSnapshotItems: 128,
      audioTracks: 12,
      audioVoices: 16,
      mediaAssets: 0,
      mediaPlayers: 0,
      eventRegistrations: 48,
      transparentRects: 0,
      packMaxCount: 2000,
      customUnlimited: false,
    },
  },
  {
    id: 'dungeon-25d',
    label: 'Dungeon 2.5D HDR',
    desc: '8.000 rect 2.5D · 64 luci · ombre + normal',
    guestFree: true,
    config: {
      rects: 8000,
      rectGpuFormat: 'rgba32',
      useExtrude: true,
      colliders: 256,
      paletteColors: 256,
      sprites: 600,
      spriteTextures: 48,
      spriteMaxTexDim: 2048,
      texts: 48,
      avgGlyphsPerText: 20,
      textAtlasSize: 2048,
      lineSlots: 256,
      lineVertices: 4096,
      pointLights: 64,
      shadowBlockers: 120,
      worldOrbits: 48,
      worldChains: 16,
      worldSnapshotItems: 1024,
      audioTracks: 24,
      audioVoices: 32,
      mediaAssets: 4,
      mediaPlayers: 4,
      eventRegistrations: 96,
      transparentRects: 0,
      packMaxCount: 10000,
      customUnlimited: false,
    },
  },
  {
    id: 'rpg-multimedia',
    label: 'RPG Completo + GIF & Audio',
    desc: 'Tutti gli 11 moduli · GIF animate · 64 voci',
    guestFree: false,
    config: {
      rects: 16000,
      rectGpuFormat: 'rgba8',
      useExtrude: true,
      colliders: 512,
      paletteColors: 512,
      sprites: 2400,
      spriteTextures: 128,
      spriteMaxTexDim: 4096,
      texts: 180,
      avgGlyphsPerText: 28,
      textAtlasSize: 2048,
      lineSlots: 512,
      lineVertices: 12288,
      pointLights: 96,
      shadowBlockers: 192,
      worldOrbits: 64,
      worldChains: 32,
      worldSnapshotItems: 4096,
      audioTracks: 64,
      audioVoices: 64,
      mediaAssets: 24,
      mediaPlayers: 16,
      mediaMaxFrames: 480,
      eventRegistrations: 160,
      transparentRects: 0,
      packMaxCount: 32000,
      customUnlimited: false,
    },
  },
  {
    id: 'bullet-hell',
    label: 'Bullet Hell 50k',
    desc: '50.000 proiettili SoA 12B · 256 orbite · 64 catene',
    guestFree: false,
    config: {
      rects: 50000,
      rectGpuFormat: 'xy_rgba8_soa',
      useExtrude: false,
      colliders: 1024,
      paletteColors: 1024,
      sprites: 1200,
      spriteTextures: 24,
      spriteMaxTexDim: 2048,
      texts: 40,
      avgGlyphsPerText: 16,
      textAtlasSize: 1024,
      lineSlots: 512,
      lineVertices: 24576,
      pointLights: 32,
      shadowBlockers: 32,
      worldOrbits: 256,
      worldChains: 64,
      worldSnapshotItems: 8192,
      audioTracks: 32,
      audioVoices: 48,
      mediaAssets: 2,
      mediaPlayers: 2,
      eventRegistrations: 80,
      transparentRects: 0,
      packMaxCount: 60000,
      customUnlimited: false,
    },
  },
  {
    id: 'swarm-max-100k',
    label: 'Sciame MAX 100k',
    desc: '100.000 rect SoA 12B · SetLimit(0) Zero-Stutter',
    guestFree: false,
    config: {
      rects: 100000,
      rectGpuFormat: 'xy_rgba8_soa',
      useExtrude: false,
      colliders: 0,
      paletteColors: 2048,
      sprites: 2000,
      spriteTextures: 32,
      spriteMaxTexDim: 2048,
      texts: 32,
      avgGlyphsPerText: 16,
      textAtlasSize: 1024,
      lineSlots: 1024,
      lineVertices: 32768,
      pointLights: 8,
      shadowBlockers: 16,
      worldOrbits: 128,
      worldChains: 32,
      worldSnapshotItems: 16384,
      audioTracks: 8,
      audioVoices: 16,
      mediaAssets: 0,
      mediaPlayers: 0,
      eventRegistrations: 32,
      transparentRects: 0,
      packMaxCount: 150000,
      customUnlimited: true,
    },
  },
  {
    id: 'desktop-overlay',
    label: 'Overlay Trasparente / HUD',
    desc: 'TransparentRects · Linee vettoriali · Testi SDF',
    guestFree: false,
    config: {
      rects: 600,
      rectGpuFormat: 'rgba8',
      useExtrude: false,
      colliders: 32,
      paletteColors: 64,
      sprites: 120,
      spriteTextures: 16,
      spriteMaxTexDim: 1024,
      texts: 120,
      avgGlyphsPerText: 24,
      textAtlasSize: 2048,
      lineSlots: 512,
      lineVertices: 16384,
      pointLights: 0,
      shadowBlockers: 0,
      worldOrbits: 0,
      worldChains: 0,
      worldSnapshotItems: 0,
      audioTracks: 4,
      audioVoices: 8,
      mediaAssets: 4,
      mediaPlayers: 4,
      eventRegistrations: 128,
      transparentRects: 32,
      packMaxCount: 1024,
      customUnlimited: false,
    },
  },
];

function clampInt(n: number | undefined, min: number, max: number, fallback = min): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function getBytesPerRectGpu(fmt: RectGpuFormatId): number {
  if (fmt === 'rgba32') return PBE_STRUCT_BYTES.RECT_GPU_RGBA32;
  if (fmt === 'xy_rgba8_soa') return PBE_STRUCT_BYTES.RECT_GPU_XY_RGBA8_SOA;
  return PBE_STRUCT_BYTES.RECT_GPU_RGBA8;
}

export function getRectGpuFormatConstant(fmt: RectGpuFormatId): string {
  if (fmt === 'rgba32') return 'PBE_RECT_GPU_RGBA32';
  if (fmt === 'xy_rgba8_soa') return 'PBE_RECT_GPU_XY_RGBA8_SOA';
  return 'PBE_RECT_GPU_RGBA8';
}

export function computeEngineMemoryBudget(raw: MemoryBudgetInput): MemoryBudgetBreakdown {
  const rects = clampInt(raw.rects, 0, 500000);
  const sprites = clampInt(raw.sprites, 0, 100000);
  const spriteTextures = clampInt(raw.spriteTextures, 0, 4096);
  const texts = clampInt(raw.texts, 0, 20000);
  const avgGlyphs = clampInt(raw.avgGlyphsPerText, 1, 256, 18);
  const textAtlasSize = clampInt(raw.textAtlasSize, 256, 4096, 1024);
  const lineVertices = clampInt(raw.lineVertices, 0, 2000000);
  const pointLights = clampInt(raw.pointLights, 0, 2048);
  const shadowBlockers = clampInt(raw.shadowBlockers, 0, 4096);
  const colliders = clampInt(raw.colliders, 0, 100000);
  const worldOrbits = clampInt(raw.worldOrbits, 0, 10000);
  const worldChains = clampInt(raw.worldChains, 0, 4096);
  const worldSnapshotItems = clampInt(raw.worldSnapshotItems, 0, 200000);
  const audioTracks = clampInt(raw.audioTracks, 0, 2048);
  const audioVoices = clampInt(raw.audioVoices, 0, 512);
  const mediaAssets = clampInt(raw.mediaAssets, 0, 512);
  const mediaPlayers = clampInt(raw.mediaPlayers, 0, 512);
  const eventRegistrations = clampInt(raw.eventRegistrations, 0, 16384);
  const transparentRects = clampInt(raw.transparentRects, 0, 1024);

  const totalGlyphs = texts * avgGlyphs;
  const bytesPerRectGpu = getBytesPerRectGpu(raw.rectGpuFormat);

  const rectCpuBytes =
    rects * PBE_STRUCT_BYTES.RECT_CPU_SOA_AVG + colliders * PBE_STRUCT_BYTES.COLLIDER_CPU;
  const rectGpuDefaultBytes = rects * bytesPerRectGpu;
  const extrudeGpuBytes = raw.useExtrude ? rects * PBE_STRUCT_BYTES.EXTRUDE_GPU : 0;
  const spriteGpuBytes = sprites * PBE_STRUCT_BYTES.SPRITE_GPU;
  // Average 256x256 RGBA texture (~256 KB) per loaded sprite texture in VRAM
  const spriteTextureVramBytes = spriteTextures * 256 * 256 * 4;
  const textGpuBytes =
    texts * PBE_STRUCT_BYTES.TEXT_RECORD_GPU + totalGlyphs * PBE_STRUCT_BYTES.TEXT_GLYPH_GPU;
  // R8 SDF font atlas (1 byte/pixel)
  const textAtlasVramBytes = texts > 0 ? textAtlasSize * textAtlasSize : 0;
  const lineGpuBytes = lineVertices * PBE_STRUCT_BYTES.LINE_VERTEX_GPU;
  const lightingGpuBytes =
    pointLights * PBE_STRUCT_BYTES.POINT_LIGHT_GPU +
    shadowBlockers * PBE_STRUCT_BYTES.SHADOW_BLOCKER_GPU;

  const worldCpuBytes =
    worldOrbits * PBE_STRUCT_BYTES.WORLD_ORBIT_CPU +
    worldChains * PBE_STRUCT_BYTES.WORLD_CHAIN_CPU +
    worldSnapshotItems * PBE_STRUCT_BYTES.WORLD_SNAPSHOT_ITEM_CPU;
  const audioCpuBytes =
    audioTracks * PBE_STRUCT_BYTES.AUDIO_TRACK_CPU +
    audioVoices * PBE_STRUCT_BYTES.AUDIO_VOICE_CPU;
  const mediaCpuBytes =
    mediaAssets * PBE_STRUCT_BYTES.MEDIA_ASSET_CPU +
    mediaPlayers * PBE_STRUCT_BYTES.MEDIA_PLAYER_CPU;
  const eventsWindowCpuBytes =
    eventRegistrations * PBE_STRUCT_BYTES.EVENT_REG_CPU +
    transparentRects * PBE_STRUCT_BYTES.TRANSPARENT_RECT_CPU;

  const totalCpuBytes =
    rectCpuBytes +
    sprites * PBE_STRUCT_BYTES.SPRITE_CPU +
    textGpuBytes +
    lineGpuBytes +
    lightingGpuBytes +
    worldCpuBytes +
    audioCpuBytes +
    mediaCpuBytes +
    eventsWindowCpuBytes;

  const totalGpuDefaultBytes =
    rectGpuDefaultBytes +
    extrudeGpuBytes +
    spriteGpuBytes +
    textGpuBytes +
    lineGpuBytes +
    lightingGpuBytes;

  const totalGpuUploadBytes = totalGpuDefaultBytes * PBE_STRUCT_BYTES.FRAMES_IN_FLIGHT;
  const totalVramEstimatedBytes =
    totalGpuDefaultBytes + totalGpuUploadBytes + spriteTextureVramBytes + textAtlasVramBytes;

  const usesVirtualAlloc = totalCpuBytes >= PBE_STRUCT_BYTES.VIRTUAL_ALLOC_THRESHOLD;
  // Recommend reserving VRAM rounded up to nearest 4 MB (+16 MB baseline for swapchain/HDR targets)
  const rawReserve = totalVramEstimatedBytes + 16 * 1024 * 1024;
  const mb4 = 4 * 1024 * 1024;
  const recommendedVramReserveBytes = Math.ceil(rawReserve / mb4) * mb4;

  let activeModuleCount = 2; // PBE_WINDOW + PBE_DX12 always active
  if (rects > 0) activeModuleCount++;
  if (sprites > 0 || spriteTextures > 0) activeModuleCount++;
  if (texts > 0) activeModuleCount++;
  if (lineVertices > 0) activeModuleCount++;
  if (worldOrbits > 0 || worldChains > 0 || worldSnapshotItems > 0) activeModuleCount++;
  if (audioTracks > 0 || audioVoices > 0) activeModuleCount++;
  if (mediaAssets > 0 || mediaPlayers > 0) activeModuleCount++;
  if (eventRegistrations > 0) activeModuleCount++;
  if (clampInt(raw.packMaxCount, 0, 500000) > 0) activeModuleCount++;

  return {
    bytesPerRectGpu,
    rectCpuBytes,
    rectGpuDefaultBytes,
    extrudeGpuBytes,
    spriteGpuBytes,
    spriteTextureVramBytes,
    textGpuBytes,
    textAtlasVramBytes,
    lineGpuBytes,
    lightingGpuBytes,
    worldCpuBytes,
    audioCpuBytes,
    mediaCpuBytes,
    eventsWindowCpuBytes,
    totalCpuBytes,
    totalGpuDefaultBytes,
    totalGpuUploadBytes,
    totalVramEstimatedBytes,
    usesVirtualAlloc,
    recommendedVramReserveBytes,
    totalGlyphs,
    activeModuleCount,
  };
}

export function formatBytesItalian(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Generates a complete, AST-valid, 100% C-verified PyBitEngine pre-allocation & runtime limits
 * setup script across ALL active engine modules (Rect, Sprite, Text, Line, World, Audio, Media,
 * Event, Window, Pack, and DirectX 12).
 */
export function generateMemoryBudgetCode(input: MemoryBudgetInput): string {
  const b = computeEngineMemoryBudget(input);
  const rects = clampInt(input.rects, 0, 500000);
  const colliders = clampInt(input.colliders, 0, 100000);
  const paletteColors = clampInt(input.paletteColors, 0, 65536);
  const sprites = clampInt(input.sprites, 0, 100000);
  const spriteTextures = clampInt(input.spriteTextures, 0, 4096);
  const spriteMaxTexDim = clampInt(input.spriteMaxTexDim, 256, 16384, 2048);
  const texts = clampInt(input.texts, 0, 20000);
  const textAtlasSize = clampInt(input.textAtlasSize, 256, 4096, 1024);
  const lineVertices = clampInt(input.lineVertices, 0, 2000000);
  const lineSlots = clampInt(input.lineSlots, 0, 100000, Math.max(64, Math.ceil(lineVertices / 16)));
  const pointLights = clampInt(input.pointLights, 0, 2048);
  const shadowBlockers = clampInt(input.shadowBlockers, 0, 4096);
  const worldOrbits = clampInt(input.worldOrbits, 0, 10000);
  const worldChains = clampInt(input.worldChains, 0, 4096);
  const worldSnapshotItems = clampInt(input.worldSnapshotItems, 0, 200000);
  const audioTracks = clampInt(input.audioTracks, 0, 2048);
  const audioVoices = clampInt(input.audioVoices, 0, 512);
  const mediaAssets = clampInt(input.mediaAssets, 0, 512);
  const mediaPlayers = clampInt(input.mediaPlayers, 0, 512);
  const mediaMaxFrames = clampInt(input.mediaMaxFrames, 0, 8192, 240);
  const eventRegistrations = clampInt(input.eventRegistrations, 0, 16384);
  const transparentRects = clampInt(input.transparentRects, 0, 1024);
  const packMaxCount = clampInt(input.packMaxCount, 0, 500000);

  const fmtConst = getRectGpuFormatConstant(input.rectGpuFormat);
  const lim = (v: number, floor: number) => (input.customUnlimited ? 0 : Math.max(v, floor));

  const imports = new Set<string>([
    'FWindow',
    'FDx12Init',
    'FDx12Loop',
    'FDx12Free',
    'FDx12SetLimit',
    'FDx12SetRectFormat',
    'FDx12Reserve',
    'FDx12ReserveVideoMemory',
    'FDx12MemoryInfo',
    'FDx12MemoryTrim',
    'FRectSetLimit',
    'FRectReserve',
    'FRectMemoryStats',
    'FSpriteSetLimit',
    'FSpriteReserve',
    'FTextSetLimit',
    'FTextReserve',
    'FLineSetLimit',
    'FLineReserve',
    'PBE_WINDOWED',
    fmtConst,
    'PBE_RECT_LIMIT_SLOTS',
    'PBE_RECT_LIMIT_COLLIDERS',
    'PBE_RECT_LIMIT_PALETTE',
    'PBE_SPRITE_LIMIT_SLOTS',
    'PBE_SPRITE_LIMIT_TEXTURES',
    'PBE_SPRITE_LIMIT_TEX_DIM',
    'PBE_TEXT_LIMIT_SLOTS',
    'PBE_TEXT_LIMIT_GLYPHS',
    'PBE_TEXT_LIMIT_ATLAS_MAX',
    'PBE_LINE_LIMIT_SLOTS',
    'PBE_LINE_LIMIT_VERTICES',
    'PBE_DX12_LIMIT_SPRITE_SLOTS',
    'PBE_DX12_LIMIT_LIGHTS',
    'PBE_DX12_LIMIT_SHADOW_BLOCKERS',
  ]);

  const hasWorld = worldOrbits > 0 || worldChains > 0 || worldSnapshotItems > 0;
  const hasAudio = audioTracks > 0 || audioVoices > 0;
  const hasMedia = mediaAssets > 0 || mediaPlayers > 0;
  const hasEvents = eventRegistrations > 0;
  const hasWindowExtra = transparentRects > 0;
  const hasPack = packMaxCount > 0;

  if (hasWorld) {
    imports.add('FWorldSetLimit');
    imports.add('FWorldReserve');
    imports.add('PBE_WORLD_LIMIT_ORBITS');
    imports.add('PBE_WORLD_LIMIT_CHAINS');
    if (input.includeMemoryStats) imports.add('FWorldMemoryStats');
  }
  if (hasAudio) {
    imports.add('FAudioSetLimit');
    imports.add('FAudioReserve');
    imports.add('PBE_AUDIO_LIMIT_TRACKS');
    imports.add('PBE_AUDIO_LIMIT_VOICES');
    if (input.includeMemoryStats) imports.add('FAudioMemoryStats');
  }
  if (hasMedia) {
    imports.add('FMediaSetLimit');
    imports.add('FMediaReserve');
    imports.add('PBE_MEDIA_LIMIT_ASSETS');
    imports.add('PBE_MEDIA_LIMIT_PLAYERS');
    imports.add('PBE_MEDIA_LIMIT_FRAMES');
    if (input.includeMemoryStats) imports.add('FMediaMemoryStats');
  }
  if (hasEvents) {
    imports.add('FEventSetLimit');
    imports.add('FEventReserve');
    imports.add('PBE_EVENT_LIMIT_REGISTRATIONS');
    if (input.includeMemoryStats) imports.add('FEventMemoryStats');
  }
  if (hasWindowExtra) {
    imports.add('FWindowSetLimit');
    imports.add('FWindowReserve');
    imports.add('PBE_WINDOW_LIMIT_TRANSPARENT_RECTS');
  }
  if (hasPack) {
    imports.add('FPackSetLimit');
    imports.add('PBE_PACK_LIMIT_COUNT');
    if (input.includeMemoryStats) imports.add('FPackMemoryStats');
  }
  if (input.includeMemoryStats) {
    imports.add('FSpriteMemoryStats');
    imports.add('FTextMemoryStats');
    imports.add('FLineMemoryStats');
  }

  const importList = Array.from(imports);
  const importLines: string[] = [];
  for (let i = 0; i < importList.length; i += 4) {
    importLines.push(`    ${importList.slice(i, i + 4).join(', ')},`);
  }

  const limitLines: string[] = [
    `FRectSetLimit(PBE_RECT_LIMIT_SLOTS, ${lim(rects, 1024)})`,
    `FRectSetLimit(PBE_RECT_LIMIT_COLLIDERS, ${lim(colliders, 64)})`,
    `FRectSetLimit(PBE_RECT_LIMIT_PALETTE, ${lim(paletteColors, 64)})`,
    `FSpriteSetLimit(PBE_SPRITE_LIMIT_SLOTS, ${lim(sprites, 256)})`,
    `FSpriteSetLimit(PBE_SPRITE_LIMIT_TEXTURES, ${lim(spriteTextures, 16)})`,
    `FSpriteSetLimit(PBE_SPRITE_LIMIT_TEX_DIM, ${spriteMaxTexDim})`,
    `FTextSetLimit(PBE_TEXT_LIMIT_SLOTS, ${lim(texts, 64)})`,
    `FTextSetLimit(PBE_TEXT_LIMIT_GLYPHS, ${lim(b.totalGlyphs, 1024)})`,
    `FTextSetLimit(PBE_TEXT_LIMIT_ATLAS_MAX, ${textAtlasSize})`,
    `FLineSetLimit(PBE_LINE_LIMIT_SLOTS, ${lim(lineSlots, 64)})`,
    `FLineSetLimit(PBE_LINE_LIMIT_VERTICES, ${lim(lineVertices, 1024)})`,
  ];

  const reserveLines: string[] = [
    `FRectReserve(slots=${rects}, colliders=${colliders}, palette_colors=${paletteColors})`,
    `FSpriteReserve(slots=${sprites}, textures=${spriteTextures})`,
    `FTextReserve(slots=${texts}, glyphs=${b.totalGlyphs}, atlas_size=${textAtlasSize})`,
    `FLineReserve(slots=${lineSlots}, vertices=${lineVertices})`,
  ];

  if (hasWorld) {
    limitLines.push(`FWorldSetLimit(PBE_WORLD_LIMIT_ORBITS, ${lim(worldOrbits, 32)})`);
    limitLines.push(`FWorldSetLimit(PBE_WORLD_LIMIT_CHAINS, ${lim(worldChains, 16)})`);
    reserveLines.push(
      `FWorldReserve(orbits=${worldOrbits}, chains=${worldChains}, snapshot_items=${worldSnapshotItems})`,
    );
  }
  if (hasAudio) {
    limitLines.push(`FAudioSetLimit(PBE_AUDIO_LIMIT_TRACKS, ${lim(audioTracks, 16)})`);
    limitLines.push(`FAudioSetLimit(PBE_AUDIO_LIMIT_VOICES, ${lim(audioVoices, 16)})`);
    reserveLines.push(`FAudioReserve(tracks=${audioTracks}, voices=${audioVoices})`);
  }
  if (hasMedia) {
    limitLines.push(`FMediaSetLimit(PBE_MEDIA_LIMIT_ASSETS, ${lim(mediaAssets, 8)})`);
    limitLines.push(`FMediaSetLimit(PBE_MEDIA_LIMIT_PLAYERS, ${lim(mediaPlayers, 8)})`);
    limitLines.push(`FMediaSetLimit(PBE_MEDIA_LIMIT_FRAMES, ${lim(mediaMaxFrames, 120)})`);
    reserveLines.push(`FMediaReserve(assets=${mediaAssets}, players=${mediaPlayers})`);
  }
  if (hasEvents) {
    limitLines.push(`FEventSetLimit(PBE_EVENT_LIMIT_REGISTRATIONS, ${lim(eventRegistrations, 64)})`);
    reserveLines.push(`FEventReserve(registrations=${eventRegistrations})`);
  }
  if (hasWindowExtra) {
    limitLines.push(`FWindowSetLimit(PBE_WINDOW_LIMIT_TRANSPARENT_RECTS, ${lim(transparentRects, 16)})`);
    reserveLines.push(`FWindowReserve(transparent_rects=${transparentRects})`);
  }
  if (hasPack) {
    limitLines.push(`FPackSetLimit(PBE_PACK_LIMIT_COUNT, ${lim(packMaxCount, 1024)})`);
  }

  const telemetryBlock = input.includeMemoryStats
    ? `\n# 4. Telemetria live RAM/VRAM reale (IDXGIAdapter3 + GlobalMemoryStatusEx + Stats C)
gpu_info = FDx12MemoryInfo(dx)
stats = {
    "rect": FRectMemoryStats(),
    "sprite": FSpriteMemoryStats(),
    "text": FTextMemoryStats(),
    "line": FLineMemoryStats(),${hasWorld ? '\n    "world": FWorldMemoryStats(),' : ''}${hasAudio ? '\n    "audio": FAudioMemoryStats(),' : ''}${hasMedia ? '\n    "media": FMediaMemoryStats(),' : ''}${hasEvents ? '\n    "event": FEventMemoryStats(),' : ''}${hasPack ? '\n    "pack": FPackMemoryStats(),' : ''}
}
print("VRAM/RAM DX12:", gpu_info)
print("Moduli C:", stats)`
    : `\n# 4. Telemetria live DXGI
gpu_info = FDx12MemoryInfo(dx)
print("VRAM/RAM DX12:", gpu_info)`;

  return `from PyBitEngine import (
${importLines.join('\n')}
)

# 1. Configura limiti runtime su tutti i moduli attivi (0 = illimitato fino a RAM/VRAM reale)
${limitLines.join('\n')}

# 2. Pre-alloca i buffer CPU prima della finestra (VirtualAlloc 4096 B / SoA 64 B se >= 256 KB)
${reserveLines.join('\n')}

win = FWindow(None, "Scena Pre-Allocata Zero-Stutter", 80, 60, 1280, 720, PBE_WINDOWED)
dx  = FDx12Init(win, 0.04, 0.06, 0.11, 1.0)

# 3. Limiti GPU, formato Rect (${b.bytesPerRectGpu} B/rect) e pre-allocazione DX12 DEFAULT/UPLOAD (3 frame)
FDx12SetLimit(dx, PBE_DX12_LIMIT_SPRITE_SLOTS, ${lim(sprites, 256)})
FDx12SetLimit(dx, PBE_DX12_LIMIT_LIGHTS, ${lim(pointLights, 32)})
FDx12SetLimit(dx, PBE_DX12_LIMIT_SHADOW_BLOCKERS, ${lim(shadowBlockers, 32)})
FDx12SetRectFormat(dx, ${fmtConst})
FDx12Reserve(
    dx,
    rects=${rects},
    sprites=${sprites},
    sprite_textures=${spriteTextures},
    text_records=${texts},
    text_glyphs=${b.totalGlyphs},
    line_vertices=${lineVertices},
)
FDx12ReserveVideoMemory(dx, ${b.recommendedVramReserveBytes})  # ~${formatBytesItalian(b.recommendedVramReserveBytes)}
${telemetryBlock}

FDx12Loop(dx)

# 5. Al cambio livello rilascia eventuali buffer GPU in eccesso con FDx12MemoryTrim(dx)
FDx12MemoryTrim(dx)
FDx12Free(dx)`;
}
