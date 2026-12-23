#!/usr/bin/env python3
"""
Generate the 5 new PyBitEngine v2 official examples, validate Python AST & imports
against _api_exports_a4c525ae.py, emit src/data/officialExamplesPart3.ts, append to
src/data/officialExamplesCode.ts, and add matching visual snapshots to
src/data/capturedOfficialScenes.json.
"""
import ast
import json
import math
import pathlib

ROOT = pathlib.Path("/app/applet")

# Load authoritative exports from _api_exports_a4c525ae.py
exports_src = (ROOT / "public/assets/aistudio/_api_exports_a4c525ae.py").read_text(encoding="utf-8")
exports_ns = {}
exec(compile(exports_src, "_api_exports.py", "exec"), exports_ns)
VALID_EXPORTS = set(exports_ns["EXPORTS"])

# Load catalog function names
catalog = json.loads((ROOT / "src/data/pbeCatalog.json").read_text(encoding="utf-8"))
CATALOG_FNS = {fn["name"] for fn in catalog["functions"]}

# ---------------------------------------------------------------------------
# 5 Complete, Runnable, Real-API Showcase Scripts for PyBitEngine v2
# ---------------------------------------------------------------------------

CODE_PARTICLES = '''"""Demo Particelle Native GPU (PBE_PARTICLE), Blend Additivo & TimeScale — Windows/DX12.

Tasti:
  Click sinistro -> Esplosione Burst nel punto cliccato
  SPAZIO         -> Attiva/Disattiva Slow-Motion (FDx12SetTimeScale 0.25x vs 1.0x)
  C              -> Alterna spazio colore Linear HDR / sRGB
  ESC            -> Chiudi finestra
"""
from PyBitEngine import (
    FWindow, FWindowClose, FDx12Init, FDx12Loop, FDx12Free,
    FDx12SetToneMapping, FDx12SetBloom, FDx12SetVignette,
    FDx12SetTimeScale, FDx12GetTimeScale, FDx12SetColorSpace,
    FDx12SetLighting, FDx12PointLight,
    FRect, FRectRounded, FRectSpace, FRectZ, FRectMaterial,
    FText, FTextContent, FTextSpace, FTextZ, FTextMaterial,
    FParticleEmitterCreate, FParticleEmitterConfig, FParticleEmitterColor,
    FParticleEmitterSize, FParticleEmitterGravity, FParticleEmitterBlend,
    FParticleEmitterMaterial, FParticleEmitterStart, FParticleEmitterBurst,
    FParticleEmitterMove, FParticleEmitterZ, FParticleCount,
    FNewKeyEvent, FNewMouseEvent,
    PBE_WINDOWED, PBE_TONEMAP_ACES, PBE_BLEND_ADDITIVE, PBE_MATERIAL_UNLIT,
    PBE_SPACE_HUD, PBE_COLORSPACE_LINEAR, PBE_COLORSPACE_SRGB,
    EVENT_PRESS, KEY_SPACE, KEY_C, KEY_ESCAPE, MOUSE_PRESS, MOUSE_LEFT,
)

WIN_W, WIN_H = 1120, 660
win = FWindow(None, "PyBitEngine v2 — Particelle Native & TimeScale", 80, 60, WIN_W, WIN_H, PBE_WINDOWED)
dx = FDx12Init(win, 0.03, 0.04, 0.09, 1.0)

# 1. Pipeline HDR + Bloom selettivo + spazio colore lineare
FDx12SetColorSpace(dx, PBE_COLORSPACE_LINEAR)
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.08)
FDx12SetBloom(dx, 1, threshold=0.70, intensity=1.18, radius=1.55, soft_knee=0.45)
FDx12SetVignette(dx, 1, intensity=0.38, radius=0.64, softness=0.58)
FDx12SetLighting(dx, True, 0.14, 0.16, 0.24, ambient=0.28)
FDx12PointLight(dx, 1, 560.0, 470.0, radius=420.0, falloff=1.6, r=1.0, g=0.62, b=0.22, intensity=1.9)

# 2. Pedana braciere e pavimento
FRect(1, 0.0, 520.0, float(WIN_W), 140.0, 0.09, 0.11, 0.17, 1.0)
FRectZ(1, -20)
FRectRounded(2, 470.0, 496.0, 180.0, 34.0, 10.0, 0.22, 0.17, 0.16, 1.0)
FRectZ(2, 5)

# 3. Emettitore continuo 1: Fiamma calda additiva
FParticleEmitterCreate(1, 560.0, 496.0, max_particles=1400)
FParticleEmitterConfig(
    1,
    cone_angle_deg=-90.0,
    cone_spread_deg=34.0,
    speed_min=110.0,
    speed_max=260.0,
    life_min=0.45,
    life_max=1.20,
    rate=260.0,
)
FParticleEmitterColor(1, (1.0, 0.82, 0.28, 1.0), (0.96, 0.14, 0.04, 0.0))
FParticleEmitterSize(1, 18.0, 2.5)
FParticleEmitterGravity(1, 0.0, -42.0)
FParticleEmitterBlend(1, PBE_BLEND_ADDITIVE)
FParticleEmitterMaterial(1, PBE_MATERIAL_UNLIT)
FParticleEmitterZ(1, 30)
FParticleEmitterStart(1)

# 4. Emettitore Burst 2: Scintille elettriche su click (rate=0.0)
FParticleEmitterCreate(2, 560.0, 300.0, max_particles=1200)
FParticleEmitterConfig(2, cone_angle_deg=0.0, cone_spread_deg=360.0, speed_min=140.0, speed_max=420.0, life_min=0.35, life_max=0.95, rate=0.0)
FParticleEmitterColor(2, (0.35, 0.94, 1.0, 1.0), (0.28, 0.35, 1.0, 0.0))
FParticleEmitterSize(2, 11.0, 1.5)
FParticleEmitterGravity(2, 0.0, 310.0)
FParticleEmitterBlend(2, PBE_BLEND_ADDITIVE)
FParticleEmitterMaterial(2, PBE_MATERIAL_UNLIT)
FParticleEmitterZ(2, 35)

# 5. Barra HUD fissa (UNLIT)
FRectRounded(900, 18.0, 16.0, 680.0, 44.0, 10.0, 0.05, 0.08, 0.14, 0.90)
FRectSpace(900, PBE_SPACE_HUD); FRectMaterial(900, PBE_MATERIAL_UNLIT); FRectZ(900, 900)
FText(901, 34.0, 26.0, "TimeScale: 1.00x | ColorSpace: LINEAR | Click: Burst | SPAZIO: Slow-Mo", "Segoe UI", 18.0, 0.95, 0.98, 1.0)
FTextSpace(901, PBE_SPACE_HUD); FTextMaterial(901, PBE_MATERIAL_UNLIT); FTextZ(901, 920)

state = {"slow": False, "linear": True}

def refresh_hud():
    ts = FDx12GetTimeScale(dx)
    cs = "LINEAR" if state["linear"] else "SRGB"
    FTextContent(901, f"TimeScale: {ts:.2f}x | ColorSpace: {cs} | Particelle vive: {FParticleCount()}")

def trigger_burst(mx, my):
    FParticleEmitterMove(2, float(mx), float(my))
    FParticleEmitterBurst(2, 150)
    refresh_hud()

def toggle_slowmo():
    state["slow"] = not state["slow"]
    FDx12SetTimeScale(dx, 0.25 if state["slow"] else 1.0)
    refresh_hud()

def toggle_colorspace():
    state["linear"] = not state["linear"]
    FDx12SetColorSpace(dx, PBE_COLORSPACE_LINEAR if state["linear"] else PBE_COLORSPACE_SRGB)
    refresh_hud()

FNewMouseEvent(MOUSE_PRESS, win, MOUSE_LEFT, trigger_burst)
FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, toggle_slowmo)
FNewKeyEvent(EVENT_PRESS, KEY_C, win, toggle_colorspace)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)
'''

