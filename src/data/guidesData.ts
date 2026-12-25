export type GuideChapterId =
  | 'games'
  | 'lab'
  | 'workflows'
  | 'glossary'
  | 'effects'
  | 'proportions'
  | 'gamedev'
  | 'limits';

export interface EffectRecipe {
  id: string;
  title: string;
  dimension: '2D' | '2.5D';
  difficulty: 'Base' | 'Intermedio' | 'Avanzato';
  subtitle: string;
  howItWorks: string;
  steps: string[];
  codeTitle: string;
  code: string;
  tips: string[];
  warnings: string[];
  limits: string[];
  relatedModule: string;
  relatedApis: string[];
}

export interface GameDevGuide {
  id: string;
  title: string;
  subtitle: string;
  explanation: string;
  keyPoints: string[];
  codeTitle: string;
  code: string;
  tips: string[];
  warnings: string[];
  relatedModule: string;
}

export interface PerformanceLadderTier {
  level: 1 | 2 | 3 | 4;
  tierLabel: string;
  entityTarget: string;
  headline: string;
  techniques: string[];
  lessonIndex: number;
  lessonLabel: string;
}

export interface EngineLimitRow {
  subsystem: string;
  limitName: string;
  exactValue: string;
  practicalMeaning: string;
}

export interface PitfallItem {
  title: string;
  wrong: string;
  right: string;
  why: string;
}

export const EFFECT_RECIPES: EffectRecipe[] = [
  {
    id: 'lighting',
    title: 'Illuminazione Dinamica 2D (Ambient, Point & Spot Light)',
    dimension: '2.5D',
    difficulty: 'Base',
    subtitle: 'Trasforma una scena piatta in un ambiente atmosferico con torce mobili, fari direzionali e materiali emissivi.',
    howItWorks:
      'Quando attivi FDx12SetLighting, DirectX 12 renderizza gli oggetti con materiale PBE_MATERIAL_LIT (default) moltiplicandoli per la luce ambientale più la somma HDR di tutte le Point Light e Spot Light nel raggio d’azione. Gli oggetti impostati su PBE_MATERIAL_UNLIT (come HUD, laser o gemme) ignorano il buio e brillano a piena intensità.',
    steps: [
      'Attiva il motore luci con FDx12SetLighting scegliendo un ambient basso (es. 0.12–0.25) per fare risaltare le fonti luminose.',
      'Aggiungi luci puntiformi (FDx12PointLight) per torce/fuochi o luci coniche (FDx12SpotLight) per fari, lanterne e coni visivi dei nemici.',
      'Usa FDx12PointLightAttach per agganciare automaticamente una luce al giocatore o a un proiettile: il motore C ne aggiorna la posizione a ogni frame.',
      'Imposta PBE_MATERIAL_UNLIT su HUD, testi di gioco e oggetti emissivi così restano sempre leggibili anche nelle zone buie.',
    ],
    codeTitle: 'Python · Scena completa con torcia agganciata, faro Spot e HUD Unlit',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectSpace, FRectMaterial, FText, FTextSpace, FTextMaterial,
    FDx12SetLighting, FDx12PointLight, FDx12PointLightAttach,
    FDx12SpotLight, FDx12SetToneMapping,
    FNewKeyEvent, FRectMoving, FRectStop, FWindowClose,
    PBE_WINDOWED, PBE_WORLD_RECT, PBE_SPACE_HUD, PBE_MATERIAL_UNLIT,
    PBE_TONEMAP_ACES, RECT_MOVE_X, EVENT_PRESS, EVENT_RELEASE,
    KEY_A, KEY_D, KEY_ESCAPE,
)

win = FWindow(None, "Guida Luci 2D", 80, 60, 1280, 720, PBE_WINDOWED)
dx  = FDx12Init(win, 0.03, 0.04, 0.07, 1.0)

# 1. Pavimento e giocatore (entrambi PBE_MATERIAL_LIT di default)
FRect(1, 0, 0, 1280, 720, 0.24, 0.28, 0.36, 1.0)
FRect(10, 320, 320, 48, 48, 0.25, 0.78, 0.96, 1.0)

# 2. Barra HUD fissata allo schermo e immune al buio (UNLIT + SPACE_HUD)
FText(20, 24, 20, "Muovi con A / D · ESC esci", "Segoe UI", 24, 1.0, 1.0, 1.0)
FTextSpace(20, PBE_SPACE_HUD)
FTextMaterial(20, PBE_MATERIAL_UNLIT)

# 3. Luce ambientale blu notte + tone mapping ACES per colori HDR morbidi
FDx12SetLighting(dx, True, r=0.14, g=0.18, b=0.28, ambient=0.22)
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, exposure=1.05)

# 4. Torcia calda agganciata al centro del giocatore (ID Rect = 10)
FDx12PointLight(dx, 1, 344, 344, radius=320.0, falloff=2.0, r=1.0, g=0.72, b=0.35, intensity=1.9)
FDx12PointLightAttach(dx, 1, PBE_WORLD_RECT, 10, offset_x=0.0, offset_y=0.0)

# 5. Faro Spot direzionale puntato verso il basso-destra (35°)
FDx12SpotLight(
    dx, 2, 160.0, 110.0,
    radius=520.0, falloff=1.8, r=0.45, g=0.85, b=1.0,
    intensity=2.2, angle_deg=35.0, inner_deg=18.0, outer_deg=36.0,
)

# Movimento fluido nativo in C (argomenti: id, maschera assi, velocità px/s)
FNewKeyEvent(EVENT_PRESS,   KEY_D, win, lambda: FRectMoving(10, RECT_MOVE_X, 340.0))
FNewKeyEvent(EVENT_RELEASE, KEY_D, win, lambda: FRectStop(10, RECT_MOVE_X))
FNewKeyEvent(EVENT_PRESS,   KEY_A, win, lambda: FRectMoving(10, RECT_MOVE_X, -340.0))
FNewKeyEvent(EVENT_RELEASE, KEY_A, win, lambda: FRectStop(10, RECT_MOVE_X))
FNewKeyEvent(EVENT_PRESS,   KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)`,
    tips: [
      'Usa falloff=2.0 per un decadimento morbido naturale; abbassalo a 1.0–1.3 per fari industriali netti.',
      'Abbina sempre FDx12SetToneMapping(dx, PBE_TONEMAP_ACES) quando usi luci con intensity > 1.0.',
      'Per fonti emissive (torce, gemme, lampioni) crea un piccolo Rect/Sprite con PBE_MATERIAL_UNLIT sopra la luce: attiverà anche il Bloom.',
    ],
    warnings: [
      'Se attivi FDx12SetLighting senza luci e con ambient=0.0 tutta la scena LIT diventerà completamente nera.',
      'Ricorda di impostare PBE_MATERIAL_UNLIT sui testi HUD: altrimenti si scuriranno quando il giocatore si allontana dalle luci.',
    ],
    limits: [
      'radius > 0.0, falloff > 0.0, r/g/b in [0.0, 1.0], intensity >= 0.0; per SpotLight deve valere 0 <= inner_deg <= outer_deg <= 360 con outer_deg > 0 (angoli totali di apertura del cono, non semi-angoli). Nessun tetto fisso al numero di luci (memoria dinamica; luci fuori vista o con intensity=0 costano 0 GPU).',
      'Le luci operano sempre in coordinate mondo (PBE_SPACE_WORLD) e seguono la camera 2D automaticamente.',
    ],
    relatedModule: 'PBE_DX12',
    relatedApis: ['FDx12SetLighting', 'FDx12PointLight', 'FDx12PointLightAttach', 'FDx12SpotLight', 'FRectMaterial'],
  },
  {
    id: 'shadows',
    title: 'Ombre Morbide GPU (PCF 5-Tap su Rect, Poligoni, Sprite e Linee)',
    dimension: '2.5D',
    difficulty: 'Intermedio',
    subtitle: 'Proietta ombre realistiche da colonne, muri, alberi PNG trasparenti e linee vettoriali con penombra morbida.',
    howItWorks:
      'Il renderer DX12 calcola le ombre in GPU proiettando i segmenti di ogni Shadow Blocker rispetto alle luci attive e applicando un filtro PCF 5-tap controllato dal parametro softness (in pixel). Puoi usare blocker rettangolari, poligonali, estratti dalla silhouette alpha di uno Sprite/GIF o direttamente da una Line.',
    steps: [
      'Attiva prima l’illuminazione (FDx12SetLighting) e poi le ombre con FDx12SetShadows(dx, True, softness=8.0).',
      'Per muri o casse rettangolari aggancia il blocker con FDx12ShadowBlockerAttach(dx, blocker_id, PBE_WORLD_RECT, rect_id).',
      'Per personaggi, alberi o GIF con trasparenza usa FDx12ShadowBlockerAlphaAttach(dx, blocker_id, sprite_id, threshold=128) così l’ombra segue la sagoma reale e non il rettangolo.',
      'Per recinzioni o barriere vettoriali usa FDx12ShadowBlockerLineAttach(dx, blocker_id, line_id, threshold=128).',
    ],
    codeTitle: 'Python · Ombre morbide da colonna mobile, poligono e Sprite alpha',
    code: `from PyBitEngine import (
    FDx12SetLighting, FDx12PointLight, FDx12SetShadows,
    FDx12ShadowBlockerAttach, FDx12ShadowBlockerPolygon,
    FDx12ShadowBlockerAlphaAttach, FRect, FSprite,
    PBE_WORLD_RECT,
)

# 1. Attiva luci e ombre con penombra PCF 5-tap morbida (8 px)
FDx12SetLighting(dx, True, 0.10, 0.12, 0.18, ambient=0.18)
FDx12PointLight(dx, 1, 300.0, 320.0, radius=560.0, falloff=1.8, r=1.0, g=0.86, b=0.65, intensity=2.1)
FDx12SetShadows(dx, True, softness=8.0)

# 2. Colonna rettangolare con blocker agganciato (segue spostamenti e rotazioni!)
FRect(100, 480.0, 260.0, 64.0, 120.0, 0.42, 0.46, 0.56, 1.0)
FDx12ShadowBlockerAttach(dx, 1, PBE_WORLD_RECT, 100)

# 3. Roccia poligonale custom (lista di vertici mondo [x, y])
FDx12ShadowBlockerPolygon(dx, 2, [(680, 220), (745, 250), (725, 320), (655, 295)])

# 4. Sprite PNG trasparente: ombra sagomata sulla maschera alpha (threshold 1..255)
FSprite(101, 560.0, 410.0, "assets/albero.png", 96.0, 128.0)
FDx12ShadowBlockerAlphaAttach(dx, 3, 101, threshold=128)`,
    tips: [
      'Un softness tra 4.0 e 12.0 produce penombre cinematografiche; usa softness=0.0 per ombre nette stile noir/pixel-art.',
      'Se un muro si muove o ruota, usa *Attach invece del blocker fisso: non dovrai mai aggiornare il blocker a mano.',
    ],
    warnings: [
      'Non dimenticare di rimuovere il blocker con FDx12ShadowBlockerRemove(dx, blocker_id) quando distruggi un nemico o una porta, altrimenti l’ombra fantasma resta in scena.',
      'Con FDx12ShadowBlockerAlphaAttach e LineAttach il parametro threshold è un intero alpha in [1, 255] (non un float 0.0–1.0).',
    ],
    limits: [
      'softness >= 0.0 px (finito, nessun tetto fisso a 64 px); threshold alpha ammesso in [1, 255].',
      'I poligoni richiedono almeno 3 vertici finiti non degeneri; i RectRounded agganciati proiettano un contorno arrotondato a 28 vertici.',
    ],
    relatedModule: 'PBE_DX12',
    relatedApis: ['FDx12SetShadows', 'FDx12ShadowBlockerAttach', 'FDx12ShadowBlockerAlphaAttach', 'FDx12ShadowBlockerPolygon'],
  },
  {
    id: 'reflections',
    title: 'Riflessi Planari (Acqua, Pavimenti Lucidi e Specchi Inclinati)',
    dimension: '2.5D',
    difficulty: 'Intermedio',
    subtitle: 'Crea specchi d’acqua, pavimenti bagnati e superfici riflettenti anche inclinate o agganciate a oggetti mobili.',
    howItWorks:
      'PyBitEngine offre sia un piano riflettente globale rapido (FDx12SetPlanarReflection su una linea orizzontale plane_y) sia zone riflettenti multiple e localizzate (FDx12PlanarReflectionRect per laghi/pozzanghere e FDx12PlanarReflectionPanel / PanelAttach per specchi inclinati o mobili), con sfocatura, attenuazione progressiva (fade_distance) e tinta RGB.',
    steps: [
      'Per un lago o un pavimento riflettente delimitato, disegna il pavimento/acqua e posiziona sopra FDx12PlanarReflectionRect con le stesse coordinate.',
      'Regola opacity (0.30–0.55) per il realismo dell’acqua, fade_distance (180–320 px) per la dissolvenza verticale e blur (1.5–4.0) per superfici increspate.',
      'Per vetrine o specchi obliqui usa FDx12PlanarReflectionPanel indicando i due estremi p0, p1 e la profondità depth.',
      'Per uno scudo o specchio che ruota/si muove con un oggetto usa FDx12PlanarReflectionPanelAttach con coordinate locali normalizzate u, v.',
    ],
    codeTitle: 'Python · Pozzanghera riflettente + specchio inclinato agganciato',
    code: `from PyBitEngine import (
    FRect, FDx12PlanarReflectionRect, FDx12PlanarReflectionPanel,
)

