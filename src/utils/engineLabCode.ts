export type LabMode = 'extrude' | 'lighting' | 'camera';

export interface ExtrudeLabParams {
  height: number;
  leanX: number;
  shadeFront: number;
  shadeSide: number;
  bevel: number;
  radius: number;
  rotation: number;
}

export interface LightingLabParams {
  lightKind: 'point' | 'spot';
  lightX: number;
  lightY: number;
  radius: number;
  falloff: number;
  intensity: number;
  ambient: number;
  shadowsEnabled: boolean;
  softness: number;
  spotAngleDeg: number;
  spotInnerDeg: number;
  spotOuterDeg: number;
  emissiveUnlit: boolean;
}

export interface CameraLabParams {
  camX: number;
  camY: number;
  zoom: number;
  rotation: number;
  ySortEnabled: boolean;
  hudPinned: boolean;
}

export const DEFAULT_EXTRUDE_PARAMS: ExtrudeLabParams = {
  height: 36,
  leanX: 16,
  shadeFront: 0.62,
  shadeSide: 0.44,
  bevel: 0.45,
  radius: 12,
  rotation: 0,
};

export const DEFAULT_LIGHTING_PARAMS: LightingLabParams = {
  lightKind: 'point',
  lightX: 195,
  lightY: 145,
  radius: 260,
  falloff: 1.8,
  intensity: 1.85,
  ambient: 0.16,
  shadowsEnabled: true,
  softness: 8,
  spotAngleDeg: 28,
  spotInnerDeg: 18,
  spotOuterDeg: 38,
  emissiveUnlit: true,
};

export const DEFAULT_CAMERA_PARAMS: CameraLabParams = {
  camX: 0,
  camY: 0,
  zoom: 1.0,
  rotation: 0,
  ySortEnabled: true,
  hudPinned: true,
};

function fmt(n: number, digits = 2): string {
  const rounded = Number(n.toFixed(digits));
  return Number.isInteger(rounded) ? `${rounded}.0` : `${rounded}`;
}

/**
 * Generates an AST-valid, runnable PyBitEngine script synced 1:1 with the Extrude 2.5D Lab sliders.
 */
export function generateExtrudeLabCode(p: ExtrudeLabParams): string {
  const height = Math.max(0, Math.min(90, p.height));
  // Enforce pbe_rect.c pixel-space rule (never fractional 0 < |lean_x| < 1)
  const rawLean = Math.round(p.leanX);
  const leanX = Math.max(-48, Math.min(48, rawLean));
  const shadeFront = Math.max(0.15, Math.min(1.0, p.shadeFront));
  const shadeSide = Math.max(0.1, Math.min(1.0, p.shadeSide));
  const bevel = Math.max(0.0, Math.min(1.0, p.bevel));
  const radius = Math.max(0, Math.min(36, Math.round(p.radius)));
  const rotation = Math.max(-45, Math.min(45, Math.round(p.rotation)));

  const rectCreate =
    radius > 0
      ? `FRectRounded(10, 520.0, 270.0, 240.0, 150.0, ${fmt(radius, 1)}, 0.16, 0.72, 0.96, 1.0)`
      : `FRect(10, 520.0, 270.0, 240.0, 150.0, 0.16, 0.72, 0.96, 1.0)`;

  const importRect = radius > 0 ? 'FRectRounded, FRectExtrude, FRectRotation' : 'FRect, FRectExtrude, FRectRotation';

  return `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    ${importRect},
    PBE_WINDOWED,
)

win = FWindow(None, "Lab Estrusione 2.5D", 100, 80, 1280, 720, PBE_WINDOWED)
dx  = FDx12Init(win, 0.04, 0.06, 0.11, 1.0)

# Rettangolo principale (${radius > 0 ? `angoli arrotondati ${radius}px` : 'angoli vivi'})
${rectCreate}

# Estrusione 2.5D nativa DirectX 12 (lean_x è sempre in pixel!)
FRectExtrude(
    10,
    height=${fmt(height, 1)},
    lean_x=${fmt(leanX, 1)},
    shade_front=${fmt(shadeFront, 2)},
    shade_side=${fmt(shadeSide, 2)},
    bevel=${fmt(bevel, 2)},
)
FRectRotation(10, ${fmt(rotation, 1)})

FDx12Loop(dx)
FDx12Free(dx)`;
}