CODE_TILEMAP = '''"""Demo Tilemap Nativa con Frustum Culling, Wrap Infinito & Hot-Reload — Windows/DX12.

Tasti:
  A / D -> Muovi il personaggio con Camera Follow + Bounds e scorrimento Wrap
  F5    -> Ricarica l'atlas dal disco a caldo (FSpriteReloadId)
  G     -> Stampa il tile sotto il giocatore via FTilemapGetTile (O(1))
  ESC   -> Chiudi finestra
"""
from PyBitEngine import (
    FWindow, FWindowClose, FDx12Init, FDx12Loop, FDx12Free,
    FDx12CameraFollow, FDx12CameraBounds,
    FSpriteLoad, FSpriteTex, FSpriteFlags, FSpriteUv, FSpriteZ,
    FSpritePreloadAsync, FSpritePreloadPending, FSpriteReloadId,
    FTilemapCreate, FTilemapSetRegion, FTilemapSetTile, FTilemapGetTile,
    FTilemapZ, FTilemapBlend,
    FRectRounded, FRectMoving, FRectStop, FRectZ, FRectSpace, FRectGetState,
    FText, FTextContent, FTextSpace, FTextZ,
    FNewKeyEvent, FNewWindowEvent,
    PBE_WINDOWED, PBE_WORLD_RECT, PBE_SPACE_HUD, PBE_SPRITE_WRAP, PBE_BLEND_ALPHA,
    RECT_MOVE_X, EVENT_PRESS, EVENT_RELEASE, WINDOW_INACTIVE,
    KEY_A, KEY_D, KEY_F5, KEY_G, KEY_ESCAPE,
)

WIN_W, WIN_H = 1120, 660
TILE_SZ = 56.0
MAP_COLS, MAP_ROWS = 48, 12

win = FWindow(None, "PyBitEngine v2 — Tilemap, Wrap & Hot-Reload", 80, 60, WIN_W, WIN_H, PBE_WINDOWED)
dx = FDx12Init(win, 0.05, 0.08, 0.16, 1.0)

# 1. Preload asincrono non bloccante per le texture del livello
FSpritePreloadAsync(["assets/tileset_4x4.png", "assets/sky_pattern.png"])

# 2. Sfondo cielo ripetuto 6x2 tramite PBE_SPRITE_WRAP (nessuna cucitura)
sky_tex = FSpriteLoad("assets/sky_pattern.png")
FSpriteTex(1, 0.0, 0.0, sky_tex, MAP_COLS * TILE_SZ, float(WIN_H))
FSpriteFlags(1, PBE_SPRITE_WRAP, PBE_SPRITE_WRAP)
FSpriteUv(1, 0.0, 0.0, 6.0, 2.0)
FSpriteZ(1, -100)

# 3. Tilemap nativa 48x12 da atlas 4x4 (frustum culling automatico in GPU)
atlas_tex = FSpriteLoad("assets/tileset_4x4.png")
FTilemapCreate(10, atlas_tex, 0.0, 0.0, TILE_SZ, TILE_SZ, MAP_COLS, MAP_ROWS, atlas_cols=4, atlas_rows=4)
FTilemapBlend(10, PBE_BLEND_ALPHA)
FTilemapZ(10, 0)

# Terreno su 2 righe (tile 0 = erba, tile 1 = pietra) + piattaforme sospese
FTilemapSetRegion(10, 0, 10, MAP_COLS, 1, [0] * MAP_COLS)
FTilemapSetRegion(10, 0, 11, MAP_COLS, 1, [1] * MAP_COLS)
for plat_col in (5, 13, 22, 31, 40):
    FTilemapSetRegion(10, plat_col, 7, 4, 1, [2, 2, 2, 2])
    FTilemapSetTile(10, plat_col + 1, 6, 3)  # Cassa / Gemma sopra la piattaforma

# 4. Giocatore agganciato a CameraFollow + CameraBounds
PLAYER_ID = 50
FRectRounded(PLAYER_ID, 220.0, 504.0, 42.0, 56.0, 8.0, 0.22, 0.84, 1.0, 1.0)
FRectZ(PLAYER_ID, 20)
FDx12CameraFollow(dx, PBE_WORLD_RECT, PLAYER_ID, smooth=8.0, offset_x=0.0, offset_y=-40.0)
FDx12CameraBounds(dx, True, 0.0, 0.0, MAP_COLS * TILE_SZ, MAP_ROWS * TILE_SZ)

# 5. HUD diagnostica
FRectRounded(900, 18.0, 16.0, 660.0, 44.0, 10.0, 0.04, 0.07, 0.13, 0.90)
FRectSpace(900, PBE_SPACE_HUD); FRectZ(900, 900)
FText(901, 32.0, 26.0, f"A/D: Muovi | F5: Hot-Reload | G: Leggi Tile | Async pending: {FSpritePreloadPending()}", "Segoe UI", 18.0, 0.95, 0.98, 1.0)
FTextSpace(901, PBE_SPACE_HUD); FTextZ(901, 920)

pressed = set()

def sync_move():
    direction = (1 if KEY_D in pressed else 0) - (1 if KEY_A in pressed else 0)
    if direction == 0:
        FRectStop(PLAYER_ID, RECT_MOVE_X)
    else:
        FRectMoving(PLAYER_ID, RECT_MOVE_X, direction * 340.0)

def inspect_tile_below():
    st = FRectGetState(PLAYER_ID)
    if not st:
        return
    col = int((st["x"] + 21.0) // TILE_SZ)
    row = int((st["y"] + 60.0) // TILE_SZ)
    tile_idx = FTilemapGetTile(10, col, row)
    FTextContent(901, f"Cella ({col}, {row}) -> tile_idx = {tile_idx} (O(1) collision lookup)")

def hot_reload_atlas():
    rc = FSpriteReloadId(atlas_tex)
    FTextContent(901, f"Hot-Reload atlas eseguito (rc={rc}) | Pending: {FSpritePreloadPending()}")

for k in (KEY_A, KEY_D):
    FNewKeyEvent(EVENT_PRESS, k, win, lambda key=k: (pressed.add(key), sync_move()))
    FNewKeyEvent(EVENT_RELEASE, k, win, lambda key=k: (pressed.discard(key), sync_move()))

FNewWindowEvent(WINDOW_INACTIVE, win, lambda: (pressed.clear(), sync_move()))
FNewKeyEvent(EVENT_PRESS, KEY_F5, win, hot_reload_atlas)
FNewKeyEvent(EVENT_PRESS, KEY_G, win, inspect_tile_below)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)
'''

CODE_RAYCAST_AUDIO = '''"""Demo Raycast, Gerarchia Parent-Child, Spatial Query & Audio Pro — Windows/DX12.

Tasti:
  W/A/S/D -> Muovi il carro armato (la torretta figlia segue via FWorldAttach!)
  SPAZIO  -> Spara Raycast laser + Audio Spaziale 2D con Pitch variato
  Q       -> Esegui Radar circolare (FWorldQueryCircle)
  M       -> Fade morbido della colonna sonora in streaming (FAudioStreamFadeTo)
  ESC     -> Chiudi finestra
"""
import random
from PyBitEngine import (
    FWindow, FWindowClose, FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectRounded, FRectCollisionMask, FRectMoving, FRectStop,
    FRectGetState, FRectColor, FRectSpace, FRectZ,
    FLine, FLineSetPoints, FLineZ,
    FText, FTextContent, FTextSpace, FTextZ,
    FWorldAttach, FWorldOrbitDeg, FWorldRaycast, FWorldQueryCircle,
    FAudioInit, FAudioShutdown, FAudioBusVolume, FAudioLoadWav,
    FAudioStreamOpen, FAudioStreamFadeTo, FAudioStreamClose,
    FAudioSetSpatial, FAudioPlayOneShotEx, FAudioIsLost, FAudioRecover,
    FNewKeyEvent, FNewWindowEvent,
    PBE_WINDOWED, PBE_WORLD_RECT, PBE_ATTACH_ALL, PBE_QUERY_RECT, PBE_SPACE_HUD,
    PBE_AUDIO_BUS_MASTER, PBE_AUDIO_BUS_MUSIC, PBE_AUDIO_BUS_SFX,
    RECT_MOVE_X, RECT_MOVE_Y, EVENT_PRESS, EVENT_RELEASE, WINDOW_INACTIVE,
    KEY_W, KEY_A, KEY_S, KEY_D, KEY_SPACE, KEY_Q, KEY_M, KEY_ESCAPE,
)

WIN_W, WIN_H = 1120, 660
LAYER_TANK   = 1 << 0
LAYER_TARGET = 1 << 1

win = FWindow(None, "PyBitEngine v2 — Raycast, Gerarchia & Audio Pro", 80, 60, WIN_W, WIN_H, PBE_WINDOWED)
dx = FDx12Init(win, 0.04, 0.06, 0.11, 1.0)

# 1. Audio Pro: 4 Bus + Streaming colonna sonora + SFX in RAM
FAudioInit()
FAudioBusVolume(PBE_AUDIO_BUS_MASTER, 1.0)
FAudioBusVolume(PBE_AUDIO_BUS_MUSIC, 0.55)
FAudioBusVolume(PBE_AUDIO_BUS_SFX, 0.90)
FAudioStreamOpen(1, "assets/ambient_synth.mp3", loop=True, bus=PBE_AUDIO_BUS_MUSIC)
sfx_laser = FAudioLoadWav("assets/laser_shot.wav")

# 2. Carro armato (genitore 10) + Torretta agganciata (figlio 11) + Drone OrbitDeg (12)
FRectRounded(10, 180.0, 300.0, 68.0, 56.0, 10.0, 0.18, 0.76, 0.98, 1.0)
FRectCollisionMask(10, LAYER_TANK, LAYER_TARGET)
FRectZ(10, 20)

FRectRounded(11, 180.0, 300.0, 38.0, 16.0, 5.0, 1.0, 0.84, 0.25, 1.0)
FRectZ(11, 25)
FWorldAttach(PBE_WORLD_RECT, 11, PBE_WORLD_RECT, 10, off_x=48.0, off_y=20.0, off_rot=0.0, flags=PBE_ATTACH_ALL)

FRectRounded(12, 180.0, 300.0, 16.0, 16.0, 8.0, 0.30, 1.0, 0.65, 1.0)
FRectZ(12, 22)
FWorldOrbitDeg(PBE_WORLD_RECT, 12, PBE_WORLD_RECT, 10, radius=74.0, speed_deg=135.0)

# 3. Bersagli e ostacoli filtrati con CollisionMask
TARGETS = [
    (100, 560.0, 240.0, 44.0, 180.0, (0.92, 0.34, 0.42, 1.0)),
    (101, 780.0, 150.0, 54.0, 120.0, (0.96, 0.62, 0.22, 1.0)),
    (102, 740.0, 410.0, 62.0, 130.0, (0.68, 0.46, 0.98, 1.0)),
    (103, 390.0, 450.0, 50.0, 50.0,  (0.24, 0.88, 0.66, 1.0)),
]
for tid, tx, ty, tw, th, col in TARGETS:
    FRect(tid, tx, ty, tw, th, col[0], col[1], col[2], col[3])
    FRectCollisionMask(tid, LAYER_TARGET, LAYER_TANK)
    FRectZ(tid, 15)

# Raggio laser visivo
FLine(50, [(266.0, 328.0), (880.0, 328.0)], 3.0, (0.25, 1.0, 0.88, 0.95))
FLineZ(50, 30)

# HUD
FRectRounded(900, 18.0, 16.0, 760.0, 44.0, 10.0, 0.05, 0.08, 0.14, 0.90)
FRectSpace(900, PBE_SPACE_HUD); FRectZ(900, 900)
FText(901, 32.0, 26.0, "WASD: Muovi | SPAZIO: Raycast + Audio Spaziale | Q: Radar | M: Music Fade", "Segoe UI", 18.0, 0.95, 0.98, 1.0)
FTextSpace(901, PBE_SPACE_HUD); FTextZ(901, 920)

pressed = set()
music_muted = [False]

def sync_tank():
    dx_v = (1 if KEY_D in pressed else 0) - (1 if KEY_A in pressed else 0)
    dy_v = (1 if KEY_S in pressed else 0) - (1 if KEY_W in pressed else 0)
    FRectMoving(10, RECT_MOVE_X, dx_v * 260.0) if dx_v else FRectStop(10, RECT_MOVE_X)
    FRectMoving(10, RECT_MOVE_Y, dy_v * 260.0) if dy_v else FRectStop(10, RECT_MOVE_Y)

def fire_raycast():
    st = FRectGetState(10)
    if not st:
        return
    ox, oy = st["x"] + 86.0, st["y"] + 28.0
    hit = FWorldRaycast(ox, oy, 1.0, 0.0, 820.0, PBE_QUERY_RECT)
    if hit:
        hx, hy = hit["x"], hit["y"]
        FLineSetPoints(50, [(ox, oy), (hx, hy)])
        FRectColor(hit["id"], (1.0, 0.95, 0.45, 1.0))
        if FAudioIsLost():
            FAudioRecover()
        FAudioSetSpatial(sfx_laser, hx, hy, ox, oy, 750.0)
        FAudioPlayOneShotEx(sfx_laser, volume=0.9, pan=0.0, pitch=random.uniform(0.92, 1.12), bus=PBE_AUDIO_BUS_SFX)
        FTextContent(901, f"Raycast HIT -> ID {hit['id']} a distanza {hit['dist']:.1f} px")
    else:
        FLineSetPoints(50, [(ox, oy), (ox + 820.0, oy)])
        FTextContent(901, "Raycast: linea libera (nessun bersaglio nel raggio)")

def scan_radar():
    st = FRectGetState(10)
    if not st:
        return
    hits = FWorldQueryCircle(st["x"] + 34.0, st["y"] + 28.0, 290.0, PBE_QUERY_RECT, 32)
    FTextContent(901, f"Radar QueryCircle (r=290 px): {len(hits)} entita trovate -> {hits[:4]}")

def toggle_music():
    music_muted[0] = not music_muted[0]
    FAudioStreamFadeTo(1, 0.0 if music_muted[0] else 0.55, 0.7)
    FTextContent(901, "Musica Streaming: FADE OUT" if music_muted[0] else "Musica Streaming: FADE IN")

for k in (KEY_W, KEY_A, KEY_S, KEY_D):
    FNewKeyEvent(EVENT_PRESS, k, win, lambda key=k: (pressed.add(key), sync_tank()))
    FNewKeyEvent(EVENT_RELEASE, k, win, lambda key=k: (pressed.discard(key), sync_tank()))

FNewWindowEvent(WINDOW_INACTIVE, win, lambda: (pressed.clear(), sync_tank()))
FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, fire_raycast)
FNewKeyEvent(EVENT_PRESS, KEY_Q, win, scan_radar)
FNewKeyEvent(EVENT_PRESS, KEY_M, win, toggle_music)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

try:
    FDx12Loop(dx)
finally:
    FAudioStreamClose(1)
    FAudioShutdown()
    FDx12Free(dx)
'''