# 1. Personaggio e lampione sopra la riva
FRect(10, 420.0, 310.0, 48.0, 92.0, 0.96, 0.45, 0.30, 1.0)
FRect(11, 560.0, 260.0, 18.0, 140.0, 0.95, 0.85, 0.40, 1.0)

# 2. Specchio d'acqua delimitato (y=410..620) con tinta azzurra e blur morbido
FRect(20, 220.0, 410.0, 560.0, 210.0, 0.05, 0.11, 0.19, 1.0)
FDx12PlanarReflectionRect(
    dx, 1,
    x=220.0, y=410.0, width=560.0, height=210.0,
    opacity=0.48,
    fade_distance=240.0,
    blur=2.5,
    tint=(0.74, 0.88, 1.0),
)

# 3. Specchio inclinato lungo il segmento p0 -> p1 con profondità 160 px
FDx12PlanarReflectionPanel(
    dx, 2,
    p0=(840.0, 420.0), p1=(1020.0, 360.0), depth=160.0,
    opacity=0.55, fade_distance=200.0, blur=1.0, tint=(0.90, 0.95, 1.0),
)`,
    tips: [
      'Abbina tint=(0.75, 0.88, 1.0) con blur=2.5 per acqua pulita, oppure tint=(0.95, 0.85, 0.70) con blur=4.0 per pavimenti in marmo/parquet lucido.',
      'Con un cielo notturno + Bloom + PlanarReflection i neon e le torce si riflettono automaticamente sull’acqua creando subito un look AAA indie.',
    ],
    warnings: [
      'Non sovrapporre molte zone riflettenti con blur elevato sullo stesso punto dello schermo per evitare pass GPU ridondanti.',
      'Nei pannelli agganciati (PanelAttach) i punti p0/p1 sono coordinate locali normalizzate rispetto al bersaglio (0..1 = bordo dell’oggetto), non pixel assoluti.',
    ],
    limits: [
      'opacity in [0.0, 1.0], fade_distance > 0.0, blur >= 0.0 (nessun tetto fisso); coordinate locali u/v di PanelAttach finite con segmento non degenere.',
    ],
    relatedModule: 'PBE_DX12',
    relatedApis: ['FDx12SetPlanarReflection', 'FDx12PlanarReflectionRect', 'FDx12PlanarReflectionPanel', 'FDx12PlanarReflectionPanelAttach'],
  },
  {
    id: 'extrude25d',
    title: 'Effetto 2.5D Completo: Estrusione, Normal Map & Y-Sort Top-Down',
    dimension: '2.5D',
    difficulty: 'Intermedio',
    subtitle: 'Dai spessore tridimensionale a edifici, casse, testi e sprite mantenendo la semplicità di un gioco 2D.',
    howItWorks:
      'Ogni primitiva PyBitEngine (Rect, RectRounded, Sprite, GIF, Text, Line) possiede una pipeline GPU dedicata all’estrusione 2.5D (*Extrude): solleva la faccia superiore di `height` pixel con inclinazione orizzontale `lean_x` (anch’essa in pixel), ombreggia automaticamente i lati (`shade_front`, `shade_side`) e smussa i bordi (`bevel`). Sui `RectRounded` lo shader SDF analitico elimina qualsiasi spigolo quadrato e genera ombre arrotondate fedeli a 28 vertici e collisioni esatte lungo gli archi (con sliding tangenziale). Attivando FDx12SetYSort(dx, True), il renderer ordina automaticamente i personaggi davanti o dietro gli edifici in base alla loro base inferiore Y.',
    steps: [
      'Attiva FDx12SetYSort(dx, True) una sola volta dopo FDx12Init per avere l’ordinamento di profondità top-down automatico.',
      'Applica FRectExtrude / FSpriteExtrude / FTextExtrude sugli elementi con volume (muri, palazzi, pilastri, titoli 3D).',
      'Opzionalmente carica una normal map tangent-space con FSpriteNormalMapLoad e applicala con FSpriteNormalMap(id, nmap_id) perché le luci dinamiche disegnino rilievi su mattoni e armature.',
      'Mantieni le collisioni sulla base 2D originale: il giocatore può camminare dietro al tetto dell’edificio grazie a Y-Sort.',
    ],
    codeTitle: 'Python · Villaggio 2.5D con edifici estrusi, Normal Map e Y-Sort',
    code: `from PyBitEngine import (
    FDx12SetYSort, FDx12SetLighting, FDx12PointLight,
    FRect, FRectZ, FRectExtrude,
    FSprite, FSpriteNormalMapLoad, FSpriteNormalMap, FSpriteExtrude,
    FText, FTextExtrude,
)

# 1. Abilita Y-Sort: chi ha i piedi più in basso viene disegnato DAVANTI
FDx12SetYSort(dx, True)

# 2. Terreno piatto su Z negativo (sempre dietro a edifici e personaggi)
FRect(1, 0, 0, 1280, 720, 0.16, 0.22, 0.18, 1.0)
FRectZ(1, -100)

# 3. Edificio 2.5D estruso (base 2D su y=260..380, altezza tetto 54 px, inclinazione +10 px)
FRect(10, 420, 260, 180, 120, 0.34, 0.42, 0.56, 1.0)
FRectExtrude(10, height=54.0, lean_x=10.0, shade_front=0.68, shade_side=0.42, bevel=0.35)

# 4. Sprite muro in pietra con Normal Map + estrusione 2.5D e luce radente
nmap = FSpriteNormalMapLoad("assets/pietra_normal.png")
FSprite(11, 680, 300, "assets/pietra_albedo.png", 128, 96)
FSpriteNormalMap(11, nmap)
FSpriteExtrude(11, height=36.0, lean_x=8.0)

# 5. Titolo con rilievo 2.5D
FText(20, 80, 48, "CITTA 2.5D", "Segoe UI", 42, 0.98, 0.84, 0.35)
FTextExtrude(20, height=10.0, lean_x=4.0, shade_front=0.55, shade_side=0.35, bevel=0.45)

# 6. Luce che rivela la normal map e le facce estruse
FDx12SetLighting(dx, True, 0.22, 0.24, 0.32, ambient=0.30)
FDx12PointLight(dx, 1, 650, 360, radius=380.0, falloff=1.8, r=1.0, g=0.82, b=0.55, intensity=1.8)`,
    tips: [
      'Usa lo stesso `lean_x` in pixel (es. 8.0–12.0 px) — o valori simmetrici +/-8 px rispetto al centro — su tutti gli oggetti della stessa scena così la prospettiva 2.5D risulta coerente ovunque.',
      'Per disattivare dinamicamente l’estrusione di un oggetto (es. un muro che crolla), chiama *Extrude(id, height=0.0).',
      'Con `FRectRounded` + `FRectExtrude` puoi creare colonne cilindriche, pedane smussate e cornici cave con collisioni fedeli agli angoli curvi.',
    ],
    warnings: [
      'Le hitbox di collisione restano sempre legate al rettangolo base 2D (x, y, w, h), non alla cima estrusa: questo è voluto così il personaggio può camminare dietro la parte alta degli edifici.',
      'Ricorda di mettere i pavimenti su Z negativo (es. -100) e l’HUD su PBE_SPACE_HUD o Z alto (+1000) quando Y-Sort è attivo.',
    ],
    limits: [
      'height >= 0.0, shade_front e shade_side in [0.0, 2.0], bevel in [0.0, 1.0].',
      'Le normal map condividono il limite texture DX12 di 16384×16384 px.',
    ],
    relatedModule: 'PBE_RECT',
    relatedApis: ['FRectExtrude', 'FSpriteExtrude', 'FSpriteNormalMap', 'FTextExtrude', 'FDx12SetYSort'],
  },
  {
    id: 'postfx',
    title: 'Post-Processing HDR: Bloom, Tone Mapping ACES & Vignettatura',
    dimension: '2D',
    difficulty: 'Base',
    subtitle: 'Rifinisci la resa finale del gioco con bagliori neon/magia, contrasto cinematografico e cornice visiva morbida.',
    howItWorks:
      'Alla fine del rendering scena, la pipeline HDR di pbe_dx12.dll esegue in sequenza: estrazione delle alte luci oltre `threshold` con ginocchio morbido (`soft_knee`) + blur radiale (`radius`) per il Bloom, compressione filmica HDR → SDR tramite Tone Mapping (`PBE_TONEMAP_ACES` o `REINHARD`) con esposizione configurabile, e infine Vignettatura per incorniciare la vista.',
    steps: [
      'Imposta FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, exposure=1.05) per gestire luci intense senza clip bianco.',
      'Attiva FDx12SetBloom(dx, 1, threshold=0.82, intensity=1.1, radius=1.6, soft_knee=0.5) per far brillare laser, magie e luci.',
      'Aggiungi FDx12SetVignette(dx, 1, intensity=0.38, radius=0.62, softness=0.65) per focalizzare l’attenzione sul centro.',
      'Per far brillare un proiettile o un neon senza alzare tutte le luci, impostalo su PBE_MATERIAL_UNLIT con colore vivido (o > 0.9) e metti una piccola PointLight vicino.',
    ],
    codeTitle: 'Python · Preset Post-Processing Neon / Cinematografico bilanciato',
    code: `from PyBitEngine import (
    FDx12SetBloom, FDx12SetToneMapping, FDx12SetVignette,
    PBE_TONEMAP_ACES,
)

# 1. Bloom selettivo: brillano solo le aree molto luminose (> 0.82)
FDx12SetBloom(
    dx,
    enabled=1,
    threshold=0.82,   # soglia luminanza HDR (>= 0.0)
    intensity=1.15,   # forza del bagliore (>= 0.0)
    radius=1.6,       # ampiezza diffusione in (0.0, 8.0]
    soft_knee=0.5,    # transizione morbida [0.0, 1.0]
)

# 2. Tone mapping ACES Filmic: contrasto ricco e alte luci naturali
FDx12SetToneMapping(dx, mode=PBE_TONEMAP_ACES, exposure=1.05)

# 3. Vignettatura discreta (puoi anche tingerla di rosso quando il player subisce danno!)
FDx12SetVignette(
    dx,
    enabled=1,
    intensity=0.38,
    radius=0.62,
    softness=0.65,
    r=0.0, g=0.0, b=0.0,
)`,
    tips: [
      'Effetto “danno subito” istantaneo: imposta temporaneamente la tinta della vignettatura su rosso (r=0.85, g=0.05, b=0.05, intensity=0.65) e riportala a nero dopo 0.25s.',
      'Su giochi pixel-art retro disattiva Bloom o usa radius piccolo (0.8) e threshold alto (0.95) per non perdere nitidezza.',
    ],
    warnings: [
      'Un threshold troppo basso (< 0.4) fa brillare anche lo sfondo e i testi HUD rendendoli difficili da leggere.',
      'Bloom e Vignette si applicano a fine frame: evita di mettere scritte minuscole proprio sugli angoli estremi se intensity della vignetta è alta.',
    ],
    limits: [
      'Bloom: radius > 0.0 finito (nessun tetto fisso a 8.0), soft_knee in [0.0, 1.0], threshold >= 0.0, intensity >= 0.0.',
      'ToneMapping: exposure > 0.0. Vignette: intensity in [0.0, 1.0], radius >= 0.0, softness > 0.0, tinta RGB in [0.0, 1.0].',
    ],
    relatedModule: 'PBE_DX12',
    relatedApis: ['FDx12SetBloom', 'FDx12SetToneMapping', 'FDx12SetVignette'],
  },
  {
    id: 'camera',
    title: 'Camera Cinematografica: Follow, Bounds, Parallasse & Screen Shake',
    dimension: '2.5D',
    difficulty: 'Base',
    subtitle: 'Inseguimento morbido del protagonista, confini del livello, sfondi multi-livello in parallasse e scosse d’impatto.',
    howItWorks:
      'La camera nativa in pbe_dx12.c trasforma tutti gli oggetti PBE_SPACE_WORLD direttamente negli shader DX12 (zero lavoro in Python). Con CameraFollow il motore C insegue il giocatore con smorzamento esponenziale `smooth`, rispetta i limiti `CameraBounds` per non mostrare il vuoto fuori mappa, scorre gli sfondi a velocità diverse per fasce Z (`CameraParallax`) e somma il `CameraShake` sugli impatti.',
    steps: [
      'Aggancia la camera al giocatore con FDx12CameraFollow(dx, PBE_WORLD_RECT, PLAYER_ID, smooth=8.0).',
      'Imposta i confini del mondo con FDx12CameraBounds(dx, True, 0.0, 0.0, 3200.0, 1800.0) così la vista non esce mai dalla mappa.',
      'Assegna fasce Z agli sfondi (es. cielo Z=-300, montagne Z=-200, alberi Z=-100) e configura FDx12CameraParallax per ogni fascia.',
      'Su esplosioni o atterraggi pesanti chiama FDx12CameraShake(dx, amplitude=14.0, duration=0.28, frequency=28.0).',
    ],
    codeTitle: 'Python · Camera Platformer / Action con Parallasse 3 livelli e Shake',
    code: `from PyBitEngine import (
    FDx12CameraFollow, FDx12CameraBounds, FDx12CameraParallax,
    FDx12CameraShake, FRect, FRectZ, PBE_WORLD_RECT,
)

