"""PyBitEngine showcase: un impatto lacera la finestra e rivela il desktop.

Avvio: doppio clic su AVVIA_DEMO_ESPLOSIONE.bat

R rilancia l'impatto, T richiude/apre il foro, L luci, V vignetta,
1/2/3 cambia ambiente, ESC esce.
Grafica, animazioni, illuminazione GPU e ritaglio finestra usano PBE.
"""

from __future__ import annotations

import math
import threading

from PyBitEngine.src import *


WIDTH, HEIGHT = 1280, 800
FONT = "Segoe UI"
CENTER = (820, 400)
# Mantiene il cratere intero nel client area, con margine per bordo e scintille.
HOLE_RADIUS_X, HOLE_RADIUS_Y = 300, 228
WINDOW_TITLE = "PyBitEngine — IMPACT / Desktop breach"
SHARD_FIRST, TARGET_FIRST = 5000, 6000
SHARD_COUNT = 96
CRACK_FIRST, CRACK_COUNT = 4000, 48
PROJECTILE, PROJECTILE_TARGET = 800, 801
IMPACT_TRIGGER = 815
PROJECTILE_PARTS = (800, 802, 803, 804)
PROJECTILE_TARGETS = (801, 812, 813, 814)
HOLE_STEPS = 40
FLASH_HALO_ID, FLASH_CORE_ID = 850, 851
RIM_FIRST, RIM_COUNT = 2200, 144
LIGHT_IMPACT, LIGHT_FILL = 10, 11
AMBIENTS = {
    1: ((0.38, 0.53, 0.90), 0.25),
    2: ((1.00, 0.55, 0.35), 0.34),
    3: ((0.92, 0.97, 1.00), 0.72),
}


def require(result, operation):
    if result is None or result < 0:
        raise RuntimeError(f"{operation} non riuscita: codice {result}")
    return result


def desktop_breach(radius_x=HOLE_RADIUS_X, radius_y=HOLE_RADIUS_Y):
    """Forma frastagliata compatibile con le regioni Win32 rettangolari."""
    radius_x = int(round(radius_x))
    radius_y = int(round(radius_y))
    cx, cy = CENTER
    rows = []
    step = 5
    if radius_x <= 0 or radius_y <= 0:
        return ()
    for y in range(cy - radius_y, cy + radius_y, step):
        dy = (y + step * 0.5 - cy) / radius_y
        if abs(dy) >= 1:
            continue
        half = radius_x * math.sqrt(1 - dy * dy)
        angle = math.asin(dy)
        # I due lati hanno fratture indipendenti, come vetro scheggiato.
        jaggedness = min(1.0, min(radius_x, radius_y) / 42.0)
        left_noise = jaggedness * (10 * math.sin(angle * 17 + 0.4) +
                                   7 * math.sin(angle * 31 + 1.7) +
                                   4 * math.sin(angle * 53))
        right_noise = jaggedness * (9 * math.sin((math.pi - angle) * 19 + 0.8) +
                                    6 * math.sin((math.pi - angle) * 37 + 2.1) +
                                    4 * math.sin((math.pi - angle) * 59))
        x1 = int(cx - half + left_noise)
        x2 = int(cx + half + right_noise)
        if x2 > x1:
            rows.append((x1, y, x2, y + step + 1))
    return tuple(rows)


def _breach_edge(angle, radius_x, radius_y):
    """Point on the same serrated boundary used by the Win32 cutout."""
    cx, cy = CENTER
    dy = max(-1.0, min(1.0, math.sin(angle)))
    scan_angle = math.asin(dy)
    half = radius_x * math.sqrt(max(0.0, 1 - dy * dy))
    jaggedness = min(1.0, min(radius_x, radius_y) / 42.0)
    left_noise = jaggedness * (10 * math.sin(scan_angle * 17 + .4) +
                               7 * math.sin(scan_angle * 31 + 1.7) +
                               4 * math.sin(scan_angle * 53))
    right_noise = jaggedness * (9 * math.sin((math.pi - scan_angle) * 19 + .8) +
                                6 * math.sin((math.pi - scan_angle) * 37 + 2.1) +
                                4 * math.sin((math.pi - scan_angle) * 59))
    if math.cos(angle) >= 0:
        edge_x = cx + half + right_noise
    else:
        edge_x = cx - half + left_noise
    return edge_x, cy + dy * radius_y