CODE_UI_TYPOGRAPHY = '''"""Demo UI Pro: Tipografia Multilinea, Outline/Shadow, Clip Rect, Easing & Char Event — Windows/DX12.

Tasti:
  Tastiera (lettere) -> Scrivi in tempo reale via FNewCharEvent (Unicode + accenti!)
  E                  -> Lancia animazione elastica PBE_EASE_OUT_BACK + FRectOnAnimDone
  C                  -> Copia il testo negli appunti Windows (FWindowSetClipboard)
  ESC                -> Chiudi finestra
"""
from PyBitEngine import (
    FWindow, FWindowClose, FWindowSetMinMaxSize, FWindowSetClipboard, FWindowGetClipboard,
    FDx12Init, FDx12Loop, FDx12Free, FDx12ClipRect,
    FRectRounded, FRectBorder, FRectClip, FRectSetEase, FRectOnAnimDone,
    FRectGoTo, FRectSpace, FRectZ, FRectVisible,
    FText, FTextLoadFont, FTextMeasure, FTextOutline, FTextShadow,
    FTextSetMaxWidth, FTextSetAlign, FTextSetLineSpacing, FTextClip,
    FTextContent, FTextSpace, FTextZ,
    FNewCharEvent, FNewKeyEvent,
    PBE_WINDOWED, PBE_SPACE_HUD, PBE_EASE_OUT_BACK, PBE_TEXT_ALIGN_CENTER,
    RECT_MOVE_X, RECT_MOVE_Y, EVENT_PRESS, KEY_E, KEY_C, KEY_ESCAPE,
)

WIN_W, WIN_H = 1120, 660
win = FWindow(None, "PyBitEngine v2 — Tipografia Pro, Clip & Easing", 80, 60, WIN_W, WIN_H, PBE_WINDOWED)
FWindowSetMinMaxSize(win, min_w=820, min_h=520)
dx = FDx12Init(win, 0.04, 0.06, 0.11, 1.0)

# 1. Carica opzionalmente un font custom .ttf (fallback automatico su Segoe UI)
FTextLoadFont("assets/Inter-Bold.ttf", alias="InterBold")

# 2. Definisci area di ritaglio GPU (Clip Rect slot 1, ricordando che 0 = nessun clip!)
PANEL_X, PANEL_Y, PANEL_W, PANEL_H = 72.0, 96.0, 480.0, 320.0
FDx12ClipRect(dx, 1, PANEL_X, PANEL_Y, PANEL_W, PANEL_H)

FRectRounded(10, PANEL_X, PANEL_Y, PANEL_W, PANEL_H, 16.0, 0.08, 0.12, 0.21, 0.96)
FRectBorder(10, 2.0, (0.24, 0.78, 1.0, 0.85), filled=True)
FRectSpace(10, PBE_SPACE_HUD); FRectZ(10, 100)

# 3. Testo multilinea centrato con contorno (Outline), ombra (Shadow) e ritaglio Clip(1)
SAMPLE_COPY = (
    "Tipografia DirectWrite Pro: wrapping automatico, allineamento centrato, "
    "interlinea 1.32x, contorno SDF nitido e ritaglio GPU nel pannello!"
)
FText(20, PANEL_X + 24.0, PANEL_Y + 28.0, SAMPLE_COPY, "Segoe UI", 24.0, 0.96, 0.98, 1.0)
FTextSetMaxWidth(20, PANEL_W - 48.0)
FTextSetAlign(20, PBE_TEXT_ALIGN_CENTER)
FTextSetLineSpacing(20, 1.32)
FTextOutline(20, 1.6, 0.03, 0.05, 0.12, 1.0)
FTextShadow(20, 2.0, 3.0, 0.0, 0.0, 0.0, 0.70, 0.12)
FTextClip(20, 1)
FTextSpace(20, PBE_SPACE_HUD); FTextZ(20, 120)

measured = FTextMeasure(SAMPLE_COPY, "Segoe UI", 24.0, PANEL_W - 48.0)

# 4. Card animata con Easing OUT_BACK + callback OnAnimDone verso marker invisibile
FRectRounded(30, 620.0, 120.0, 410.0, 110.0, 14.0, 0.14, 0.56, 0.94, 1.0)
FRectSpace(30, PBE_SPACE_HUD); FRectZ(30, 110)
FRectSetEase(30, PBE_EASE_OUT_BACK)

# Due target invisibili per fare ping-pong con Easing
FRectRounded(31, 620.0, 120.0, 410.0, 110.0, 14.0, 0.0, 0.0, 0.0, 0.0); FRectVisible(31, False)
FRectRounded(32, 620.0, 340.0, 410.0, 110.0, 14.0, 0.0, 0.0, 0.0, 0.0); FRectVisible(32, False)

# 5. Box input live Unicode (FNewCharEvent) + stato misure
FRectRounded(40, 72.0, 454.0, 958.0, 120.0, 14.0, 0.07, 0.10, 0.18, 0.94)
FRectBorder(40, 1.5, (0.38, 0.88, 0.64, 0.75), filled=True)
FRectSpace(40, PBE_SPACE_HUD); FRectZ(40, 100)

FText(41, 96.0, 476.0, f"FTextMeasure: {measured} | Premi E (Easing) · C (Clipboard) · Scrivi per FNewCharEvent", "Segoe UI", 19.0, 0.40, 0.92, 0.72)
FTextSpace(41, PBE_SPACE_HUD); FTextZ(41, 120)

FText(42, 96.0, 518.0, "Input Unicode: ", "Consolas", 22.0, 1.0, 0.96, 0.80)
FTextSpace(42, PBE_SPACE_HUD); FTextZ(42, 120)

state = {"down": False, "typed": ""}

def on_anim_done(entity_id, anim_kind):
    FTextContent(41, f"FRectOnAnimDone scattato! entity_id={entity_id}, anim_kind={anim_kind}")

FRectOnAnimDone(30, on_anim_done)

def trigger_easing():
    state["down"] = not state["down"]
    target_id = 32 if state["down"] else 31
    FRectGoTo(30, target_id, RECT_MOVE_X | RECT_MOVE_Y, 540.0)

def on_char(ch):
    if ch == "\\b":
        state["typed"] = state["typed"][:-1]
    elif ord(ch) >= 32:
        state["typed"] = (state["typed"] + ch)[-48:]
    FTextContent(42, "Input Unicode: " + state["typed"])

def copy_to_clipboard():
    FWindowSetClipboard(state["typed"] or SAMPLE_COPY, win)
    clip = FWindowGetClipboard(win) or ""
    FTextContent(41, f"Copiato negli appunti ({len(clip)} caratteri)!")

FNewCharEvent(win, on_char)
FNewKeyEvent(EVENT_PRESS, KEY_E, win, trigger_easing)
FNewKeyEvent(EVENT_PRESS, KEY_C, win, copy_to_clipboard)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)
'''