# 1. Sfondi su piani Z separati
FRect(1, -200, 0, 4000, 720, 0.08, 0.12, 0.24, 1.0); FRectZ(1, -300)  # Cielo
FRect(2, -200, 260, 4000, 460, 0.14, 0.20, 0.34, 1.0); FRectZ(2, -200)  # Montagne
FRect(3, -200, 420, 4000, 300, 0.10, 0.16, 0.22, 1.0); FRectZ(3, -100)  # Collina vicina

# 2. Fasce di parallasse: più è lontano lo sfondo, più basso è fx (fy=0 evita salti verticali)
FDx12CameraParallax(dx, z_min=-350, z_max=-250, fx=0.10, fy=0.0)
FDx12CameraParallax(dx, z_min=-249, z_max=-150, fx=0.35, fy=0.05)
FDx12CameraParallax(dx, z_min=-149, z_max=-50,  fx=0.65, fy=0.15)

# 3. Inseguimento fluido del giocatore (ID=10) dentro i confini della mappa 3200x1800
FDx12CameraFollow(dx, PBE_WORLD_RECT, 10, smooth=8.0, offset_x=0.0, offset_y=-40.0)
FDx12CameraBounds(dx, True, min_x=0.0, min_y=0.0, max_x=3200.0, max_y=1800.0)

# 4. Chiama questa riga dentro una callback di collisione / esplosione:
def on_explosion():
    FDx12CameraShake(dx, amplitude=14.0, duration=0.28, frequency=28.0)`,
    tips: [
      'Valori di `smooth` tra 6.0 e 12.0 danno un inseguimento morbido ma reattivo; usa `smooth=0.0` per aggancio rigido pixel-perfetto.',
      'Combina `offset_y=-40.0` nei platformer per lasciare più visibilità sopra la testa del personaggio.',
    ],
    warnings: [
      'Se la mappa è più piccola della finestra corrente, CameraBounds centra automaticamente la mappa nello schermo.',
      'Ricorda che gli eventi mouse su finestra danno coordinate schermo: usa FDx12ScreenToWorld(dx, mx, my) per mirare col mouse quando la camera si sposta.',
    ],
    limits: [
      'zoom > 0.0 finito; smooth >= 0.0; amplitude >= 0.0, duration > 0.0, frequency > 0.0.',
    ],
    relatedModule: 'PBE_DX12',
    relatedApis: ['FDx12CameraFollow', 'FDx12CameraBounds', 'FDx12CameraParallax', 'FDx12CameraShake', 'FDx12ScreenToWorld'],
  },
  {
    id: 'vector-overlay',
    title: 'Linee Vettoriali Glow/Dash, Rettangoli Arrotondati & Overlay Desktop',
    dimension: '2D',
    difficulty: 'Intermedio',
    subtitle: 'Traiettorie tratteggiate, laser sfumati, card arrotondate e finestre trasparenti sopra il desktop Windows.',
    howItWorks:
      'PBE_LINE genera triangolazione GPU con cap/join configurabili, gradienti multi-stop fino a 256 colori e pattern di tratteggio animabili; PBE_RECT supporta angoli arrotondati SDF e bordi nitidi senza texture; PBE_WINDOW permette finestre overlay sempre in primo piano o con ritagli trasparenti verso il desktop.',
    steps: [
      'Crea UI pulite senza file PNG usando FRectRounded + FRectBorder + FRectSpace(id, PBE_SPACE_HUD).',
      'Usa FLinePolyline o FLinePath (con comandi Bézier "C" / "Q") insieme a FLineGradient + FLineDash + FLineMaterial(id, PBE_MATERIAL_UNLIT) per traiettorie di tiro, laser e minimappe.',
      'Per widget/HUD fluttuanti sul desktop usa il preset PBE_OVERLAY oppure fora aree cliccabili sul desktop con FWindowSetTransparentRects.',
    ],
    codeTitle: 'Python · Laser con gradiente, traiettoria tratteggiata e card arrotondata',
    code: `from PyBitEngine import (
    FRectRounded, FRectBorder, FRectSpace, FRectMaterial,
    FLinePath, FLineGradient, FLineDash, FLineStyle, FLineMaterial,
    PBE_SPACE_HUD, PBE_MATERIAL_UNLIT,
    PBE_LINE_CAP_ROUND, PBE_LINE_JOIN_ROUND,
)

# 1. Pannello UI arrotondato con bordo luminoso (nessuna immagine richiesta)
FRectRounded(50, 24.0, 24.0, 260.0, 84.0, radius=14.0, r=0.07, g=0.10, b=0.16, a=0.92)
FRectBorder(50, 2.0, color=(0.22, 0.74, 0.97, 0.85), filled=True)
FRectSpace(50, PBE_SPACE_HUD)
FRectMaterial(50, PBE_MATERIAL_UNLIT)

# 2. Traiettoria di mira curva Bézier cubica tratteggiata con gradiente ciano -> oro
FLinePath(
    60,
    [("M", 220, 520), ("C", 380, 220, 680, 220, 860, 480)],
    width=5.0,
    color=(0.2, 0.85, 1.0, 1.0),
)
FLineStyle(60, cap=PBE_LINE_CAP_ROUND, join=PBE_LINE_JOIN_ROUND)
FLineDash(60, [18.0, 10.0], offset=0.0)
FLineGradient(
    60,
    [
        (0.0, (0.2, 0.85, 1.0, 1.0)),
        (0.5, (0.65, 0.5, 1.0, 1.0)),
        (1.0, (1.0, 0.82, 0.3, 0.25)),
    ],
)
FLineMaterial(60, PBE_MATERIAL_UNLIT)`,
    tips: [
      'Cambiando progressivamente `offset` in FLineDash puoi animare frecce di percorso o raggi energetici in movimento.',
      'Abbinando FLineMaterial(id, PBE_MATERIAL_UNLIT) al Bloom ottieni subito un effetto laser/neon senza shader custom.',
    ],
    warnings: [
      'Con PBE_OVERLAY la finestra è click-through (non riceve clic mouse): se vuoi pulsanti cliccabili usa PBE_BORDERLESS + FWindowSetTransparentRects.',
    ],
    limits: [
      'FLineGradient e FLineDash: buffer dinamici (nessun tetto fisso a 256); vertici totali linee: 4.194.304; miter_limit >= 1.0 e tolerance > 0.0.',
    ],
    relatedModule: 'PBE_LINE',
    relatedApis: ['FLinePath', 'FLineGradient', 'FLineDash', 'FRectRounded', 'FWindowSetTransparentRects'],
  },
  {
    id: 'hardware-memory',
    title: 'Memoria Hardware Diretta: VirtualAlloc, Riserve GPU/VRAM & Limiti Runtime',
    dimension: '2D',
    difficulty: 'Avanzato',
    subtitle: 'Pre-alloca blocchi enormi direttamente dal sistema operativo e dalla GPU, monitora VRAM/RAM reali e regola i limiti a runtime.',
    howItWorks:
      'Di default ogni modulo mantiene le soglie veloci e sicure di PyBitEngine. Quando devi gestire centinaia di migliaia di entità o rimuovere un limite fisso, puoi usare `*Reserve` per pre-allocare tramite `VirtualAlloc` (>= 256 KB, pagine OS da 4096 B, SoA allineato a 64 B), `*SetLimit` / `*GetLimit` per cambiare o togliere il tetto (`0` = fino alla RAM/VRAM reale), `FDx12Reserve` / `FDx12ReserveVideoMemory` per prenotare buffer GPU e VRAM via DXGI 1.4 (`IDXGIAdapter3`), `FDx12MemoryInfo` per leggere la telemetria live e `FDx12MemoryTrim` per restituire la memoria inutilizzata.',
    steps: [
      'Leggi budget VRAM, RAM libera e Resource Binding Tier con FDx12MemoryInfo(dx).',
      'Se sai in anticipo quante entità creerai, chiama FRectReserve / FSpriteReserve / FLineReserve e FDx12Reserve prima del loop di gioco.',
      'Imposta eventuali limiti personalizzati (o 0 per togliere il tetto artificiale) con *SetLimit(PBE_*_LIMIT_*, valore).',
      'A fine livello o in pausa pesante, chiama FDx12MemoryTrim(dx) per ridurre i buffer GPU non più usati.',
    ],
    codeTitle: 'Python · Telemetria reale, pre-riserva GPU/VirtualAlloc e limiti runtime',
    code: `from PyBitEngine import (
    FDx12MemoryInfo, FDx12ReserveVideoMemory, FDx12Reserve, FDx12MemoryTrim,
    FRectReserve, FRectMemoryStats,
    FLineSetLimit, PBE_LINE_LIMIT_VERTICES,
    FPackAllocAligned, FPackFreeAligned,
)