def _build_scene():
    require(FRect(1, 0, 0, WIDTH, HEIGHT, 0.018, 0.024, 0.039, 1), "sfondo")
    # Sfumatura navy discreta per staccare il vetro dal desktop sottostante.
    bg_ids, bg_xy, bg_wh, bg_colors = [], [], [], []
    for i in range(32):
        y = i * (HEIGHT / 32)
        t = i / 31
        bg_ids.append(100 + i)
        bg_xy.append((0, y))
        bg_wh.append((WIDTH, HEIGHT / 32 + 1))
        bg_colors.append((.014 + .010 * t, .020 + .012 * t, .036 + .018 * t, 1))
    require(FRectBatch(bg_ids, bg_xy, bg_wh, bg_colors), "sfumatura sfondo")

    # Inquadratura cinematografica: niente griglia o pannelli rétro.
    require(FRect(2, 0, 0, WIDTH, 76, 0.018, 0.025, 0.042, 0.82), "barra superiore")
    require(FRect(3, 0, 75, WIDTH, 1, 0.34, 0.70, 0.79, 0.26), "riflesso superiore")
    require(FRectRounded(4, 38, 118, 4, 54, 2, 0.96, 0.40, 0.19, 0.92), "accento titolo")
    cx, cy = CENTER

    # Polvere sottile per dare profondità alla scena.
    require(FRect(CENTER[0], cx, cy, 1, 1, 0, 0, 0, 0), "centro invisibile")
    dust_ids, dust_xy, dust_wh, dust_colors = [], [], [], []
    for i in range(74):
        x = 48 + ((i * 197 + 31) % 1180)
        y = 105 + ((i * 113 + 59) % 650)
        size = 1 + (i % 3)
        dust_ids.append(3000 + i)
        dust_xy.append((x, y))
        dust_wh.append((size, size))
        dust_colors.append((.30, .67 + (i % 4) * .06, .86, .22 + (i % 3) * .08))
    require(FRectBatch(dust_ids, dust_xy, dust_wh, dust_colors), "polvere")


def _build_shards():
    cx, cy = CENTER
    ids, xy, wh, colors = [], [], [], []
    for i in range(SHARD_COUNT):
        angle = (2 * math.pi * i / SHARD_COUNT) + .11 * math.sin(i * 2.4)
        radius = 130 + (i % 6) * 11
        tx, ty = cx + math.cos(angle) * radius, cy + math.sin(angle) * radius
        size = 12 + (i * 13 % 21)
        width, height = size * (1.55 if i % 3 else 1.15), max(5, size * .48)
        ident, tid = SHARD_FIRST + i, TARGET_FIRST + i
        ids.extend((ident, tid))
        xy.extend(((cx - width / 2, cy - height / 2), (tx - width / 2, ty - height / 2)))
        wh.extend(((width, height), (1, 1)))
        if i % 7 == 0:
            shard_color = (.98, .51 + (i % 3) * .1, .22, .98)
        else:
            shard_color = (.76, .91, 1.0, .98) if i % 4 else (.22, .83, 1.0, .96)
        colors.extend(((shard_color[0], shard_color[1], shard_color[2], 0), (0, 0, 0, 0)))
    require(FRectBatch(ids, xy, wh, colors), "schegge")
    for i in range(SHARD_COUNT):
        ident = SHARD_FIRST + i
        angle = (360 * i / SHARD_COUNT) + 35
        require(FRectRotation(ident, angle), "rotazione scheggia")


def _build_cracks():
    """Linee di frattura sul vetro, poi cancellate dal bordo che avanza."""
    cx, cy = CENTER
    cracks = []
    for i in range(32):
        angle = 2 * math.pi * i / 32 + .09 * math.sin(i * 2.7)
        length = 240 + (i * 61 % 230)
        inner = 7
        mid = inner + length / 2
        ident = CRACK_FIRST + len(cracks)
        x = cx + math.cos(angle) * mid - length / 2
        y = cy + math.sin(angle) * mid - .8
        cracks.append((ident, x, y, length, 1.6, angle))
        # Piccole biforcazioni spostate lungo ogni seconda linea principale.
        if i % 2 == 0:
            branch_angle = angle + (.35 if i % 4 == 0 else -.35)
            branch_len = 40 + (i * 17 % 75)
            branch_mid = inner + length * .72
            bx = cx + math.cos(angle) * branch_mid - branch_len / 2
            by = cy + math.sin(angle) * branch_mid - .6
            cracks.append((CRACK_FIRST + len(cracks), bx, by, branch_len, 1.2, branch_angle))
    for ident, x, y, width, height, angle in cracks:
        require(FRectRounded(ident, x, y, width, height, height / 2,
                             .74, .88, .96, 0), "crepa vetro")
        require(FRectRotation(ident, math.degrees(angle)), "orientamento crepa")