CODE_VIDEO_GAMEPAD_TAGS = '''"""Demo Produzione v2: Video MP4, Gamepad XInput, Raw Mouse, Scene Tags & AlignedBuffer — Windows/DX12.

Tasti:
  T         -> Cambia livello istantaneamente tramite FSceneFreeTag + FSceneBeginTag
  L         -> Attiva/Disattiva Lock Cursor + Raw Mouse (visuale FPS)
  P / R     -> Pausa / Riavvia Video MP4 (FMediaVideoPause / Seek / Play)
  Gamepad A -> Vibrazione FGamepadRumble + telemetria FGamepadGetState
  F9        -> Report memoria completo multi-modulo (FEngineMemoryReport)
  ESC / X   -> Intercettato da FNewWindowCloseEvent (conferma prima di chiudere!)
"""
from PyBitEngine import (
    FWindow, FWindowClose, FWindowLockCursor, FWindowGetMonitors,
    FDx12Init, FDx12Loop, FDx12Free,
    FRectRounded, FRectBorder, FRectSpace, FRectZ,
    FText, FTextContent, FTextSpace, FTextZ,
    FMediaVideoLoad, FMediaVideoSprite, FMediaVideoPlay, FMediaVideoPause,
    FMediaVideoSeek, FMediaVideoSetLoop, FMediaVideoDuration, FMediaVideoUnload,
    FNewGamepadButtonEvent, FNewGamepadAxisEvent, FGamepadGetState, FGamepadRumble,
    FNewRawMouseEvent, FNewDropFileEvent, FNewWindowCloseEvent, FNewKeyEvent,
    FSceneBeginTag, FSceneEndTag, FSceneFreeTag, FSceneClear, FEngineMemoryReport,
    FPackAlignedBuffer,
    PBE_WINDOWED, PBE_SPACE_HUD, PBE_GAMEPAD_A, PBE_GAMEPAD_AXIS_LX,
    EVENT_PRESS, KEY_T, KEY_L, KEY_P, KEY_R, KEY_F9, KEY_ESCAPE,
)

WIN_W, WIN_H = 1120, 660
TAG_LEVEL = 100

win = FWindow(None, "PyBitEngine v2 — Video, Gamepad, RawMouse & Scene Tags", 80, 60, WIN_W, WIN_H, PBE_WINDOWED)
dx = FDx12Init(win, 0.04, 0.06, 0.10, 1.0)

# 1. Buffer SIMD allineato RAII (si libera automaticamente all'uscita dal with!)
with FPackAlignedBuffer(65536, align=64) as simd_buf:
    buf_bytes = len(simd_buf)

monitors = FWindowGetMonitors()

# 2. Video Player Media Foundation (MP4 hardware su sprite DX12)
video_id = FMediaVideoLoad("assets/intro_cutscene.mp4")
if video_id >= 0:
    FMediaVideoSprite(200, video_id, 60.0, 96.0, 560.0, 315.0)
    FMediaVideoSetLoop(video_id, True)
    FMediaVideoPlay(video_id)
vid_dur = FMediaVideoDuration(video_id) if video_id >= 0 else None

# 3. HUD fisso fuori dai tag di livello (tag=0 -> non viene toccato da FSceneFreeTag!)
FRectRounded(900, 18.0, 16.0, 1084.0, 48.0, 10.0, 0.06, 0.09, 0.16, 0.92)
FRectBorder(900, 1.5, (0.28, 0.78, 1.0, 0.75), filled=True)
FRectSpace(900, PBE_SPACE_HUD); FRectZ(900, 900)
FText(901, 34.0, 28.0, f"Monitor: {len(monitors)} | RAII Buffer: {buf_bytes} B | Video: {vid_dur}s | T: Cambia Tag | L: Lock FPS", "Segoe UI", 17.0, 0.95, 0.98, 1.0)
FTextSpace(901, PBE_SPACE_HUD); FTextZ(901, 920)

state = {"level": 1, "locked": False, "paused": False, "confirm_exit": False}

def build_tagged_level(level_num: int):
    # Libera in 1 riga TUTTE le entita del livello precedente!
    FSceneFreeTag(TAG_LEVEL)
    FSceneBeginTag(TAG_LEVEL)
    palette = (0.22, 0.78, 0.98, 1.0) if level_num % 2 == 1 else (0.98, 0.56, 0.24, 1.0)
    for i in range(6):
        rid = 300 + i
        FRectRounded(rid, 660.0 + (i % 3) * 130.0, 110.0 + (i // 3) * 140.0, 110.0, 110.0, 12.0, palette[0], palette[1], palette[2], 0.92)
        FRectZ(rid, 20)
    FText(350, 660.0, 400.0, f"Livello Tag #{level_num} (6 card allocate con FSceneBeginTag)", "Segoe UI", 20.0, 0.94, 0.96, 1.0)
    FTextZ(350, 30)
    FSceneEndTag()

build_tagged_level(1)

def next_level():
    state["level"] += 1
    build_tagged_level(state["level"])
    FTextContent(901, f"FSceneFreeTag({TAG_LEVEL}) completato -> Caricato Livello #{state['level']}")

def toggle_fps_lock():
    state["locked"] = not state["locked"]
    FWindowLockCursor(win, state["locked"])
    FTextContent(901, "Cursor LOCKED (RawMouse attivo)" if state["locked"] else "Cursor sbloccato")

def toggle_video_pause():
    if video_id < 0:
        return
    state["paused"] = not state["paused"]
    FMediaVideoPause(video_id) if state["paused"] else FMediaVideoPlay(video_id)

def on_gamepad_a(pressed):
    FGamepadRumble(0, 0.6 if pressed else 0.0, 0.4 if pressed else 0.0)
    pad_state = FGamepadGetState(0)
    FTextContent(901, f"Gamepad A={pressed} | State={pad_state}")

def on_raw_mouse(rdx, rdy):
    if state["locked"]:
        FTextContent(901, f"RawMouse delta: dx={rdx}, dy={rdy}")

def on_drop_file(path):
    FTextContent(901, f"File trascinato sulla finestra: {path}")

def on_close_confirm():
    if not state["confirm_exit"]:
        state["confirm_exit"] = True
        FTextContent(901, "Premi di nuovo X o ESC per confermare uscita (FNewWindowCloseEvent ha ritornato False!)")
        return False
    return True

FNewGamepadButtonEvent(0, PBE_GAMEPAD_A, on_gamepad_a)
FNewGamepadAxisEvent(0, PBE_GAMEPAD_AXIS_LX, lambda val: None)
FNewRawMouseEvent(win, on_raw_mouse)
FNewDropFileEvent(win, on_drop_file)
FNewWindowCloseEvent(win, on_close_confirm)

FNewKeyEvent(EVENT_PRESS, KEY_T, win, next_level)
FNewKeyEvent(EVENT_PRESS, KEY_L, win, toggle_fps_lock)
FNewKeyEvent(EVENT_PRESS, KEY_P, win, toggle_video_pause)
FNewKeyEvent(EVENT_PRESS, KEY_R, win, lambda: video_id >= 0 and FMediaVideoSeek(video_id, 0.0))
FNewKeyEvent(EVENT_PRESS, KEY_F9, win, lambda: FTextContent(901, f"MemoryReport moduli: {len(FEngineMemoryReport(dx))}"))
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

try:
    FDx12Loop(dx)
finally:
    if video_id >= 0:
        FMediaVideoUnload(video_id)
    FSceneClear(dx, trim=True)
    FDx12Free(dx)
'''

NEW_CODES = {
    "particelle-blend-timescale": CODE_PARTICLES,
    "tilemap-camera-wrap": CODE_TILEMAP,
    "raycast-gerarchia-audio": CODE_RAYCAST_AUDIO,
    "ui-tipografia-clip-easing": CODE_UI_TYPOGRAPHY,
    "video-gamepad-scene-tags": CODE_VIDEO_GAMEPAD_TAGS,
}

# 1. Validate AST & every imported PyBitEngine symbol
for ex_id, code in NEW_CODES.items():
    tree = ast.parse(code, filename=f"{ex_id}.py")
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.module == "PyBitEngine":
            for alias in node.names:
                assert alias.name in VALID_EXPORTS, f"{ex_id}: unknown export {alias.name}"
    lines = code.trimEnd().split("\n") if hasattr(code, "trimEnd") else code.rstrip().split("\n")
    print(f"Verified AST & imports for {ex_id}: {len(lines)} lines")

def line_of(code: str, needle: str) -> int:
    for idx, line in enumerate(code.rstrip().split("\n"), 1):
        if needle in line:
            return idx
    raise ValueError(f"Needle not found: {needle}")

def total_lines(code: str) -> int:
    return len(code.rstrip().split("\n"))