# 1. Telemetria reale GPU/VRAM/RAM (DXGI 1.4 + GlobalMemoryStatusEx)
info = FDx12MemoryInfo(dx)
print("Tier:", info["resource_binding_tier"], "VRAM MB:", info["vram_local_budget"] // (1024 * 1024))

# 2. Prenota 64 MB di VRAM locale e pre-alloca 200.000 Rect (VirtualAlloc >= 256 KB)
FDx12ReserveVideoMemory(dx, 64 * 1024 * 1024)
FRectReserve(slots=200000, colliders=1024, palette_colors=1024)
FDx12Reserve(dx, rects=200000, sprites=2048, line_vertices=131072)
print("Rect stats:", FRectMemoryStats())

# 3. Rimuovi il tetto di 4M vertici sulle linee (0 = fino alla RAM/HW)
FLineSetLimit(PBE_LINE_LIMIT_VERTICES, 0)

# 4. Buffer SIMD/streaming allineato a pagina OS (4096 B)
ptr = FPackAllocAligned(512 * 1024)
if ptr:
    FPackFreeAligned(ptr)

# 5. Quando svuoti la scena, restituisci la VRAM inutilizzata
FDx12MemoryTrim(dx)
FDx12ReserveVideoMemory(dx, 0)`,
    tips: [
      'I floor di `FDx12Reserve` restano attivi anche dopo frame piccoli evitando distruzioni/ricreazioni continue dei buffer GPU fino a `FDx12MemoryTrim`.',
      'Usa `FPackAllocAligned` per array temporanei grandi (>= 256 KB): alla `FPackFreeAligned` le pagine fisiche tornano subito a Windows.',
    ],
    warnings: [
      'Con `0` su limiti come `PBE_LINE_LIMIT_VERTICES` o `PBE_MEDIA_LIMIT_FRAMES` l’unico tetto è la RAM/VRAM reale della macchina: valido per scene enormi, ma fai attenzione ai file corrotti.',
      'Le chiamate `FDx12Reserve` e `FDx12MemoryTrim` vanno eseguite sullo stesso thread che ha creato la finestra.',
    ],
    limits: [
      'La dimensione massima di una singola texture D3D12 resta 16384×16384 px (limite hardware DirectX 12).',
    ],
    relatedModule: 'PBE_DX12',
    relatedApis: ['FDx12MemoryInfo', 'FDx12Reserve', 'FDx12ReserveVideoMemory', 'FDx12MemoryTrim', 'FRectReserve', 'FLineSetLimit', 'FPackAllocAligned'],
  },
  {
    id: 'native-particles-v2',
    title: 'Particelle Native GPU (PBE_PARTICLE), Blend Additivo & TimeScale',
    dimension: '2D',
    difficulty: 'Base',
    subtitle: 'Fuoco, scintille, esplosioni Burst e slow-motion globale gestiti interamente in C a zero cicli Python.',
    howItWorks:
      'Il modulo `PBE_PARTICLE` (`pbe_particle.dll`) aggiorna migliaia di particelle in layout SoA allineato direttamente nel loop C di `FDx12Loop`. Ogni emettitore controlla cono di emissione, velocità min/max, durata di vita, gravità, sfumatura colore e dimensione, `Blend` (`PBE_BLEND_ADDITIVE` somma le luci) e risponde automaticamente a `FDx12SetTimeScale(dx, scale)` per effetti bullet-time.',
    steps: [
      'Crea un emettitore con `FParticleEmitterCreate(id, x, y, max_particles=1024)`.',
      'Imposta fisica e aspetto con `FParticleEmitterConfig`, `FParticleEmitterColor`, `FParticleEmitterSize` e `FParticleEmitterGravity`.',
      'Per fuoco/magia attiva `FParticleEmitterBlend(id, PBE_BLEND_ADDITIVE)` + `FParticleEmitterMaterial(id, PBE_MATERIAL_UNLIT)` e accendi `FDx12SetBloom`.',
      'Avvia il flusso continuo con `FParticleEmitterStart(id)` oppure spara un’esplosione istantanea con `FParticleEmitterBurst(id, 120)`.',
    ],
    codeTitle: 'Python · Emettitore Fuoco + Esplosione Burst + Slow-Motion',
    code: `from PyBitEngine import (
    FParticleEmitterCreate, FParticleEmitterConfig, FParticleEmitterColor,
    FParticleEmitterSize, FParticleEmitterGravity, FParticleEmitterBlend,
    FParticleEmitterMaterial, FParticleEmitterStart, FParticleEmitterBurst,
    FDx12SetBloom, FDx12SetTimeScale,
    PBE_BLEND_ADDITIVE, PBE_MATERIAL_UNLIT,
)

# 1. Bloom HDR per far brillare le particelle additive
FDx12SetBloom(dx, 1, threshold=0.72, intensity=1.1, radius=1.5, soft_knee=0.45)

# 2. Emettitore continuo (fiamma)
FParticleEmitterCreate(1, 640.0, 520.0, max_particles=1024)
FParticleEmitterConfig(1, cone_angle_deg=-90.0, cone_spread_deg=38.0, speed_min=90.0, speed_max=220.0, life_min=0.45, life_max=1.1, rate=180.0)
FParticleEmitterColor(1, (1.0, 0.72, 0.20, 1.0), (0.95, 0.15, 0.05, 0.0))
FParticleEmitterSize(1, 14.0, 2.0)
FParticleEmitterGravity(1, 0.0, -45.0)
FParticleEmitterBlend(1, PBE_BLEND_ADDITIVE)
FParticleEmitterMaterial(1, PBE_MATERIAL_UNLIT)
FParticleEmitterStart(1)

# 3. Esplosione istantanea (Burst) + Slow-Motion cinematografico
FParticleEmitterBurst(1, 120)
FDx12SetTimeScale(dx, 0.35)`,
    tips: [
      'Usa `rate=0.0` su un emettitore dedicato alle esplosioni e richiama `FParticleEmitterMove(id, x, y)` + `FParticleEmitterBurst(id, 100)` a ogni impatto!',
      'Chiama `FParticleCount()` per monitorare il numero esatto di particelle vive in scena.',
    ],
    warnings: [
      'Senza chiamare `FParticleEmitterStart(id)` o `FParticleEmitterBurst(id, count)` l’emettitore resta inattivo con 0 particelle.',
    ],
    limits: [
      'Capacità regolabile via `FParticleSetLimit(PBE_PARTICLE_LIMIT_EMITTERS / PARTICLES, valore)` e pre-allocabile con `FParticleReserve`.',
    ],
    relatedModule: 'PBE_PARTICLE',
    relatedApis: ['FParticleEmitterCreate', 'FParticleEmitterConfig', 'FParticleEmitterBlend', 'FParticleEmitterBurst', 'FDx12SetTimeScale'],
  },
  {
    id: 'tilemap-clip-easing-v2',
    title: 'Tilemap GPU, Clip Rect (Scissor), Tipografia Pro & Curve di Easing',
    dimension: '2D',
    difficulty: 'Intermedio',
    subtitle: 'Livelli a griglia con frustum culling, pannelli scrollabili ritagliati in GPU, testi con contorno/ombra e animazioni elastiche.',
    howItWorks:
      '`FTilemapCreate` disegna solo i tasselli visibili nella camera da un singolo atlas PNG (`-1` = cella vuota). `FDx12ClipRect` definisce fino a 255 rettangoli scissor (`1..255`) applicabili a rettangoli, testi, sprite, tilemap e particelle (`0` = nessun ritaglio). Le 8 curve `PBE_EASE_*` + `OnAnimDone` animano la UI senza matematica manuale.',
    steps: [
      'Carica il tileset con `FSpriteLoad`, crea la mappa con `FTilemapCreate` e riempila con `FTilemapSetRegion`.',
      'Crea uno slot di ritaglio GPU con `FDx12ClipRect(dx, 1, x, y, w, h)` e aggancialo con `FTextClip(id, 1)` / `FRectClip(id, 1)`.',
      'Formatta il testo con `FTextSetMaxWidth`, `FTextSetAlign`, `FTextOutline` e `FTextShadow`.',
      'Applica `FRectSetEase(id, PBE_EASE_OUT_BACK)` e `FRectOnAnimDone(id, callback)` prima di avviare `FRectGoTo`.',
    ],
    codeTitle: 'Python · Tilemap + Clip Rect GPU + Testo Outline/Multilinea + Easing',
    code: `from PyBitEngine import (
    FSpriteLoad, FTilemapCreate, FTilemapSetRegion, FTilemapZ,
    FDx12ClipRect, FRectRounded, FRectClip, FRectSetEase, FRectOnAnimDone,
    FText, FTextSetMaxWidth, FTextSetAlign, FTextOutline, FTextShadow, FTextClip,
    PBE_EASE_OUT_BACK, PBE_TEXT_ALIGN_CENTER,
)

# 1. Tilemap 16x10 da atlas 4x4 (frustum culling automatico)
atlas = FSpriteLoad("assets/tileset.png")
FTilemapCreate(1, atlas, 0.0, 0.0, 48.0, 48.0, 16, 10, atlas_cols=4, atlas_rows=4)
FTilemapSetRegion(1, 0, 8, 16, 2, [0] * 32)
FTilemapZ(1, -20)

# 2. Area ritagliata GPU (slot 1) + testo multilinea centrato con contorno e ombra
FDx12ClipRect(dx, 1, 80.0, 80.0, 420.0, 220.0)
FRectRounded(50, 80.0, 80.0, 420.0, 220.0, 12.0, 0.07, 0.10, 0.18, 0.92)
FRectClip(50, 1)
FRectSetEase(50, PBE_EASE_OUT_BACK)
FRectOnAnimDone(50, lambda eid, kind: print("Done:", eid, kind))

FText(51, 96.0, 100.0, "Dialogo multilinea ritagliato dentro il pannello UI!", "Segoe UI", 22.0, 1.0, 1.0, 1.0)
FTextSetMaxWidth(51, 388.0)
FTextSetAlign(51, PBE_TEXT_ALIGN_CENTER)
FTextOutline(51, 0.16, 0.04, 0.06, 0.12, 1.0)
FTextShadow(51, 2.0, 3.0, 0.0, 0.0, 0.0, 0.65, 0.10)
FTextClip(51, 1)`,
    tips: [
      'Usa `FTextMeasure(text, font, size, max_width)` per calcolare in anticipo l’altezza esatta del box prima di creare lo sfondo.',
      'Passa `clip_id = 0` a `FRectClip` / `FTextClip` per disattivare il ritaglio su un singolo oggetto.',
    ],
    warnings: [
      'Gli slot validi per `FDx12ClipRect` vanno da `1` a `255` (`PBE_CLIP_RECT_MAX = 256`): lo slot `0` significa sempre «nessun clip».',
      'In `pbe_text.c` il parametro `width` di `FTextOutline` e `softness` di `FTextShadow` sono in unità di soglia SDF `[0.0, 0.45]`, non in pixel: valori `> 0.45` ritornano `PBE_ERR_INVALID_ARG (-5)`.',
      '`FTextSetAlign` richiede `FTextSetMaxWidth(id, width > 0)` per sapere rispetto a quale larghezza centrare o allineare a destra.',
    ],
    limits: [
      '255 slot Clip Rect attivi contemporaneamente (`1..255`). 8 curve di easing (`PBE_EASE_LINEAR` .. `PBE_EASE_SMOOTHSTEP`).',
    ],
    relatedModule: 'PBE_TEXT',
    relatedApis: ['FTilemapCreate', 'FDx12ClipRect', 'FTextOutline', 'FTextSetMaxWidth', 'FRectSetEase', 'FRectOnAnimDone'],
  },
  {
    id: 'raycast-hierarchy-audio-v2',
    title: 'Raycast, Gerarchia Parent-Child, Audio Spaziale & Scene Tags',
    dimension: '2D',
    difficulty: 'Intermedio',
    subtitle: 'Linea di vista istantanea, torrette agganciate al giocatore, mixer audio a 4 bus e cambio livello in una riga.',
    howItWorks:
      '`FWorldAttach` propaga posizione e rotazione dal genitore ai figli in C; `FWorldRaycast` e `FWorldQueryCircle` eseguono interrogazioni spaziali filtrate da `PBE_QUERY_*`; `PBE_AUDIO` separa `MASTER/MUSIC/SFX/UI` con streaming dal disco e spazializzazione 2D; `FSceneBeginTag`/`FSceneFreeTag` raggruppa e libera interi livelli cross-modulo.',
    steps: [
      'Avvolgi la creazione del livello tra `FSceneBeginTag(1)` e `FSceneEndTag()`.',
      'Aggancia accessori al personaggio con `FWorldAttach(..., flags=PBE_ATTACH_ALL)` e orbite in gradi con `FWorldOrbitDeg`.',
      'Usa `FWorldRaycast` per laser/linea di vista e `FWorldQueryCircle` per danni ad area.',
      'Instrada la musica su `FAudioStreamOpen(..., bus=PBE_AUDIO_BUS_MUSIC)` e gli effetti su `FAudioPlayOneShotEx(..., bus=PBE_AUDIO_BUS_SFX)` con `FAudioSetSpatial`.',
    ],
    codeTitle: 'Python · Gerarchia + Raycast + Audio Bus/Spaziale + Scene Tag',
    code: `from PyBitEngine import (
    FSceneBeginTag, FSceneEndTag, FSceneFreeTag,
    FWorldAttach, FWorldOrbitDeg, FWorldRaycast, FWorldQueryCircle,
    FAudioBusVolume, FAudioStreamOpen, FAudioSetSpatial, FAudioPlayOneShotEx,
    PBE_WORLD_RECT, PBE_ATTACH_ALL, PBE_QUERY_RECT, PBE_QUERY_ALL,
    PBE_AUDIO_BUS_MUSIC, PBE_AUDIO_BUS_SFX,
)

# 1. Raggruppa le entità del livello sotto tag=1
FSceneBeginTag(1)
FWorldAttach(PBE_WORLD_RECT, 21, PBE_WORLD_RECT, 20, off_x=28.0, off_y=-12.0, off_rot=0.0, flags=PBE_ATTACH_ALL)
FWorldOrbitDeg(PBE_WORLD_RECT, 22, PBE_WORLD_RECT, 20, 72.0, 120.0)
FSceneEndTag()

# 2. Linea di vista e radar circolare
hit = FWorldRaycast(320.0, 360.0, 1.0, 0.0, 600.0, PBE_QUERY_RECT)
nearby = FWorldQueryCircle(320.0, 360.0, 160.0, PBE_QUERY_ALL, 64)

# 3. Mixer audio + streaming + effetto spaziale 2D
FAudioBusVolume(PBE_AUDIO_BUS_MUSIC, 0.55)
FAudioStreamOpen(1, "assets/theme.mp3", loop=True, bus=PBE_AUDIO_BUS_MUSIC)
FAudioSetSpatial(sfx_id, 540.0, 360.0, 320.0, 360.0, 600.0)
FAudioPlayOneShotEx(sfx_id, volume=0.9, pan=0.0, pitch=1.08, bus=PBE_AUDIO_BUS_SFX)`,
    tips: [
      'A fine livello ti basta chiamare `FSceneFreeTag(1)` per liberare automaticamente tutti i Rect, Sprite, Text, Line e Particle creati dentro quel tag.',
    ],
    warnings: [
      'Con `FWorldAttach`, non eliminare il genitore senza prima staccare o rimuovere i figli, oppure usa `FSceneFreeTag` sullo stesso tag.',
    ],
    limits: [
      '4 Audio Bus fissi (`MASTER=0`, `MUSIC=1`, `SFX=2`, `UI=3`). Query bitmask `PBE_QUERY_ALL = 0x0F`.',
    ],
    relatedModule: 'PBE_WORLD',
    relatedApis: ['FWorldAttach', 'FWorldRaycast', 'FWorldQueryCircle', 'FAudioBusVolume', 'FAudioStreamOpen', 'FSceneBeginTag'],
  },
];

export const PROPORTIONS_VIEWPORT_CODE = `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FDx12CameraZoom, FDx12CameraLookAt, FDx12ScreenToWorld,
    FRect, FRectSpace, FRectMove, FRectSize, FRectZ,
    FText, FTextSpace, FTextMove, FTextSize, FTextZ,
    FNewWindowEvent, FNewMouseEvent, FNewKeyEvent, FWindowClose, FNewWinFlags,
    PBE_WINDOWED, PBE_GAME_FULLSCREEN,
    PBE_SPACE_WORLD, PBE_SPACE_HUD,
    WINDOW_RESIZE, MOUSE_PRESS, MOUSE_LEFT, EVENT_PRESS, KEY_F11, KEY_ESCAPE,
)