def _build_projectile():
    """Cometa d'impatto costruita solo con forme native PyBitEngine."""
    sx, sy = 100, CENTER[1]
    ex, ey = CENTER
    parts = (
        (PROJECTILE, (sx, sy - 9), (50, 18), (1.0, .56, .21, 1.0), (ex - 25, ey - 9)),
        (802, (sx - 26, sy - 14), (74, 28), (.98, .30, .11, .38), (ex - 51, ey - 14)),
        (803, (sx - 68, sy - 2), (104, 4), (1.0, .74, .40, .72), (ex - 93, ey - 2)),
        (804, (sx - 106, sy + 3), (126, 2), (.28, .73, 1.0, .48), (ex - 131, ey + 3)),
    )
    for ident, (x, y), (w, h), color, (tx, ty) in parts:
        require(FRectRounded(ident, x, y, w, h, h / 2, *color), "corpo proiettile")
        target = PROJECTILE_TARGET if ident == PROJECTILE else PROJECTILE_TARGETS[PROJECTILE_PARTS.index(ident)]
        require(FRect(target, tx, ty, 2, 2, 0, 0, 0, 0), "bersaglio proiettile")
    # Il marker è davanti al nucleo: la collisione avviene quando il centro
    # luminoso raggiunge il punto della frattura, non quando ne tocca il bordo.
    require(FRect(IMPACT_TRIGGER, ex + 25, ey - 1, 2, 2, 0, 0, 0, 0), "punto d'impatto")
    # Flash caldo a due livelli: resta leggibile anche sulla scena scura.
    require(FRectRounded(FLASH_HALO_ID, ex - 76, ey - 76, 152, 152, 76,
                         1.0, .24, .055, 0), "alone d'impatto")
    require(FRectRounded(FLASH_CORE_ID, ex - 29, ey - 29, 58, 58, 29,
                         1.0, .94, .72, 0), "nucleo d'impatto")


def _build_rim():
    """Bordo caldo persistente che rende leggibile il taglio sul desktop scuro."""
    cx, cy = CENTER
    rx, ry = HOLE_RADIUS_X + 13, HOLE_RADIUS_Y + 12
    for i in range(RIM_COUNT):
        angle = 2 * math.pi * i / RIM_COUNT
        px, py = cx + math.cos(angle) * rx, cy + math.sin(angle) * ry
        width = 8 + (i % 4) * 2
        height = 3 + (i % 3)
        # Alterna brace arancio, ambra e pochi riflessi quasi bianchi.
        if i % 11 == 0:
            color = (1.0, .88, .66, 0)
        elif i % 3:
            color = (1.0, .31 + (i % 4) * .06, .075, 0)
        else:
            color = (1.0, .62, .20, 0)
        ident = RIM_FIRST + i
        tangent = math.atan2(ry * math.cos(angle), -rx * math.sin(angle))
        require(FRectRounded(ident, px - width / 2, py - height / 2,
                             width, height, height / 2, *color), "frammento bordo")
        require(FRectRotation(ident, math.degrees(tangent)), "orientamento bordo")


def _move_rim(radius_x, radius_y):
    """Scala il bordo grafico insieme al ritaglio reale della finestra."""
    cx, cy = CENTER
    rx, ry = radius_x + 13, radius_y + 12
    ids, xy, angles = [], [], []
    for i in range(RIM_COUNT):
        angle = 2 * math.pi * i / RIM_COUNT
        width = 8 + (i % 4) * 2
        height = 3 + (i % 3)
        px, py = cx + math.cos(angle) * rx, cy + math.sin(angle) * ry
        ids.append(RIM_FIRST + i)
        xy.append((px - width / 2, py - height / 2))
        angles.append(math.degrees(math.atan2(ry * math.cos(angle), -rx * math.sin(angle))))
    require(FRectMoveBatch(ids, xy), "crescita bordo cratere")
    require(FRectRotationBatch(ids, angles), "orientamento bordo cratere")