# 2. Build Part 3 OfficialExampleGuide definitions with EXACT verified line ranges
def make_guides():
    g = []

    # --- 1. particelle-blend-timescale ---
    c = CODE_PARTICLES
    tl = total_lines(c)
    g.append({
        "id": "particelle-blend-timescale",
        "fileName": "esempio_particelle_blend_timescale.py",
        "title": "Particelle Native GPU, Blend Additivo & Slow-Motion",
        "subtitle": "Emettitori SoA in C (fuoco continuo + esplosioni Burst al clic), Bloom HDR, TimeScale e Linear Color Space.",
        "category": "lighting-fx",
        "difficulty": "Base",
        "totalLines": tl,
        "summary": "Dimostra il nuovo modulo nativo PBE_PARTICLE: un falò continuo con cono e gravità negativa, esplosioni radiali on-demand con FParticleEmitterBurst, somma luminosa PBE_BLEND_ADDITIVE amplificata dal Bloom HDR e slow-motion globale a 0.25x con FDx12SetTimeScale.",
        "whatYouSee": "Un braciere scuro al centro emette un flusso vivo di fiamme dorate/arancioni che si fondono in luce additiva con Bloom HDR; ogni clic del mouse fa esplodere 150 scintille ciano con gravità verso il basso, e premendo SPAZIO tutto rallenta fluidamente a un quarto di velocità.",
        "controls": [
            {"key": "Click sinistro", "action": "Sposta l’emettitore 2 sul cursore e spara un Burst di 150 scintille ciano"},
            {"key": "SPAZIO", "action": "Alterna TimeScale normale (1.0x) e Slow-Motion (0.25x)"},
            {"key": "C", "action": "Alterna spazio colore PBE_COLORSPACE_LINEAR / PBE_COLORSPACE_SRGB"},
            {"key": "ESC", "action": "Chiude la finestra"},
        ],
        "relatedLessons": [12, 14, 15],
        "relatedApis": [
            "FParticleEmitterCreate", "FParticleEmitterConfig", "FParticleEmitterColor",
            "FParticleEmitterSize", "FParticleEmitterGravity", "FParticleEmitterBlend",
            "FParticleEmitterStart", "FParticleEmitterBurst", "FParticleCount",
            "FDx12SetTimeScale", "FDx12SetColorSpace", "FDx12SetBloom",
        ],
        "lineByLine": [
            {"lineRange": [1, line_of(c, "WIN_W, WIN_H") - 1], "title": "Docstring e import PBE_PARTICLE + DX12 Pro", "explanation": "Importa finestra, pipeline HDR/TimeScale/ColorSpace e l’intero set di controllo degli emettitori particellari nativi PBE_PARTICLE.", "engineNote": "Tutte le particelle vengono aggiornate dentro pbe_particle.dll senza alcun loop Python."},
            {"lineRange": [line_of(c, "WIN_W, WIN_H"), line_of(c, "# 2. Pedana") - 1], "title": "Inizializzazione finestra, Linear Color Space, Bloom & PointLight", "explanation": "Imposta PBE_COLORSPACE_LINEAR, Tone Mapping ACES, Bloom selettivo (threshold=0.70) e una PointLight calda sopra il braciere."},
            {"lineRange": [line_of(c, "# 2. Pedana"), line_of(c, "# 4. Emettitore Burst") - 1], "title": "Scena base ed Emettitore Fuoco continuo (Start)", "explanation": "Crea pavimento e braciere, poi configura l’emettitore 1 (1.400 particelle max, cono -90° verso l’alto, gravità -42, PBE_BLEND_ADDITIVE, UNLIT) e lo avvia con FParticleEmitterStart(1)."},
            {"lineRange": [line_of(c, "# 4. Emettitore Burst"), line_of(c, "state = ") - 1], "title": "Emettitore Burst on-demand e barra HUD UNLIT", "explanation": "Crea l’emettitore 2 con rate=0.0 (emette solo quando chiami FParticleEmitterBurst) e una barra HUD fissa con PBE_SPACE_HUD + PBE_MATERIAL_UNLIT."},
            {"lineRange": [line_of(c, "state = "), tl], "title": "Callback interattive (Burst, Slow-Mo, ColorSpace) e loop DX12", "explanation": "Collega click sinistro a FParticleEmitterMove + Burst(150), SPAZIO a FDx12SetTimeScale(0.25/1.0), C al cambio Color Space e avvia FDx12Loop."},
        ],
        "functionBreakdown": [
            {"name": "refresh_hud()", "lines": [line_of(c, "def refresh_hud"), line_of(c, "def trigger_burst") - 2], "role": "Aggiorna la barra diagnostica HUD", "details": "Legge FDx12GetTimeScale(dx) e il conteggio live FParticleCount() aggiornando il testo 901."},
            {"name": "trigger_burst(mx, my)", "lines": [line_of(c, "def trigger_burst"), line_of(c, "def toggle_slowmo") - 2], "role": "Esplosione particellare nel punto cliccato", "details": "Sposta l’emettitore 2 alle coordinate del mouse e spara 150 scintille in una singola chiamata C."},
            {"name": "toggle_slowmo()", "lines": [line_of(c, "def toggle_slowmo"), line_of(c, "def toggle_colorspace") - 2], "role": "Attiva/Disattiva Bullet-Time globale", "details": "Scala il delta time nativo del motore tra 1.0x e 0.25x rallentando fiamme e scintille senza cambiare la logica."},
        ],
        "fixesAndCaveats": [
            "Un emettitore appena creato con FParticleEmitterCreate nasce inattivo: chiama sempre FParticleEmitterStart(id) per flusso continuo o FParticleEmitterBurst(id, n) per esplosioni.",
            "Con FDx12SetLighting attivo, imposta FParticleEmitterMaterial(id, PBE_MATERIAL_UNLIT) così le particelle non vengano oscurate dall’ambient scuro.",
        ],
        "graphicsTips": [
            "Combina PBE_BLEND_ADDITIVE con alpha finale 0.0 in FParticleEmitterColor e FDx12SetBloom per fiamme ed esplosioni morbide senza bordi netti.",
            "Usa PBE_COLORSPACE_LINEAR insieme a PBE_TONEMAP_ACES per sfumature di fuoco fisicamente realistiche senza aloni grigi.",
        ],
        "optimizations": [
            "Riusa un unico emettitore Burst (rate=0.0) spostandolo con FParticleEmitterMove prima di FParticleEmitterBurst invece di creare nuovi emettitori a ogni impatto.",
            "Se conosci il budget massimo della scena, pre-alloca all’avvio con FParticleReserve(emitters=16, particles=8192).",
        ],
    })

    # --- 2. tilemap-camera-wrap ---
    c = CODE_TILEMAP
    tl = total_lines(c)
    g.append({
        "id": "tilemap-camera-wrap",
        "fileName": "esempio_tilemap_camera_wrap.py",
        "title": "Tilemap Nativa, Texture Wrap & Hot-Reload Asincrono",
        "subtitle": "Livello a griglia 48×12 con frustum culling GPU, cielo ripetuto PBE_SPRITE_WRAP, preload async e reload a caldo F5.",
        "category": "camera-lines",
        "difficulty": "Intermedio",
        "totalLines": tl,
        "summary": "Mostra come costruire un platformer a scorrimento laterale con FTilemapCreate + FTilemapSetRegion (un solo atlas 4×4 e frustum culling automatico), uno sfondo cielo infinito con PBE_SPRITE_WRAP, lookup collisioni O(1) tramite FTilemapGetTile e hot-reload dell’atlas con F5.",
        "whatYouSee": "Un mondo orizzontale con cielo stellato ripetuto senza cuciture, terreno a doppia fascia, piattaforme sospese con casse, personaggio ciano seguito fluidamente dalla camera con bounds e barra HUD con ispezione cella O(1).",
        "controls": [
            {"key": "A / D", "action": "Muove il personaggio lungo la mappa 48×12 con CameraFollow e CameraBounds"},
            {"key": "G", "action": "Interroga in O(1) il tassello sotto il personaggio tramite FTilemapGetTile"},
            {"key": "F5", "action": "Ricarica l’atlas tileset dal disco a caldo con FSpriteReloadId"},
            {"key": "ESC", "action": "Chiude la finestra"},
        ],
        "relatedLessons": [4, 9, 13],
        "relatedApis": [
            "FTilemapCreate", "FTilemapSetRegion", "FTilemapSetTile", "FTilemapGetTile",
            "FTilemapZ", "FTilemapBlend", "FSpriteFlags", "FSpriteUv",
            "FSpritePreloadAsync", "FSpritePreloadPending", "FSpriteReloadId",
            "FDx12CameraFollow", "FDx12CameraBounds",
        ],
        "lineByLine": [
            {"lineRange": [1, line_of(c, "WIN_W, WIN_H") - 1], "title": "Docstring e import Tilemap, Sprite Pro & Camera", "explanation": "Importa tutte le API di tilemap, preload asincrono, hot-reload, wrap UV e camera nativa con bounds."},
            {"lineRange": [line_of(c, "WIN_W, WIN_H"), line_of(c, "# 3. Tilemap nativa") - 1], "title": "Preload Asincrono e Sfondo infinito PBE_SPRITE_WRAP", "explanation": "Avvia FSpritePreloadAsync per decodificare i PNG in background, poi abilita il sampler ripetuto PBE_SPRITE_WRAP sul cielo con UV (0, 0) -> (6, 2)."},
            {"lineRange": [line_of(c, "# 3. Tilemap nativa"), line_of(c, "# 4. Giocatore") - 1], "title": "Creazione Tilemap 48×12 e popolamento regioni", "explanation": "Crea la griglia da un atlas 4×4 e popola terreno e piattaforme con FTilemapSetRegion e FTilemapSetTile (le celle non scritte restano -1 = vuote)."},
            {"lineRange": [line_of(c, "# 4. Giocatore"), line_of(c, "pressed = set()") - 1], "title": "Personaggio, CameraFollow con Bounds e HUD", "explanation": "Aggancia la camera al giocatore dentro i limiti esatti della mappa (MAP_COLS * TILE_SZ) e prepara la barra HUD fissa."},
            {"lineRange": [line_of(c, "pressed = set()"), tl], "title": "Movimento anti-stuck, lookup O(1) e Hot-Reload F5", "explanation": "Implementa WASD sicuro su Alt+Tab, legge la cella corrente tramite FRectGetState + FTilemapGetTile e ricarica l’atlas a caldo con FSpriteReloadId."},
        ],
        "functionBreakdown": [
            {"name": "sync_move()", "lines": [line_of(c, "def sync_move"), line_of(c, "def inspect_tile_below") - 2], "role": "Movimento orizzontale nativo in C", "details": "Imposta FRectMoving / FRectStop senza ritardi di key-repeat Windows e azzera su WINDOW_INACTIVE."},
            {"name": "inspect_tile_below()", "lines": [line_of(c, "def inspect_tile_below"), line_of(c, "def hot_reload_atlas") - 2], "role": "Collision lookup O(1) su Tilemap", "details": "Converte le coordinate live da FRectGetState in (col, row) e legge l’indice tassello in tempo costante con FTilemapGetTile."},
            {"name": "hot_reload_atlas()", "lines": [line_of(c, "def hot_reload_atlas"), line_of(c, "for k in") - 2], "role": "Aggiorna la texture atlas a runtime", "details": "Ricarica il PNG modificato su disco con FSpriteReloadId senza riavviare lo script."},
        ],
        "fixesAndCaveats": [
            "Le celle vuote di una Tilemap valgono -1 (non 0: l’indice 0 è il primo tassello in alto a sinistra dell’atlas).",
            "Per ripetere una texture con FSpriteUv oltre 1.0 devi prima attivare il flag PBE_SPRITE_WRAP via FSpriteFlags(id, PBE_SPRITE_WRAP, PBE_SPRITE_WRAP).",
        ],
        "graphicsTips": [
            "Abbina lo sfondo PBE_SPRITE_WRAP su Z=-100 con FDx12CameraParallax per un cielo infinito con effetto profondità a costo GPU quasi nullo.",
        ],
        "optimizations": [
            "FTilemapCreate esegue frustum culling automatico in GPU: anche mappe 200×60 disegnano solo i ~250 tasselli visibili nella finestra.",
            "Usa FTilemapSetRegion per caricare blocchi interi di mappa in una singola chiamata C invece di migliaia di FTilemapSetTile.",
        ],
    })

    # --- 3. raycast-gerarchia-audio ---
    c = CODE_RAYCAST_AUDIO
    tl = total_lines(c)
    g.append({
        "id": "raycast-gerarchia-audio",
        "fileName": "esempio_raycast_gerarchia_audio.py",
        "title": "Raycast, Gerarchia Parent-Child, Radar & Audio Pro",
        "subtitle": "Torretta agganciata con FWorldAttach, drone OrbitDeg, linea di vista FWorldRaycast, QueryCircle e mixer Audio 4 Bus.",
        "category": "games-showcase",
        "difficulty": "Intermedio",
        "totalLines": tl,
        "summary": "Integra la nuova fisica spaziale di PBE_WORLD con PBE_AUDIO Pro: un carro armato con torretta figlia (FWorldAttach), drone orbitante in gradi (FWorldOrbitDeg), filtri CollisionMask, raggio laser FWorldRaycast con audio spaziale 2D a pitch variato, radar circolare FWorldQueryCircle e musica in streaming con fade morbido.",
        "whatYouSee": "Un carro armato ciano con torretta gialla solidale e drone verde in orbita, quattro ostacoli colorati nell’arena, un raggio laser che si accorcia esattamente sul punto d’impatto del primo ostacolo colpito e una barra HUD con la telemetria del raycast e del radar.",
        "controls": [
            {"key": "W / A / S / D", "action": "Muove il carro armato trascinando automaticamente torretta e drone"},
            {"key": "SPAZIO", "action": "Spara FWorldRaycast, evidenzia il bersaglio colpito e riproduce SFX spaziale 2D"},
            {"key": "Q", "action": "Esegue una scansione radar FWorldQueryCircle di raggio 290 px"},
            {"key": "M", "action": "Sfuma la musica in streaming (FAudioStreamFadeTo)"},
            {"key": "ESC", "action": "Chiude pulitamente stream, XAudio2 e DirectX 12"},
        ],
        "relatedLessons": [6, 11, 12],
        "relatedApis": [
            "FWorldAttach", "FWorldOrbitDeg", "FWorldRaycast", "FWorldQueryCircle",
            "FRectCollisionMask", "FRectGetState", "FAudioBusVolume", "FAudioStreamOpen",
            "FAudioStreamFadeTo", "FAudioSetSpatial", "FAudioPlayOneShotEx",
            "FAudioIsLost", "FAudioRecover",
        ],
        "lineByLine": [
            {"lineRange": [1, line_of(c, "WIN_W, WIN_H") - 1], "title": "Docstring e import World Pro + Audio Pro", "explanation": "Importa gerarchia, raycast, spatial query, collision mask e l’intero sottosistema mixer/streaming/spaziale di PBE_AUDIO."},
            {"lineRange": [line_of(c, "WIN_W, WIN_H"), line_of(c, "# 2. Carro armato") - 1], "title": "Setup Mixer a 4 Bus e Streaming colonna sonora", "explanation": "Inizializza XAudio2, regola separatamente MASTER/MUSIC/SFX e apre la musica in streaming sul bus MUSIC."},
            {"lineRange": [line_of(c, "# 2. Carro armato"), line_of(c, "# 3. Bersagli") - 1], "title": "Gerarchia Parent-Child (FWorldAttach) e Drone (FWorldOrbitDeg)", "explanation": "Crea il corpo 10, aggancia la torretta 11 con PBE_ATTACH_ALL e mette in orbita il drone 12 a 135°/s senza convertire in radianti."},
            {"lineRange": [line_of(c, "# 3. Bersagli"), line_of(c, "pressed = set()") - 1], "title": "Ostacoli con CollisionMask, linea laser e HUD", "explanation": "Crea 4 bersagli con bitmask simmetrica (LAYER_TARGET <-> LAYER_TANK), la linea laser 50 e la barra HUD."},
            {"lineRange": [line_of(c, "pressed = set()"), tl], "title": "Raycast + Audio Spaziale, Radar QueryCircle e cleanup sicuro", "explanation": "Implementa sparo raycast con attenuazione spaziale e recovery audio automatico, scansione circolare, fade musica e chiusura ordinata nel blocco finally."},
        ],
        "functionBreakdown": [
            {"name": "fire_raycast()", "lines": [line_of(c, "def fire_raycast"), line_of(c, "def scan_radar") - 2], "role": "Linea di vista + Audio Spaziale 2D", "details": "Lancia FWorldRaycast filtrato su PBE_QUERY_RECT, accorcia la FLine al punto di impatto, verifica FAudioIsLost/Recover e spara SFX con pitch random."},
            {"name": "scan_radar()", "lines": [line_of(c, "def scan_radar"), line_of(c, "def toggle_music") - 2], "role": "Interrogazione spaziale circolare", "details": "Chiama FWorldQueryCircle intorno al centro del carro armato per trovare tutte le entità nel raggio radar."},
            {"name": "toggle_music()", "lines": [line_of(c, "def toggle_music"), line_of(c, "for k in") - 2], "role": "Fade fluido sul bus musica", "details": "Usa FAudioStreamFadeTo(1, target, 0.7) per azzerare o ripristinare la traccia senza tagli bruschi."},
        ],
        "fixesAndCaveats": [
            "Con FRectCollisionMask la collisione scatta solo se il filtro combacia in entrambe le direzioni: (layerA & maskB) != 0 E (layerB & maskA) != 0.",
            "Chiudi sempre gli stream con FAudioStreamClose(id) prima di FAudioShutdown() nel blocco finally.",
        ],
        "graphicsTips": [
            "Aggiornare una FLine esistente con FLineSetPoints(50, [(ox, oy), (hx, hy)]) al punto esatto restituito da FWorldRaycast rende visivamente immediato il feedback del laser.",
        ],
        "optimizations": [
            "Usa sempre bitmask specifiche (PBE_QUERY_RECT) invece di PBE_QUERY_ALL quando sai che i muri sono solo rettangoli: eviti test inutili su testi e linee.",
            "Preferisci FAudioStreamOpen per tracce musicali lunghe e FAudioLoadWav + FAudioPlayOneShotEx per effetti brevi ripetuti.",
        ],
    })

    # --- 4. ui-tipografia-clip-easing ---
    c = CODE_UI_TYPOGRAPHY
    tl = total_lines(c)
    g.append({
        "id": "ui-tipografia-clip-easing",
        "fileName": "esempio_ui_tipografia_clip_easing.py",
        "title": "UI Pro: Tipografia Multilinea, Clip Rect, Easing & Char Event",
        "subtitle": "Font custom, FTextMeasure, contorno/ombra SDF, ritaglio GPU FDx12ClipRect, curve PBE_EASE_OUT_BACK e input testo Unicode.",
        "category": "basics-batch",
        "difficulty": "Intermedio",
        "totalLines": tl,
        "summary": "Mostra gli strumenti moderni per costruire menu, dialoghi e moduli di input professionali in PyBitEngine v2: testi multilinea centrati con contorno e ombra, ritaglio hardware scissor (slot 1..255), animazione elastica con callback OnAnimDone, input Unicode con FNewCharEvent e integrazione Clipboard Windows.",
        "whatYouSee": "Un pannello dialogo ritagliato in GPU con testo multilinea centrato dotato di contorno scuro e ombra morbida, una card ciano a destra che rimbalza elasticamente con PBE_EASE_OUT_BACK quando premi E e un box inferiore dove appare in tempo reale tutto ciò che digiti sulla tastiera.",
        "controls": [
            {"key": "Tastiera", "action": "Digita testo Unicode (inclusi accenti e Backspace) tramite FNewCharEvent"},
            {"key": "E", "action": "Anima la card con curva PBE_EASE_OUT_BACK e notifica FRectOnAnimDone"},
            {"key": "C", "action": "Copia il testo negli appunti Windows con FWindowSetClipboard / GetClipboard"},
            {"key": "ESC", "action": "Chiude la finestra"},
        ],
        "relatedLessons": [4, 7, 10],
        "relatedApis": [
            "FTextLoadFont", "FTextMeasure", "FTextOutline", "FTextShadow",
            "FTextSetMaxWidth", "FTextSetAlign", "FTextSetLineSpacing", "FTextClip",
            "FDx12ClipRect", "FRectSetEase", "FRectOnAnimDone", "FRectVisible",
            "FNewCharEvent", "FWindowSetClipboard", "FWindowGetClipboard", "FWindowSetMinMaxSize",
        ],
        "lineByLine": [
            {"lineRange": [1, line_of(c, "WIN_W, WIN_H") - 1], "title": "Docstring e import UI Pro, Tipografia & Clipboard", "explanation": "Importa finestra con vincoli minimi, clipboard, Clip Rect, Easing, OnAnimDone, tipografia DirectWrite Pro e Char Event."},
            {"lineRange": [line_of(c, "WIN_W, WIN_H"), line_of(c, "# 3. Testo multilinea") - 1], "title": "Vincoli finestra, LoadFont e definizione Clip Rect slot 1", "explanation": "Imposta dimensione minima con FWindowSetMinMaxSize, registra un font custom e definisce lo slot scissor GPU 1 con FDx12ClipRect."},
            {"lineRange": [line_of(c, "# 3. Testo multilinea"), line_of(c, "# 4. Card animata") - 1], "title": "Tipografia multilinea centrata con Outline, Shadow e Measure", "explanation": "Imposta MaxWidth prima di Align CENTER, regola l’interlinea 1.32x, aggiunge contorno e ombra morbida, ritaglia dentro lo slot 1 e misura le dimensioni esatte."},
            {"lineRange": [line_of(c, "# 4. Card animata"), line_of(c, "state = ") - 1], "title": "Card con Easing OUT_BACK, target invisibili e box input", "explanation": "Configura FRectSetEase(30, PBE_EASE_OUT_BACK) con due target nascosti via FRectVisible(id, False) e crea il pannello input inferiore."},
            {"lineRange": [line_of(c, "state = "), tl], "title": "Callback OnAnimDone, Char Event Unicode, Clipboard e loop", "explanation": "Collega FRectOnAnimDone, gestisce caratteri e Backspace in FNewCharEvent, copia/legge gli appunti Windows e avvia FDx12Loop."},
        ],
        "functionBreakdown": [
            {"name": "on_anim_done(entity_id, anim_kind)", "lines": [line_of(c, "def on_anim_done"), line_of(c, "FRectOnAnimDone") - 1], "role": "Callback nativa di fine animazione", "details": "Notifica Python appena la transizione C con easing raggiunge il target."},
            {"name": "on_char(ch)", "lines": [line_of(c, "def on_char"), line_of(c, "def copy_to_clipboard") - 2], "role": "Input testuale Unicode", "details": "Riceve i caratteri già composti dal layout tastiera di Windows (inclusi accenti e maiuscole) e aggiorna il campo testo."},
            {"name": "copy_to_clipboard()", "lines": [line_of(c, "def copy_to_clipboard"), line_of(c, "FNewCharEvent") - 2], "role": "Integrazione Appunti Windows", "details": "Scrive con FWindowSetClipboard e verifica la lettura con FWindowGetClipboard."},
        ],
        "fixesAndCaveats": [
            "Usa sempre slot 1..255 in FDx12ClipRect: lo slot 0 significa «nessun ritaglio».",
            "Chiama sempre FTextSetMaxWidth(id, width > 0) prima di FTextSetAlign(id, PBE_TEXT_ALIGN_CENTER / RIGHT).",
        ],
        "graphicsTips": [
            "Abbinare un leggero FTextOutline (1.5 px scuro) e FTextShadow (dx=2, dy=3) mantiene leggibili i testi HUD sopra sfondi sia chiari sia scuri.",
        ],
        "optimizations": [
            "Calcola il layout una volta sola all’avvio o su WINDOW_RESIZE usando FTextMeasure invece di ricalcolarlo a ogni frame.",
            "Nascondi i marker target con FRectVisible(id, False) così non consumano alcun pixel shader.",
        ],
    })

    # --- 5. video-gamepad-scene-tags ---
    c = CODE_VIDEO_GAMEPAD_TAGS
    tl = total_lines(c)
    g.append({
        "id": "video-gamepad-scene-tags",
        "fileName": "esempio_video_gamepad_scene_tags.py",
        "title": "Produzione v2: Video MP4, Gamepad, RawMouse & Scene Tags",
        "subtitle": "Cutscene Media Foundation, XInput + Rumble, FPS Cursor Lock, Drag-Drop file, conferma chiusura, Scene Tags e RAII AlignedBuffer.",
        "category": "games-showcase",
        "difficulty": "Avanzato",
        "totalLines": tl,
        "summary": "Riunisce le funzionalità di produzione avanzate di PyBitEngine v2 in un unico template pronto per giochi completi: riproduzione video MP4 su sprite, cambio livello in una riga con FSceneBeginTag/FSceneFreeTag, Gamepad XInput con vibrazione, modalità FPS LockCursor + RawMouse, drag-and-drop file, intercettazione chiusura finestra, telemetria FEngineMemoryReport e buffer SIMD RAII.",
        "whatYouSee": "A sinistra il player video MP4 integrato nella scena DX12, a destra una griglia di 6 card di livello create dentro FSceneBeginTag(100) che cambiano colore e rigenerazione istantanea premendo T, e in alto una barra HUD live con stato monitor, buffer RAII, Gamepad e conferma uscita.",
        "controls": [
            {"key": "T", "action": "Esegue FSceneFreeTag(100) e rigenera il livello successivo in una sola chiamata"},
            {"key": "L", "action": "Blocca/Sblocca il cursore (FWindowLockCursor) attivando i delta FNewRawMouseEvent"},
            {"key": "P / R", "action": "Mette in pausa/riprende o riavvolge il video MP4 (FMediaVideoSeek)"},
            {"key": "Gamepad A", "action": "Attiva FGamepadRumble e legge lo stato analogico FGamepadGetState(0)"},
            {"key": "F9", "action": "Mostra il report memoria globale FEngineMemoryReport(dx)"},
            {"key": "X / ESC", "action": "Prima pressione bloccata da FNewWindowCloseEvent (return False), seconda esce"},
        ],
        "relatedLessons": [10, 18, 20],
        "relatedApis": [
            "FMediaVideoLoad", "FMediaVideoSprite", "FMediaVideoPlay", "FMediaVideoPause",
            "FMediaVideoSeek", "FMediaVideoSetLoop", "FNewGamepadButtonEvent", "FGamepadGetState",
            "FGamepadRumble", "FNewRawMouseEvent", "FWindowLockCursor", "FWindowGetMonitors",
            "FNewDropFileEvent", "FNewWindowCloseEvent", "FSceneBeginTag", "FSceneEndTag",
            "FSceneFreeTag", "FSceneClear", "FEngineMemoryReport", "FPackAlignedBuffer",
        ],
        "lineByLine": [
            {"lineRange": [1, line_of(c, "WIN_W, WIN_H") - 1], "title": "Docstring e import stack Produzione v2", "explanation": "Importa Video Media Foundation, Gamepad XInput, RawMouse, DropFile, WindowClose, Scene Tags, Memory Report e AlignedBuffer RAII."},
            {"lineRange": [line_of(c, "WIN_W, WIN_H"), line_of(c, "# 3. HUD fisso") - 1], "title": "Buffer RAII AlignedBuffer, Monitor & Video Player MP4", "explanation": "Alloca un buffer SIMD 64B-aligned in un blocco with (auto-free garantito), interroga i monitor Windows e carica/avvia un video MP4 su sprite."},
            {"lineRange": [line_of(c, "# 3. HUD fisso"), line_of(c, "def next_level") - 1], "title": "HUD permanente (tag=0) e generatore livelli con FSceneBeginTag", "explanation": "Mantiene l’HUD sul tag 0 mentre raggruppa tutte le entità del livello dentro TAG_LEVEL=100, così FSceneFreeTag(100) pulisce tutto al cambio livello."},
            {"lineRange": [line_of(c, "def next_level"), line_of(c, "FNewGamepadButtonEvent") - 1], "title": "Callback cambio livello, FPS Lock, Video, Gamepad, DropFile e Chiusura", "explanation": "Gestisce cambio tag, FWindowLockCursor + RawMouse, pausa video, rumble XInput, file trascinati e la conferma chiusura (return False su prima richiesta)."},
            {"lineRange": [line_of(c, "FNewGamepadButtonEvent"), tl], "title": "Registrazione eventi, loop e cleanup globale FSceneClear", "explanation": "Registra tutti i listener e nel blocco finally scarica il video e svuota l’intera scena multi-modulo con FSceneClear(dx, trim=True)."},
        ],
        "functionBreakdown": [
            {"name": "build_tagged_level(level_num)", "lines": [line_of(c, "def build_tagged_level"), line_of(c, "build_tagged_level(1)") - 2], "role": "Cambio livello zero-tracking con Scene Tags", "details": "Chiama FSceneFreeTag(100), apre FSceneBeginTag(100), crea tutte le entità del nuovo livello e chiude con FSceneEndTag()."},
            {"name": "on_gamepad_a(pressed)", "lines": [line_of(c, "def on_gamepad_a"), line_of(c, "def on_raw_mouse") - 2], "role": "Feedback aptico e polling XInput", "details": "Attiva i motori low/high di FGamepadRumble(0, ...) e legge lo stato completo del controller con FGamepadGetState(0)."},
            {"name": "on_close_confirm()", "lines": [line_of(c, "def on_close_confirm"), line_of(c, "FNewGamepadButtonEvent") - 2], "role": "Intercettazione sicura della chiusura", "details": "Restituisce False alla prima richiesta di chiusura per chiedere conferma senza perdere i progressi."},
        ],
        "fixesAndCaveats": [
            "Crea sempre gli elementi HUD permanenti PRIMA di FSceneBeginTag(tag) o DOPO FSceneEndTag() (sul tag 0), altrimenti FSceneFreeTag(tag) eliminerebbe anche l’HUD!",
            "In FNewWindowCloseEvent solo un ritorno esplicito `False` blocca la chiusura: `None` o `True` lasciano chiudere la finestra.",
        ],
        "graphicsTips": [
            "Imposta FMediaVideoSetLoop(video_id, True) per usare brevi clip MP4 come sfondi animati nei menu principali del gioco.",
        ],
        "optimizations": [
            "Usa sempre `with FPackAlignedBuffer(nbytes, align=64) as buf:` per prevenire memory leak anche in presenza di eccezioni.",
            "Chiama `FSceneClear(dx, trim=True)` nei cambi di stato pesanti (es. fine partita -> menu) per restituire subito RAM e VRAM al sistema.",
        ],
    })

    # Verify all relatedApis exist in catalog
    for item in g:
        for api in item["relatedApis"]:
            assert api in CATALOG_FNS, f"{item['id']}: unknown relatedApi {api}"
    return g