# Risoluzione logica di design del tuo gioco (tutto il mondo viene costruito qui)
DESIGN_W = 1280.0
DESIGN_H = 720.0

class ViewportManager:
    """Mantiene proporzioni identiche su 720p, 1080p, 1440p, 4K (DPI 150%) e 21:9."""

    def __init__(self, dx, strategy: str = "fit"):
        self.dx = dx
        self.strategy = strategy  # "fit" | "fixed-height" | "pixel-perfect"
        self.screen_w = int(DESIGN_W)
        self.screen_h = int(DESIGN_H)
        self.zoom = 1.0
        self.hud_scale = 1.0

    def apply(self, width: int, height: int) -> None:
        if width <= 0 or height <= 0:
            return
        self.screen_w = width
        self.screen_h = height

        sx = width / DESIGN_W
        sy = height / DESIGN_H

        if self.strategy == "fit":
            # Tutta l'area 1280x720 è SEMPRE visibile senza tagli su qualsiasi PC
            self.zoom = min(sx, sy)
        elif self.strategy == "fixed-height":
            # Altezza mondo fissa 720 px; sui monitor 21:9 si vede più paesaggio ai lati
            self.zoom = sy
        else:
            # Pixel-art nitida: zoom intero (1x, 2x, 3x...) senza pixel deformati
            base = min(sx, sy)
            self.zoom = float(max(1, int(base))) if base >= 1.0 else base

        self.hud_scale = min(sx, sy)

        # 1. Scala l'intero mondo PBE_SPACE_WORLD in GPU con 2 chiamate
        FDx12CameraZoom(self.dx, self.zoom)
        FDx12CameraLookAt(self.dx, DESIGN_W * 0.5, DESIGN_H * 0.5)

        # 2. Riposiziona e scala gli elementi HUD ancorati ai bordi reali della finestra
        margin = 24.0 * self.hud_scale
        font_px = max(14.0, 26.0 * self.hud_scale)

        # Titolo ancorato in alto a sinistra
        FTextMove(900, margin, margin)
        FTextSize(900, font_px)

        # Barra vita ancorata in alto a destra
        bar_w = 220.0 * self.hud_scale
        bar_h = 22.0 * self.hud_scale
        FRectMove(901, width - margin - bar_w, margin)
        FRectSize(901, bar_w, bar_h)


win = FWindow(None, "Gioco Multi-Risoluzione", 80, 60, 1280, 720, PBE_WINDOWED)
dx  = FDx12Init(win, 0.04, 0.06, 0.10, 1.0)

# Mondo di gioco costruito in coordinate fisse 1280x720 (mai dipendenti dal monitor!)
FRect(1, 0.0, 0.0, DESIGN_W, DESIGN_H, 0.09, 0.13, 0.21, 1.0)     # Arena 1280x720
FRect(2, 590.0, 310.0, 100.0, 100.0, 0.22, 0.74, 0.97, 1.0)     # Giocatore al centro
FRectSpace(1, PBE_SPACE_WORLD); FRectZ(1, -20)
FRectSpace(2, PBE_SPACE_WORLD); FRectZ(2, 10)

# Elementi HUD in spazio schermo (PBE_SPACE_HUD) con Z alto sopra il mondo
FText(900, 24.0, 24.0, "F11 Fullscreen · Ridimensiona la finestra!", "Segoe UI", 26.0, 1.0, 1.0, 1.0)
FTextSpace(900, PBE_SPACE_HUD); FTextZ(900, 920)

FRect(901, 1036.0, 24.0, 220.0, 22.0, 0.16, 0.85, 0.52, 1.0)
FRectSpace(901, PBE_SPACE_HUD); FRectZ(901, 900)

vp = ViewportManager(dx, strategy="fit")
vp.apply(1280, 720)

# Adattamento automatico su qualsiasi monitor, resize o DPI Windows!
FNewWindowEvent(WINDOW_RESIZE, win, lambda w, h: vp.apply(w, h))

# Clic mouse sempre preciso in coordinate mondo (1280x720) a qualsiasi zoom!
def on_click(mx, my):
    wx, wy = FDx12ScreenToWorld(dx, mx, my)
    FRectMove(2, wx - 50.0, wy - 50.0)

FNewMouseEvent(MOUSE_PRESS, win, MOUSE_LEFT, on_click)

# Toggle Fullscreen con F11
is_full = False
def toggle_fullscreen():
    global is_full
    is_full = not is_full
    FNewWinFlags(win, PBE_GAME_FULLSCREEN if is_full else PBE_WINDOWED)

FNewKeyEvent(EVENT_PRESS, KEY_F11, win, toggle_fullscreen)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)`;

export const GAMEDEV_GUIDES: GameDevGuide[] = [
  {
    id: 'architecture',
    title: '1. Architettura Event-Driven (Zero Frame-Loop Python) & Macchina a Stati',
    subtitle: 'Perché in PyBitEngine non scrivi `while running:` e come strutturare Menu, Gioco, Pausa e Game Over in modo pulito.',
    explanation:
      'A differenza di motori Python tradizionali, in PyBitEngine il rendering, le animazioni continue (*Moving, *Sizing, *Coloring), le orbite, le catene e le collisioni girano nativamente in C dentro FDx12Loop(dx). Python interviene solo quando accade un evento reale (tasto premuto, clic, collisione, bordo finestra) oppure in un loop manuale FDx12PollEvents + FDx12Draw se hai bisogno di fisica custom per frame.',
    keyPoints: [
      'Usa un oggetto `GameState` centrale (`"MENU"`, `"PLAYING"`, `"PAUSED"`, `"GAMEOVER"`) per decidere quali eventi accettare.',
      'Organizza gli ID per fasce riservate: `1..99` giocatore/effetti, `100..999` ambiente/muri, `1000..4999` nemici/proiettili, `9000..9999` HUD/menu.',
      'Mostra e nascondi interi menu o schermate di pausa istantaneamente con `FRectHideBatch` / `FRectShowBatch` e `FTextHideBatch` / `FTextShowBatch` senza ricreare nulla.',
    ],
    codeTitle: 'Python · Macchina a stati pulita con menu/pausa tramite HideBatch & ShowBatch',
    code: `from PyBitEngine import (
    FRect, FRectSpace, FRectZ, FRectHideBatch, FRectShowBatch,
    FText, FTextSpace, FTextZ, FTextHideBatch, FTextShowBatch,
    FNewKeyEvent, FWindowClose,
    PBE_SPACE_HUD, EVENT_PRESS, KEY_P, KEY_ENTER, KEY_ESCAPE,
)

MENU_RECTS = [9000]
MENU_TEXTS = [9001, 9002]
PAUSE_RECTS = [9100]
PAUSE_TEXTS = [9101]

state = {"mode": "MENU"}

# Crea una volta sola gli schermi UI (HUD) con Z esplicito (pannello < testo) e nascondi la pausa
FRect(9000, 0, 0, 1280, 720, 0.04, 0.06, 0.11, 0.92); FRectSpace(9000, PBE_SPACE_HUD); FRectZ(9000, 900)
FText(9001, 440, 260, "AVVENTURA 2.5D", "Segoe UI", 48, 1.0, 1.0, 1.0); FTextSpace(9001, PBE_SPACE_HUD); FTextZ(9001, 920)
FText(9002, 460, 340, "Premi INVIO per iniziare", "Segoe UI", 24, 0.4, 0.85, 1.0); FTextSpace(9002, PBE_SPACE_HUD); FTextZ(9002, 920)

FRect(9100, 440, 270, 400, 160, 0.06, 0.09, 0.16, 0.95); FRectSpace(9100, PBE_SPACE_HUD); FRectZ(9100, 950)
FText(9101, 560, 330, "PAUSA (P)", "Segoe UI", 34, 1.0, 0.9, 0.4); FTextSpace(9101, PBE_SPACE_HUD); FTextZ(9101, 960)
FRectHideBatch(PAUSE_RECTS); FTextHideBatch(PAUSE_TEXTS)

def start_game():
    if state["mode"] != "MENU":
        return
    state["mode"] = "PLAYING"
    FRectHideBatch(MENU_RECTS)
    FTextHideBatch(MENU_TEXTS)

def toggle_pause():
    if state["mode"] == "PLAYING":
        state["mode"] = "PAUSED"
        FRectShowBatch(PAUSE_RECTS); FTextShowBatch(PAUSE_TEXTS)
    elif state["mode"] == "PAUSED":
        state["mode"] = "PLAYING"
        FRectHideBatch(PAUSE_RECTS); FTextHideBatch(PAUSE_TEXTS)

FNewKeyEvent(EVENT_PRESS, KEY_ENTER, win, start_game)
FNewKeyEvent(EVENT_PRESS, KEY_P, win, toggle_pause)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))`,
    tips: [
      'Se vuoi la fisica custom (es. gravità variabile o AI tattica ogni frame), sostituisci `FDx12Loop(dx)` con `while FDx12PollEvents(dx): update(dt); FDx12Draw(dx)` usando `time.perf_counter()` con clamp `dt = min(dt, 0.05)`.',
    ],
    warnings: [
      'Non chiamare mai `time.sleep()` dentro una callback di evento o collisione: bloccheresti il thread finestra e il rendering DX12.',
    ],
    relatedModule: 'PBE_EVENT',
  },
  {
    id: 'input-movement',
    title: '2. Movimento Fluido Multi-Tasto (Anti-Stuck & Diagonale Normalizzata)',
    subtitle: 'Evita gli scatti del key-repeat di Windows e il bug del movimento diagonale 41% più veloce.',
    explanation:
      'Se muovi il giocatore solo su EVENT_PRESS con FRectMove, Windows introduce un ritardo iniziale di 400ms (key repeat). Il pattern professionale in PyBitEngine tiene un set `pressed` aggiornato su EVENT_PRESS / EVENT_RELEASE (svuotato su WINDOW_INACTIVE così il personaggio non resta mai bloccato se fai Alt+Tab!) e imposta le velocità X/Y native in C con `FRectMoving(id, mask, speed)` normalizzando la diagonale per `1 / sqrt(2)`.',
    keyPoints: [
      'Traccia i tasti premuti in un `set[int]` e ricalcola il vettore `(vx, vy)` ogni volta che un tasto viene premuto o rilasciato.',
      'Normalizza la diagonale (`0.70710678`) così camminare in obliquo ha la stessa identica velocità di camminare dritto.',
      'Collega `WINDOW_INACTIVE` (in `PBE_EVENT`) per svuotare `pressed` e fermare il personaggio su Alt+Tab.',
    ],
    codeTitle: 'Python · Controller WASD perfetto con normalizzazione diagonale e Alt+Tab sicuro',
    code: `import math
from PyBitEngine import (
    FNewKeyEvent, FNewWindowEvent, FRectMoving, FRectStop,
    EVENT_PRESS, EVENT_RELEASE, WINDOW_INACTIVE,
    KEY_W, KEY_A, KEY_S, KEY_D,
    RECT_MOVE_X, RECT_MOVE_Y,
)

PLAYER_ID = 10
SPEED = 360.0
RECT_MOVE_BOTH = RECT_MOVE_X | RECT_MOVE_Y
pressed: set[int] = set()

def sync_player_velocity() -> None:
    dx_dir = (1 if KEY_D in pressed else 0) - (1 if KEY_A in pressed else 0)
    dy_dir = (1 if KEY_S in pressed else 0) - (1 if KEY_W in pressed else 0)

    if dx_dir == 0 and dy_dir == 0:
        FRectStop(PLAYER_ID, RECT_MOVE_BOTH)
        return

    length = math.hypot(dx_dir, dy_dir)
    vx = (dx_dir / length) * SPEED
    vy = (dy_dir / length) * SPEED

    if dx_dir != 0:
        FRectMoving(PLAYER_ID, RECT_MOVE_X, vx)
    else:
        FRectStop(PLAYER_ID, RECT_MOVE_X)

    if dy_dir != 0:
        FRectMoving(PLAYER_ID, RECT_MOVE_Y, vy)
    else:
        FRectStop(PLAYER_ID, RECT_MOVE_Y)