/**
 * Generates an AST-valid, runnable PyBitEngine script synced 1:1 with the Lighting & Shadows Lab.
 */
export function generateLightingLabCode(p: LightingLabParams): string {
  const worldX = Math.round((p.lightX / 520) * 1280);
  const worldY = Math.round((p.lightY / 300) * 720);
  const radius = Math.max(80, Math.min(600, Math.round(p.radius * 2.1)));
  const falloff = Math.max(0.5, Math.min(4.0, p.falloff));
  const intensity = Math.max(0.2, Math.min(3.5, p.intensity));
  const ambient = Math.max(0.02, Math.min(0.65, p.ambient));
  const softness = Math.max(0, Math.min(24, p.softness));
  const innerDeg = Math.min(p.spotInnerDeg, p.spotOuterDeg - 2);
  const outerDeg = Math.max(innerDeg + 2, p.spotOuterDeg);

  const lightImport = p.lightKind === 'spot' ? 'FDx12SpotLight' : 'FDx12PointLight';
  const lightCall =
    p.lightKind === 'spot'
      ? `FDx12SpotLight(
    dx, 1, ${fmt(worldX, 1)}, ${fmt(worldY, 1)},
    radius=${fmt(radius, 1)}, falloff=${fmt(falloff, 2)},
    r=1.0, g=0.76, b=0.38, intensity=${fmt(intensity, 2)},
    angle_deg=${fmt(p.spotAngleDeg, 1)}, inner_deg=${fmt(innerDeg, 1)}, outer_deg=${fmt(outerDeg, 1)},
)`
      : `FDx12PointLight(
    dx, 1, ${fmt(worldX, 1)}, ${fmt(worldY, 1)},
    radius=${fmt(radius, 1)}, falloff=${fmt(falloff, 2)},
    r=1.0, g=0.76, b=0.38, intensity=${fmt(intensity, 2)},
)`;

  const matConst = p.emissiveUnlit ? 'PBE_MATERIAL_UNLIT' : 'PBE_MATERIAL_LIT';

  return `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectMaterial, FRectExtrude,
    FDx12SetLighting, ${lightImport}, FDx12SetShadows, FDx12ShadowBlockerAttach,
    FDx12SetToneMapping,
    PBE_WINDOWED, PBE_WORLD_RECT, ${matConst}, PBE_TONEMAP_ACES,
)

win = FWindow(None, "Lab Luci HDR & Ombre", 100, 80, 1280, 720, PBE_WINDOWED)
dx  = FDx12Init(win, 0.03, 0.04, 0.08, 1.0)

# Pavimento + Pilastro 2.5D che proietta ombra + Gemma/HUD emissiva
FRect(1, 0.0, 0.0, 1280.0, 720.0, 0.18, 0.22, 0.30, 1.0)
FRect(10, 620.0, 290.0, 130.0, 110.0, 0.26, 0.35, 0.50, 1.0)
FRectExtrude(10, height=34.0, lean_x=10.0)
FRect(20, 950.0, 140.0, 72.0, 72.0, 0.22, 0.92, 0.80, 1.0)
FRectMaterial(20, ${matConst})

# Pipeline luci HDR + ACES + ombre 2D PCF
FDx12SetLighting(dx, True, r=0.14, g=0.20, b=0.34, ambient=${fmt(ambient, 2)})
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, exposure=1.05)
${lightCall}
FDx12SetShadows(dx, ${p.shadowsEnabled ? 'True' : 'False'}, softness=${fmt(softness, 1)})
FDx12ShadowBlockerAttach(dx, 1, PBE_WORLD_RECT, 10)

FDx12Loop(dx)
FDx12Free(dx)`;
}

/**
 * Generates an AST-valid, runnable PyBitEngine script synced 1:1 with the Camera, Space & Y-Sort Lab.
 */