guides = make_guides()

# 3. Write src/data/officialExamplesPart3.ts
ts_part3 = (
    "import type { OfficialExampleGuide } from './officialExamplesTypes';\n\n"
    "export const OFFICIAL_EXAMPLES_PART_3: OfficialExampleGuide[] = "
    + json.dumps(guides, ensure_ascii=False, indent=2)
    + ";\n"
)
(ROOT / "src/data/officialExamplesPart3.ts").write_text(ts_part3, encoding="utf-8")
print("Wrote src/data/officialExamplesPart3.ts")

# 4. Append new codes to src/data/officialExamplesCode.ts (idempotent!)
code_ts_path = ROOT / "src/data/officialExamplesCode.ts"
code_ts = code_ts_path.read_text(encoding="utf-8")
# Parse existing entries cleanly
start = code_ts.index("{")
end = code_ts.rindex("}")
import re as _re
raw_obj = _re.sub(r",\s*\}", "\n}", code_ts[start : end + 1])
existing_map = json.loads(raw_obj)
for k, v in NEW_CODES.items():
    existing_map[k] = v
new_lines = [
    "// Auto-generated verbatim from the 20 official PyBitEngine showcase scripts.",
    "export const OFFICIAL_EXAMPLE_CODES: Record<string, string> = {",
]
keys = list(existing_map.keys())
for idx, k in enumerate(keys):
    comma = "," if idx < len(keys) - 1 else ""
    new_lines.append(f"  {json.dumps(k)}: {json.dumps(existing_map[k], ensure_ascii=False)}{comma}")