for key in (KEY_W, KEY_A, KEY_S, KEY_D):
    FNewKeyEvent(EVENT_PRESS,   key, win, lambda k=key: (pressed.add(k), sync_player_velocity()))
    FNewKeyEvent(EVENT_RELEASE, key, win, lambda k=key: (pressed.discard(k), sync_player_velocity()))

# Anti-stuck su Alt+Tab o perdita focus finestra
FNewWindowEvent(WINDOW_INACTIVE, win, lambda: (pressed.clear(), sync_player_velocity()))`,
    tips: [
      'Il movimento viene integrato in C a precisione sub-millisecondo (QueryPerformanceCounter): sarà identico a 60 Hz, 144 Hz e 240 Hz senza dipendere dagli FPS!',
    ],
    warnings: [
      'Quando usi `lambda` in un ciclo `for`, cattura sempre il valore con argomento di default `lambda k=key: ...` altrimenti tutte le callback punteranno all’ultimo tasto del ciclo.',
    ],
    relatedModule: 'PBE_EVENT',
  },
  {
    id: 'collisions',
    title: '3. Collisioni Professionali (Swept-AABB Anti-Tunneling & Rimozione Sicura)',
    subtitle: 'Scegli correttamente tra ColliderStatic, Collider dinamici, HitTest e WorldIntersects senza crash né bug.',
    explanation:
      'In PyBitEngine `pbe_rect.c`, `pbe_sprite.c`, `pbe_text.c` e `pbe_line.c` implementano collisioni native in C con swept-AABB (Time of Impact) anti-tunneling e SAT OBB per oggetti ruotati. Due regole fondamentali del motore C: (1) ogni ID sorgente (1° parametro) possiede 1 slot collider attivo, quindi per molti oggetti contro un solo giocatore metti ciascun oggetto/moneta come 1° parametro; (2) se lasci `color=None`, il 2° Rect (`collider_id`) viene nascosto automaticamente come hitbox invisibile — passa `color=(r, g, b, a)` se vuoi che resti visibile.',
    keyPoints: [
      'Usa `*ColliderStatic(id, wall_id, callback, color=...)` contro ostacoli immobili (richiede sempre una callback Python senza argomenti, anche `lambda: None`).',
      'Usa `*Collider(coin_id, player_id, callback, color=...)` mettendo la moneta/nemico come 1° ID così puoi avere centinaia di oggetti attivi contemporaneamente contro lo stesso giocatore.',
      'Usa `FWorldIntersects(kind_a, id_a, kind_b, id_b, threshold=128)` per test cross-tipo istantanei (es. Rect vs Sprite alpha o Line vs Text).',
    ],
    codeTitle: 'Python · Muro statico + raccolta moneta con rimozione sicura completa',
    code: `from PyBitEngine import (
    FRect, FRectColliderStatic, FRectCollider, FRectColliderStop, FRectRemove,
    FTextCounterAdd, FAudioPlayOneShot, FDx12PointLightRemove,
)

PLAYER = 10
WALL   = 100
COIN   = 200
SCORE_TEXT = 900
COIN_LIGHT = 50
coin_alive = True

# 1. Muro statico (slot collider del PLAYER): callback obbligatoria + color mantiene WALL visibile
FRectColliderStatic(PLAYER, WALL, lambda: None, color=(0.20, 0.28, 0.42, 1.0))

# 2. Moneta raccoglibile (slot collider di COIN verso PLAYER): pulisci collider e luce prima di rimuovere
def on_collect_coin():
    global coin_alive
    if not coin_alive:
        return
    coin_alive = False
    FRectColliderStop(COIN, PLAYER)
    FDx12PointLightRemove(dx, COIN_LIGHT)
    FRectRemove(COIN)
    FTextCounterAdd(SCORE_TEXT, 100)
    FAudioPlayOneShot(sfx_coin, volume=0.8, pan=0.0)

FRectCollider(COIN, PLAYER, on_collect_coin, color=(0.22, 0.78, 0.98, 1.0))`,
    tips: [
      'Proteggi sempre le callback di raccolta con un flag booleano (es. `coin_alive`) così la callback non scatta due volte nello stesso tick di contatto.',
      'Se vuoi una hitbox più piccola dello sprite grafico (molto comune nei platformer), crea un Rect separato per la hitbox e lascialo con `color=None`: il motore lo nasconde in automatico!',
    ],
    warnings: [
      'Ricorda che `FRectColliderStop(a, b)` accetta esattamente i 2 ID nell’ordine `(sorgente, bersaglio)` registrati, senza passare nuovamente la callback.',
      'Registrare due `FRectCollider` con lo stesso 1° ID sovrascrive il collider precedente su quell’ID: usa sempre ID sorgente distinti per collisioni simultanee.',
    ],
    relatedModule: 'PBE_RECT',
  },
  {
    id: 'performance',
    title: '4. Scalare da 50 a 100.000 Oggetti & Profiling GPU Reale',
    subtitle: 'Quando restare in NORMAL, quando passare a BATCH/MAX e come misurare ogni nanosecondo con FDx12ProfileNs.',
    explanation:
      'La filosofia di PyBitEngine ti permette di iniziare in NORMAL scrivendo codice semplicissimo e di accelerare SOLO i punti caldi (es. sistemi particellari, pioggia, tilemap enormi, sciami di proiettili) con le corsie BATCH e MAX — dentro lo stesso identico programma, perché tutte parlano alle stesse DLL C!',
    keyPoints: [
      'Fino a ~300 entità: `NORMAL` (`FRect`, `FSprite`, `FText`) è già istantaneo e super leggibile.',
      'Da 300 a 5.000 entità: `NORMAL · BATCH` (`FRectBatch`, `FRectMoveBatch`, `FPackGrid`) abbatte il numero di chiamate Python → C a una sola chiamata.',
      'Da 5.000 a 100.000+ particelle/tile: `MAX · BATCH` con `PBE_RECT_GPU_XY_RGBA8_SOA` (12 byte/rect) + buffer pre-allocati `NewFloats`/`NewColors` + `Pack*` + `RectBatchRangeXYFast` o `RectBorrowRangeXYC`.',
      'Misura sempre prima di ottimizzare usando `FDx12SetProfiling(dx, True)` e `FDx12ProfileNs(dx, PBE_PROFILE_GPU / PBE_PROFILE_SCENE / PBE_PROFILE_PRESENT)`.',
    ],
    codeTitle: 'Python · Misurazione prestazioni reali con il Profiler integrato DX12',
    code: `from PyBitEngine import (
    FDx12SetProfiling, FDx12ProfileNs, FDx12SetRectFormat,
    PBE_PROFILE_GPU, PBE_PROFILE_SCENE, PBE_PROFILE_PRESENT,
    PBE_RECT_GPU_XY_RGBA8_SOA,
)

# 1. Per particelle/tile uniformi: formato compatto SoA (12 byte/rect invece di 20 o 32)
FDx12SetRectFormat(dx, PBE_RECT_GPU_XY_RGBA8_SOA)

# 2. Attiva il profiler hardware DX12 (timestamp GPU + fasi CPU)
FDx12SetProfiling(dx, True)

def print_frame_timings():
    gpu_ms     = FDx12ProfileNs(dx, PBE_PROFILE_GPU) / 1_000_000.0
    scene_ms   = FDx12ProfileNs(dx, PBE_PROFILE_SCENE) / 1_000_000.0
    present_ms = FDx12ProfileNs(dx, PBE_PROFILE_PRESENT) / 1_000_000.0
    print(f"GPU: {gpu_ms:.2f} ms | Scene CPU: {scene_ms:.2f} ms | Present: {present_ms:.2f} ms")`,
    tips: [
      'Con `FDx12SetOpaqueMode(dx, True)` disattivi l’alpha blending quando tutti i Rect sono opachi, risparmiando banda GPU su scene dense.',
      'Usa `FDx12SetVSync(dx, PBE_VSYNC_ON)` nei giochi rilasciati per frame fluidi senza tearing, e `FDx12SetFps(dx, 60)` se vuoi un cap preciso anche con V-Sync off.',
    ],
    warnings: [
      'Non allocare buffer `NewIds`/`NewFloats` dentro il frame loop: creali una volta sola all’avvio e riusali ad ogni aggiornamento.',
      'Con `RectBorrowRangeXYC` è il motore C a prendere in prestito i TUOI buffer `ctypes` (`x[]`, `y[]`, `rgba8[]`): mantienili vivi in Python, non modificarli durante `Dx12Draw` e usali solo su scena densa/contigua senza animazioni native, collider attivi o Z custom.',
    ],
    relatedModule: 'PBE_PACK',
  },
  {
    id: 'return-conventions',
    title: '5. Convenzioni di Ritorno ed Errori Reali (C ↔ Python)',
    subtitle: 'Come controllare senza errori il valore restituito da ogni DLL: 0 = PBE_OK, 1 = DX12 OK, Win32 ERROR_SUCCESS e predicati booleani.',
    explanation:
      'Uno degli errori più sottili nei giochi nativi è invertire il controllo del risultato tra moduli diversi. Verificando i sorgenti C reali di PyBitEngine emergono 4 convenzioni distinte e ben precise: conoscerle evita controlli invertiti come `if FDx12SetBloom(dx, 1) == 0:` (che in realtà segnala un fallimento!).',
    keyPoints: [
      'Moduli scena, audio, luci puntiformi/spot e `PBE_WORLD` (`FRect*`, `FText*`, `FSprite*`, `FLine*`, `FMediaGif*`, `FAudio*`, `FDx12PointLight*`): **`0` (`PBE_OK`) = successo**, numero negativo `PBE_ERR_*` (`-1`..`-6`) = errore; le versioni `*Batch` restituiscono il conteggio applicato `>= 0`.',
      'Controlli renderer/camera/post-processing `PBE_DX12` (`FDx12Camera*`, `FDx12SetBloom`, `FDx12SetLighting`, `FDx12SetShadows`, `FDx12SetYSort`, `FDx12PlanarReflectionRect`, `FDx12SetVSync`, `FDx12SetProfiling`): convenzione Win32/DX12 **`1` = successo, `0` = fallimento**, con codice `HRESULT` dettagliato via `FDx12LastError()`.',
      'Operazioni finestra `PBE_WINDOW` (`FWindowClose`, `FWindowSetTransparentRects`, `FWindowClearTransparentRects`, `FWindowSetCursor`, `FWindowSetCursorFile`, `FWindowResetCursor`): codici Win32 **`0` (`ERROR_SUCCESS`) = successo**, valore **positivo `> 0`** = errore Win32 (es. `1400` `ERROR_INVALID_WINDOW_HANDLE`, `87` `ERROR_INVALID_PARAMETER`); `FWindowGetCursor` restituisce l’ID `PBE_CURSOR_*` o `None` (usa `is None` perché `PBE_CURSOR_ARROW == 0`!); `FNewWin*` restituisce `None` (`void`).',
      'Predicati (`*Exists`, `*HitTest`, `FEventWidgetHitTest`, `FEventWidgetIsHovered`, `FAudioIsPlaying`, `FWorldIntersects`, `FDx12Alive`, `FDx12PollEvents`, `FDx12ScalingIsNone`): le varianti `F*` restituiscono `bool` (`True`/`False`), mentre le controparti dirette MAX restituiscono **`1` (vero) o `0` (falso)** — mai `0 = OK`.',
    ],
    codeTitle: 'Python · Controllo corretto dei 4 tipi di ritorno reali del motore',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12SetBloom, FDx12LastError,
    FRect, FRectExists, FWindowClose, PBE_OK,
)

win = FWindow(None, "Check Errori", 100, 80, 960, 540)
if not win:
    raise RuntimeError("FWindow fallita (handle HWND nullo)")

dx = FDx12Init(win, 0.06, 0.08, 0.12, 1.0)
if not dx:
    raise RuntimeError(f"FDx12Init fallita, HRESULT={hex(FDx12LastError() & 0xFFFFFFFF)}")

# 1. Scena (PBE_RECT): 0 == PBE_OK è successo, < 0 è errore PBE_ERR_*
rc = FRect(1, 120.0, 120.0, 64.0, 64.0, 0.2, 0.8, 1.0, 1.0)
if rc != PBE_OK:
    print(f"Errore FRect: codice PBE_ERR = {rc}")

# 2. Renderer DX12 (camera/bloom/ombre/riflessi): 1 == successo, 0 == fallimento!
if FDx12SetBloom(dx, 1, 0.75, 0.40) != 1:
    print(f"Errore FDx12SetBloom, HRESULT={hex(FDx12LastError() & 0xFFFFFFFF)}")

# 3. Predicati F*: booleano Python vero/falso (in MAX: 1=vero, 0=falso)
if FRectExists(1):
    print("Rettangolo 1 presente in memoria C")

# 4. Finestra (PBE_WINDOW): 0 == ERROR_SUCCESS, > 0 == codice errore Win32
win_err = FWindowClose(win)
if win_err != 0:
    print(f"Errore Win32 FWindowClose: {win_err}")`,
    tips: [
      'Ogni scheda funzione nel Catalogo API mostra la convenzione esatta di ritorno verificata direttamente sui file `.c` del motore.',
      'Su `PBE_PACK` le funzioni `FPack*` sollevano `ValueError` in Python se gli argomenti non sono validi, mentre le varianti `Pack*` (MAX) restituiscono `0` (`PBE_OK`) o `PBE_ERR_*`.',
    ],
    warnings: [
      'Non scrivere mai `if FDx12CameraSet(dx, ...) == 0:` pensando che `0` significhi successo: per Camera, Bloom, Ombre, Riflessi e impostazioni DX12, `0` indica un fallimento!',
      'Non confrontare il ritorno di `FWindowClose` con `< 0`: gli errori Win32 sono interi positivi (`> 0`), non negativi.',
    ],
    relatedModule: 'PBE_DX12',
  },
];