def _build_lighting(dx):
    """Illuminazione GPU reale: luce mobile, luce sul cratere e vignettatura."""
    require(FDx12PointLightBatch(dx, [LIGHT_IMPACT, LIGHT_FILL], [
        (100, CENTER[1], 230, 2.0, 1.0, .34, .10, .45),
        (CENTER[0], CENTER[1], 360, 1.7, .12, .56, 1.0, .85),
    ]), "luci GPU")
    require(FDx12PointLightAttach(dx, LIGHT_IMPACT, PBE_WORLD_RECT, PROJECTILE),
            "aggancio luce al proiettile")
    ambient, strength = AMBIENTS[1]
    if FDx12SetLighting(dx, 1, *ambient, strength) != 1:
        raise RuntimeError(f"Illuminazione DX12 non riuscita: {Dx12LastError()}")
    if FDx12SetVignette(dx, 1, .50, .52, .70, .004, .010, .025) != 1:
        raise RuntimeError(f"Vignettatura DX12 non riuscita: {Dx12LastError()}")


def _hud():
    labels = [
        (10, 53, 24, "P Y B I T E N G I N E     /     IMPACT SEQUENCE", 11, (.56, .80, .88)),
        (11, 53, 43, "BREACH 01", 17, (.94, .96, .98)),
        (12, 50, 716, "R  IMPATTO     T  VARCO     L  LUCI     V  VIGNETTA     1/2/3  AMBIENTE     ESC  ESCI", 10, (.72, .82, .87)),
        (13, 1031, 112, "DESKTOP LIVE", 10, (.43, .86, .72)),
        (14, 1031, 132, "CRATERE 600 x 456", 9, (.53, .68, .75)),
        (19, 50, 684, "OGGETTO IN AVVICINAMENTO", 10, (.97, .65, .34)),
    ]
    for ident, x, y, text, size, color in labels:
        require(FText(ident, x, y, text, FONT, size, *color), "HUD")
        require(FTextMaterial(ident, PBE_MATERIAL_UNLIT), "materiale HUD")