export function generateCameraLabCode(p: CameraLabParams): string {
  const camX = Math.round(p.camX);
  const camY = Math.round(p.camY);
  const zoom = Math.max(0.5, Math.min(2.0, p.zoom));
  const rotation = Math.max(-30, Math.min(30, Math.round(p.rotation)));
  const hudSpace = p.hudPinned ? 'PBE_SPACE_HUD' : 'PBE_SPACE_WORLD';

  return `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectZ, FRectSpace, FRectExtrude,
    FText, FTextSpace, FTextMaterial,
    FDx12CameraSet, FDx12SetYSort,
    PBE_WINDOWED, ${hudSpace}, PBE_MATERIAL_UNLIT,
)

win = FWindow(None, "Lab Camera, WORLD vs HUD & Y-Sort", 100, 80, 1280, 720, PBE_WINDOWED)
dx  = FDx12Init(win, 0.04, 0.06, 0.11, 1.0)

# Pavimento sotto al gameplay (Z=-20 così lo Y-Sort non lo copre mai)
FRect(1, 0.0, 0.0, 1280.0, 720.0, 0.11, 0.15, 0.23, 1.0)
FRectZ(1, -20)

# Due colonne 2.5D nel mondo: chi ha Y più bassa (più in basso) passa davanti se Y-Sort è attivo
FRect(10, 480.0, 260.0, 110.0, 90.0, 0.20, 0.68, 0.96, 1.0)
FRectExtrude(10, height=34.0, lean_x=8.0)
FRect(11, 535.0, 325.0, 110.0, 90.0, 0.96, 0.56, 0.22, 1.0)
FRectExtrude(11, height=34.0, lean_x=8.0)

# Barra HUD: con PBE_SPACE_HUD resta inchiodata allo schermo anche se muovi/ruoti la camera!
FRect(90, 24.0, 20.0, 250.0, 52.0, 0.07, 0.12, 0.22, 0.92)
FRectSpace(90, ${hudSpace})
FRectZ(90, 900)
FText(91, 40.0, 32.0, "HP 100 · SCORE 420", "Segoe UI", 22, 0.96, 0.98, 1.0)
FTextSpace(91, ${hudSpace})
FTextMaterial(91, PBE_MATERIAL_UNLIT)

FDx12SetYSort(dx, ${p.ySortEnabled ? 'True' : 'False'})
FDx12CameraSet(dx, x=${fmt(camX, 1)}, y=${fmt(camY, 1)}, zoom=${fmt(zoom, 2)}, rotation=${fmt(rotation, 1)})

FDx12Loop(dx)
FDx12Free(dx)`;
}

export interface ErrorDoctorCase {
  id: string;
  category: 'codice-errore' | 'grafica' | 'fisica-eventi' | 'memoria';
  symptom: string;
  codeOrHint: string;
  cSourceRef: string;
  cause: string;
  fixSummary: string;
  fixCode: string;
  relatedApis: string[];
}

/**
 * 100% Free Error Doctor (no Google login needed) — instant C-verified diagnosis for beginners.
 */