export const PERFORMANCE_LADDER: PerformanceLadderTier[] = [
  {
    level: 1,
    tierLabel: 'Livello 1 · Base',
    entityTarget: '1 – 150 oggetti',
    headline: 'Zero sprechi fin dal primo script',
    techniques: [
      'Crea gli oggetti una volta sola all’avvio e aggiornali con FRectMove / FRectColor',
      'Chiama FSpriteLoad una sola volta per file PNG e riutilizza la stessa texture',
      'Usa FTextCounter + FTextCounterAdd per punteggi e timer frequenti',
    ],
    lessonIndex: 4,
    lessonLabel: 'Lez. 04 · Testi & Sprite',
  },
  {
    level: 2,
    tierLabel: 'Livello 2 · Intermedio',
    entityTarget: '150 – 800 oggetti',
    headline: 'Object Pooling, C nativo e zero sqrt',
    techniques: [
      'Pre-alloca proiettili e nemici una volta sola e riutilizzali con FRectHide / FRectShow',
      'Delega moto continuo e inseguimenti al C con FRectMoving / FRectFollow',
      'Usa distanza al quadrato (dx*dx + dy*dy <= r*r) al posto di math.sqrt',
    ],
    lessonIndex: 12,
    lessonLabel: 'Lez. 12 · Game Feel & Pooling',
  },
  {
    level: 3,
    tierLabel: 'Livello 3 · Avanzato 2.5D',
    entityTarget: 'Scene HDR con luci e ombre',
    headline: 'Budget GPU per luci, ombre e riflessi',
    techniques: [
      'Aggancia Shadow Blocker solo a muri e ostacoli importanti (rimuovili quando spariscono)',
      'Usa PBE_MATERIAL_UNLIT su HUD, laser e particelle per saltare i calcoli luce',
      'Delimita l’acqua con FDx12PlanarReflectionRect invece di riflettere l’intero schermo',
    ],
    lessonIndex: 14,
    lessonLabel: 'Lez. 14 · Luci & Budget GPU',
  },
  {
    level: 4,
    tierLabel: 'Livello 4 · Esperto',
    entityTarget: '1.000 – 100.000+ entità',
    headline: 'Profiler DX12, SIMD, Banda 12 B e Spatial Grid',
    techniques: [
      'Misura prima con FDx12SetProfiling + FDx12ProfileNs (SCENE vs GPU vs PRESENT) e FDx12MemoryInfo',
      'Pre-alloca con FRectReserve + FDx12Reserve (+ VirtualAlloc / FPackAllocAligned) e rilascia con FDx12MemoryTrim',
      'Spedisci blocchi in GPU con FRectBatch / RectBatchRangeXYFast + PBE_RECT_GPU_XY_RGBA8_SOA',
      'Elimina allocazioni nel loop (NewFloats + PackOffsetXY) e usa una Spatial Hash Grid O(N)',
    ],
    lessonIndex: 19,
    lessonLabel: 'Lez. 19 · Ottimizzazione Pro',
  },
];

export const ENGINE_LIMITS: EngineLimitRow[] = [
  {
    subsystem: 'PBE_DX12 · Swapchain',
    limitName: 'FRAME_COUNT / BACKBUFFER_COUNT',
    exactValue: '3 frame in flight',
    practicalMeaning:
      'La scheda video tiene 3 fotogrammi in coda (triplo buffering) per evitare scatti; con FDx12SetMaxFrameLatency(dx, 1..3) scegli tra risposta ai comandi immediata (1) o massima fluidità (3).',
  },
  {
    subsystem: 'PBE_DX12 · Bloom',
    limitName: 'radius / soft_knee',
    exactValue: 'radius > 0.0 · soft_knee ∈ [0, 1]',
    practicalMeaning:
      'Controlla ampiezza e morbidezza dell’alone luminoso (nessun tetto fisso a 8.0): valori non positivi o non validi (NaN/Inf) vengono rifiutati.',
  },
  {
    subsystem: 'PBE_DX12 · Ombre PCF',
    limitName: 'softness / alpha threshold',
    exactValue: 'softness ≥ 0.0 px · threshold ∈ [1, 255]',
    practicalMeaning:
      'softness = 0 fa ombre nette, > 0 le sfuma in GPU (5-tap PCF, nessun tetto fisso a 64 px); i RectRounded proiettano ombre arrotondate fedeli alla curva.',
  },
  {
    subsystem: 'PBE_DX12 · Griglia Procedurale',
    limitName: 'StructuredBuffer<uint> Palette',
    exactValue: 'Palette dinamica GPU',
    practicalMeaning:
      'La tavolozza della griglia procedurale risiede in un buffer GPU dinamico senza il vecchio limite fisso di 32 colori.',
  },
  {
    subsystem: 'PBE_RECT · Palette & Formati',
    limitName: 'Palette dinamica · Formati GPU',
    exactValue: 'Palette dinamica · 12 / 20 / 32 B/rect',
    practicalMeaning:
      'La palette dei Rect cresce dinamicamente in heap/GPU (rimosso il tetto fisso di 256 colori); 20 B default, 12 B XY_RGBA8_SOA, 32 B HDR.',
  },
  {
    subsystem: 'PBE_SPRITE · Texture GPU',
    limitName: 'SPRITE_MAX_TEX_DIM / TIER2_SLOTS',
    exactValue: '16384×16384 px · Tier 3 illimitati (Tier 2: 16384)',
    practicalMeaning:
      'Ogni immagine arriva a 16K pixel; su GPU Tier 3 gli slot bindless sono dinamici illimitati (16384 su Tier 2). Le normal map possono avere dimensioni indipendenti dallo sprite.',
  },
  {
    subsystem: 'PBE_TEXT · Atlas Glifi SDF',
    limitName: 'ATLAS_MIN / ATLAS_MAX_SIZE',
    exactValue: '1024 px → 16384×16384 px (cella max 512 px)',
    practicalMeaning:
      'L’atlas SDF cresce pigramente fino al limite hardware D3D12 di 16384×16384 px con supporto glifi fino a 512 px per cella.',
  },
  {
    subsystem: 'PBE_LINE · Vettori & Stili',
    limitName: 'MAX_VERTICES / STOPS / DASH',
    exactValue: '4.194.304 vertici · gradient/dash dinamici · miter_limit ≥ 1',
    practicalMeaning:
      'Polilinee fino a 1 milione di punti; gradienti e pattern dash sono dinamici senza tetto a 256; miter_limit ≥ 1.0 e tolerance > 0.0 senza tetti fissi.',
  },
  {
    subsystem: 'PBE_MEDIA · GIF Animate',
    limitName: 'MEDIA_MAX_FRAMES / CANVAS_BYTES',
    exactValue: '65536 frame · 16384 px · 1 GB · speed > 0',
    practicalMeaning:
      'Attenzione: gli sprite GIF condividono la stessa numerazione ID di PBE_SPRITE, quindi non usare lo stesso ID per una GIF e uno Sprite statico.',
  },
  {
    subsystem: 'PBE_AUDIO · XAudio2 + MF',
    limitName: 'AUDIO_MAX_PCM_BYTES',
    exactValue: '2 GB PCM per traccia · vol [0..1] · pan [-1..+1]',
    practicalMeaning:
      'I file WAV e MP3 vengono decodificati in RAM (PCM) per suonare senza ritardo: 2 GB bastano per oltre 3 ore di audio stereo per singola traccia.',
  },
  {
    subsystem: 'PBE_EVENT · Thread & Drag',
    limitName: 'Thread Affinity & Drag Threshold',
    exactValue: 'Solo thread finestra · drag ≥ 4 px (configurabile)',
    practicalMeaning:
      'Gli eventi vanno registrati dal codice principale (thread che ha creato la finestra), altrimenti restituiscono -6 (PBE_EV_WRONG_THREAD). La soglia drag è di default 4 px ma è modificabile via FEventSetLimit(PBE_EVENT_LIMIT_DRAG_PX, px).',
  },
  {
    subsystem: 'Tutti i moduli · Limiti Runtime & VirtualAlloc',
    limitName: '*SetLimit / *GetLimit / *Reserve / *MemoryStats',
    exactValue: 'Default attuali · 0 = solo limite RAM/VRAM/HW',
    practicalMeaning:
      'Ogni modulo mantiene le soglie predefinite veloci e sicure ma espone *SetLimit / *GetLimit per cambiarle a runtime (0 = illimitato fino alla RAM/VRAM reale o al limite hardware DX12), *Reserve per pre-allocare direttamente via VirtualAlloc (≥ 256 KB, pagine da 4096 B, SoA allineato a 64 B) e *MemoryStats per la telemetria live.',
  },
  {
    subsystem: 'PBE_DX12 · DXGI 1.4 & VRAM',
    limitName: 'FDx12Reserve / FDx12MemoryTrim / FDx12MemoryInfo / FDx12ReserveVideoMemory',
    exactValue: 'IDXGIAdapter3 + GlobalMemoryStatusEx',
    practicalMeaning:
      'Pre-alloca i buffer GPU DEFAULT/UPLOAD e l’heap SRV bindless evitando riallocazioni nei frame critici (floor persistente fino a FDx12MemoryTrim), prenota VRAM locale via DXGI SetVideoMemoryReservation e interroga budget VRAM/RAM/Binding Tier reali.',
  },
  {
    subsystem: 'PBE_PACK · Allocatore Allineato',
    limitName: 'FPackAllocAligned / FPackFreeAligned / FPackAlignedBuffer',
    exactValue: '64 B (< 256 KB) · 4096 B VirtualAlloc (≥ 256 KB)',
    practicalMeaning:
      'Restituisce buffer allineati direttamente per SIMD/AVX2 e streaming zero-copy; `FPackAlignedBuffer` aggiunge cleanup RAII automatico con `with`.',
  },
  {
    subsystem: 'PBE_PARTICLE · Emettitori SoA',
    limitName: 'PBE_PARTICLE_LIMIT_EMITTERS / PARTICLES',
    exactValue: '76 B/particella · 128 B/emitter · dt ≤ 0.25 s · max 4096 spawn/frame',
    practicalMeaning:
      'Layout SoA contiguo allineato a 16 B in `pbe_particle.c` (cap iniziale 256, `VirtualAlloc` ≥ 256 KiB; `max_particles=0` usa default 1024; materiale default `UNLIT`). Limiti configurabili via `FParticleSetLimit` (`0` = fino alla RAM).',
  },
  {
    subsystem: 'PBE_DX12 · Clip Rect (Scissor)',
    limitName: 'PBE_CLIP_RECT_MAX',
    exactValue: '256 slot (0 = nessun ritaglio, 1..255 attivi)',
    practicalMeaning:
      'Consente fino a 255 aree di ritaglio hardware `D3D12_RECT` in pixel viewport per scrollbox, chat, inventari e minimappe su tutti i moduli grafici.',
  },
  {
    subsystem: 'PBE_AUDIO · Mixer Bus & Streaming',
    limitName: 'PBE_AUDIO_BUS_* · STREAM · PITCH',
    exactValue: '4 bus (vol 0..4.0) · ring 3×64 KiB · pitch [0.0625, 4.0]',
    practicalMeaning:
      '4 submix bus XAudio2 (`MASTER/MUSIC/SFX/UI`) con gain fino a 4.0; streaming su disco in ring-buffer triplo da 192 KiB via Media Foundation `IMFSourceReader`; pitch da -4 a +2 ottave; attenuazione spaziale 2D `(1 - d/max_dist)^2`.',
  },
  {
    subsystem: 'PBE_TEXT · Effetti SDF & Font Custom',
    limitName: 'PbeTextEffect · outline_width / shadow_softness',
    exactValue: '32 B lazy/slot · range SDF [0.0, 0.45] · DirectWrite .ttf/.otf',
    practicalMeaning:
      '`FTextOutline` e `FTextShadow` validano rigorosamente `width` e `softness` in `[0.0, 0.45]` (soglia SDF, non pixel). `FTextLoadFont` usa `IDWriteFactory_CreateFontFileReference` senza installare il font in Windows.',
  },
  {
    subsystem: 'PBE_WORLD · Raycast, Query & Attach',
    limitName: 'WorldRaycast / QueryRect / QueryCircle',
    exactValue: 'OBB ruotati · hypot(dx,dy) > 1e-12 · PBE_QUERY_INCLUDE_HIDDEN (0x100)',
    practicalMeaning:
      'Intersezione esatta contro OBB ruotati su tutte le famiglie; salta gli oggetti nascosti di default salvo il bit `0x100`. `FWorldAttach` usa `PBE_ATTACH_ALL (3)` se passi `flags=0` e blocca l’auto-parenting.',
  },
  {
    subsystem: 'PBE_EVENT · Gamepad XInput & WM_CLOSE',
    limitName: 'XInput 0..3 · 6 assi · 32 handler per slot',
    exactValue: '4 pad (0..3) · assi 0..5 · max 32 callback WM_CLOSE / CHAR / RAW',
    practicalMeaning:
      'Caricamento dinamico XInput (`0..3` stick in `[-1, 1]`, `4..5` trigger in `[0, 1]`, rumble `[0, 1]` → `WORD 0..65535`). In `FNewWindowCloseEvent` basta che UNA delle callback ritorni `False` (`0`) per annullare `WM_CLOSE`.',
  },
];