class ImpactShow:
    def __init__(self, window, dx):
        self.window = window
        self.dx = dx
        self.open = False
        self.lights_on = True
        self.vignette_on = True
        self.ambient = 1
        self.stage = 0
        self.impact_started = False
        self.released_shards = 0
        self.stage_lock = threading.Lock()
        self.growth_generation = 0
        self.growth_cancel = threading.Event()
        self.growth_thread = None
        require(FRectCollider(PROJECTILE, IMPACT_TRIGGER, self._impact_callback),
                "collisione impatto")
        self.replay()

    def set_aperture(self, radius_x, radius_y):
        rects = desktop_breach(radius_x, radius_y)
        result = FWindowSetTransparentRects(self.window, rects) if rects else FWindowClearTransparentRects(self.window)
        if result != 0:
            raise RuntimeError(f"Aggiornamento regione desktop non riuscito: {result}")
        self.open = bool(rects)

    def set_hole(self, enabled):
        if enabled:
            _move_rim(HOLE_RADIUS_X, HOLE_RADIUS_Y)
            self.set_aperture(HOLE_RADIUS_X, HOLE_RADIUS_Y)
        else:
            self.set_aperture(0, 0)

    def toggle(self):
        with self.stage_lock:
            self.growth_cancel.set()
            self.growth_generation += 1
        self.set_hole(not self.open)

    def toggle_lights(self):
        self.lights_on = not self.lights_on
        ambient, strength = AMBIENTS[self.ambient]
        if FDx12SetLighting(self.dx, int(self.lights_on), *ambient, strength) != 1:
            raise RuntimeError(f"Illuminazione DX12 non riuscita: {Dx12LastError()}")

    def toggle_vignette(self):
        self.vignette_on = not self.vignette_on
        if FDx12SetVignette(self.dx, int(self.vignette_on),
                            .50, .52, .70, .004, .010, .025) != 1:
            raise RuntimeError(f"Vignettatura DX12 non riuscita: {Dx12LastError()}")

    def set_ambient(self, preset):
        self.ambient = preset
        ambient, strength = AMBIENTS[preset]
        if FDx12SetLighting(self.dx, int(self.lights_on), *ambient, strength) != 1:
            raise RuntimeError(f"Ambiente DX12 non riuscito: {Dx12LastError()}")

    def replay(self):
        with self.stage_lock:
            self.growth_cancel.set()
            self.growth_generation += 1
            self.growth_cancel = threading.Event()
            self.impact_started = False
            self.stage = 0
            self.released_shards = 0
        self.set_hole(False)
        require(FDx12PointLightIntensity(self.dx, LIGHT_IMPACT, .45), "reset luce d'impatto")
        FTextContent(19, "OGGETTO IN AVVICINAMENTO")
        cx, cy = CENTER
        for i in range(SHARD_COUNT):
            ident, tid = SHARD_FIRST + i, TARGET_FIRST + i
            angle = (2 * math.pi * i / SHARD_COUNT) + .11 * math.sin(i * 2.4)
            radius = 130 + (i % 6) * 11
            tx, ty = cx + math.cos(angle) * radius, cy + math.sin(angle) * radius
            size = 12 + (i * 13 % 21)
            width = size * (1.55 if i % 3 else 1.15)
            height = max(5, size * .48)
            require(FRectMove(ident, cx - width / 2, cy - height / 2), "reset scheggia")
            require(FRectMove(tid, tx - width / 2, ty - height / 2), "destinazione scheggia")
            require(FRectStop(ident), "arresto scheggia")
            require(FRectTransparency(ident, 0), "nascondi scheggia")
        for i in range(CRACK_COUNT):
            require(FRectTransparency(CRACK_FIRST + i, 0), "nascondi crepa")
        for i in range(RIM_COUNT):
            require(FRectTransparency(RIM_FIRST + i, 0), "nascondi bordo")
        require(FRectTransparency(FLASH_HALO_ID, 0), "nascondi alone")
        require(FRectTransparency(FLASH_CORE_ID, 0), "nascondi nucleo")

        starts = ((PROJECTILE, 100, CENTER[1] - 9),
                  (802, 74, CENTER[1] - 14),
                  (803, 32, CENTER[1] - 2),
                  (804, -6, CENTER[1] + 3))
        for ident, x, y in starts:
            require(FRectMove(ident, x, y), "reset traiettoria")
            require(FRectTransparency(ident, 1), "visibilita oggetto")

        with self.stage_lock:
            self.impact_started = False
        for ident, _x, _y in starts:
            target = (PROJECTILE_TARGET if ident == PROJECTILE else
                      PROJECTILE_TARGETS[PROJECTILE_PARTS.index(ident)])
            require(FRectGoTo(ident, target, RECT_MOVE_X | RECT_MOVE_Y, 790), "lancio oggetto")

    def _animate_breach(self, generation, cancel):
        """Espande il bordo grafico e rilascia schegge; il foro e' gia' completo."""
        for index in range(HOLE_STEPS):
            if cancel.wait(.025):
                return
            with self.stage_lock:
                if generation != self.growth_generation or not self.impact_started:
                    return
                self.stage = index
                progress = (index + 1) / HOLE_STEPS
                radius_x = 8 + (HOLE_RADIUS_X - 8) * progress
                radius_y = 7 + (HOLE_RADIUS_Y - 7) * progress
                _move_rim(radius_x, radius_y)
                self._release_shards(index, radius_x, radius_y)

    def _impact_callback(self):
        with self.stage_lock:
            if self.impact_started:
                return
            self.impact_started = True
            self.stage = -1
            generation = self.growth_generation
            cancel = self.growth_cancel
        FTextContent(19, "URTO  /  VETRO IN FRATTURA")
        require(FDx12PointLightIntensity(self.dx, LIGHT_IMPACT, 3.2), "flash luce d'impatto")
        for ident in PROJECTILE_PARTS:
            require(FRectStop(ident), "arresto oggetto")
            require(FRectTransparency(ident, 0), "estinzione oggetto")
        for i in range(CRACK_COUNT):
            ident = CRACK_FIRST + i
            require(FRectTransparency(ident, .88), "mostra crepa")
            require(FRectTransparencyTo(ident, 0, .72), "dissolvenza crepa")
        require(FRectTransparency(FLASH_HALO_ID, .96), "alone d'impatto")
        require(FRectTransparencyTo(FLASH_HALO_ID, 0, 1.2), "dissolvenza alone")
        require(FRectTransparency(FLASH_CORE_ID, 1), "nucleo d'impatto")
        require(FRectTransparencyTo(FLASH_CORE_ID, 0, 2.8), "dissolvenza nucleo")
        _move_rim(8, 7)
        for i in range(RIM_COUNT):
            require(FRectTransparency(RIM_FIRST + i, .9), "accensione bordo")
        # Aggiorna il ritaglio sul thread proprietario della finestra.
        # Bordo e schegge mantengono l'animazione progressiva.
        self.set_aperture(HOLE_RADIUS_X, HOLE_RADIUS_Y)
        thread = threading.Thread(target=self._animate_breach, args=(generation, cancel),
                                  name="pbe-breach-growth", daemon=True)
        self.growth_thread = thread
        thread.start()

    def _release_shards(self, stage, radius_x, radius_y):
        stop = ((stage + 1) * SHARD_COUNT) // HOLE_STEPS
        for i in range(self.released_shards, stop):
            ident, tid = SHARD_FIRST + i, TARGET_FIRST + i
            angle = (2 * math.pi * i / SHARD_COUNT) + .11 * math.sin(i * 2.4)
            nx, ny = math.cos(angle) / max(1, radius_x), math.sin(angle) / max(1, radius_y)
            length = math.hypot(nx, ny) or 1
            nx, ny = nx / length, ny / length
            edge_x, edge_y = _breach_edge(angle, radius_x, radius_y)
            # Start just outside the same serrated edge cut into the window.
            outset = 7 + (i % 3) * 2
            sx, sy = edge_x + nx * outset, edge_y + ny * outset
            size = 12 + (i * 13 % 21)
            width = size * (1.55 if i % 3 else 1.15)
            height = max(5, size * .48)
            distance = 55 + (i % 6) * 18
            tangent = -1 if i % 2 else 1
            tx = sx + nx * distance - ny * tangent * 18
            ty = sy + ny * distance + nx * tangent * 18
            require(FRectSize(ident, width, height), "dimensione scheggia")
            require(FRectMove(ident, sx - width / 2, sy - height / 2), "origine scheggia")
            require(FRectMove(tid, tx - width / 2, ty - height / 2), "vettore scheggia")
            require(FRectRotation(ident, math.degrees(angle) + 32 + (i % 5) * 11), "rotazione scheggia")
            require(FRectTransparency(ident, .98), "mostra scheggia")
            require(FRectGoTo(ident, tid, RECT_MOVE_X | RECT_MOVE_Y,
                              300 + (i % 7) * 44), "espulsione scheggia")
            require(FRectTransparencyTo(ident, 0, .42 + (i % 5) * .09), "dissolvenza scheggia")
        self.released_shards = stop