new_lines.append("};")
code_ts_path.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
print(f"Updated src/data/officialExamplesCode.ts ({len(keys)} examples)")

# 5. Generate code-faithful captured scene snapshots into src/data/capturedOfficialScenes.json
def base_snap(bg, rects=None, texts=None, lines=None, pl=None, orbits=None, blm=None, lt=None, vig=None, tm=None, cam=None):
    return {
        "win": {"w": 1120, "h": 660, "title": "PyBitEngine v2"},
        "bg": bg,
        "rects": rects or [],
        "texts": texts or [],
        "sprites": [],
        "lines": lines or [],
        "pl": pl or [],
        "sl": [],
        "shd": {"en": 0, "soft": 0, "blockers": []},
        "ref": {"global": None, "panels": []},
        "lt": lt or {"en": 0, "r": 1.0, "g": 1.0, "b": 1.0, "amb": 1.0},
        "vig": vig or {"en": 0, "i": 0.0, "r": 0.7, "s": 0.5, "c": [0.0, 0.0, 0.0]},
        "blm": blm or {"en": 0, "th": 0.85, "i": 0.0, "r": 1.2, "sk": 0.5},
        "tm": tm or {"m": 0, "exp": 1.0},
        "cam": cam or {"x": 560.0, "y": 330.0, "zoom": 1.0, "rot": 0.0, "follow": None, "bounds": None, "shake": None, "parallax": []},
        "orbits": orbits or [],
        "chains": [],
        "trects": [],
        "ysort": False,
        "usedTex": [],
    }

def rect(rid, x, y, w, h, r, g, b, a=1.0, z=10, o=1, extras=None):
    t = [rid, x, y, w, h, r, g, b, a, z, o]
    if extras:
        t.append(extras)
    return t

def text(tid, x, y, s, sz=18, c=(0.95, 0.98, 1.0, 1.0), z=920, o=900, sp=1, mat=1):
    return {"id": tid, "x": x, "y": y, "t": s, "f": "Segoe UI", "sz": sz, "c": list(c), "z": z, "o": o, "sp": sp, "mat": mat}

def make_particle_scene(mode: str):
    rects = [
        rect(1, 0, 520, 1120, 140, 0.09, 0.11, 0.17, 1.0, -20, 1),
        rect(2, 470, 496, 180, 34, 0.22, 0.17, 0.16, 1.0, 5, 2, {"rad": 10}),
        rect(900, 18, 16, 740, 44, 0.05, 0.08, 0.14, 0.92, 900, 900, {"rad": 10, "sp": 1, "mat": 1}),
    ]
    # Flame particles (animated rising + flickering via rnd/fade!)
    for i in range(42):
        frac = i / 42.0
        ang = -math.pi * 0.5 + math.sin(i * 1.9) * 0.34
        dist = 18.0 + frac * 240.0
        px = 560.0 + math.cos(ang) * dist * 0.85
        py = 492.0 + math.sin(ang) * dist
        sz = 20.0 * (1.0 - frac * 0.75)
        r = 1.0
        g = max(0.15, 0.86 - frac * 0.70)
        b = max(0.04, 0.30 - frac * 0.26)
        a = max(0.22, 0.95 - frac * 0.72)
        spd = 26.0 if mode == "slowmo" else 95.0
        rects.append(rect(100 + i, px - sz * 0.5, py - sz * 0.5, sz, sz, r, g, b, a, 30, 10 + i, {
            "rad": sz * 0.5, "mat": 1, "an": {"rnd": [spd, 18.0]}
        }))
    if mode == "burst":
        for i in range(36):
            a_rad = (i / 36.0) * math.tau
            rad = 36.0 + (i % 5) * 32.0
            bx = 780.0 + math.cos(a_rad) * rad
            by = 250.0 + math.sin(a_rad) * rad
            sz = 11.0 - (i % 5) * 1.5
            rects.append(rect(200 + i, bx, by, sz, sz, 0.35, 0.94, 1.0, 0.92, 35, 60 + i, {
                "rad": sz * 0.5, "mat": 1, "an": {"rnd": [70.0, 20.0]}
            }))
    hud_msg = (
        "TimeScale: 0.25x (SLOW-MO) | ColorSpace: LINEAR | Particelle vive: 312"
        if mode == "slowmo"
        else "TimeScale: 1.00x | BURST +150 scintille ciano! | Particelle vive: 462"
        if mode == "burst"
        else "TimeScale: 1.00x | ColorSpace: LINEAR | Click: Burst | SPAZIO: Slow-Mo"
    )
    pl = [
        {"id": 1, "x": 560.0, "y": 465.0, "r": 420.0, "f": 1.6, "c": [1.0, 0.62, 0.22], "i": 1.9},
    ]
    if mode == "burst":
        pl.append({"id": 2, "x": 780.0, "y": 250.0, "r": 320.0, "f": 1.6, "c": [0.30, 0.90, 1.0], "i": 2.0})
    return base_snap(
        [0.03, 0.04, 0.09, 1.0],
        rects=rects,
        texts=[text(901, 34, 28, hud_msg, 17)],
        pl=pl,
        lt={"en": 1, "r": 0.14, "g": 0.16, "b": 0.24, "amb": 0.30},
        blm={"en": 1, "th": 0.70, "i": 1.15, "r": 1.5, "sk": 0.45},
        vig={"en": 1, "i": 0.36, "r": 0.65, "s": 0.58, "c": [0.0, 0.0, 0.0]},
        tm={"m": 1, "exp": 1.08},
    )