export const ERROR_DOCTOR_CASES: ErrorDoctorCase[] = [
  {
    id: 'hud-moves-or-dark',
    category: 'grafica',
    symptom: 'L’HUD / punteggio scompare al buio oppure si sposta quando muovo la Camera',
    codeOrHint: 'PBE_SPACE_WORLD + PBE_MATERIAL_LIT (default)',
    cSourceRef: 'pbe_dx12.c · scene_draw_hud',
    cause:
      'Ogni FRect e FText nasce nello spazio del mondo (PBE_SPACE_WORLD) e con materiale illuminato (PBE_MATERIAL_LIT). Appena attivi FDx12SetLighting o muovi FDx12CameraSet, anche l’HUD segue il mondo e viene oscurato dalle ombre.',
    fixSummary:
      'Imposta sia lo spazio PBE_SPACE_HUD sia il materiale PBE_MATERIAL_UNLIT (e uno Z alto come 900) su barre e testi dell’interfaccia.',
    fixCode: `from PyBitEngine import FText, FTextSpace, FTextMaterial, FTextZ, PBE_SPACE_HUD, PBE_MATERIAL_UNLIT

FText(50, 24.0, 20.0, "HP: 100", "Segoe UI", 24, 1.0, 1.0, 1.0)
FTextSpace(50, PBE_SPACE_HUD)
FTextMaterial(50, PBE_MATERIAL_UNLIT)
FTextZ(50, 950)`,
    relatedApis: ['FTextSpace', 'FTextMaterial', 'FRectSpace', 'FRectMaterial'],
  },
  {
    id: 'err-not-init',
    category: 'codice-errore',
    symptom: 'Ricevo -1 (PBE_ERR_NOT_INITIALIZED) o la finestra si chiude subito',
    codeOrHint: 'PBE_ERR_NOT_INITIALIZED (-1)',
    cSourceRef: 'pbe_dx12.c / pbe_rect.c',
    cause:
      'Hai chiamato una funzione di scena o disegno prima di creare la finestra (FWindow) e inizializzare il renderer DirectX 12 (FDx12Init), oppure dopo aver chiamato FDx12Free(dx).',
    fixSummary:
      'Rispetta sempre l’ordine obbligatorio: 1) FWindow(...) -> 2) FDx12Init(win, ...) -> 3) crea oggetti/eventi -> 4) FDx12Loop(dx) -> 5) FDx12Free(dx).',
    fixCode: `from PyBitEngine import FWindow, FDx12Init, FRect, FDx12Loop, FDx12Free, PBE_WINDOWED

win = FWindow(None, "Ordine Corretto", 100, 80, 1280, 720, PBE_WINDOWED)
dx  = FDx12Init(win, 0.05, 0.08, 0.14, 1.0)
FRect(1, 200.0, 200.0, 120.0, 80.0, 0.2, 0.8, 1.0, 1.0)
FDx12Loop(dx)
FDx12Free(dx)`,
    relatedApis: ['FWindow', 'FDx12Init', 'FDx12Loop', 'FDx12Free'],
  },
  {
    id: 'err-duplicate-id',
    category: 'codice-errore',
    symptom: 'Ricevo -2 (PBE_ERR_DUPLICATE_ID) quando creo uno Sprite, una GIF o un Rect',
    codeOrHint: 'PBE_ERR_DUPLICATE_ID (-2)',
    cSourceRef: 'pbe_rect.c / pbe_media.c',
    cause:
      'Esiste già un oggetto attivo con lo stesso ID numerico intero. Attenzione: le GIF di PBE_MEDIA condividono la stessa tabella ID di PBE_SPRITE!',
    fixSummary:
      'Riserva fasce numeriche separate (es. 1–99 pavimento/muri, 100–499 entità, 500–899 proiettili, 900–999 HUD) oppure elimina prima il vecchio oggetto con FRectRemove / FSpriteRemove.',
    fixCode: `from PyBitEngine import FRect, FRectMove, FRectExists

PLAYER_ID = 100
if not FRectExists(PLAYER_ID):
    FRect(PLAYER_ID, 200.0, 200.0, 48.0, 48.0, 0.2, 0.85, 0.95, 1.0)
else:
    FRectMove(PLAYER_ID, 200.0, 200.0)`,
    relatedApis: ['FRectExists', 'FRectRemove', 'FSpriteRemove'],
  },
  {
    id: 'orbit-too-fast',
    category: 'fisica-eventi',
    symptom: 'FWorldOrbit fa girare i satelliti a velocità folle (10+ giri al secondo)',
    codeOrHint: 'Radianti/sec vs Gradi/sec',
    cSourceRef: 'pbe_world.c · world_orbit_step',
    cause:
      'In pbe_world.c il parametro speed è in radianti al secondo (un giro intero = 2π ≈ 6.283 rad/s), NON in gradi al secondo! Scrivere 90 significa 14.3 giri al secondo.',
    fixSummary:
      'Converti sempre i gradi con math.radians(gradi) oppure usa valori piccoli tra 0.5 e 4.0 rad/s.',
    fixCode: `import math
from PyBitEngine import FWorldOrbit, PBE_WORLD_RECT

# 90 gradi al secondo = 1.5708 radianti/sec (1 giro ogni 4 secondi)
FWorldOrbit(PBE_WORLD_RECT, 20, PBE_WORLD_RECT, 10, 96.0, math.radians(90.0))`,
    relatedApis: ['FWorldOrbit', 'FWorldOrbitStop'],
  },
  {
    id: 'collider-overwritten',
    category: 'fisica-eventi',
    symptom: 'Ho aggiunto una seconda collisione sullo stesso Player e la prima ha smesso di funzionare',
    codeOrHint: 'Single collider slot per source ID',
    cSourceRef: 'pbe_rect.c · rect_collider_register',
    cause:
      'FRectCollider / FRectWindowCollider salva uno slot di controllo per sorgente: se registri due volte lo stesso ID come primo argomento, la seconda chiamata sovrascrive la prima!',
    fixSummary:
      'Usa ID bersaglio distinti come sorgente (es. FRectCollider(WALL_ID, PLAYER_ID, on_wall)) oppure raggruppa gli ostacoli in un unico FRectColliderBatch.',
    fixCode: `from PyBitEngine import FRectCollider, FRectWindowCollider

# Corretto: il bordo usa PLAYER_ID, mentre i nemici usano ENEMY_ID come primo argomento
FRectWindowCollider(PLAYER_ID, win, on_bordi)
FRectCollider(ENEMY_ID, PLAYER_ID, on_nemico)`,
    relatedApis: ['FRectCollider', 'FRectWindowCollider', 'FRectColliderBatch'],
  },
  {
    id: 'event-wrong-thread',
    category: 'fisica-eventi',
    symptom: 'FNewKeyEvent / FNewMouseEvent restituisce -6 (PBE_EV_WRONG_THREAD)',
    codeOrHint: 'PBE_EV_WRONG_THREAD (-6)',
    cSourceRef: 'pbe_event.c · event_check_thread',
    cause:
      'Hai provato a registrare un evento da un thread secondario Python (threading.Thread). Win32 permette la gestione della coda messaggi solo dal thread che ha creato la finestra.',
    fixSummary:
      'Registra tutti gli eventi nel thread principale (prima di FDx12Loop o dentro una callback chiamata dal loop DirectX 12).',
    fixCode: `from PyBitEngine import FNewKeyEvent, FWindowClose, EVENT_PRESS, KEY_ESCAPE

# Registra sempre nel thread principale che ha creato 'win'
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))`,
    relatedApis: ['FNewKeyEvent', 'FNewMouseEvent', 'FEventSetLimit'],
  },
  {
    id: 'colors-blown-out',
    category: 'grafica',
    symptom: 'Tutti i rettangoli diventano bianco accecante o i colori RGB 0–255 non corrispondono',
    codeOrHint: 'Canali RGBA float [0.0 .. 1.0]',
    cSourceRef: 'pbe_rect.c / pbe_dx12.c',
    cause:
      'In DirectX 12 i canali R, G, B, A sono numeri decimali tra 0.0 e 1.0 (valori > 1.0 diventano HDR super-luminosi e saturano a bianco). Passare 255 equivale a 255× la luminosità massima!',
    fixSummary:
      'Dividi ogni canale RGB 0–255 per 255.0 (oppure scrivi una micro-funzione rgb(r, g, b) che divide per 255.0).',
    fixCode: `from PyBitEngine import FRect

def rgb(r: int, g: int, b: int, a: float = 1.0):
    return (r / 255.0, g / 255.0, b / 255.0, a)

r, g, b, a = rgb(56, 189, 248)
FRect(1, 100.0, 100.0, 120.0, 80.0, r, g, b, a)`,
    relatedApis: ['FRect', 'FRectColor', 'FDx12SetToneMapping'],
  },
  {
    id: 'memory-stutter-limits',
    category: 'memoria',
    symptom: 'Micro-scatti quando spawno migliaia di entità o errore PBE_ERR_OUT_OF_MEMORY (-4)',
    codeOrHint: 'Riallocazioni runtime / Limiti di sicurezza',
    cSourceRef: 'pbe_rect.c / pbe_dx12.c · Reserve & SetLimit',
    cause:
      'Crescere dinamicamente da 0 a 50.000 entità durante il gameplay costringe CPU e GPU a riallocare i buffer. Inoltre, ogni modulo ha un tetto di sicurezza di default modificabile.',
    fixSummary:
      'Pre-alloca prima di FDx12Loop con FRectReserve + FDx12Reserve (usa VirtualAlloc allineato a 64 B), alza i limiti solo se necessario con F*SetLimit(kind, 0) e controlla la VRAM con FDx12MemoryInfo(dx).',
    fixCode: `from PyBitEngine import (
    FRectSetLimit, FRectReserve, FDx12Reserve, FDx12MemoryInfo,
    PBE_RECT_LIMIT_SLOTS,
)

# Pre-alloca 50.000 rettangoli prima del loop per zero scatti in gameplay
FRectSetLimit(PBE_RECT_LIMIT_SLOTS, 60000)
FRectReserve(slots=50000, colliders=1024)
FDx12Reserve(dx, rects=50000)
info = FDx12MemoryInfo(dx)`,
    relatedApis: ['FRectReserve', 'FDx12Reserve', 'FRectSetLimit', 'FDx12MemoryInfo'],
  },
];