export const COMMON_PITFALLS: PitfallItem[] = [
  {
    title: 'Velocità in gradi invece che radianti su WorldOrbit',
    wrong: 'FWorldOrbit(PBE_WORLD_RECT, 11, PBE_WORLD_RECT, 10, 80.0, 90.0)',
    right: 'FWorldOrbit(PBE_WORLD_RECT, 11, PBE_WORLD_RECT, 10, 80.0, math.radians(90.0))  # 1.57 rad/s',
    why: 'In pbe_world.c la velocità di orbita si misura in radianti al secondo (un giro intero = 6.283 rad), non in gradi: scrivere 90 fa girare l’oggetto ~14 volte al secondo! Usa sempre math.radians(gradi) se pensi in gradi.',
  },
  {
    title: 'Dimenticare il segnaposto "{}" in FTextCounter',
    wrong: 'FTextCounter(20, "Punteggio: ", value=0)',
    right: 'FTextCounter(20, "Punteggio: {}", value=0)',
    why: 'Il motore C sostituisce automaticamente "{}" con il numero del punteggio: se dimentichi le graffe "{}" o ne metti due, la funzione fallisce restituendo -5 (PBE_ERR_INVALID_ARG).',
  },
  {
    title: 'HUD scuro o fuori schermo quando attivi Luci o Camera',
    wrong: 'FText(20, 24, 24, "HP: 100", "Segoe UI", 26, 1, 1, 1)',
    right: 'FText(20, ...); FTextSpace(20, PBE_SPACE_HUD); FTextMaterial(20, PBE_MATERIAL_UNLIT)',
    why: 'Di default ogni testo o rettangolo nasce nel mondo di gioco (PBE_SPACE_WORLD, si sposta con la camera) e reagisce alle luci (PBE_MATERIAL_LIT, quindi diventa nero al buio). Aggiungere HUD + UNLIT lo tiene fisso e sempre leggibile.',
  },
  {
    title: 'Passare 3 argomenti a FRectColliderStop',
    wrong: 'FRectColliderStop(PLAYER, WALL, on_hit)',
    right: 'FRectColliderStop(PLAYER, WALL)',
    why: 'Per scollegare una collisione bastano i soli 2 ID della coppia (a, b): non bisogna passare di nuovo la funzione callback.',
  },
  {
    title: 'Usare colori da 0 a 255 invece che da 0.0 a 1.0',
    wrong: 'FRect(1, 100, 100, 80, 80, 255, 128, 0, 255)  # colore bruciato o rifiutato!',
    right: 'FRect(1, 100, 100, 80, 80, 1.0, 0.5, 0.0, 1.0)  # oppure 255/255, 128/255, 0/255',
    why: 'In DirectX 12 i canali R, G, B e Alpha (trasparenza) sono normalizzati tra 0.0 (spento/invisibile) e 1.0 (massimo/opaco). Se hai un colore RGB 0–255 da un programma di grafica, dividi ogni numero per 255.0.',
  },
  {
    title: 'Lasciare raccogliere dal Garbage Collector una callback MAX ctypes',
    wrong: 'EventKeyAdd(win, EVENT_PRESS, KEY_SPACE, CB0(my_fn))  # oggetto temporaneo distrutto!',
    right: 'cb = CB0(my_fn); KEEP_ALIVE.append(cb); EventKeyAdd(win, EVENT_PRESS, KEY_SPACE, cb)',
    why: 'Solo in modalità MAX: Python cancella dalla memoria ciò che non è salvato in una variabile, lasciando la DLL C con un indirizzo vuoto (crash!). In modalità NORMAL (FNewKeyEvent) invece ci pensa automaticamente il wrapper Python.',
  },
  {
    title: 'Usare coordinate fisse senza WINDOW_RESIZE su PC 4K o DPI 150%',
    wrong: 'win = FWindow(None, "Gioco", 0, 0, 1920, 1080, PBE_WINDOWED)  # taglia su laptop 1366x768',
    right: 'Progetta su 1280x720 + aggiorna FDx12CameraZoom(dx, min(w/1280, h/720)) in WINDOW_RESIZE',
    why: 'pbe_window.c usa pixel reali nitidi (Per-Monitor DPI Awareness V2): progettare su 1280×720 e scalare tramite camera garantisce che il gioco si veda bene sia su un vecchio portatile sia su un monitor 4K.',
  },
  {
    title: 'Passare un `tex_id` a `FSprite` invece di usare `FSpriteTex`',
    wrong: 'tex = FSpriteLoad("hero.png"); FSprite(10, 100, 100, tex)  # FSprite vuole un percorso file!',
    right: 'tex = FSpriteLoad("hero.png"); FSpriteTex(10, 100, 100, tex)  # oppure FSprite(10, 100, 100, "hero.png")',
    why: '`FSprite(id, x, y, path)` accetta un percorso file stringa/Path e carica la texture per te; se hai già caricato l’immagine una sola volta con `FSpriteLoad` per condividerla tra molti nemici o uno Sprite Sheet, devi creare gli sprite con `FSpriteTex(id, x, y, tex_id)`.',
  },
  {
    title: 'Usare `if not FWindowGetCursor(win):` invece di `is None`',
    wrong: 'if not FWindowGetCursor(win): print("Errore!")  # Falso positivo quando il cursore è freccia (0)!',
    right: 'cur = FWindowGetCursor(win)\nif cur is None: print("Finestra non valida")',
    why: '`PBE_CURSOR_ARROW` vale `0` e in Python lo zero è falsy! Controlla sempre `cur is None` per distinguere il cursore freccia valido (`0`) da un errore (`None`).',
  },
  {
    title: 'Passare `cap`, `join` o `closed` come posizionali a `FLine`',
    wrong: 'FLine(1, pts, 4.0, (1, 1, 1, 1), 0, PBE_LINE_CAP_ROUND)  # TypeError!',
    right: 'FLine(1, pts, 4.0, (1, 1, 1, 1), 0, cap=PBE_LINE_CAP_ROUND, closed=True)',
    why: 'In `FLine`, `FLinePath` e `FLinePolyline` i parametri dopo `*` (`cap`, `join`, `miter_limit`, `tolerance`, `closed`) sono **keyword-only**: vanno sempre scritti per nome.',
  },
  {
    title: 'Controllare `== 0` su funzioni `PBE_DX12` invece di `== 1`',
    wrong: 'if FDx12SetBloom(dx, 1, 0.8, 0.5) == 0: print("Bloom attivo!")  # Al contrario!',
    right: 'if FDx12SetBloom(dx, 1, 0.8, 0.5) != 1: print("Errore:", hex(FDx12LastError() & 0xFFFFFFFF))',
    why: 'A differenza di `PBE_RECT` (`0 = PBE_OK`), i setter `PBE_DX12` (camera, bloom, ombre, riflessi, tone mapping) seguono la convenzione Win32 `BOOL`: restituiscono `1` per successo e `0` per errore!',
  },
  {
    title: 'Usare lo slot `0` in `FDx12ClipRect` invece di `1..255`',
    wrong: 'FDx12ClipRect(dx, 0, 100.0, 100.0, 300.0, 200.0)  # Slot 0 è riservato!',
    right: 'FDx12ClipRect(dx, 1, 100.0, 100.0, 300.0, 200.0); FRectClip(10, 1)',
    why: 'In `pbe_dx12.c` lo slot `clip_id = 0` significa sempre «nessun ritaglio» (disattiva il clip su un’entità). I rettangoli scissor configurabili sono gli slot da `1` a `255` (`PBE_CLIP_RECT_MAX = 256`).',
  },
  {
    title: 'Chiamare `FTextSetAlign` senza impostare `FTextSetMaxWidth`',
    wrong: 'FText(10, 100, 100, "Ciao", "Segoe UI", 24, 1, 1, 1); FTextSetAlign(10, PBE_TEXT_ALIGN_CENTER)',
    right: 'FTextSetMaxWidth(10, 400.0); FTextSetAlign(10, PBE_TEXT_ALIGN_CENTER)',
    why: 'L’allineamento centrato o a destra allinea le righe dentro la casella larga `max_width_px`: se `max_width_px` resta `0.0` (nessun wrapping), il motore non ha una larghezza su cui centrare il testo.',
  },
  {
    title: 'Dimenticare `return False` in `FNewWindowCloseEvent` per annullare la chiusura',
    wrong: 'FNewWindowCloseEvent(win, lambda: mostra_popup_salva())  # Ritorna None -> chiude comunque!',
    right: 'def on_close(): mostra_popup_salva(); return False\nFNewWindowCloseEvent(win, on_close)',
    why: 'Solo un ritorno esplicito `False` dalla callback di `FNewWindowCloseEvent` annulla `WM_CLOSE`; `True` o `None` lasciano chiudere la finestra normalmente.',
  },
  {
    title: 'Creare un emettitore `PBE_PARTICLE` senza chiamare `Start` o `Burst`',
    wrong: 'FParticleEmitterCreate(1, 640, 360, 512); FParticleEmitterConfig(1, rate=120.0)',
    right: 'FParticleEmitterCreate(1, 640, 360, 512); FParticleEmitterConfig(1, rate=120.0); FParticleEmitterStart(1)',
    why: 'Un emettitore appena creato nasce in pausa (`emitting = 0` in `pbe_particle.c`): devi chiamare `FParticleEmitterStart(id)` per avviare il flusso continuo oppure `FParticleEmitterBurst(id, count)` per emettere un’esplosione istantanea.',
  },
  {
    title: 'Passare pixel (> 0.45) a `FTextOutline` invece di unità SDF `[0.0, 0.45]`',
    wrong: 'FTextOutline(20, 2.0, 0.0, 0.0, 0.0, 1.0)  # Ritorna PBE_ERR_INVALID_ARG (-5)!',
    right: 'FTextOutline(20, 0.16, 0.0, 0.0, 0.0, 1.0)  # Unità soglia SDF in [0.0, 0.45]',
    why: 'In `pbe_text.c` sia `width` di `TextOutline` sia `softness` di `TextShadow` sono offset di soglia nel campo di distanza SDF rigorosamente validati in `[0.0, 0.45]`: passare valori in pixel come `1.5` o `2.0` fa fallire la chiamata con `-5`.',
  },
  {
    title: 'Chiamare `FDx12Recover(dx)` da un thread secondario invece del thread finestra',
    wrong: 'threading.Thread(target=lambda: FDx12Recover(dx)).start()  # Ritorna -5!',
    right: 'if FDx12IsDeviceLost(dx): FDx12Recover(dx)  # sul thread principale della finestra',
    why: 'In `pbe_dx12.c` `Dx12Recover` verifica `GetCurrentThreadId() == d->window_thread` prima di ricostruire swapchain e risorse D3D12 (preservando tutte le scene CPU): invocarla da un altro thread fallisce subito con `PBE_ERR_INVALID_ARG`.',
  },
];