def make_tilemap_scene(mode: str):
    rects = []
    # Sky wrap bands (representing repeated PBE_SPRITE_WRAP texture)
    shift = -140.0 if mode == "parallax" else 0.0
    for col in range(14):
        sx = (col * 96.0 + shift) % 1248.0 - 64.0
        rects.append(rect(10 + col, sx, 90.0 + (col % 3) * 48.0, 74.0, 18.0, 0.12, 0.20, 0.36, 0.55, -80, col + 1, {"rad": 9}))
    # Ground & platforms tiles (20 visible columns * 56px)
    oid = 100
    grass_col = (0.24, 0.80, 0.48, 1.0) if mode != "reload" else (0.22, 0.74, 0.92, 1.0)
    stone_col = (0.28, 0.34, 0.44, 1.0) if mode != "reload" else (0.34, 0.28, 0.52, 1.0)
    for col in range(20):
        tx = col * 56.0
        rects.append(rect(oid, tx + 1, 560.0, 54.0, 54.0, *grass_col, 0, oid, {"rad": 4})); oid += 1
        rects.append(rect(oid, tx + 1, 616.0, 54.0, 44.0, *stone_col, 0, oid, {"rad": 4})); oid += 1
    for pcol in (3, 9, 14):
        for k in range(4):
            rects.append(rect(oid, (pcol + k) * 56.0 + 1, 392.0, 54.0, 54.0, 0.78, 0.52, 0.26, 1.0, 0, oid, {"rad": 5})); oid += 1
        rects.append(rect(oid, (pcol + 1) * 56.0 + 10, 344.0, 36.0, 36.0, 1.0, 0.84, 0.24, 1.0, 5, oid, {"rad": 8})); oid += 1
    # Player
    px = 520.0 if mode == "parallax" else 220.0
    rects.append(rect(50, px, 504.0, 42.0, 56.0, 0.22, 0.84, 1.0, 1.0, 20, 500, {"rad": 8, "an": {"mov": [60.0, 0.0]}}))
    rects.append(rect(900, 18, 16, 740, 44, 0.04, 0.07, 0.13, 0.92, 900, 900, {"rad": 10, "sp": 1, "mat": 1}))
    hud = (
        "Scorrimento Camera + PBE_SPRITE_WRAP | Frustum Culling GPU attivo"
        if mode == "parallax"
        else "Hot-Reload F5 (FSpriteReloadId) -> Atlas aggiornato a caldo senza riavvio!"
        if mode == "reload"
        else "Tilemap 48x12 | A/D: Muovi | F5: Hot-Reload | G: FTilemapGetTile O(1)"
    )
    return base_snap([0.05, 0.08, 0.16, 1.0], rects=rects, texts=[text(901, 32, 28, hud, 17)])

def make_raycast_scene(mode: str):
    hit_col = (1.0, 0.95, 0.45, 1.0) if mode == "spatial" else (0.92, 0.34, 0.42, 1.0)
    rects = [
        # Tank parent + attached turret + orbiting drone
        rect(10, 180, 300, 68, 56, 0.18, 0.76, 0.98, 1.0, 20, 10, {"rad": 10}),
        rect(11, 228, 320, 38, 16, 1.0, 0.84, 0.25, 1.0, 25, 11, {"rad": 5}),
        rect(12, 214, 240, 16, 16, 0.30, 1.0, 0.65, 1.0, 22, 12, {"rad": 8}),
        # Targets
        rect(100, 560, 240, 44, 180, *hit_col, 15, 20),
        rect(101, 780, 150, 54, 120, 0.96, 0.62, 0.22, 1.0, 15, 21),
        rect(102, 740, 410, 62, 130, 0.68, 0.46, 0.98, 1.0, 15, 22),
        rect(103, 390, 450, 50, 50, 0.24, 0.88, 0.66, 1.0, 15, 23),
        rect(900, 18, 16, 780, 44, 0.05, 0.08, 0.14, 0.92, 900, 900, {"rad": 10, "sp": 1, "mat": 1}),
    ]
    lines = [
        {"id": 50, "w": 3.5, "c": [0.25, 1.0, 0.88, 0.95], "z": 30, "o": 40, "cap": 1, "join": 1, "cl": False, "pts": [[266, 328], [560, 328]]},
    ]
    if mode == "radar":
        # Radar circle polygon around tank
        pts = [[214 + math.cos(i / 36.0 * math.tau) * 260.0, 328 + math.sin(i / 36.0 * math.tau) * 260.0] for i in range(36)]
        lines.append({"id": 51, "w": 2.5, "c": [0.35, 0.95, 0.65, 0.75], "z": 12, "o": 41, "cap": 1, "join": 1, "cl": True, "pts": pts, "dash": [14.0, 8.0]})
    orbits = [{"ot": 0, "oid": 12, "tt": 0, "tid": 10, "r": 74.0, "sp": math.radians(135.0), "ph": 0.0}]
    hud = (
        "Radar FWorldQueryCircle (r=260 px) -> Trovati ID 103 e bordo 100!"
        if mode == "radar"
        else "Raycast HIT ID 100 (294 px) + FAudioSetSpatial + PlayOneShotEx (pitch=1.06)"
        if mode == "spatial"
        else "FWorldAttach(torretta) + FWorldOrbitDeg(drone 135°/s) + FWorldRaycast"
    )
    return base_snap([0.04, 0.06, 0.11, 1.0], rects=rects, texts=[text(901, 32, 28, hud, 17)], lines=lines, orbits=orbits)

def make_ui_scene(mode: str):
    card_y = 330.0 if mode == "easing" else 120.0
    rects = [
        rect(10, 72, 96, 480, 320, 0.08, 0.12, 0.21, 0.96, 100, 10, {"rad": 16, "sp": 1, "mat": 1, "bd": {"w": 2, "c": [0.24, 0.78, 1.0, 0.85], "f": True}}),
        rect(30, 620, card_y, 410, 110, 0.14, 0.56, 0.94, 1.0, 110, 20, {"rad": 14, "sp": 1, "mat": 1}),
        rect(40, 72, 454, 958, 120, 0.07, 0.10, 0.18, 0.94, 100, 30, {"rad": 14, "sp": 1, "mat": 1, "bd": {"w": 1.5, "c": [0.38, 0.88, 0.64, 0.75], "f": True}}),
    ]
    typed = "Ciao PyBitEngine v2 — àèéìòù!" if mode == "typing" else ""
    status = (
        "FRectOnAnimDone scattato! Easing PBE_EASE_OUT_BACK completato"
        if mode == "easing"
        else "FNewCharEvent attivo: ricezione caratteri Unicode + accenti!"
        if mode == "typing"
        else "FDx12ClipRect(slot=1) | FTextSetMaxWidth + Align CENTER + Outline + Shadow"
    )
    texts = [
        text(20, 104, 134, "Tipografia DirectWrite Pro:", 24, (0.96, 0.98, 1.0, 1.0), 120, 40),
        text(21, 104, 174, "Wrapping automatico, Outline SDF,", 21, (0.78, 0.90, 1.0, 1.0), 120, 41),
        text(22, 104, 210, "Shadow morbida e Clip Rect GPU!", 21, (0.78, 0.90, 1.0, 1.0), 120, 42),
        text(35, 646, card_y + 38, "Card Easing PBE_EASE_OUT_BACK", 22, (1.0, 1.0, 1.0, 1.0), 130, 45),
        text(41, 96, 476, status, 18, (0.40, 0.92, 0.72, 1.0), 120, 50),
        text(42, 96, 520, "Input Unicode: " + typed + "_", 22, (1.0, 0.96, 0.80, 1.0), 120, 51),
    ]
    return base_snap([0.04, 0.06, 0.11, 1.0], rects=rects, texts=texts)

def make_video_tags_scene(mode: str):
    lvl_col = (0.98, 0.56, 0.24, 0.94) if mode == "tags" else (0.22, 0.78, 0.98, 0.94)
    rects = [
        # Video frame box left
        rect(200, 60, 96, 560, 315, 0.08, 0.11, 0.20, 1.0, 10, 10, {"rad": 12, "bd": {"w": 2, "c": [0.35, 0.80, 1.0, 0.8], "f": True}}),
        rect(201, 84, 376, 512, 10, 0.16, 0.22, 0.34, 1.0, 15, 11, {"rad": 5}),
        rect(202, 84, 376, 260, 10, 0.28, 0.92, 0.76, 1.0, 16, 12, {"rad": 5}),
        # HUD top
        rect(900, 18, 16, 1084, 48, 0.06, 0.09, 0.16, 0.94, 900, 900, {"rad": 10, "sp": 1, "mat": 1, "bd": {"w": 1.5, "c": [0.28, 0.78, 1.0, 0.75], "f": True}}),
    ]
    for i in range(6):
        rects.append(rect(300 + i, 660 + (i % 3) * 130, 110 + (i // 3) * 140, 110, 110, *lvl_col, 20, 20 + i, {"rad": 12}))
    lines = []
    if mode == "fps":
        lines.append({"id": 400, "w": 2.0, "c": [0.35, 1.0, 0.75, 0.95], "z": 950, "o": 950, "cap": 1, "join": 1, "cl": False, "pts": [[540, 330], [580, 330]]})
        lines.append({"id": 401, "w": 2.0, "c": [0.35, 1.0, 0.75, 0.95], "z": 950, "o": 951, "cap": 1, "join": 1, "cl": False, "pts": [[560, 310], [560, 350]]})
    hud = (
        "FSceneFreeTag(100) + FSceneBeginTag(100) -> Livello #2 caricato in 1 riga!"
        if mode == "tags"
        else "FWindowLockCursor(True) + FNewRawMouseEvent -> Mirino FPS attivo!"
        if mode == "fps"
        else "Video MP4 (MF) | Gamepad XInput + Rumble | RAII AlignedBuffer 64 KB | Scene Tags"
    )
    texts = [
        text(901, 34, 28, hud, 17),
        text(205, 190, 232, "MEDIA FOUNDATION VIDEO PLAYER (.mp4)", 18, (0.85, 0.94, 1.0, 1.0), 30, 30, sp=0),
        text(350, 660, 404, "Livello Tag #2 (FSceneFreeTag)" if mode == "tags" else "Livello Tag #1 (FSceneBeginTag)", 19, (0.94, 0.96, 1.0, 1.0), 30, 35, sp=0),
    ]
    return base_snap([0.04, 0.06, 0.10, 1.0], rects=rects, texts=texts, lines=lines)

scenes_path = ROOT / "src/data/capturedOfficialScenes.json"
scenes = json.loads(scenes_path.read_text(encoding="utf-8"))

scenes["particelle-blend-timescale"] = {
    "modes": {
        "default": make_particle_scene("default"),
        "slowmo": make_particle_scene("slowmo"),
        "burst": make_particle_scene("burst"),
    },
    "textures": {},
}
scenes["tilemap-camera-wrap"] = {
    "modes": {
        "default": make_tilemap_scene("default"),
        "parallax": make_tilemap_scene("parallax"),
        "reload": make_tilemap_scene("reload"),
    },
    "textures": {},
}
scenes["raycast-gerarchia-audio"] = {
    "modes": {
        "default": make_raycast_scene("default"),
        "radar": make_raycast_scene("radar"),
        "spatial": make_raycast_scene("spatial"),
    },
    "textures": {},
}
scenes["ui-tipografia-clip-easing"] = {
    "modes": {
        "default": make_ui_scene("default"),
        "easing": make_ui_scene("easing"),
        "typing": make_ui_scene("typing"),
    },
    "textures": {},
}
scenes["video-gamepad-scene-tags"] = {
    "modes": {
        "default": make_video_tags_scene("default"),
        "tags": make_video_tags_scene("tags"),
        "fps": make_video_tags_scene("fps"),
    },
    "textures": {},
}

scenes_path.write_text(json.dumps(scenes, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"Updated src/data/capturedOfficialScenes.json ({len(scenes)} total bundles)")