def main():
    window = FWindow(None, WINDOW_TITLE, 50, 42, WIDTH, HEIGHT, PBE_BORDERLESS | PBE_NOPAINT)
    if not window:
        raise RuntimeError("Impossibile creare la finestra Win32")
    dx = None
    show = None
    try:
        dx = FDx12Init(window, .014, .019, .033, 1)
        if not dx:
            raise RuntimeError("Impossibile inizializzare DirectX 12")
        if FDx12SetFps(dx, 60) != 1:
            raise RuntimeError(f"Impostazione FPS non riuscita: {Dx12LastError()}")
        _build_scene()
        _build_shards()
        _build_cracks()
        _build_projectile()
        _build_rim()
        _hud()
        _build_lighting(dx)
        show = ImpactShow(window, dx)
        FNewKeyEvent(EVENT_PRESS, KEY_R, window, show.replay)
        FNewKeyEvent(EVENT_PRESS, KEY_T, window, show.toggle)
        FNewKeyEvent(EVENT_PRESS, KEY_L, window, show.toggle_lights)
        FNewKeyEvent(EVENT_PRESS, KEY_V, window, show.toggle_vignette)
        for key, preset in ((KEY_1, 1), (KEY_2, 2), (KEY_3, 3)):
            FNewKeyEvent(EVENT_PRESS, key, window, lambda p=preset: show.set_ambient(p))
        FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, window, lambda: FWindowClose(window))
        print("IMPACT pronto: R impatto, T varco desktop, L luci, V vignetta, 1/2/3 ambiente, ESC esci.")
        FDx12Loop(dx)
    finally:
        if show is not None:
            show.growth_cancel.set()
            thread = show.growth_thread
            if thread is not None and thread.is_alive():
                thread.join(timeout=0.5)
        if dx:
            FDx12Free(dx)
        FWindowClearTransparentRects(window)
        FWindowClose(window)


if __name__ == "__main__":
    main()
