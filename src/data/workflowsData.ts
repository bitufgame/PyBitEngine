import type { PbeFunction } from '../types/catalog';

export type WorkflowCategory =
  | 'lighting-fx'
  | 'world-25d'
  | 'movement-physics'
  | 'ui-media'
  | 'performance-window';

export interface WorkflowStep {
  order: number;
  phase: string;
  role: string;
  apis: string[];
  why: string;
  optional?: boolean;
}

export interface WorkflowTroubleshoot {
  symptom: string;
  fix: string;
}

export interface GoalWorkflow {
  id: string;
  title: string;
  shortTitle: string;
  category: WorkflowCategory;
  dimension: '2D' | '2.5D' | 'Core';
  difficulty: 'Base' | 'Intermedio' | 'Avanzato' | 'Esperto';
  studentGoal: string;
  whyStepsMatter: string;
  keywords: string[];
  modulesInvolved: string[];
  steps: WorkflowStep[];
  troubleshooting: WorkflowTroubleshoot[];
  codeTitle: string;
  code: string;
}

export interface DependencyApiRef {
  name: string;
  reason: string;
}

export interface FunctionDependencyChain {
  beforeApis: DependencyApiRef[];
  afterApis: DependencyApiRef[];
  whyNeeded: string;
  ifNothingHappens: string[];
  relatedWorkflowIds: string[];
}

export const WORKFLOW_CATEGORY_META: Record<
  WorkflowCategory,
  { label: string; accentText: string }
> = {
  'lighting-fx': { label: 'Luci & FX', accentText: 'text-amber-700 dark:text-amber-300' },
  'world-25d': { label: '2.5D & Riflessi', accentText: 'text-fuchsia-700 dark:text-fuchsia-300' },
  'movement-physics': { label: 'Input & Fisica', accentText: 'text-sky-700 dark:text-sky-300' },
  'ui-media': { label: 'Media & UI', accentText: 'text-emerald-700 dark:text-emerald-300' },
  'performance-window': { label: 'Batch & Finestre', accentText: 'text-violet-700 dark:text-violet-300' },
};

export const GOAL_WORKFLOWS: GoalWorkflow[] = [
  {
    id: 'text-lighting',
    title: 'Illuminare un testo (o farlo brillare al buio come un neon)',
    shortTitle: 'Illuminare un testo / Neon',
    category: 'lighting-fx',
    dimension: '2.5D',
    difficulty: 'Avanzato',
    studentGoal:
      'Voglio creare un testo che reagisce a una luce dinamica nella scena, oppure un testo HUD/neon che brilla al buio senza diventare scuro.',
    whyStepsMatter:
      'Chiamare solo `FTextMaterial` o solo `FDx12PointLight` non basta: in PyBitEngine le luci agiscono solo se (1) il sistema luci globale è acceso con `FDx12SetLighting`, (2) esiste almeno una sorgente (`FDx12PointLight` o `FDx12SpotLight`), (3) il testo si trova nello spazio giusto (`FTextSpace`: `PBE_SPACE_WORLD` per la scena, `PBE_SPACE_HUD` per l’interfaccia) e (4) il materiale (`FTextMaterial`) decide se il testo reagisce alle luci (`PBE_MATERIAL_LIT`) oppure resta luminoso al buio (`PBE_MATERIAL_UNLIT`).',
    keywords: [
      'illuminare',
      'testo',
      'luce',
      'luci',
      'materiale',
      'ftext',
      'ftextmaterial',
      'ftextspace',
      'neon',
      'brillare',
      'buio',
      'ambient',
      'hud scuro',
      'non si illumina',
      'bloom',
      'scritta luminosa',
    ],
    modulesInvolved: ['PBE_WINDOW', 'PBE_DX12', 'PBE_TEXT'],
    steps: [
      {
        order: 1,
        phase: 'Base finestra e GPU',
        role: 'Crea la finestra Win32 e inizializza il motore DirectX 12 prima di configurare luci o testi.',
        apis: ['FWindow', 'FDx12Init'],
        why: 'Senza `dx = FDx12Init(win, ...)` nessuna funzione `FDx12*` ha una pipeline grafica attiva.',
      },
      {
        order: 2,
        phase: 'Accendi l’ambiente di luce',
        role: 'Attiva il calcolo dell’illuminazione in GPU e abbassa la luce ambientale (`ambient`, es. `0.15`) così le luci si notano davvero.',
        apis: ['FDx12SetLighting'],
        why: 'Se dimentichi questo passo, `FTextMaterial(id, PBE_MATERIAL_LIT)` non cambia nulla visivamente perché il motore è ancora in modalità piatta.',
      },
      {
        order: 3,
        phase: 'Posiziona almeno una luce',
        role: 'Aggiungi una luce puntiforme o un faro conico vicino alle coordinate del testo.',
        apis: ['FDx12PointLight', 'FDx12SpotLight'],
        why: 'Con `ambient` basso e zero luci, un testo `LIT` appare quasi nero! La luce deve avere un `radius` abbastanza grande da raggiungere il testo.',
      },
      {
        order: 4,
        phase: 'Crea il testo e scegli lo spazio',
        role: 'Crea il testo con `FText` e imposta `FTextSpace`: `PBE_SPACE_WORLD` se vive nel mondo illuminato (segue la camera), `PBE_SPACE_HUD` se è un punteggio fisso sullo schermo.',
        apis: ['FText', 'FTextSpace'],
        why: 'Senza distinguere `WORLD` e `HUD`, quando muovi la camera il testo si sposta nel posto sbagliato o non riceve la luce del mondo.',
      },
      {
        order: 5,
        phase: 'Imposta il materiale (LIT vs UNLIT)',
        role: 'Usa `FTextMaterial(id, PBE_MATERIAL_LIT)` perché il testo venga illuminato dalla torcia/faro, oppure `PBE_MATERIAL_UNLIT` perché brilli al buio (neon o HUD sempre leggibile).',
        apis: ['FTextMaterial'],
        why: 'È il collegamento decisivo tra il testo e il motore luci: `LIT` assorbe le luci circostanti, `UNLIT` le ignora e rimane al 100% di luminosità.',
      },
      {
        order: 6,
        phase: 'Alone neon HDR (opzionale) e avvio loop',
        role: 'Aggiungi `FDx12SetToneMapping` + `FDx12SetBloom` per dare un bagliore cinematografico ai testi luminosi, poi avvia il ciclo nativo `FDx12Loop`.',
        apis: ['FDx12SetToneMapping', 'FDx12SetBloom', 'FDx12Loop'],
        why: 'Senza `FDx12Loop(dx)` la finestra si chiude subito; senza `FDx12SetBloom` i colori brillanti non creano l’alone neon.',
        optional: true,
      },
    ],
    troubleshooting: [
      {
        symptom: 'Ho scritto FTextMaterial(1, PBE_MATERIAL_LIT) ma il testo non cambia di una virgola.',
        fix: 'Manca `FDx12SetLighting(dx, True, 1.0, 1.0, 1.0, 0.16)` oppure hai lasciato `ambient=1.0` (tutto è già illuminato al massimo).',
      },
      {
        symptom: 'Il testo è diventato scurissimo o quasi invisibile dopo aver acceso le luci.',
        fix: 'Hai abbassato `ambient` ma non hai messo una `FDx12PointLight` vicina (controlla che `x, y` e `radius` coprano il testo), oppure volevi un testo HUD/neon e dovevi usare `FTextMaterial(id, PBE_MATERIAL_UNLIT)`.',
      },
      {
        symptom: 'Ho attivato il Bloom ma il testo non ha alcun alone luminoso.',
        fix: 'Il Bloom scatta solo sui pixel più chiari della soglia (`threshold`, es. `0.75`) con `FDx12SetBloom(dx, 1, 0.75, 0.9, 1.4, 0.5)`. Usa colori chiari o `intensity > 1.5` sulla luce.',
      },
    ],
    codeTitle: 'Python · Catena completa: Testo illuminato da torcia + Testo Neon + HUD leggibile',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FDx12SetLighting, FDx12PointLight, FDx12SetToneMapping, FDx12SetBloom,
    FText, FTextSpace, FTextMaterial, FTextZ, FRect, FRectZ, FRectMaterial,
    PBE_WINDOWED, PBE_SPACE_WORLD, PBE_SPACE_HUD,
    PBE_MATERIAL_LIT, PBE_MATERIAL_UNLIT, PBE_TONEMAP_ACES,
)

# 1. Finestra + DirectX 12
win = FWindow(None, "Illuminare un Testo - Catena Completa", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.03, 0.04, 0.07, 1.0)

# 2. Accendi il sistema luci con ambient basso (0.14) così la luce risalta
FDx12SetLighting(dx, True, 1.0, 1.0, 1.0, 0.14)

# 3. Aggiungi una Point Light calda centrata vicino al titolo nel mondo
FDx12PointLight(dx, 1, 560.0, 290.0, radius=420.0, falloff=1.7, r=1.0, g=0.78, b=0.35, intensity=2.1)

# Sfondo muro dietro al testo (reagisce anche lui alla luce)
FRect(1, 0.0, 0.0, 1280.0, 720.0, 0.16, 0.20, 0.28, 1.0)
FRectZ(1, -10)
FRectMaterial(1, PBE_MATERIAL_LIT)

# 4 & 5A. Testo NEL MONDO che reagisce davvero alla Point Light (LIT + SPACE_WORLD)
FText(10, 260.0, 260.0, "TESTO ILLUMINATO DALLA TORCIA", "Segoe UI", 42.0, 0.95, 0.95, 0.98, 1.0)
FTextSpace(10, PBE_SPACE_WORLD)
FTextMaterial(10, PBE_MATERIAL_LIT)
FTextZ(10, 10)

# 4 & 5B. Testo NEON che ignora il buio e attiva il Bloom (UNLIT + SPACE_WORLD)
FText(11, 260.0, 360.0, "INSEGNA NEON SEMPRE ACCESA", "Segoe UI", 36.0, 0.25, 0.95, 1.0, 1.0)
FTextSpace(11, PBE_SPACE_WORLD)
FTextMaterial(11, PBE_MATERIAL_UNLIT)
FTextZ(11, 10)

# 4 & 5C. Testo HUD fisso sullo schermo, sempre leggibile (UNLIT + SPACE_HUD)
FText(12, 24.0, 20.0, "HUD FISSO · Sempre nitido anche al buio", "Segoe UI", 22.0, 0.95, 0.97, 1.0, 1.0)
FTextSpace(12, PBE_SPACE_HUD)
FTextMaterial(12, PBE_MATERIAL_UNLIT)
FTextZ(12, 920)

# 6. Post-processing HDR (Bloom + Tone Mapping ACES) e avvio del motore
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.05)
FDx12SetBloom(dx, 1, 0.72, 0.85, 1.3, 0.5)

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'shadows-scene',
    title: 'Proiettare ombre morbide da muri, sprite PNG e linee',
    shortTitle: 'Ombre morbide 2D',
    category: 'lighting-fx',
    dimension: '2.5D',
    difficulty: 'Avanzato',
    studentGoal:
      'Voglio che colonne, muri o alberi blocchino la luce di una torcia proiettando ombre realistiche sul pavimento.',
    whyStepsMatter:
      'Un `FRect` o un `FSprite` da solo NON proietta alcuna ombra anche se hai acceso le luci! Per avere ombre servono 4 pezzi collegati: (1) luci accese (`FDx12SetLighting`), (2) almeno una luce (`FDx12PointLight`/`FDx12SpotLight`), (3) sistema ombre abilitato (`FDx12SetShadows`), e (4) un **Shadow Blocker** agganciato a ogni ostacolo (`FDx12ShadowBlockerAttach`, `FDx12ShadowBlockerAlphaAttach` per PNG trasparenti o `FDx12ShadowBlockerLineAttach` per linee).',
    keywords: [
      'ombre',
      'ombra',
      'shadow',
      'blocker',
      'muri',
      'ostacoli',
      'torcia',
      'luce bloccata',
      'alpha',
      'pcf',
      'morbide',
    ],
    modulesInvolved: ['PBE_WINDOW', 'PBE_DX12', 'PBE_RECT', 'PBE_SPRITE', 'PBE_LINE'],
    steps: [
      {
        order: 1,
        phase: 'Accendi luci + una sorgente',
        role: 'Abilita l’illuminazione con `FDx12SetLighting` e posiziona almeno una `FDx12PointLight` o `FDx12SpotLight`.',
        apis: ['FDx12SetLighting', 'FDx12PointLight'],
        why: 'Senza luci attive non esistono raggi da bloccare, quindi le ombre non vengono calcolate.',
      },
      {
        order: 2,
        phase: 'Abilita il pass ombre',
        role: 'Attiva le ombre morbide in GPU e regola `softness` (es. `6.0–12.0`).',
        apis: ['FDx12SetShadows'],
        why: 'Per prestazioni le ombre sono spente di default: finché non chiami `FDx12SetShadows(dx, 1, ...)`, nessun blocker ha effetto.',
      },
      {
        order: 3,
        phase: 'Crea pavimento e ostacoli',
        role: 'Disegna un pavimento con Z basso (`FRectZ(1, -10)`) e crea i muri/colonne (`FRect`, `FSprite` o `FLine`).',
        apis: ['FRect', 'FRectZ', 'FSprite', 'FLine'],
        why: 'L’ombra si vede proiettata sugli oggetti dietro l’ostacolo (come il pavimento `LIT`). Su sfondo nero puro un’ombra nera non si distingue!',
      },
      {
        order: 4,
        phase: 'Aggancia i Blocker agli ostacoli',
        role: 'Dichiara quale oggetto blocca la luce: `FDx12ShadowBlockerAttach` per Rect/Sprite pieni, `FDx12ShadowBlockerAlphaAttach` per sagome PNG trasparenti, `FDx12ShadowBlockerLineAttach` per linee.',
        apis: ['FDx12ShadowBlockerAttach', 'FDx12ShadowBlockerAlphaAttach', 'FDx12ShadowBlockerLineAttach'],
        why: 'Senza agganciare il blocker con l’ID giusto e la costante `PBE_WORLD_*`, la luce attraversa l’oggetto come fosse vetro.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Ho chiamato FDx12SetShadows(dx, 1, 8.0) ma non vedo nessuna ombra.',
        fix: 'Devi agganciare almeno un blocker a un oggetto con `FDx12ShadowBlockerAttach(dx, blocker_id, PBE_WORLD_RECT, rect_id)` e avere un pavimento visibile (`LIT`) su cui l’ombra possa cadere.',
      },
      {
        symptom: 'Lo sprite PNG proietta un’ombra quadrata invece della sagoma dell’albero.',
        fix: 'Usa `FDx12ShadowBlockerAlphaAttach(dx, blocker_id, sprite_id, threshold=128)` invece del blocker rettangolare.',
      },
    ],
    codeTitle: 'Python · Torcia + Pavimento + Colonne con Ombre Morbide PCF',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FDx12SetLighting, FDx12PointLight, FDx12SetShadows, FDx12ShadowBlockerAttach,
    FRect, FRectZ, FRectMaterial,
    PBE_WINDOWED, PBE_WORLD_RECT, PBE_MATERIAL_LIT,
)

win = FWindow(None, "Catena Ombre Morbide", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.04, 0.05, 0.08, 1.0)

# 1. Luci accese + Point Light al centro
FDx12SetLighting(dx, True, 1.0, 1.0, 1.0, 0.14)
FDx12PointLight(dx, 1, 640.0, 360.0, radius=620.0, falloff=1.5, r=1.0, g=0.88, b=0.68, intensity=1.9)

# 2. Abilita ombre morbide
FDx12SetShadows(dx, 1, softness=10.0)

# 3. Pavimento LIT su cui cadono le ombre (Z negativo = dietro tutto)
FRect(1, 0.0, 0.0, 1280.0, 720.0, 0.24, 0.27, 0.34, 1.0)
FRectZ(1, -10)
FRectMaterial(1, PBE_MATERIAL_LIT)

# 4. Due colonne + aggancio dei rispettivi Shadow Blocker
FRect(10, 420.0, 260.0, 64.0, 64.0, 0.45, 0.52, 0.65, 1.0)
FRect(11, 790.0, 390.0, 72.0, 72.0, 0.45, 0.52, 0.65, 1.0)
FDx12ShadowBlockerAttach(dx, 1, PBE_WORLD_RECT, 10)
FDx12ShadowBlockerAttach(dx, 2, PBE_WORLD_RECT, 11)

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'extrude-25d',
    title: 'Costruire una scena 2.5D con volume, Normal Map e Y-Sort',
    shortTitle: 'Scena 2.5D (Estrusione + Y-Sort)',
    category: 'world-25d',
    dimension: '2.5D',
    difficulty: 'Avanzato',
    studentGoal:
      'Voglio dare spessore 3D a muri, casse, sprite o testi e fare in modo che il giocatore passi correttamente davanti e dietro agli oggetti.',
    whyStepsMatter:
      'L’effetto 2.5D nasce dall’unione di 3 meccanismi: (1) `FDx12SetYSort(dx, True)` per ordinare automaticamente chi è davanti e chi è dietro in base alla base `Y`, (2) `FRectZ` negativo sui pavimenti così non coprono mai gli oggetti, e (3) `*Extrude` (`FRectExtrude`, `FSpriteExtrude`, `FTextExtrude`) abbinato opzionalmente a `FSpriteNormalMapLoad` + `FSpriteNormalMap` e a una luce `FDx12PointLight` per far risaltare i rilievi.',
    keywords: [
      '2.5d',
      'estrusione',
      'extrude',
      'volume',
      'spessore',
      'ysort',
      'y-sort',
      'profondita',
      'normal map',
      'rilievo',
      'muri 3d',
      'davanti dietro',
    ],
    modulesInvolved: ['PBE_DX12', 'PBE_RECT', 'PBE_SPRITE', 'PBE_TEXT'],
    steps: [
      {
        order: 1,
        phase: 'Attiva Y-Sort per la profondità automatica',
        role: 'Abilita `FDx12SetYSort(dx, True)` così gli oggetti più in basso sullo schermo vengono disegnati davanti a quelli più in alto.',
        apis: ['FDx12SetYSort'],
        why: 'Senza Y-Sort il giocatore rischia di camminare "sopra" il tetto di un muro o sparire dietro il pavimento.',
      },
      {
        order: 2,
        phase: 'Separa i pavimenti con Z negativo',
        role: 'Assegna `FRectZ(pavimento_id, -10)` al pavimento e lascia gli oggetti di gioco sullo stesso piano Z (es. `0`).',
        apis: ['FRect', 'FRectZ'],
        why: 'Lo Y-Sort ordina gli oggetti che condividono lo stesso Z: se il pavimento ha Z=0 come il giocatore, coprirà il giocatore quando scende!',
      },
      {
        order: 3,
        phase: 'Aggiungi volume 2.5D con Extrude',
        role: 'Chiama `FRectExtrude`, `FSpriteExtrude` o `FTextExtrude` passando altezza (`height`) e inclinazione (`lean_x`).',
        apis: ['FRectExtrude', 'FSpriteExtrude', 'FTextExtrude'],
        why: 'Crea automaticamente le facce laterali/frontali ombreggiate direttamente in shader DirectX 12.',
      },
      {
        order: 4,
        phase: 'Normal Map e luci per rilievi reali (opzionale)',
        role: 'Per sprite con rilievi (mattoni, rocce), carica la texture normale con `FSpriteNormalMapLoad`, applicala con `FSpriteNormalMap` e accendi `FDx12SetLighting` + `FDx12PointLight`.',
        apis: ['FSpriteNormalMapLoad', 'FSpriteNormalMap', 'FDx12SetLighting', 'FDx12PointLight'],
        why: 'Una Normal Map senza `FDx12SetLighting` + almeno una luce attiva non produce alcun effetto visivo!',
        optional: true,
      },
    ],
    troubleshooting: [
      {
        symptom: 'Il pavimento copre il mio personaggio quando cammino verso il basso!',
        fix: 'Imposta un valore Z più basso sul pavimento con `FRectZ(pavimento_id, -10)` mentre giocatore e muri restano a `Z = 0`.',
      },
      {
        symptom: 'Ho caricato una Normal Map ma lo sprite sembra piatto.',
        fix: 'Le Normal Map reagiscono solo alle luci dinamiche: accendi `FDx12SetLighting(dx, True, ...)` e posiziona una `FDx12PointLight` vicina allo sprite.',
      },
    ],
    codeTitle: 'Python · Scena 2.5D con Y-Sort, pilastri estrusi, testo 3D e luce dinamica',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FDx12SetYSort, FDx12SetLighting, FDx12PointLight,
    FRect, FRectZ, FRectExtrude, FText, FTextExtrude, FTextMaterial,
    PBE_WINDOWED, PBE_MATERIAL_LIT,
)

win = FWindow(None, "Scena 2.5D Completa", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.05, 0.07, 0.11, 1.0)

# 1. Y-Sort + luci per enfatizzare i volumi 2.5D
FDx12SetYSort(dx, True)
FDx12SetLighting(dx, True, 1.0, 1.0, 1.0, 0.35)
FDx12PointLight(dx, 1, 640.0, 320.0, radius=680.0, falloff=1.4, r=1.0, g=0.92, b=0.80, intensity=1.5)

# 2. Pavimento su Z = -10 (sempre dietro agli oggetti Y-sorted)
FRect(1, 0.0, 0.0, 1280.0, 720.0, 0.14, 0.17, 0.24, 1.0)
FRectZ(1, -10)

# 3. Due blocchi estrusi in 2.5D + titolo estruso
FRect(10, 320.0, 340.0, 120.0, 80.0, 0.25, 0.56, 0.88, 1.0)
FRectExtrude(10, height=44.0, lean_x=10.0, shade_front=0.62, shade_side=0.42, bevel=0.35)

FRect(11, 780.0, 410.0, 140.0, 90.0, 0.85, 0.42, 0.32, 1.0)
FRectExtrude(11, height=58.0, lean_x=-10.0, shade_front=0.60, shade_side=0.40, bevel=0.35)

FText(20, 340.0, 140.0, "MONDO 2.5D", "Segoe UI", 64.0, 0.96, 0.98, 1.0, 1.0)
FTextMaterial(20, PBE_MATERIAL_LIT)
FTextExtrude(20, height=16.0, lean_x=6.0)

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'water-reflections',
    title: 'Creare riflessi sull’acqua, pavimenti lucidi e specchi inclinati',
    shortTitle: 'Riflessi su Acqua & Specchi',
    category: 'world-25d',
    dimension: '2.5D',
    difficulty: 'Avanzato',
    studentGoal:
      'Voglio creare uno specchio d’acqua o un pavimento bagnato che riflette in tempo reale personaggi, testi ed edifici sopra la riva.',
    whyStepsMatter:
      'Un riflesso planare (`FDx12PlanarReflectionRect` per acqua/pavimenti orizzontali o `FDx12PlanarReflectionPanel` per vetrine/specchi diagonali) specchia ciò che si trova sopra la sua linea d’orizzonte (`y`) nella scena: quindi devi posizionare prima gli oggetti *sopra* la riva (e lo specchio d’acqua subito sotto), con un `fade_distance` e `opacity` bilanciati.',
    keywords: [
      'acqua',
      'riflesso',
      'riflessi',
      'specchio',
      'vetro',
      'pavimento lucido',
      'planar',
      'reflection',
      'lago',
      'pozzanghera',
    ],
    modulesInvolved: ['PBE_DX12', 'PBE_RECT', 'PBE_TEXT', 'PBE_SPRITE'],
    steps: [
      {
        order: 1,
        phase: 'Costruisci gli elementi sopra la riva',
        role: 'Disegna edifici, sprite o testi luminosi nella zona superiore allo specchio d’acqua (con `y` minore del bordo superiore dell’acqua).',
        apis: ['FRect', 'FText', 'FSprite'],
        why: 'La superficie riflettente specchia verso il basso ciò che sta immediatamente sopra il suo bordo superiore `y`.',
      },
      {
        order: 2,
        phase: 'Aggiungi la zona riflettente',
        role: 'Usa `FDx12PlanarReflectionRect` per laghi/pavimenti orizzontali, oppure `FDx12PlanarReflectionPanel` / `FDx12PlanarReflectionPanelAttach` per specchi obliqui o mobili.',
        apis: ['FDx12PlanarReflectionRect', 'FDx12PlanarReflectionPanel', 'FDx12PlanarReflectionPanelAttach'],
        why: 'Definisce l’area GPU in cui il motore renderizza il riflesso sfumato (`fade_distance`), sfocato (`blur`) e tinto (`tint`).',
      },
      {
        order: 3,
        phase: 'Enfatizza con Bloom (opzionale)',
        role: 'Aggiungi `FDx12SetBloom` per fare brillare i riflessi delle insegne e dei lampioni sull’acqua notturna.',
        apis: ['FDx12SetBloom', 'FDx12SetToneMapping'],
        why: 'Rende i riflessi su acqua e pavimenti bagnati molto più realistici e d’atmosfera.',
        optional: true,
      },
    ],
    troubleshooting: [
      {
        symptom: 'Lo specchio d’acqua è vuoto e non riflette niente.',
        fix: 'Controlla la coordinata `y` della riva: gli oggetti da riflettere devono stare appena *sopra* il bordo superiore dell’acqua (es. `y < 440` se l’acqua inizia a `y = 440`) ed essere entro `fade_distance`.',
      },
    ],
    codeTitle: 'Python · Città notturna riflessa in tempo reale su lago con Bloom',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectZ, FText, FTextZ, FDx12PlanarReflectionRect, FDx12SetBloom, FDx12SetToneMapping,
    PBE_WINDOWED, PBE_TONEMAP_ACES,
)

win = FWindow(None, "Riflessi su Acqua", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.03, 0.05, 0.10, 1.0)

# 1. Oggetti sopra la riva (y < 440) con Z esplicito
FRect(1, 220.0, 260.0, 110.0, 180.0, 0.18, 0.35, 0.65, 1.0); FRectZ(1, 0)
FRect(2, 420.0, 200.0, 130.0, 240.0, 0.22, 0.25, 0.45, 1.0); FRectZ(2, 0)
FRect(3, 640.0, 290.0, 140.0, 150.0, 0.85, 0.38, 0.55, 1.0); FRectZ(3, 0)
FText(10, 350.0, 120.0, "PORTO NEON", "Segoe UI", 54.0, 0.35, 0.95, 1.0, 1.0); FTextZ(10, 10)

# 2. Specchio d'acqua da y = 440 fino in fondo
FDx12PlanarReflectionRect(
    dx, 1,
    x=0.0, y=440.0, width=1280.0, height=280.0,
    opacity=0.55, fade_distance=260.0, blur=2.2, tint=(0.72, 0.86, 1.0),
)

# 3. Post-processing HDR
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.0)
FDx12SetBloom(dx, 1, 0.78, 0.65, 1.1, 0.5)

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'camera-hud-mouse',
    title: 'Camera che segue il giocatore + HUD fisso + clic del mouse precisi',
    shortTitle: 'Camera + HUD fisso + Mouse',
    category: 'movement-physics',
    dimension: '2D',
    difficulty: 'Avanzato',
    studentGoal:
      'Voglio una mappa più grande della finestra con camera che insegue l’eroe, punteggio sempre fermo in alto e clic del mouse che colpiscono il punto esatto nel mondo.',
    whyStepsMatter:
      'Quando muovi la camera (`FDx12CameraFollow`), tutto ciò che è nello spazio predefinito (`PBE_SPACE_WORLD`) scorre via. Per non far scappare il punteggio devi fissarlo in `PBE_SPACE_HUD` (`FTextSpace`/`FRectSpace`), e per sapere dove hai cliccato nel mondo devi convertire `(mx, my)` dello schermo con `FDx12ScreenToWorld`.',
    keywords: [
      'camera',
      'segue',
      'follow',
      'hud',
      'fisso',
      'punteggio',
      'mouse',
      'clic',
      'click',
      'screentoworld',
      'parallasse',
      'mappa grande',
      'scrolling',
    ],
    modulesInvolved: ['PBE_DX12', 'PBE_RECT', 'PBE_TEXT', 'PBE_EVENT'],
    steps: [
      {
        order: 1,
        phase: 'Separa Mondo e HUD',
        role: 'Lascia eroe e mappa in `PBE_SPACE_WORLD` (default) e sposta barra vita/punteggio in `PBE_SPACE_HUD` con `FTextSpace` e `FRectSpace`.',
        apis: ['FRectSpace', 'FTextSpace'],
        why: 'Senza `PBE_SPACE_HUD`, appena la camera si sposta il testo del punteggio scompare fuori dallo schermo.',
      },
      {
        order: 2,
        phase: 'Aggancia la camera e imposta i bordi della mappa',
        role: 'Usa `FDx12CameraFollow` sul personaggio e `FDx12CameraBounds` per non mostrare mai il vuoto oltre i confini del livello.',
        apis: ['FDx12CameraFollow', 'FDx12CameraBounds'],
        why: 'La camera si aggiorna in C a ogni frame con `smooth` morbido, senza scrivere un loop Python.',
      },
      {
        order: 3,
        phase: 'Parallasse sugli sfondi (opzionale)',
        role: 'Assegna Z negativi agli strati di sfondo (es. montagne a `Z=-20`) e usa `FDx12CameraParallax(dx, -30, -10, 0.35)`.',
        apis: ['FRectZ', 'FDx12CameraParallax'],
        why: 'Fa scorrere gli sfondi lontani più lentamente del primo piano dando profondità immediata.',
        optional: true,
      },
      {
        order: 4,
        phase: 'Converti i clic del mouse in coordinate del mondo',
        role: 'Dentro `FNewMouseEvent`, trasforma `(mx, my)` in `(wx, wy)` con `FDx12ScreenToWorld(dx, mx, my)`.',
        apis: ['FNewMouseEvent', 'FDx12ScreenToWorld'],
        why: 'Il mouse restituisce pixel della finestra: senza `FDx12ScreenToWorld`, appena la camera scorre o fa zoom i clic finiscono nel posto sbagliato.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Il punteggio o la barra vita spariscono quando il giocatore cammina.',
        fix: 'Chiama `FTextSpace(hud_id, PBE_SPACE_HUD)` e `FRectSpace(barra_id, PBE_SPACE_HUD)` così ignorano posizione e zoom della camera.',
      },
      {
        symptom: 'I proiettili sparati verso il mouse vanno nel punto sbagliato dopo che mi sono spostato.',
        fix: 'Converti sempre le coordinate del clic con `wx, wy = FDx12ScreenToWorld(dx, mx, my)` prima di usarle nel mondo.',
      },
    ],
    codeTitle: 'Python · Camera Follow + Bounds + HUD fisso + Clic preciso con ScreenToWorld',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FDx12CameraFollow, FDx12CameraBounds, FDx12ScreenToWorld,
    FRect, FRectZ, FRectSpace, FRectMove, FText, FTextZ, FTextSpace, FTextContent,
    FNewKeyEvent, FNewMouseEvent, FRectMoving, FRectStop,
    PBE_WINDOWED, PBE_WORLD_RECT, PBE_SPACE_HUD,
    RECT_MOVE_X, RECT_MOVE_Y, EVENT_PRESS, EVENT_RELEASE,
    MOUSE_PRESS, MOUSE_LEFT, KEY_A, KEY_D, KEY_W, KEY_S,
)

win = FWindow(None, "Camera + HUD + Mouse", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.06, 0.09, 0.14, 1.0)

# Mappa larga 2400x1400 (Z=-10 per il pavimento)
FRect(1, 0.0, 0.0, 2400.0, 1400.0, 0.10, 0.14, 0.21, 1.0)
FRectZ(1, -10)

# Eroe (ID 10) e bersaglio che si sposta dove clicchi (ID 11)
FRect(10, 600.0, 340.0, 48.0, 48.0, 0.22, 0.78, 1.0, 1.0); FRectZ(10, 10)
FRect(11, 760.0, 340.0, 28.0, 28.0, 1.0, 0.78, 0.22, 1.0); FRectZ(11, 12)

# 1. HUD fisso sullo schermo (non segue la camera!)
FRect(100, 16.0, 16.0, 440.0, 44.0, 0.05, 0.08, 0.14, 0.85)
FRectSpace(100, PBE_SPACE_HUD)
FRectZ(100, 900)
FText(101, 28.0, 24.0, "WASD muove · Clic sinistro sposta il bersaglio", "Segoe UI", 18.0, 0.95, 0.98, 1.0, 1.0)
FTextSpace(101, PBE_SPACE_HUD)
FTextZ(101, 920)

# 2. Camera che segue l'eroe rimanendo dentro la mappa 2400x1400
FDx12CameraFollow(dx, PBE_WORLD_RECT, 10, smooth=8.0)
FDx12CameraBounds(dx, True, 0.0, 0.0, 2400.0, 1400.0)

# 3. Movimento WASD
FNewKeyEvent(EVENT_PRESS, KEY_D, win, lambda: FRectMoving(10, RECT_MOVE_X, 340.0))
FNewKeyEvent(EVENT_RELEASE, KEY_D, win, lambda: FRectStop(10, RECT_MOVE_X))
FNewKeyEvent(EVENT_PRESS, KEY_A, win, lambda: FRectMoving(10, RECT_MOVE_X, -340.0))
FNewKeyEvent(EVENT_RELEASE, KEY_A, win, lambda: FRectStop(10, RECT_MOVE_X))
FNewKeyEvent(EVENT_PRESS, KEY_S, win, lambda: FRectMoving(10, RECT_MOVE_Y, 340.0))
FNewKeyEvent(EVENT_RELEASE, KEY_S, win, lambda: FRectStop(10, RECT_MOVE_Y))
FNewKeyEvent(EVENT_PRESS, KEY_W, win, lambda: FRectMoving(10, RECT_MOVE_Y, -340.0))
FNewKeyEvent(EVENT_RELEASE, KEY_W, win, lambda: FRectStop(10, RECT_MOVE_Y))

# 4. Clic del mouse convertito con FDx12ScreenToWorld (usa MOUSE_PRESS, mai EVENT_PRESS!)
def on_click(mx, my):
    wx, wy = FDx12ScreenToWorld(dx, mx, my)
    FRectMove(11, wx - 14.0, wy - 14.0)
    FTextContent(101, f"Bersaglio nel mondo: ({int(wx)}, {int(wy)})")

FNewMouseEvent(MOUSE_PRESS, win, MOUSE_LEFT, on_click)

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'wasd-collisions',
    title: 'Muovere il giocatore con WASD e gestire collisioni (senza bug)',
    shortTitle: 'Movimento WASD & Collisioni',
    category: 'movement-physics',
    dimension: '2D',
    difficulty: 'Intermedio',
    studentGoal:
      'Voglio muovere un personaggio con WASD senza che resti incastrato, fermarlo sui bordi della finestra e rilevare scontri con muri o monete.',
    whyStepsMatter:
      'In PyBitEngine il movimento e le collisioni girano in C senza `while True`: servono (1) `FNewKeyEvent` su `EVENT_PRESS` e `EVENT_RELEASE` + `FNewWindowEvent(WINDOW_INACTIVE)` per evitare il bug del tasto "incastrato" su Alt+Tab, (2) `FRectMoving(id, mask, speed)` (attenzione all’ordine: `mask` è il 2° argomento, `speed` il 3°!), (3) `FRectWindowCollider` per i bordi, e (4) `FRectColliderStatic` / `FRectCollider` ricordando che **un oggetto ha 1 solo slot collider sorgente attivo** e che se lasci `color=None` il secondo rettangolo viene nascosto automaticamente come hitbox invisibile!',
    keywords: [
      'wasd',
      'movimento',
      'tastiera',
      'collisione',
      'collisioni',
      'collider',
      'muro',
      'muri',
      'hitbox',
      'alt tab',
      'incastrato',
      'scompare',
      'rettangolo invisibile',
    ],
    modulesInvolved: ['PBE_EVENT', 'PBE_RECT', 'PBE_WORLD'],
    steps: [
      {
        order: 1,
        phase: 'Gestisci pressione, rilascio e Alt+Tab',
        role: 'Registra `FNewKeyEvent` sia per `EVENT_PRESS` sia per `EVENT_RELEASE` (con un `set` di tasti premuti), più `FNewWindowEvent(WINDOW_INACTIVE)` per fermare tutto se cambi finestra.',
        apis: ['FNewKeyEvent', 'FNewWindowEvent'],
        why: 'Senza `WINDOW_INACTIVE`, se premi D e fai Alt+Tab il rilascio del tasto si perde e il personaggio continua a correre da solo.',
      },
      {
        order: 2,
        phase: 'Avvia e ferma il moto nativo in C',
        role: 'Chiama `FRectMoving(id, RECT_MOVE_X, vx)` e `FRectStop(id, RECT_MOVE_X | RECT_MOVE_Y)`. Ricorda: `mask` prima, `speed` dopo.',
        apis: ['FRectMoving', 'FRectStop'],
        why: 'Il motore C integra posizione e collisioni Swept-AABB a ogni frame senza dover scrivere un ciclo `while True`.',
      },
      {
        order: 3,
        phase: 'Blocca sui bordi della finestra',
        role: 'Usa `FRectWindowCollider(id, win, callback)` per impedire al giocatore di uscire dalla finestra.',
        apis: ['FRectWindowCollider'],
        why: 'Evita controlli manuali ad ogni frame sui 4 lati della finestra.',
      },
      {
        order: 4,
        phase: 'Collisioni tra oggetti (regola dello slot & colore)',
        role: 'Usa `FRectColliderStatic` per muri fermi e `FRectCollider` per oggetti mobili. Passa `color=(r, g, b, a)` se vuoi mantenere visibile il secondo rettangolo! Per controllare 10+ oggetti diversi usa `FWorldIntersects`.',
        apis: ['FRectColliderStatic', 'FRectCollider', 'FRectColliderStop', 'FWorldIntersects'],
        why: 'Per design C, lasciare `color=None` nasconde il 2° rettangolo (hitbox invisibile), e ogni `id` sorgente ha 1 solo slot attivo: per più muri metti il muro come sorgente verso il giocatore o usa `FRectColliderStaticBatch`.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Appena chiamo FRectColliderStatic(player, muro, cb), il muro sparisce dallo schermo!',
        fix: 'È intenzionale quando ometti `color`: PyBitEngine trasforma `collider_id` in una hitbox invisibile. Passa `color=(0.5, 0.55, 0.65, 1.0)` come 4° argomento per lasciarlo visibile!',
      },
      {
        symptom: 'Ho aggiunto 3 muri con FRectColliderStatic(player, muro1/2/3, cb) ma funziona solo l’ultimo.',
        fix: 'Ogni `id` sorgente ha 1 slot collider attivo: chiama `FRectColliderStatic(muro_id, player_id, cb, color=...)` (o `FRectColliderStaticBatch`) così ogni muro ha il proprio slot!',
      },
      {
        symptom: 'FRectMoving non muove il rettangolo oppure si muove a velocità strana.',
        fix: 'Controlla l’ordine degli argomenti: è `FRectMoving(id, mask, speed)` — per esempio `FRectMoving(1, RECT_MOVE_X, 300.0)`, MAI `(1, 300.0, RECT_MOVE_X)`.',
      },
    ],
    codeTitle: 'Python · Movimento WASD anti-blocco + Bordi finestra + Muro visibile',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectZ, FRectMoving, FRectStop, FRectWindowCollider, FRectColliderStatic,
    FNewKeyEvent, FNewWindowEvent, FText, FTextZ, FTextContent,
    PBE_WINDOWED, RECT_MOVE_X, RECT_MOVE_Y,
    RECT_EDGE_LEFT, RECT_EDGE_RIGHT, RECT_EDGE_TOP, RECT_EDGE_BOTTOM,
    EVENT_PRESS, EVENT_RELEASE, WINDOW_INACTIVE,
    KEY_W, KEY_A, KEY_S, KEY_D,
)

win = FWindow(None, "WASD + Collisioni Corrette", 80, 60, 1000, 620, PBE_WINDOWED)
dx = FDx12Init(win, 0.06, 0.08, 0.13, 1.0)

FRect(1, 160.0, 280.0, 48.0, 48.0, 0.20, 0.78, 1.0, 1.0); FRectZ(1, 10)    # Giocatore
FRect(2, 520.0, 210.0, 60.0, 220.0, 0.78, 0.35, 0.35, 1.0); FRectZ(2, 5)   # Muro solido
FText(3, 20.0, 18.0, "Usa WASD · Tocca il muro rosso", "Segoe UI", 20.0, 0.95, 0.97, 1.0, 1.0); FTextZ(3, 920)

pressed = set()
SPEED = 320.0

def sync_move():
    vx = (1 if KEY_D in pressed else 0) - (1 if KEY_A in pressed else 0)
    vy = (1 if KEY_S in pressed else 0) - (1 if KEY_W in pressed else 0)
    if vx != 0:
        FRectMoving(1, RECT_MOVE_X, vx * SPEED)
    else:
        FRectStop(1, RECT_MOVE_X)
    if vy != 0:
        FRectMoving(1, RECT_MOVE_Y, vy * SPEED)
    else:
        FRectStop(1, RECT_MOVE_Y)

for k in (KEY_W, KEY_A, KEY_S, KEY_D):
    FNewKeyEvent(EVENT_PRESS, k, win, lambda key=k: (pressed.add(key), sync_move()))
    FNewKeyEvent(EVENT_RELEASE, k, win, lambda key=k: (pressed.discard(key), sync_move()))

# Evita tasti incastrati su Alt+Tab
FNewWindowEvent(WINDOW_INACTIVE, win, lambda: (pressed.clear(), FRectStop(1, RECT_MOVE_X | RECT_MOVE_Y)))

# Regola dello slot: ID 1 usa lo slot per i bordi finestra, ID 2 (il muro) usa il proprio slot verso il giocatore!
def on_edge(edges):
    if edges & (RECT_EDGE_LEFT | RECT_EDGE_RIGHT):
        FRectStop(1, RECT_MOVE_X)
    if edges & (RECT_EDGE_TOP | RECT_EDGE_BOTTOM):
        FRectStop(1, RECT_MOVE_Y)

FRectWindowCollider(1, win, on_edge)
FRectColliderStatic(2, 1, lambda: FTextContent(3, "Collisione con il muro rilevata!"), color=(0.20, 0.78, 1.0, 1.0))

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'vector-laser-bloom',
    title: 'Disegnare laser e curve vettoriali luminose con gradiente e tratteggio',
    shortTitle: 'Laser, Curve & Gradiente',
    category: 'lighting-fx',
    dimension: '2D',
    difficulty: 'Avanzato',
    studentGoal:
      'Voglio disegnare un raggio laser, una curva di Bézier o una traiettoria tratteggiata con sfumatura colorata che brilla al buio.',
    whyStepsMatter:
      'La geometria della linea si crea con `FLinePath` o `FLinePolyline`, ma l’aspetto finale dipende da funzioni separate nello stesso modulo (`FLineStyle`, `FLineDash`, `FLineGradient`, `FLineMaterial`) combinate con `FDx12SetBloom` in `PBE_DX12`. Inoltre `FLineGradient` richiede una lista di **coppie `(offset, (r, g, b, a))`**.',
    keywords: [
      'laser',
      'linea',
      'linee',
      'curva',
      'bezier',
      'gradiente',
      'tratteggio',
      'dash',
      'vettoriale',
      'traiettoria',
      'fline',
      'neon',
    ],
    modulesInvolved: ['PBE_LINE', 'PBE_DX12'],
    steps: [
      {
        order: 1,
        phase: 'Crea il tracciato curvo o spezzato',
        role: 'Usa `FLinePath` per curve di Bézier (`"M"`, `"C"`, `"Q"`, `"L"`) oppure `FLinePolyline` per segmenti rettilinei.',
        apis: ['FLinePath', 'FLinePolyline'],
        why: 'Definisce i punti e lo spessore `width` della linea prima di applicare stile e gradienti.',
      },
      {
        order: 2,
        phase: 'Stile estremità, tratteggio e gradiente',
        role: 'Rifinisci punte e giunzioni con `FLineStyle`, aggiungi tratteggio con `FLineDash` e sfumatura multicolore con `FLineGradient(id, [(offset, (r,g,b,a)), ...])`.',
        apis: ['FLineStyle', 'FLineDash', 'FLineGradient'],
        why: 'Permette di creare traiettorie di mira, cavi energetici e raggi laser senza disegnare sprite.',
      },
      {
        order: 3,
        phase: 'Materiale UNLIT + Bloom HDR',
        role: 'Imposta `FLineMaterial(id, PBE_MATERIAL_UNLIT)` e attiva `FDx12SetBloom` + `FDx12SetToneMapping`.',
        apis: ['FLineMaterial', 'FDx12SetBloom', 'FDx12SetToneMapping'],
        why: 'Fa sì che il laser non si scurisca nelle scene buie e irradi un alone luminoso morbido.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'FLineGradient mi dà errore sui parametri.',
        fix: 'Ogni stop deve essere una 2-tupla `(offset, (r, g, b, a))` con `offset` tra `0.0` e `1.0`, es. `[(0.0, (0.1, 0.8, 1.0, 1.0)), (1.0, (1.0, 0.2, 0.8, 1.0))]`.',
      },
    ],
    codeTitle: 'Python · Curva di Bézier con gradiente, tratteggio e bagliore Bloom',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FLinePath, FLineStyle, FLineDash, FLineGradient, FLineMaterial,
    FDx12SetBloom, FDx12SetToneMapping,
    PBE_WINDOWED, PBE_LINE_CAP_ROUND, PBE_LINE_JOIN_ROUND,
    PBE_MATERIAL_UNLIT, PBE_TONEMAP_ACES,
)

win = FWindow(None, "Laser e Curve Vettoriali", 80, 60, 1100, 640, PBE_WINDOWED)
dx = FDx12Init(win, 0.03, 0.04, 0.08, 1.0)

# 1. Curva di Bezier cubica
FLinePath(
    1,
    [("M", 120.0, 480.0), ("C", 340.0, 100.0, 740.0, 560.0, 980.0, 180.0)],
    width=10.0,
    color=(0.2, 0.9, 1.0, 1.0),
)

# 2. Stile punte arrotondate, tratteggio e gradiente a 2-tuple
FLineStyle(1, cap=PBE_LINE_CAP_ROUND, join=PBE_LINE_JOIN_ROUND)
FLineDash(1, [26.0, 12.0], offset=0.0)
FLineGradient(
    1,
    [
        (0.0, (0.15, 0.85, 1.0, 1.0)),
        (0.5, (0.75, 0.35, 1.0, 1.0)),
        (1.0, (1.0, 0.30, 0.65, 1.0)),
    ],
)

# 3. Materiale Unlit + Bloom HDR
FLineMaterial(1, PBE_MATERIAL_UNLIT)
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.0)
FDx12SetBloom(dx, 1, 0.70, 0.90, 1.4, 0.5)

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'sprites-gifs-audio',
    title: 'Caricare Sprite / GIF animate e riprodurre musica + suoni sovrapposti',
    shortTitle: 'Sprite, GIF & Audio XAudio2',
    category: 'ui-media',
    dimension: '2D',
    difficulty: 'Intermedio',
    studentGoal:
      'Voglio mostrare immagini PNG o animazioni GIF e riprodurre musica di sottofondo insieme a effetti sonori rapidi (spari, monete, salti).',
    whyStepsMatter:
      'L’audio (`PBE_AUDIO`) richiede SEMPRE `FAudioInit()` prima di caricare WAV/MP3 e `FAudioShutdown()` alla chiusura; inoltre per suoni rapidi che si sovrappongono devi usare `FAudioPlayOneShot`, non `FAudioStart` (che riavvia la stessa traccia). Per le GIF (`PBE_MEDIA`) devi prima decodificare l’asset con `FMediaGifLoad` e poi istanziarlo sullo schermo con `FMediaGifSprite`.',
    keywords: [
      'sprite',
      'png',
      'immagine',
      'immagini',
      'gif',
      'animazione',
      'audio',
      'musica',
      'suono',
      'suoni',
      'wav',
      'mp3',
      'oneshot',
      'non si sente',
    ],
    modulesInvolved: ['PBE_SPRITE', 'PBE_MEDIA', 'PBE_AUDIO', 'PBE_EVENT'],
    steps: [
      {
        order: 1,
        phase: 'Inizializza XAudio2',
        role: 'Chiama `FAudioInit()` una volta all’avvio prima di caricare qualsiasi file audio.',
        apis: ['FAudioInit'],
        why: 'Senza `FAudioInit()`, `FAudioLoadWav` e `FAudioLoadMp3` falliscono silenziosamente.',
      },
      {
        order: 2,
        phase: 'Carica gli asset prima del loop',
        role: 'Carica texture PNG (`FSprite` / `FSpriteLoad`), GIF (`FMediaGifLoad` → `FMediaGifSprite`) e tracce audio (`FAudioLoadWav` / `FAudioLoadMp3`).',
        apis: ['FSpriteLoad', 'FSprite', 'FMediaGifLoad', 'FMediaGifSprite', 'FAudioLoadWav', 'FAudioLoadMp3'],
        why: 'Caricare file da disco fuori dal gioco evita scatti e ti fornisce gli ID riutilizzabili ovunque.',
      },
      {
        order: 3,
        phase: 'Musica in loop + Effetti One-Shot sovrapposti',
        role: 'Usa `FAudioStart(bgm_id, loop=True)` per la musica continua, `FAudioSetVolume` per bilanciarla e `FAudioPlayOneShot(sfx_id)` per spari/salti/monete che possono sovrapporsi.',
        apis: ['FAudioStart', 'FAudioSetVolume', 'FAudioPlayOneShot'],
        why: '`FAudioPlayOneShot` apre una voce XAudio2 indipendente così due spari ravvicinati non si tagliano a vicenda.',
      },
      {
        order: 4,
        phase: 'Controllo GIF e pulizia finale',
        role: 'Controlla la GIF con `FMediaGifPause` / `FMediaGifResume` / `FMediaGifSetSpeed`, e chiama `FAudioShutdown()` dopo `FDx12Loop`.',
        apis: ['FMediaGifPause', 'FMediaGifResume', 'FMediaGifSetSpeed', 'FAudioShutdown'],
        why: 'Rilascia pulitamente il dispositivo audio di Windows quando chiudi il gioco.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Non sento alcun suono anche se il file WAV/MP3 esiste.',
        fix: 'Verifica di aver chiamato `FAudioInit()` PRIMA di `FAudioLoadWav`/`FAudioLoadMp3` e controlla che il percorso del file sia corretto rispetto alla cartella da cui lanci Python.',
      },
      {
        symptom: 'Quando sparo velocemente, il suono precedente si interrompe di colpo.',
        fix: 'Sostituisci `FAudioStart(sfx_id)` con `FAudioPlayOneShot(sfx_id, volume=0.9)` per avere polifonia reale.',
      },
    ],
    codeTitle: 'Python · Pipeline completa Sprite + GIF animata + Musica MP3 + SFX One-Shot',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FSprite, FMediaGifLoad, FMediaGifSprite, FMediaGifSetSpeed,
    FAudioInit, FAudioLoadMp3, FAudioLoadWav, FAudioSetVolume,
    FAudioStart, FAudioPlayOneShot, FAudioShutdown,
    FNewKeyEvent, PBE_WINDOWED, EVENT_PRESS, KEY_SPACE,
)

win = FWindow(None, "Sprite, GIF e Audio", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.05, 0.07, 0.12, 1.0)

# 1. Inizializza backend audio XAudio2
FAudioInit()

# 2. Carica Sprite PNG, GIF animata e tracce audio (sostituisci con i tuoi file)
FSprite(1, 180.0, 240.0, "assets/eroe.png", 128.0, 128.0)
gif_asset = FMediaGifLoad("assets/fuoco.gif")
if gif_asset >= 0:
    FMediaGifSprite(2, gif_asset, 520.0, 240.0, 128.0, 128.0, speed=1.2)
    FMediaGifSetSpeed(2, 1.5)

bgm_id = FAudioLoadMp3("assets/musica.mp3")
sfx_id = FAudioLoadWav("assets/salto.wav")

# 3. Musica di sottofondo in loop + SFX sovrapponibili su barra spaziatrice
if bgm_id >= 0:
    FAudioSetVolume(bgm_id, 0.45)
    FAudioStart(bgm_id, loop=True)

if sfx_id >= 0:
    FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, lambda: FAudioPlayOneShot(sfx_id, volume=0.9))

FDx12Loop(dx)

# 4. Rilascio ordinato
FAudioShutdown()
FDx12Free(dx)
`,
  },
  {
    id: 'orbits-chains',
    title: 'Creare orbite (scudi/pianeti) e catene segmentate (serpente/scie)',
    shortTitle: 'Orbite & Catene (Serpente/Scie)',
    category: 'ui-media',
    dimension: '2D',
    difficulty: 'Avanzato',
    studentGoal:
      'Voglio far orbitare scudi o lune attorno al giocatore oppure creare un serpente/drago a segmenti che seguono la testa automaticamente.',
    whyStepsMatter:
      '`PBE_WORLD` collega oggetti già esistenti di qualsiasi tipo (`PBE_WORLD_RECT`, `PBE_WORLD_SPRITE`, `PBE_WORLD_TEXT`) e li anima in C a ogni frame. Due trappole classiche: (1) tutti gli ID (centro, satelliti, testa e segmenti) devono essere **già creati** prima di chiamare `FWorldOrbit` o `FWorldChainCreate`; (2) la velocità di `FWorldOrbit` è in **radianti al secondo** (`math.radians(90)` = 90°/s), non in gradi!',
    keywords: [
      'orbita',
      'orbite',
      'scudo',
      'pianeti',
      'satelliti',
      'catena',
      'serpente',
      'snake',
      'scia',
      'segmenti',
      'radianti',
      'world',
    ],
    modulesInvolved: ['PBE_WORLD', 'PBE_RECT', 'PBE_SPRITE', 'PBE_TEXT'],
    steps: [
      {
        order: 1,
        phase: 'Crea prima tutti gli oggetti',
        role: 'Crea il bersaglio/testa e tutti i satelliti o segmenti con `FRect`, `FSprite` o `FText` prima di collegarli.',
        apis: ['FRect', 'FSprite', 'FText'],
        why: 'Se passi a `FWorldOrbit` o `FWorldChainCreate` un ID che non esiste ancora, il collegamento fallisce.',
      },
      {
        order: 2,
        phase: 'Attiva l’orbita (velocità in radianti/s)',
        role: 'Chiama `FWorldOrbit(tipo_sat, sat_id, tipo_centro, centro_id, radius, speed=math.radians(120))`.',
        apis: ['FWorldOrbit', 'FWorldOrbitStop'],
        why: 'Passare `90` pensando a "90 gradi/s" fa girare lo scudo a 14 giri al secondo! Usa sempre `math.radians(...)`.',
      },
      {
        order: 3,
        phase: 'Crea o allunga una catena segmentata',
        role: 'Usa `FWorldChainCreate(chain_id, PBE_WORLD_RECT, head_id, segment_ids, spacing)` e aggiungi nuovi anelli a runtime con `FWorldChainAppend`.',
        apis: ['FWorldChainCreate', 'FWorldChainAppend', 'FWorldChainRemove'],
        why: 'Gestisce in C la fisica della scia/serpente a distanza costante `spacing` senza trigonometria in Python.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Lo scudo ruota impazzito ad altissima velocità!',
        fix: 'Il parametro `speed` di `FWorldOrbit` è in **radianti al secondo** (`2 * math.pi` = 1 giro completo al secondo). Usa `math.radians(deg_per_sec)`.',
      },
    ],
    codeTitle: 'Python · Scudi orbitanti in radianti/s + Serpente a catena controllato da WASD',
    code: `import math
from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectMoving, FRectStop,
    FWorldOrbit, FWorldChainCreate,
    FNewKeyEvent, PBE_WINDOWED, PBE_WORLD_RECT,
    RECT_MOVE_X, RECT_MOVE_Y, EVENT_PRESS, EVENT_RELEASE,
    KEY_W, KEY_A, KEY_S, KEY_D,
)

win = FWindow(None, "Orbite e Catene PBE_WORLD", 80, 60, 1100, 660, PBE_WINDOWED)
dx = FDx12Init(win, 0.05, 0.07, 0.12, 1.0)

# 1. Crea prima testa (ID 1), 6 segmenti coda (10..15) e 3 scudi orbitanti (20..22)
FRect(1, 520.0, 310.0, 36.0, 36.0, 0.25, 0.90, 0.65, 1.0)
tail_ids = list(range(10, 16))
for idx, sid in enumerate(tail_ids):
    FRect(sid, 480.0 - idx * 24.0, 316.0, 24.0, 24.0, 0.18, 0.68, 0.55, 1.0)

for idx in range(3):
    FRect(20 + idx, 520.0, 310.0, 16.0, 16.0, 0.35, 0.78, 1.0, 1.0)

# 2. Aggancia i 3 scudi in orbita attorno alla testa (velocita in RADIANTI/s!)
for idx in range(3):
    phase = idx * (2.0 * math.pi / 3.0)
    FWorldOrbit(PBE_WORLD_RECT, 20 + idx, PBE_WORLD_RECT, 1, radius=68.0, speed=math.radians(150.0), phase=phase)

# 3. Aggancia la coda a catena dietro la testa
FWorldChainCreate(1, PBE_WORLD_RECT, 1, tail_ids, spacing=28.0)

# Movimento testa con WASD
FNewKeyEvent(EVENT_PRESS, KEY_D, win, lambda: FRectMoving(1, RECT_MOVE_X, 280.0))
FNewKeyEvent(EVENT_RELEASE, KEY_D, win, lambda: FRectStop(1, RECT_MOVE_X))
FNewKeyEvent(EVENT_PRESS, KEY_A, win, lambda: FRectMoving(1, RECT_MOVE_X, -280.0))
FNewKeyEvent(EVENT_RELEASE, KEY_A, win, lambda: FRectStop(1, RECT_MOVE_X))
FNewKeyEvent(EVENT_PRESS, KEY_S, win, lambda: FRectMoving(1, RECT_MOVE_Y, 280.0))
FNewKeyEvent(EVENT_RELEASE, KEY_S, win, lambda: FRectStop(1, RECT_MOVE_Y))
FNewKeyEvent(EVENT_PRESS, KEY_W, win, lambda: FRectMoving(1, RECT_MOVE_Y, -280.0))
FNewKeyEvent(EVENT_RELEASE, KEY_W, win, lambda: FRectStop(1, RECT_MOVE_Y))

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'particles-batch-max',
    title: 'Disegnare 5.000–100.000 particelle o tile a 100+ FPS (BATCH & MAX)',
    shortTitle: 'Migliaia di Oggetti (BATCH/MAX)',
    category: 'performance-window',
    dimension: '2D',
    difficulty: 'Esperto',
    studentGoal:
      'Quando creo migliaia di rettangoli con un ciclo for su FRect il gioco rallenta: come sfrutto la vera velocità C di PyBitEngine?',
    whyStepsMatter:
      'Chiamare `FRect` 10.000 volte in un `for` attraversa Python→C 10.000 volte. La corsia veloce unisce 3 moduli: (1) `PBE_PACK` alloca buffer C riutilizzabili (`NewFloats`, `NewColors`) e li riempie in C/SIMD (`PackGridXY`, `PackRainbow`, `PackOffsetXY`), (2) `PBE_DX12` seleziona il formato GPU compatto (`FDx12SetRectFormat`), e (3) `PBE_RECT` invia tutto in **una sola chiamata C** (`RectBatchRangeXYFast` o `FRectBatch`).',
    keywords: [
      'particelle',
      'migliaia',
      'tanti',
      'veloce',
      'fps',
      'lento',
      'lag',
      'batch',
      'max',
      'pack',
      'soa',
      '10000',
      '100000',
      'prestazioni',
    ],
    modulesInvolved: ['PBE_PACK', 'PBE_DX12', 'PBE_RECT'],
    steps: [
      {
        order: 1,
        phase: 'Seleziona il formato GPU compatto',
        role: 'Attiva `FDx12SetRectFormat(dx, PBE_RECT_GPU_XY_RGBA8_SOA)` per ridurre drasticamente la banda di memoria verso la GPU.',
        apis: ['FDx12SetRectFormat'],
        why: 'Riduce i byte per rettangolo in GPU e massimizza il throughput per grandi griglie o sciami di particelle.',
      },
      {
        order: 2,
        phase: 'Alloca i buffer una sola volta fuori dal loop',
        role: 'Crea gli array C contigui con `NewFloats(N)` e `NewColors(N)` all’avvio.',
        apis: ['NewFloats', 'NewColors'],
        why: 'Riutilizzare gli stessi buffer evita allocazioni e garbage collection ad ogni aggiornamento.',
      },
      {
        order: 3,
        phase: 'Riempi coordinate e colori in C (PBE_PACK)',
        role: 'Usa `PackGridXY`, `PackRainbow` o `PackOffsetXY` per popolare migliaia di elementi in microsecondi senza cicli Python.',
        apis: ['PackGridXY', 'PackRainbow', 'PackOffsetXY'],
        why: 'Sposta tutta la matematica sui vettori dentro `pbe_pack.dll` compilata in C.',
      },
      {
        order: 4,
        phase: 'Invia tutto in 1 chiamata + misura col profiler',
        role: 'Invia l’intero blocco con `RectBatchRangeXYFast` (MAX) o `FRectBatch` (NORMAL) e verifica i nanosecondi con `FDx12SetProfiling` + `FDx12ProfileNs`.',
        apis: ['RectBatchRangeXYFast', 'FRectBatch', 'FDx12SetProfiling', 'FDx12ProfileNs'],
        why: 'Una singola chiamata C sostituisce decine di migliaia di chiamate individuali.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'RectBatchRangeXYFast crasha o non accetta le mie liste Python.',
        fix: 'Le funzioni MAX (senza prefisso `F`) richiedono buffer `ctypes` creati da `NewFloats`/`NewColors` e **tutti** i parametri posizionali senza default. Se preferisci liste Python usa `FRectBatch` (NORMAL·BATCH).',
      },
    ],
    codeTitle: 'Python · 10.000 rettangoli colorati in 1 sola chiamata C (PBE_PACK + MAX·BATCH)',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FDx12SetRectFormat, NewFloats, NewColors,
    PackGridXY, PackRainbow, RectBatchRangeXYFast,
    PBE_WINDOWED, PBE_RECT_GPU_XY_RGBA8_SOA,
)

win = FWindow(None, "10.000 Rettangoli MAX Batch", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.03, 0.04, 0.07, 1.0)

# 1. Formato GPU ad alta densita
FDx12SetRectFormat(dx, PBE_RECT_GPU_XY_RGBA8_SOA)

# 2. Alloca buffer C una sola volta
COUNT = 10000
xs = NewFloats(COUNT)
ys = NewFloats(COUNT)
colors = NewColors(COUNT)

# 3. Riempi griglia 125x80 e palette arcobaleno interamente in C
PackGridXY(xs, ys, COUNT, 16.0, 16.0, 10.0, 8.6, 125)
PackRainbow(colors, COUNT, 0.0, 1.0, 0.82, 0.95, 1.0)

# 4. Invia tutti i 10.000 rettangoli con UNA sola chiamata alla DLL
RectBatchRangeXYFast(1, COUNT, xs, ys, 7.0, 6.0, colors, COUNT)

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'multi-pc-scaling',
    title: 'Adattare il gioco a qualsiasi PC (720p, 1080p, 4K DPI, 21:9)',
    shortTitle: 'Proporzioni Multi-PC & Fullscreen',
    category: 'performance-window',
    dimension: 'Core',
    difficulty: 'Intermedio',
    studentGoal:
      'Sul mio portatile il gioco sembra tagliato o piccolissimo sul monitor 4K del mio amico: come lo rendo identico su ogni schermo?',
    whyStepsMatter:
      'Non devi riscrivere le coordinate del gioco per ogni risoluzione! La catena giusta è: (1) costruisci tutto il mondo in una risoluzione logica fissa (es. `1280×720`) in `PBE_SPACE_WORLD`, (2) ascolta `FNewWindowEvent(WINDOW_RESIZE)`, (3) calcola `zoom = min(w / 1280, h / 720)` e applicalo in GPU con `FDx12CameraZoom` + `FDx12CameraLookAt`, (4) riposiziona solo i testi `PBE_SPACE_HUD` sugli angoli reali `(w, h)`, e opzionalmente attiva il fullscreen con `FNewWinFlags(win, PBE_GAME_FULLSCREEN)`.',
    keywords: [
      'risoluzione',
      '4k',
      '1080p',
      'dpi',
      'schermo',
      'monitor',
      'proporzioni',
      'resize',
      'ridimensiona',
      'fullscreen',
      'schermo intero',
      'ultrawide',
      'tagliato',
    ],
    modulesInvolved: ['PBE_WINDOW', 'PBE_EVENT', 'PBE_DX12', 'PBE_TEXT'],
    steps: [
      {
        order: 1,
        phase: 'Costruisci il livello in coordinate fisse 1280×720',
        role: 'Posiziona tutto il mondo di gioco (`PBE_SPACE_WORLD`) come se lo schermo fosse sempre `1280×720`.',
        apis: ['FRect', 'FTextSpace'],
        why: 'Separa la logica di gioco dai pixel fisici del monitor: la fisica e le distanze non cambiano mai tra PC diversi.',
      },
      {
        order: 2,
        phase: 'Aggiorna Zoom e Centro su WINDOW_RESIZE',
        role: 'Registra `FNewWindowEvent(WINDOW_RESIZE, win, on_resize)` e aggiorna `FDx12CameraZoom` + `FDx12CameraLookAt(dx, 640, 360)`.',
        apis: ['FNewWindowEvent', 'FDx12CameraZoom', 'FDx12CameraLookAt'],
        why: 'Scala automaticamente l’intero mondo in GPU mantenendo nitidi testi SDF e linee vettoriali anche in 4K.',
      },
      {
        order: 3,
        phase: 'Toggle Fullscreen istantaneo (F11)',
        role: 'Collega un tasto (es. `KEY_F11`) a `FNewWinFlags(win, PBE_GAME_FULLSCREEN)` o `PBE_WINDOWED`.',
        apis: ['FNewKeyEvent', 'FNewWinFlags'],
        why: 'Cambia modalità finestra al volo attivando automaticamente l’evento `WINDOW_RESIZE`.',
        optional: true,
      },
    ],
    troubleshooting: [
      {
        symptom: 'Quando allargo la finestra il mondo resta piccolo nell’angolo in alto a sinistra.',
        fix: 'Devi registrare `FNewWindowEvent(WINDOW_RESIZE, win, on_resize)` e chiamare sia `FDx12CameraZoom(dx, min(w/1280, h/720))` sia `FDx12CameraLookAt(dx, 640.0, 360.0)`.',
      },
    ],
    codeTitle: 'Python · Ridimensionamento perfetto Multi-PC + Fullscreen con F11',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FDx12CameraZoom, FDx12CameraLookAt, FNewWinFlags,
    FRect, FRectZ, FText, FTextZ, FTextSpace, FTextMove,
    FNewWindowEvent, FNewKeyEvent,
    PBE_WINDOWED, PBE_GAME_FULLSCREEN, PBE_SPACE_HUD,
    WINDOW_RESIZE, EVENT_PRESS, KEY_F11,
)

BASE_W, BASE_H = 1280.0, 720.0
win = FWindow(None, "Gioco Multi-PC (Premi F11)", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.05, 0.08, 0.13, 1.0)

# Mondo progettato in coordinate logiche fisse 1280x720
FRect(1, 0.0, 0.0, BASE_W, BASE_H, 0.10, 0.15, 0.24, 1.0); FRectZ(1, -10)
FRect(2, 590.0, 310.0, 100.0, 100.0, 0.25, 0.80, 1.0, 1.0); FRectZ(2, 10)

# HUD ancorato all'angolo in alto a destra (Z = 920 sempre sopra il mondo)
FText(10, 960.0, 20.0, "F11: Fullscreen", "Segoe UI", 22.0, 0.95, 0.98, 1.0, 1.0)
FTextSpace(10, PBE_SPACE_HUD)
FTextZ(10, 920)

is_fullscreen = False

def on_resize(w, h):
    if w <= 0 or h <= 0:
        return
    zoom = min(w / BASE_W, h / BASE_H)
    FDx12CameraZoom(dx, zoom)
    FDx12CameraLookAt(dx, BASE_W * 0.5, BASE_H * 0.5)
    FTextMove(10, max(20.0, w - 210.0), 20.0)

def toggle_fullscreen():
    global is_fullscreen
    is_fullscreen = not is_fullscreen
    FNewWinFlags(win, PBE_GAME_FULLSCREEN if is_fullscreen else PBE_WINDOWED)

FNewWindowEvent(WINDOW_RESIZE, win, on_resize)
FNewKeyEvent(EVENT_PRESS, KEY_F11, win, toggle_fullscreen)
on_resize(1280, 720)

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'desktop-overlay',
    title: 'Creare una finestra trasparente o overlay sopra il desktop Windows',
    shortTitle: 'Overlay & Finestra Trasparente',
    category: 'performance-window',
    dimension: 'Core',
    difficulty: 'Avanzato',
    studentGoal:
      'Voglio creare un widget senza bordi, un mirino o una finestra con buchi trasparenti dove si vede il desktop sotto.',
    whyStepsMatter:
      'Una finestra standard (`PBE_WINDOWED`) ha cornice e barra del titolo. Per un overlay pulito devi: (1) creare la finestra con `PBE_BORDERLESS` o `PBE_OVERLAY`, (2) registrare un tasto di uscita come `KEY_ESCAPE` → `FWindowClose` (perché non c’è la X!), e (3) definire i fori cliccabili/trasparenti con `FWindowSetTransparentRects` (ripristinabili con `FWindowClearTransparentRects`).',
    keywords: [
      'trasparente',
      'overlay',
      'borderless',
      'widget',
      'desktop',
      'senza bordi',
      'buco',
      'ritaglio',
      'click through',
      'chiudere',
    ],
    modulesInvolved: ['PBE_WINDOW', 'PBE_DX12', 'PBE_EVENT', 'PBE_RECT', 'PBE_TEXT'],
    steps: [
      {
        order: 1,
        phase: 'Crea finestra senza cornice',
        role: 'Passa `PBE_BORDERLESS` (o `PBE_OVERLAY`) come flag a `FWindow`.',
        apis: ['FWindow'],
        why: 'Elimina barra del titolo e bordi di sistema di Windows.',
      },
      {
        order: 2,
        phase: 'Collega sempre ESC per chiudere',
        role: 'Registra `FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))`.',
        apis: ['FNewKeyEvent', 'FWindowClose'],
        why: 'Senza la barra del titolo non esiste il pulsante X: serve un modo rapido e sicuro per chiudere l’app.',
      },
      {
        order: 3,
        phase: 'Ritaglia le zone trasparenti',
        role: 'Passa le tuple Win32 RECT `(left, top, right, bottom)` dei rettangoli trasparenti a `FWindowSetTransparentRects(win, rects)` (e rimuovili con `FWindowClearTransparentRects`).',
        apis: ['FWindowSetTransparentRects', 'FWindowClearTransparentRects'],
        why: 'Applica una regione Win32 reale (`left < right` e `top < bottom`): attraverso quei ritagli vedi e clicchi direttamente sul desktop sottostante.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Ho creato una finestra borderless e ora non riesco più a chiuderla!',
        fix: 'Aggiungi sempre `FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))` prima di `FDx12Loop(dx)`.',
      },
    ],
    codeTitle: 'Python · Cornice Overlay trasparente al centro con chiusura su ESC',
    code: `from PyBitEngine import (
    FWindow, FWindowClose, FWindowSetTransparentRects,
    FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectZ, FText, FTextZ, FNewKeyEvent,
    PBE_BORDERLESS, EVENT_PRESS, KEY_ESCAPE,
)

# 1. Finestra senza bordi
win = FWindow(None, "Widget Desktop", 180, 120, 640, 380, PBE_BORDERLESS)
dx = FDx12Init(win, 0.08, 0.11, 0.18, 1.0)

# Cornice visibile (Z=10) + istruzione di chiusura (Z=20)
FRect(1, 0.0, 0.0, 640.0, 44.0, 0.12, 0.22, 0.36, 1.0); FRectZ(1, 10)
FText(2, 16.0, 10.0, "Overlay PyBitEngine · Premi ESC per chiudere", "Segoe UI", 18.0, 0.95, 0.98, 1.0, 1.0); FTextZ(2, 20)

# 2. Ritaglia un foro trasparente al centro verso il desktop: tuple Win32 (left, top, right, bottom)
FWindowSetTransparentRects(win, [(24, 60, 616, 356)])

# 3. ESC chiude in modo pulito
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'ui-buttons-counters',
    title: 'Creare pulsanti cliccabili e contatori di punteggio (HUD interattivo)',
    shortTitle: 'Pulsanti Cliccabili & Contatori',
    category: 'ui-media',
    dimension: '2D',
    difficulty: 'Intermedio',
    studentGoal:
      'Voglio creare un menu o un pulsante cliccabile col mouse che cambia colore al passaggio e aggiorna subito un contatore di punteggio.',
    whyStepsMatter:
      'Non devi calcolare a mano se `(mx, my)` è dentro un rettangolo! `PBE_EVENT` offre sia gli eventi generici (`FNewWidgetMouseEvent`) sia le scorciatoie tipizzate per ogni entità (`FNewRectMouseEnterEvent`, `FNewRectMouseLeaveEvent`, `FNewRectMouseEvent`, e analoghe per Text/Sprite/MediaGif/Line) con hit-test esatto anche sotto camera/parallasse Z e ordine garantito `MouseLeave` prima di `MouseEnter`. Puoi abbinarci `FWindowSetCursor(win, PBE_CURSOR_HAND)` / `FWindowResetCursor(win)` e verificare lo stato live con `FEventWidgetIsHovered`, mentre `FTextCounter` aggiorna il punteggio in C.',
    keywords: [
      'pulsante',
      'bottone',
      'button',
      'menu',
      'hover',
      'cursore',
      'cursor',
      'hand',
      'clic',
      'widget',
      'contatore',
      'punteggio',
      'score',
      'interfaccia',
      'ui',
    ],
    modulesInvolved: ['PBE_WINDOW', 'PBE_RECT', 'PBE_TEXT', 'PBE_EVENT'],
    steps: [
      {
        order: 1,
        phase: 'Disegna pulsante e testo in PBE_SPACE_HUD',
        role: 'Crea il rettangolo del pulsante (`FRect` + `FRectSpace`) e il testo/contatore (`FText` + `FTextSpace` + `FTextCounter`).',
        apis: ['FRect', 'FRectSpace', 'FText', 'FTextSpace', 'FTextCounter'],
        why: 'Fissare il pulsante in `PBE_SPACE_HUD` garantisce che resti sempre al suo posto anche se la camera si muove.',
      },
      {
        order: 2,
        phase: 'Collega Hover, Cursore Manina e Click direttamente al Widget',
        role: 'Usa le scorciatoie tipizzate `FNewRectMouseEnterEvent`, `FNewRectMouseLeaveEvent` e `FNewRectMouseEvent` (oppure `FNewWidgetMouse*Event`), cambiando il cursore con `FWindowSetCursor(win, PBE_CURSOR_HAND)` e `FWindowResetCursor(win)`.',
        apis: [
          'FNewRectMouseEnterEvent',
          'FNewRectMouseLeaveEvent',
          'FNewRectMouseEvent',
          'FWindowSetCursor',
          'FWindowResetCursor',
          'FEventWidgetIsHovered',
        ],
        why: 'Il motore C esegue automaticamente l’hit-test esatto (anche con camera, zoom, rotazione o parallasse Z) e invoca sempre `MouseLeave` prima di `MouseEnter` così il cursore resta sempre coerente.',
      },
      {
        order: 3,
        phase: 'Aggiorna il contatore al clic',
        role: 'Incrementa il punteggio richiamando `FTextCounter(score_id, "Punti: {}", value=score)` (ricorda: `format` usa `{}` come segnaposto!).',
        apis: ['FTextCounter'],
        why: 'Riformatta istantaneamente il testo SDF sulla GPU.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Il testo del contatore mostra solo "Punti:" senza numero.',
        fix: 'Devi includere `{}` dentro la stringa `format`, ad esempio `FTextCounter(3, "Punti: {}", value=score)`.',
      },
      {
        symptom: 'Passando da un pulsante adiacente a un altro il cursore torna freccia invece di restare manina.',
        fix: 'Con `FNewRectMouseLeaveEvent` (che scatta sempre PRIMA di `FNewRectMouseEnterEvent` sul nuovo pulsante) chiamare `FWindowResetCursor(win)` su Leave e `FWindowSetCursor(win, PBE_CURSOR_HAND)` su Enter mantiene sempre la manina attiva!',
      },
    ],
    codeTitle: 'Python · Pulsante con hover, cursore manina e contatore interattivo in HUD',
    code: `from PyBitEngine import (
    FWindow, FWindowSetCursor, FWindowResetCursor,
    FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectColor, FRectSpace, FRectZ,
    FText, FTextSpace, FTextZ, FTextCounter,
    FNewRectMouseEvent, FNewRectMouseEnterEvent, FNewRectMouseLeaveEvent,
    PBE_WINDOWED, PBE_CURSOR_HAND, PBE_SPACE_HUD, MOUSE_PRESS, MOUSE_LEFT,
)

win = FWindow(None, "Pulsante + Contatore HUD", 80, 60, 960, 560, PBE_WINDOWED)
dx = FDx12Init(win, 0.05, 0.07, 0.12, 1.0)

# 1. Pulsante (Z=900) + Etichetta (Z=920) + Contatore (Z=920) in spazio HUD
FRect(1, 340.0, 220.0, 280.0, 74.0, 0.14, 0.48, 0.85, 1.0)
FRectSpace(1, PBE_SPACE_HUD)
FRectZ(1, 900)

FText(2, 405.0, 244.0, "+1 PUNTO", "Segoe UI", 26.0, 1.0, 1.0, 1.0, 1.0)
FTextSpace(2, PBE_SPACE_HUD)
FTextZ(2, 920)

FText(3, 340.0, 140.0, "Punti: 0", "Segoe UI", 34.0, 0.35, 0.95, 0.72, 1.0)
FTextSpace(3, PBE_SPACE_HUD)
FTextZ(3, 920)
FTextCounter(3, "Punti: {}", value=0)

score = 0

def on_enter(x, y):
    FRectColor(1, 0.22, 0.62, 1.0, 1.0)
    FWindowSetCursor(win, PBE_CURSOR_HAND)

def on_leave():
    FRectColor(1, 0.14, 0.48, 0.85, 1.0)
    FWindowResetCursor(win)

def on_click(x, y):
    global score
    score += 1
    FTextCounter(3, "Punti: {}", value=score)

# 2. Scorciatoie tipizzate sul pulsante Rect (ID 1): MouseLeave scatta sempre prima di MouseEnter
FNewRectMouseEnterEvent(1, on_enter)
FNewRectMouseLeaveEvent(1, on_leave)
FNewRectMouseEvent(1, MOUSE_PRESS, MOUSE_LEFT, on_click)

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'minimal-starter',
    title: 'Scheletro minimo funzionante: aprire una finestra e disegnare qualcosa',
    shortTitle: 'Scheletro Minimo (Primo Avvio)',
    category: 'movement-physics',
    dimension: 'Core',
    difficulty: 'Base',
    studentGoal:
      'È la prima volta che apro PyBitEngine: quali sono le 4 chiamate obbligatorie senza le quali nulla appare sullo schermo?',
    whyStepsMatter:
      'Ogni singolo programma PyBitEngine condivide lo stesso ciclo vitale di 4 passi: (1) `FWindow` crea la finestra Windows, (2) `FDx12Init` accende la GPU su quella finestra, (3) crei i tuoi oggetti (`FRect`, `FText`, `FSprite`, `FLine`), e (4) `FDx12Loop` avvia il motore (seguito da `FDx12Free` alla chiusura). Se manca `FDx12Loop`, lo script termina in 1 millisecondo e non vedi nulla!',
    keywords: [
      'inizio',
      'base',
      'primo',
      'scheletro',
      'finestra',
      'non si apre',
      'si chiude subito',
      'loop',
      'start',
      'hello world',
    ],
    modulesInvolved: ['PBE_WINDOW', 'PBE_DX12', 'PBE_RECT', 'PBE_TEXT'],
    steps: [
      {
        order: 1,
        phase: 'Crea la finestra Windows',
        role: 'Chiama `win = FWindow(None, "Titolo", x, y, w, h, PBE_WINDOWED)`.',
        apis: ['FWindow'],
        why: 'Restituisce l’`HWND` della finestra su cui DirectX 12 potrà disegnare.',
      },
      {
        order: 2,
        phase: 'Inizializza DirectX 12',
        role: 'Chiama `dx = FDx12Init(win, r, g, b, 1.0)` scegliendo il colore di sfondo.',
        apis: ['FDx12Init'],
        why: 'Senza `FDx12Init` la finestra resta bianca/vuota e gli oggetti creati non vengono disegnati.',
      },
      {
        order: 3,
        phase: 'Crea gli elementi della scena',
        role: 'Aggiungi rettangoli, testi, sprite o linee con ID interi positivi univoci per tipo.',
        apis: ['FRect', 'FText'],
        why: 'Ogni oggetto viene registrato subito nel motore C.',
      },
      {
        order: 4,
        phase: 'Avvia il loop e rilascia le risorse',
        role: 'Chiama `FDx12Loop(dx)` (blocca fino alla chiusura della finestra) e infine `FDx12Free(dx)`.',
        apis: ['FDx12Loop', 'FDx12Free'],
        why: 'Senza `FDx12Loop(dx)` Python raggiunge subito la fine del file e chiude la finestra prima che tu possa vederla.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'La finestra lampeggia per una frazione di secondo e sparisce subito.',
        fix: 'Hai dimenticato `FDx12Loop(dx)` alla fine del file! È il comando che tiene viva la finestra e disegna i frame.',
      },
    ],
    codeTitle: 'Python · Le 4 chiamate fondamentali di ogni app PyBitEngine',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FRect, FText, PBE_WINDOWED,
)

# 1. Finestra Win32
win = FWindow(None, "Ciao PyBitEngine!", 100, 80, 960, 540, PBE_WINDOWED)

# 2. Motore grafico DirectX 12 (colore sfondo blu scuro)
dx = FDx12Init(win, 0.05, 0.08, 0.14, 1.0)

# 3. Oggetti della scena
FRect(1, 380.0, 210.0, 200.0, 120.0, 0.20, 0.72, 1.0, 1.0)
FText(1, 315.0, 130.0, "Benvenuto in PyBitEngine!", "Segoe UI", 30.0, 0.96, 0.98, 1.0, 1.0)

# 4. Avvia il motore fino alla chiusura e libera la GPU
FDx12Loop(dx)
FDx12Free(dx)
`,
  },
  {
    id: 'spotlight-stealth',
    title: 'Creare un faro direzionale (Spot Light) e torcia agganciata al giocatore',
    shortTitle: 'Torcia Agganciata & Faro Spot',
    category: 'lighting-fx',
    dimension: '2.5D',
    difficulty: 'Avanzato',
    studentGoal:
      'Voglio una torcia che segue automaticamente il personaggio mentre cammina e un faro a cono (Spot Light) per un gioco stealth o horror.',
    whyStepsMatter:
      'Invece di aggiornare a mano la posizione della luce ad ogni passo, `FDx12PointLightAttach` lega la luce direttamente all’ID dell’eroe in C! Ma funziona solo se (1) l’oggetto bersaglio esiste già, (2) la luce esiste già (`FDx12PointLight`), e (3) l’illuminazione globale (`FDx12SetLighting`) è accesa con `ambient` basso.',
    keywords: [
      'torcia',
      'faro',
      'spotlight',
      'spot',
      'cono',
      'stealth',
      'horror',
      'buio',
      'attach',
      'agganciata',
      'luce che segue',
    ],
    modulesInvolved: ['PBE_DX12', 'PBE_RECT', 'PBE_EVENT'],
    steps: [
      {
        order: 1,
        phase: 'Accendi luci con ambient molto basso',
        role: 'Imposta `FDx12SetLighting(dx, True, 1.0, 1.0, 1.0, 0.08)` per creare un ambiente notturno.',
        apis: ['FDx12SetLighting'],
        why: 'Un `ambient` tra `0.06` e `0.15` fa risaltare il cono del faro e il cerchio della torcia.',
      },
      {
        order: 2,
        phase: 'Crea il giocatore e le sorgenti luminose',
        role: 'Crea il personaggio (`FRect`), una torcia (`FDx12PointLight`) e un faro direzionale (`FDx12SpotLight` con `angle_deg`, `inner_deg`, `outer_deg`).',
        apis: ['FRect', 'FDx12PointLight', 'FDx12SpotLight'],
        why: 'Sia il target sia la luce devono esistere prima dell’aggancio.',
      },
      {
        order: 3,
        phase: 'Aggancia la torcia al giocatore',
        role: 'Chiama `FDx12PointLightAttach(dx, light_id, PBE_WORLD_RECT, player_id)` così la luce segue l’eroe in C.',
        apis: ['FDx12PointLightAttach'],
        why: 'Elimina qualsiasi ritardo tra il movimento del personaggio e la sua luce.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'La Spot Light non illumina nella direzione che mi aspettavo.',
        fix: 'In `FDx12SpotLight`, `angle_deg=0` punta verso destra (`+X`), `90` verso il basso (`+Y`), `180` verso sinistra (`-X`), `-90` verso l’alto (`-Y`). Assicurati anche che `inner_deg <= outer_deg`.',
      },
    ],
    codeTitle: 'Python · Torcia agganciata al giocatore + Faro Spot direzionale',
    code: `from PyBitEngine import (
    FWindow, FDx12Init, FDx12Loop, FDx12Free,
    FDx12SetLighting, FDx12PointLight, FDx12PointLightAttach, FDx12SpotLight,
    FRect, FRectZ, FRectMoving, FRectStop, FNewKeyEvent,
    PBE_WINDOWED, PBE_WORLD_RECT, RECT_MOVE_X, RECT_MOVE_Y,
    EVENT_PRESS, EVENT_RELEASE, KEY_W, KEY_A, KEY_S, KEY_D,
)

win = FWindow(None, "Torcia + Faro Spot", 80, 60, 1100, 640, PBE_WINDOWED)
dx = FDx12Init(win, 0.02, 0.03, 0.05, 1.0)

# 1. Ambiente buio
FDx12SetLighting(dx, True, 1.0, 1.0, 1.0, 0.09)

# Pavimento + Giocatore
FRect(1, 0.0, 0.0, 1100.0, 640.0, 0.22, 0.25, 0.32, 1.0)
FRectZ(1, -10)
FRect(10, 260.0, 300.0, 42.0, 42.0, 0.25, 0.80, 1.0, 1.0)

# 2. Torcia (ID 1) agganciata al giocatore + Faro Spot fisso (ID 2)
FDx12PointLight(dx, 1, 281.0, 321.0, radius=260.0, falloff=1.8, r=1.0, g=0.82, b=0.45, intensity=1.9)
FDx12PointLightAttach(dx, 1, PBE_WORLD_RECT, 10)
FDx12SpotLight(dx, 2, 860.0, 140.0, radius=560.0, falloff=1.5, r=0.55, g=0.85, b=1.0, intensity=2.1, angle_deg=135.0, inner_deg=18.0, outer_deg=36.0)

# Movimento WASD
FNewKeyEvent(EVENT_PRESS, KEY_D, win, lambda: FRectMoving(10, RECT_MOVE_X, 260.0))
FNewKeyEvent(EVENT_RELEASE, KEY_D, win, lambda: FRectStop(10, RECT_MOVE_X))
FNewKeyEvent(EVENT_PRESS, KEY_A, win, lambda: FRectMoving(10, RECT_MOVE_X, -260.0))
FNewKeyEvent(EVENT_RELEASE, KEY_A, win, lambda: FRectStop(10, RECT_MOVE_X))
FNewKeyEvent(EVENT_PRESS, KEY_S, win, lambda: FRectMoving(10, RECT_MOVE_Y, 260.0))
FNewKeyEvent(EVENT_RELEASE, KEY_S, win, lambda: FRectStop(10, RECT_MOVE_Y))
FNewKeyEvent(EVENT_PRESS, KEY_W, win, lambda: FRectMoving(10, RECT_MOVE_Y, -260.0))
FNewKeyEvent(EVENT_RELEASE, KEY_W, win, lambda: FRectStop(10, RECT_MOVE_Y))

FDx12Loop(dx)
FDx12Free(dx)
`,
  },

  // =========================================================================
  // 16) PARTICELLE NATIVE (PBE_PARTICLE) + BLEND ADDITIVE + TIME SCALE
  // =========================================================================
  {
    id: 'native-particles-blend',
    title: 'Particelle Native GPU (PBE_PARTICLE), Blend Additivo & Slow-Motion',
    shortTitle: 'Particelle & TimeScale',
    category: 'lighting-fx',
    dimension: '2D',
    difficulty: 'Avanzato',
    studentGoal: 'Creare fuoco, scintille ed esplosioni fluide in C con emettitori nativi, Blend Additivo, Bloom e Slow-Motion.',
    whyStepsMatter:
      'In `PBE_PARTICLE` un emettitore nasce fermo finché non chiami `FParticleEmitterStart(id)` (flusso continuo) oppure `FParticleEmitterBurst(id, count)` (esplosione singola). Abbinare `PBE_BLEND_ADDITIVE` + `PBE_MATERIAL_UNLIT` + `FDx12SetBloom` fa brillare il fuoco, mentre `FDx12SetTimeScale` rallenta l’intera simulazione C in un colpo solo.',
    keywords: [
      'particelle', 'particle', 'PBE_PARTICLE', 'fuoco', 'scintille', 'esplosione', 'burst',
      'emitter', 'blend', 'additivo', 'PBE_BLEND_ADDITIVE', 'slow motion', 'timescale', 'FDx12SetTimeScale',
    ],
    modulesInvolved: ['PBE_WINDOW', 'PBE_DX12', 'PBE_PARTICLE', 'PBE_EVENT'],
    steps: [
      {
        order: 1,
        phase: 'Prepara finestra, DX12 e Bloom',
        role: 'Apri la finestra con `FWindow`, inizializza `FDx12Init` e attiva `FDx12SetBloom` + `FDx12SetToneMapping`.',
        apis: ['FWindow', 'FDx12Init', 'FDx12SetBloom', 'FDx12SetToneMapping'],
        why: 'Il Bloom HDR amplifica automaticamente i colori sommati dal blend additivo.',
      },
      {
        order: 2,
        phase: 'Crea e configura l’emettitore nativo',
        role: 'Crea l’emettitore con `FParticleEmitterCreate`, imposta cono/velocità/vita/rate con `FParticleEmitterConfig`, colori con `FParticleEmitterColor`, dimensione con `FParticleEmitterSize` e gravità con `FParticleEmitterGravity`.',
        apis: ['FParticleEmitterCreate', 'FParticleEmitterConfig', 'FParticleEmitterColor', 'FParticleEmitterSize', 'FParticleEmitterGravity'],
        why: 'Tutti i parametri di fisica e sfumatura girano nativamente in C in layout SoA senza cicli Python.',
      },
      {
        order: 3,
        phase: 'Imposta Blend Additivo e avvia o spara Burst',
        role: 'Applica `FParticleEmitterBlend(id, PBE_BLEND_ADDITIVE)` e `FParticleEmitterMaterial(id, PBE_MATERIAL_UNLIT)`, poi avvia con `FParticleEmitterStart(id)` o spara esplosioni con `FParticleEmitterBurst(id, 120)`.',
        apis: ['FParticleEmitterBlend', 'FParticleEmitterMaterial', 'FParticleEmitterStart', 'FParticleEmitterBurst'],
        why: 'Senza `Start` o `Burst` l’emettitore non genera nessuna particella.',
      },
      {
        order: 4,
        phase: 'Controlla il tempo globale con TimeScale',
        role: 'Usa `FDx12SetTimeScale(dx, 0.25)` su un tasto per attivare lo slow-motion su tutte le particelle e animazioni.',
        apis: ['FDx12SetTimeScale', 'FParticleCount', 'FDx12Loop'],
        why: 'Lo slow-motion nativo scala il delta time in C senza modificare il codice di gioco.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Non vedo nessuna particella sullo schermo dopo FParticleEmitterCreate.',
        fix: 'Hai chiamato `FParticleEmitterStart(id)` (per flusso continuo con `rate > 0`) oppure `FParticleEmitterBurst(id, count)`? Controlla anche che `size0 > 0` e che l’emettitore sia dentro le coordinate della finestra.',
      },
      {
        symptom: 'Le particelle appaiono scure con le luci accese.',
        fix: 'Imposta `FParticleEmitterMaterial(id, PBE_MATERIAL_UNLIT)` e `FParticleEmitterBlend(id, PBE_BLEND_ADDITIVE)` per renderle auto-luminose.',
      },
    ],
    codeTitle: 'Python · Falò particellare continuo + Burst su clic + Slow-Motion (Spazio)',
    code: `from PyBitEngine import (
    FWindow, FWindowClose, FDx12Init, FDx12Loop, FDx12Free,
    FDx12SetBloom, FDx12SetToneMapping, FDx12SetTimeScale,
    FParticleEmitterCreate, FParticleEmitterConfig, FParticleEmitterColor,
    FParticleEmitterSize, FParticleEmitterGravity, FParticleEmitterBlend,
    FParticleEmitterMaterial, FParticleEmitterStart, FParticleEmitterBurst,
    FParticleEmitterMove,
    FNewKeyEvent, FNewMouseEvent,
    PBE_WINDOWED, PBE_TONEMAP_ACES, PBE_BLEND_ADDITIVE, PBE_MATERIAL_UNLIT,
    EVENT_PRESS, KEY_SPACE, KEY_ESCAPE, MOUSE_PRESS, MOUSE_LEFT,
)

win = FWindow(None, "Particelle Native & Slow-Mo", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.03, 0.04, 0.08, 1.0)
FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.05)
FDx12SetBloom(dx, 1, threshold=0.72, intensity=1.15, radius=1.5, soft_knee=0.45)

# 1. Emettitore continuo (fiamma centrale)
FParticleEmitterCreate(1, 640.0, 540.0, max_particles=1200)
FParticleEmitterConfig(1, cone_angle_deg=-90.0, cone_spread_deg=36.0, speed_min=110.0, speed_max=250.0, life_min=0.45, life_max=1.15, rate=220.0)
FParticleEmitterColor(1, (1.0, 0.78, 0.25, 1.0), (0.95, 0.14, 0.04, 0.0))
FParticleEmitterSize(1, 16.0, 2.0)
FParticleEmitterGravity(1, 0.0, -40.0)
FParticleEmitterBlend(1, PBE_BLEND_ADDITIVE)
FParticleEmitterMaterial(1, PBE_MATERIAL_UNLIT)
FParticleEmitterStart(1)

# 2. Emettitore Burst (esplosione scintille al clic del mouse)
FParticleEmitterCreate(2, 640.0, 360.0, max_particles=1024)
FParticleEmitterConfig(2, cone_angle_deg=0.0, cone_spread_deg=360.0, speed_min=120.0, speed_max=420.0, life_min=0.35, life_max=0.95, rate=0.0)
FParticleEmitterColor(2, (0.35, 0.92, 1.0, 1.0), (0.20, 0.35, 1.0, 0.0))
FParticleEmitterSize(2, 10.0, 1.5)
FParticleEmitterGravity(2, 0.0, 320.0)
FParticleEmitterBlend(2, PBE_BLEND_ADDITIVE)
FParticleEmitterMaterial(2, PBE_MATERIAL_UNLIT)

def on_click(mx, my):
    FParticleEmitterMove(2, float(mx), float(my))
    FParticleEmitterBurst(2, 140)

slow_mo = [False]
def toggle_slow():
    slow_mo[0] = not slow_mo[0]
    FDx12SetTimeScale(dx, 0.25 if slow_mo[0] else 1.0)

FNewMouseEvent(MOUSE_PRESS, win, MOUSE_LEFT, on_click)
FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, toggle_slow)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)
`,
  },

  // =========================================================================
  // 17) TILEMAP NATIVA, PRELOAD ASINCRONO, HOT-RELOAD & WRAP PARALLASSE
  // =========================================================================
  {
    id: 'tilemap-async-reload',
    title: 'Tilemap Nativa con Frustum Culling, Preload Asincrono & Wrap Infinito',
    shortTitle: 'Tilemap & Wrap',
    category: 'world-25d',
    dimension: '2D',
    difficulty: 'Base',
    studentGoal: 'Costruire livelli a griglia veloci da un singolo atlas, precaricare texture senza blocchi e scorrere sfondi ripetuti.',
    whyStepsMatter:
      '`FTilemapCreate` disegna in un solo passaggio GPU solo le celle visibili nella camera (`-1` = cella vuota) e permette collisioni O(1) con `FTilemapGetTile`. `FSpritePreloadAsync` decodifica gli asset in background, `FSpriteReload` li aggiorna a caldo durante lo sviluppo e `PBE_SPRITE_WRAP` abilita texture ripetute senza cuciture.',
    keywords: [
      'tilemap', 'tileset', 'mappa', 'atlas', 'griglia', 'FTilemapCreate', 'FTilemapSetRegion',
      'FTilemapGetTile', 'preload', 'async', 'hot reload', 'FSpriteReload', 'wrap', 'PBE_SPRITE_WRAP',
    ],
    modulesInvolved: ['PBE_WINDOW', 'PBE_DX12', 'PBE_SPRITE', 'PBE_EVENT'],
    steps: [
      {
        order: 1,
        phase: 'Precarica le texture e carica l’atlas',
        role: 'Avvia `FSpritePreloadAsync([...])` se hai molti asset, poi carica il tileset con `FSpriteLoad("tileset.png")`.',
        apis: ['FSpritePreloadAsync', 'FSpritePreloadPending', 'FSpriteLoad'],
        why: 'Condividere un unico `tex_id` per l’intera tilemap riduce i draw call al minimo.',
      },
      {
        order: 2,
        phase: 'Crea la Tilemap e popola le regioni',
        role: 'Chiama `FTilemapCreate(1, tex, ox, oy, tw, th, cols, rows, atlas_cols, atlas_rows)` e riempi aree con `FTilemapSetRegion` / `FTilemapSetTile`.',
        apis: ['FTilemapCreate', 'FTilemapSetRegion', 'FTilemapSetTile', 'FTilemapZ'],
        why: 'Le celle con indice `-1` restano trasparenti e non vengono neppure sottomesse alla GPU.',
      },
      {
        order: 3,
        phase: 'Sfondo infinito con PBE_SPRITE_WRAP + Hot-Reload',
        role: 'Imposta `FSpriteFlags(bg_id, PBE_SPRITE_WRAP, PBE_SPRITE_WRAP)` + `FSpriteUv(bg_id, 0, 0, 4, 2)` e usa `FSpriteReloadId(tex)` su un tasto F5.',
        apis: ['FSpriteFlags', 'FSpriteUv', 'FSpriteReloadId', 'FTilemapGetTile'],
        why: 'Ripeti pattern e nuvole senza duplicare sprite e aggiorna la grafica modificata su disco senza chiudere il gioco.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Le celle della tilemap mostrano metà di due tasselli diversi.',
        fix: 'Controlla che `atlas_cols` e `atlas_rows` in `FTilemapCreate` corrispondano esattamente al numero di colonne e righe del tuo PNG tileset.',
      },
      {
        symptom: 'FSpriteUv con valori > 1.0 stira l’ultimo pixel invece di ripetere l’immagine.',
        fix: 'Abilita il flag di ripetizione con `FSpriteFlags(sprite_id, PBE_SPRITE_WRAP, PBE_SPRITE_WRAP)` prima di usare UV fuori da `[0, 1]`.',
      },
    ],
    codeTitle: 'Python · Livello Tilemap 20x12 + Sfondo Wrap + Hot-Reload F5',
    code: `from PyBitEngine import (
    FWindow, FWindowClose, FDx12Init, FDx12Loop, FDx12Free,
    FSpriteLoad, FSpriteTex, FSpriteFlags, FSpriteUv, FSpriteZ,
    FSpritePreloadAsync, FSpritePreloadPending, FSpriteReloadId,
    FTilemapCreate, FTilemapSetRegion, FTilemapSetTile, FTilemapGetTile, FTilemapZ,
    FNewKeyEvent,
    PBE_WINDOWED, PBE_SPRITE_WRAP, EVENT_PRESS, KEY_F5, KEY_ESCAPE,
)

win = FWindow(None, "Tilemap + Wrap + Hot-Reload", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.06, 0.09, 0.16, 1.0)

# 1. Preload asincrono (opzionale per caricare tanti PNG in background)
FSpritePreloadAsync(["assets/tileset.png", "assets/sky_tile.png"])

# 2. Sfondo cielo ripetuto 4x2 con PBE_SPRITE_WRAP
sky_tex = FSpriteLoad("assets/sky_tile.png")
FSpriteTex(1, 0.0, 0.0, sky_tex, 1280.0, 720.0)
FSpriteFlags(1, PBE_SPRITE_WRAP, PBE_SPRITE_WRAP)
FSpriteUv(1, 0.0, 0.0, 4.0, 2.0)
FSpriteZ(1, -100)

# 3. Tilemap 20x12 celle da 64x64 px (atlas 4x4 tasselli; -1 = vuoto)
atlas_tex = FSpriteLoad("assets/tileset.png")
FTilemapCreate(10, atlas_tex, 0.0, 0.0, 64.0, 64.0, 20, 12, atlas_cols=4, atlas_rows=4)
FTilemapSetRegion(10, 0, 10, 20, 2, [0] * 40)  # Pavimento su 2 righe
FTilemapSetTile(10, 6, 9, 2)                   # Cassa solida
FTilemapZ(10, 0)

# Verifica O(1) per collisioni griglia
tile_at_crate = FTilemapGetTile(10, 6, 9)
print("Pending async:", FSpritePreloadPending(), "Tile (6,9):", tile_at_crate)

# F5 ricarica l'atlas dal disco a caldo mentre il gioco gira!
FNewKeyEvent(EVENT_PRESS, KEY_F5, win, lambda: FSpriteReloadId(atlas_tex))
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)
`,
  },

  // =========================================================================
  // 18) AUDIO PRO: MIXER 4 BUS, STREAMING MUSICA, SPAZIALE 2D & RECOVERY
  // =========================================================================
  {
    id: 'audio-pro-mixer-spatial',
    title: 'Audio Pro: Mixer a 4 Bus, Streaming MP3, Audio Spaziale 2D & Recovery',
    shortTitle: 'Audio Pro & Mixer',
    category: 'ui-media',
    dimension: 'Core',
    difficulty: 'Intermedio',
    studentGoal: 'Separare volumi Musica/SFX/UI su bus dedicati, fare streaming dal disco con fade morbido e posizionare suoni nello spazio 2D.',
    whyStepsMatter:
      'Con i 4 bus (`MASTER`, `MUSIC`, `SFX`, `UI`) cambi il volume della musica dalle impostazioni senza toccare gli effetti. `FAudioStreamOpen` legge la colonna sonora dal disco senza consumare centinaia di MB di RAM, `FAudioSetSpatial` attenua e sposta il pan in base alla distanza dal giocatore e `FAudioIsLost`/`FAudioRecover` ripristina l’audio se scolleghi le cuffie.',
    keywords: [
      'audio', 'mixer', 'bus', 'PBE_AUDIO_BUS_MUSIC', 'PBE_AUDIO_BUS_SFX', 'streaming',
      'FAudioStreamOpen', 'fade', 'FAudioStreamFadeTo', 'spaziale', 'FAudioSetSpatial',
      'pitch', 'FAudioPlayOneShotEx', 'recovery', 'FAudioRecover',
    ],
    modulesInvolved: ['PBE_AUDIO', 'PBE_WINDOW', 'PBE_DX12', 'PBE_EVENT'],
    steps: [
      {
        order: 1,
        phase: 'Inizializza XAudio2 e imposta il mixer dei Bus',
        role: 'Chiama `FAudioInit()` e regola i volumi iniziali con `FAudioBusVolume(PBE_AUDIO_BUS_MUSIC / SFX / UI, vol)`.',
        apis: ['FAudioInit', 'FAudioBusVolume'],
        why: 'Tutti gli stream e one-shot instradati su un bus ereditano automaticamente il suo volume moltiplicato per `MASTER`.',
      },
      {
        order: 2,
        phase: 'Apri la colonna sonora in streaming con fade-in',
        role: 'Usa `FAudioStreamOpen(1, "music.mp3", loop=True, bus=PBE_AUDIO_BUS_MUSIC)` e sfuma il volume con `FAudioStreamFadeTo(1, 0.8, 1.5)`.',
        apis: ['FAudioStreamOpen', 'FAudioStreamSetVolume', 'FAudioStreamFadeTo'],
        why: 'Lo streaming decodifica a piccoli blocchi dal disco evitando picchi di RAM.',
      },
      {
        order: 3,
        phase: 'Effetti con Pitch random e Audio Spaziale 2D',
        role: 'Carica un effetto breve con `FAudioLoadWav`, posizionalo nel mondo con `FAudioSetSpatial` e riproducilo con `FAudioPlayOneShotEx(..., pitch=..., bus=PBE_AUDIO_BUS_SFX)`.',
        apis: ['FAudioLoadWav', 'FAudioSetSpatial', 'FAudioPlayOneShotEx'],
        why: 'Variare leggermente il pitch (es. `0.9..1.12`) elimina la ripetitività sugli spari e passi.',
      },
      {
        order: 4,
        phase: 'Gestisci la disconnessione delle cuffie e la chiusura',
        role: 'Controlla `FAudioIsLost()` → `FAudioRecover()` in caso di cambio periferica e chiudi stream + motore con `FAudioStreamClose` e `FAudioShutdown`.',
        apis: ['FAudioIsLost', 'FAudioRecover', 'FAudioStreamClose', 'FAudioShutdown'],
        why: 'Mantiene il gioco sempre sonoro anche se l’utente collega cuffie Bluetooth a partita iniziata.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'Alzo FAudioStreamSetVolume(1, 1.0) ma la musica resta bassissima.',
        fix: 'Controlla sia `FAudioBusVolume(PBE_AUDIO_BUS_MUSIC, ...)` sia `FAudioBusVolume(PBE_AUDIO_BUS_MASTER, ...)`: il volume effettivo è il prodotto di traccia × bus × master.',
      },
    ],
    codeTitle: 'Python · Mixer 4 Bus + Streaming con Fade + OneShot Pitch + Spaziale 2D',
    code: `import random
from PyBitEngine import (
    FWindow, FWindowClose, FDx12Init, FDx12Loop, FDx12Free,
    FAudioInit, FAudioShutdown, FAudioBusVolume, FAudioLoadWav,
    FAudioStreamOpen, FAudioStreamSetVolume, FAudioStreamFadeTo, FAudioStreamClose,
    FAudioPlayOneShotEx, FAudioSetSpatial, FAudioIsLost, FAudioRecover,
    FNewKeyEvent,
    PBE_WINDOWED, PBE_AUDIO_BUS_MASTER, PBE_AUDIO_BUS_MUSIC, PBE_AUDIO_BUS_SFX,
    EVENT_PRESS, KEY_SPACE, KEY_M, KEY_R, KEY_ESCAPE,
)

win = FWindow(None, "Audio Pro Mixer & Spaziale", 80, 60, 960, 540, PBE_WINDOWED)
dx = FDx12Init(win, 0.04, 0.06, 0.11, 1.0)

FAudioInit()
FAudioBusVolume(PBE_AUDIO_BUS_MASTER, 1.0)
FAudioBusVolume(PBE_AUDIO_BUS_MUSIC, 0.65)
FAudioBusVolume(PBE_AUDIO_BUS_SFX, 0.90)

# Musica lunga in streaming con fade-in morbido da 0.0 a 0.85 in 1.5s
FAudioStreamOpen(1, "assets/theme.mp3", loop=True, bus=PBE_AUDIO_BUS_MUSIC)
FAudioStreamSetVolume(1, 0.0)
FAudioStreamFadeTo(1, 0.85, 1.5)

# Effetto breve caricato in RAM
sfx_hit = FAudioLoadWav("assets/laser.wav")

def fire_spatial_sfx():
    if FAudioIsLost():
        FAudioRecover()
    # Sorgente a destra del giocatore (x=820 vs listener x=480, max_dist=600)
    FAudioSetSpatial(sfx_hit, 820.0, 270.0, 480.0, 270.0, 600.0)
    FAudioPlayOneShotEx(sfx_hit, volume=0.9, pan=0.25, pitch=random.uniform(0.92, 1.12), bus=PBE_AUDIO_BUS_SFX)

muted = [False]
def toggle_music_fade():
    muted[0] = not muted[0]
    FAudioStreamFadeTo(1, 0.0 if muted[0] else 0.85, 0.6)

FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, fire_spatial_sfx)
FNewKeyEvent(EVENT_PRESS, KEY_M, win, toggle_music_fade)
FNewKeyEvent(EVENT_PRESS, KEY_R, win, lambda: FAudioRecover())
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

try:
    FDx12Loop(dx)
finally:
    FAudioStreamClose(1)
    FAudioShutdown()
    FDx12Free(dx)
`,
  },

  // =========================================================================
  // 19) SPATIAL QUERIES, RAYCAST, GERARCHIA PARENT-CHILD & COLLISION MASK
  // =========================================================================
  {
    id: 'spatial-raycast-hierarchy',
    title: 'Raycast, Spatial Query (Cerchio/Rettangolo), Gerarchia Parent-Child & CollisionMask',
    shortTitle: 'Raycast & Gerarchia',
    category: 'movement-physics',
    dimension: '2D',
    difficulty: 'Avanzato',
    studentGoal: 'Agganciare torrette o scudi a un genitore, lanciare raggi di linea di vista, interrogare aree e filtrare le collisioni per layer.',
    whyStepsMatter:
      '`FWorldAttach` propaga posizione e rotazione dal genitore ai figli nativamente in C. `FWorldRaycast` e `FWorldQueryCircle` / `FWorldQueryRect` interrogano istantaneamente la scena filtrata da `PBE_QUERY_*`, mentre `FRectCollisionMask(id, layer, mask)` separa giocatori, nemici e proiettili con un controllo bitwise.',
    keywords: [
      'raycast', 'FWorldRaycast', 'FWorldRaycastAll', 'query', 'FWorldQueryCircle', 'FWorldQueryRect',
      'attach', 'parent', 'child', 'gerarchia', 'FWorldAttach', 'FWorldDetach', 'FWorldOrbitDeg',
      'collision mask', 'layer', 'FRectCollisionMask', 'linea di vista', 'radar',
    ],
    modulesInvolved: ['PBE_WINDOW', 'PBE_DX12', 'PBE_RECT', 'PBE_LINE', 'PBE_WORLD', 'PBE_EVENT'],
    steps: [
      {
        order: 1,
        phase: 'Crea genitore, figli e bersagli con CollisionMask',
        role: 'Crea la nave/eroe, la torretta figlia e gli ostacoli; assegna i layer di collisione con `FRectCollisionMask(id, layer, mask)`.',
        apis: ['FRect', 'FRectCollisionMask'],
        why: 'I bitmask layer/mask impediscono ai proiettili del giocatore di collidere con il giocatore stesso.',
      },
      {
        order: 2,
        phase: 'Costruisci la gerarchia e le orbite in gradi',
        role: 'Aggancia la torretta al corpo con `FWorldAttach(..., flags=PBE_ATTACH_ALL)` e fai orbitare uno scudo con `FWorldOrbitDeg`.',
        apis: ['FWorldAttach', 'FWorldDetach', 'FWorldOrbitDeg'],
        why: 'Muovendo o ruotando il genitore, tutti i figli agganciati lo seguono con zero lavoro in Python.',
      },
      {
        order: 3,
        phase: 'Esegui Raycast e Spatial Query ad area',
        role: 'Lancia un raggio con `FWorldRaycast(ox, oy, dx, dy, 650.0, PBE_QUERY_RECT)` o cerca nemici vicini con `FWorldQueryCircle` / `FWorldQueryRect`.',
        apis: ['FWorldRaycast', 'FWorldRaycastAll', 'FWorldQueryCircle', 'FWorldQueryRect'],
        why: 'Ottieni ID, tipo, distanza e punto di impatto esatti in una sola chiamata C.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'FWorldRaycast restituisce None anche se un muro è davanti al raggio.',
        fix: 'Verifica che la direzione `(dx, dy)` non sia `(0, 0)`, che `max_dist` raggiunga il bersaglio e che `type_mask` includa il tipo reale dell’ostacolo (es. `PBE_QUERY_RECT` o `PBE_QUERY_ALL`).',
      },
      {
        symptom: 'Due rettangoli con CollisionMask non collidono più.',
        fix: 'Il test C richiede simmetria: `(layerA & maskB) != 0` E `(layerB & maskA) != 0`. Controlla entrambi gli oggetti!',
      },
    ],
    codeTitle: 'Python · Torretta Parent-Child + Scudo OrbitDeg + Raycast & QueryCircle',
    code: `from PyBitEngine import (
    FWindow, FWindowClose, FDx12Init, FDx12Loop, FDx12Free,
    FRect, FRectCollisionMask, FRectMove, FLine,
    FWorldAttach, FWorldOrbitDeg, FWorldRaycast, FWorldQueryCircle,
    FNewKeyEvent,
    PBE_WINDOWED, PBE_WORLD_RECT, PBE_ATTACH_ALL, PBE_QUERY_RECT,
    EVENT_PRESS, KEY_SPACE, KEY_Q, KEY_ESCAPE,
)

win = FWindow(None, "Raycast, Gerarchia & Query", 80, 60, 1280, 720, PBE_WINDOWED)
dx = FDx12Init(win, 0.05, 0.07, 0.12, 1.0)

LAYER_PLAYER = 1 << 0
LAYER_WALL   = 1 << 1

# 1. Corpo nave (10), torretta figlia (11), scudo orbitante (12) e muri bersaglio (100, 101)
FRect(10, 200.0, 320.0, 64.0, 64.0, 0.20, 0.78, 1.0, 1.0)
FRectCollisionMask(10, LAYER_PLAYER, LAYER_WALL)

FRect(11, 200.0, 320.0, 28.0, 16.0, 1.0, 0.82, 0.25, 1.0)
FWorldAttach(PBE_WORLD_RECT, 11, PBE_WORLD_RECT, 10, off_x=44.0, off_y=24.0, off_rot=0.0, flags=PBE_ATTACH_ALL)

FRect(12, 200.0, 320.0, 16.0, 16.0, 0.35, 1.0, 0.65, 1.0)
FWorldOrbitDeg(PBE_WORLD_RECT, 12, PBE_WORLD_RECT, 10, radius=68.0, speed_deg=120.0)

FRect(100, 620.0, 260.0, 48.0, 180.0, 0.88, 0.34, 0.42, 1.0)
FRectCollisionMask(100, LAYER_WALL, LAYER_PLAYER)
FRect(101, 420.0, 410.0, 44.0, 44.0, 0.95, 0.65, 0.22, 1.0)

# Raggio laser visivo
FLine(50, [(264.0, 352.0), (880.0, 352.0)], 3.0, (0.3, 1.0, 0.85, 0.9))

def run_raycast():
    hit = FWorldRaycast(264.0, 352.0, 1.0, 0.0, 700.0, PBE_QUERY_RECT)
    print("Raycast hit:", hit)

def run_radar():
    near = FWorldQueryCircle(232.0, 352.0, 260.0, PBE_QUERY_RECT, 32)
    print("Radar circle hits:", near)

FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, run_raycast)
FNewKeyEvent(EVENT_PRESS, KEY_Q, win, run_radar)
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: FWindowClose(win))

FDx12Loop(dx)
FDx12Free(dx)
`,
  },

  // =========================================================================
  // 20) UI PRO (TIPOGRAFIA, CLIP, EASING), VIDEO, GAMEPAD & SCENE TAGS
  // =========================================================================
  {
    id: 'ui-pro-video-gamepad-tags',
    title: 'UI Pro (Font, Outline, Clip, Easing), Video MP4, Gamepad & Scene Tags',
    shortTitle: 'UI Pro, Video & Tags',
    category: 'ui-media',
    dimension: '2D',
    difficulty: 'Esperto',
    studentGoal: 'Costruire interfacce moderne con testi multilinea ritagliati, easing con callback, video MP4, Gamepad XInput e cambio livello istantaneo tramite Scene Tags.',
    whyStepsMatter:
      'Tutte le API di produzione si incastrano insieme: `FTextLoadFont` + `FTextMeasure` + `FTextOutline`/`Shadow` + `FTextSetMaxWidth`/`Align` per testi perfetti; `FDx12ClipRect` + `*Clip` per aree scrollabili; `*SetEase` + `*OnAnimDone` per transizioni elastiche; `FMediaVideoLoad` per cutscene; `FNewGamepad*` / `FNewCharEvent` / `FNewWindowCloseEvent` per input completo; `FSceneBeginTag`/`FSceneFreeTag` per pulire un intero livello in 1 riga.',
    keywords: [
      'tipografia', 'outline', 'shadow', 'FTextLoadFont', 'FTextMeasure', 'FTextOutline', 'FTextShadow',
      'multiline', 'FTextSetMaxWidth', 'FTextSetAlign', 'clip', 'scissor', 'FDx12ClipRect',
      'easing', 'FRectSetEase', 'FRectOnAnimDone', 'video', 'mp4', 'FMediaVideoLoad',
      'gamepad', 'XInput', 'FNewGamepadButtonEvent', 'FNewCharEvent', 'FNewWindowCloseEvent',
      'scene tag', 'FSceneBeginTag', 'FSceneFreeTag', 'FEngineMemoryReport',
    ],
    modulesInvolved: ['PBE_WINDOW', 'PBE_DX12', 'PBE_RECT', 'PBE_TEXT', 'PBE_MEDIA', 'PBE_EVENT', 'PBE_COMMON'],
    steps: [
      {
        order: 1,
        phase: 'Etichetta la scena con Scene Tags',
        role: 'Apri `FSceneBeginTag(1)` prima di creare gli oggetti del menu/livello e chiudi con `FSceneEndTag()` per poterli eliminare tutti con `FSceneFreeTag(1)`.',
        apis: ['FSceneBeginTag', 'FSceneEndTag', 'FSceneFreeTag', 'FEngineMemoryReport'],
        why: 'Elimina il tracking manuale di centinaia di ID tra menu, livelli e schermate di game over.',
      },
      {
        order: 2,
        phase: 'Tipografia multilinea, Outline, Shadow & Clip Rect',
        role: 'Configura `FTextOutline`, `FTextShadow`, `FTextSetMaxWidth`, `FTextSetAlign`, `FTextSetLineSpacing` e ritaglia dentro `FDx12ClipRect(dx, 1, ...)`.',
        apis: ['FTextMeasure', 'FTextOutline', 'FTextShadow', 'FTextSetMaxWidth', 'FTextSetAlign', 'FDx12ClipRect', 'FTextClip'],
        why: 'Ottieni box di dialogo e scrollbox nitidissimi senza dover spezzare righe a mano in Python.',
      },
      {
        order: 3,
        phase: 'Easing + OnAnimDone, Input Testo, Gamepad & Chiusura Sicura',
        role: 'Imposta `FRectSetEase(id, PBE_EASE_OUT_BACK)` + `FRectOnAnimDone`, registra `FNewCharEvent`, `FNewGamepadButtonEvent`, `FNewWindowCloseEvent` e riproduci cutscene con `FMediaVideoLoad` + `FMediaVideoSprite`.',
        apis: ['FRectSetEase', 'FRectOnAnimDone', 'FNewCharEvent', 'FNewGamepadButtonEvent', 'FNewWindowCloseEvent', 'FMediaVideoLoad'],
        why: 'Copre l’intero ciclo di vita di un gioco completo pronto al rilascio su Windows.',
      },
    ],
    troubleshooting: [
      {
        symptom: 'FTextSetAlign(id, PBE_TEXT_ALIGN_CENTER) sembra non centrare il testo.',
        fix: 'L’allineamento orizzontale richiede una larghezza di riferimento: chiama prima `FTextSetMaxWidth(id, larghezza_px)` con un valore `> 0.0`!',
      },
      {
        symptom: 'La finestra si chiude comunque nonostante FNewWindowCloseEvent.',
        fix: 'Per annullare la chiusura (es. mostrare un popup «Salva prima di uscire?»), la callback registrata deve restituire esplicitamente `False`!',
      },
    ],
    codeTitle: 'Python · Box UI Ritagliato + Tipografia Pro + Easing + Char/Gamepad + Scene Tags',
    code: `from PyBitEngine import (
    FWindow, FWindowClose, FWindowSetMinMaxSize, FDx12Init, FDx12Loop, FDx12Free,
    FDx12ClipRect,
    FRectRounded, FRectClip, FRectSetEase, FRectOnAnimDone, FRectGoTo, FRectSpace, FRectZ,
    FText, FTextMeasure, FTextOutline, FTextShadow, FTextSetMaxWidth, FTextSetAlign,
    FTextSetLineSpacing, FTextClip, FTextSpace, FTextZ, FTextContent,
    FNewCharEvent, FNewGamepadButtonEvent, FNewWindowCloseEvent, FNewKeyEvent,
    FSceneBeginTag, FSceneEndTag, FSceneFreeTag, FEngineMemoryReport,
    PBE_WINDOWED, PBE_SPACE_HUD, PBE_EASE_OUT_BACK, PBE_TEXT_ALIGN_CENTER,
    PBE_GAMEPAD_A, RECT_MOVE_X, RECT_MOVE_Y, EVENT_PRESS, KEY_F9, KEY_ESCAPE,
)

win = FWindow(None, "UI Pro & Scene Tags", 80, 60, 1280, 720, PBE_WINDOWED)
FWindowSetMinMaxSize(win, min_w=800, min_h=500)
dx = FDx12Init(win, 0.04, 0.06, 0.11, 1.0)

# 1. Tutto ciò che creiamo dentro tag=1 si libera con una sola chiamata FSceneFreeTag(1)
FSceneBeginTag(1)

# Clip rect GPU (slot 1: area pannello dialogo 360x220)
FDx12ClipRect(dx, 1, 120.0, 120.0, 440.0, 240.0)

FRectRounded(10, 120.0, 120.0, 440.0, 240.0, 14.0, 0.08, 0.12, 0.22, 0.95)
FRectSpace(10, PBE_SPACE_HUD); FRectZ(10, 100)

# Badge animato con Easing OUT_BACK verso un marker target (12)
FRectRounded(11, 140.0, 400.0, 180.0, 46.0, 10.0, 0.22, 0.78, 1.0, 1.0)
FRectRounded(12, 680.0, 180.0, 180.0, 46.0, 10.0, 0.0, 0.0, 0.0, 0.0)
FRectSetEase(11, PBE_EASE_OUT_BACK)
FRectOnAnimDone(11, lambda eid, kind: print("Animazione completata su ID:", eid, kind))
FRectGoTo(11, 12, RECT_MOVE_X | RECT_MOVE_Y, 520.0)

# Testo multilinea con contorno, ombra, centratura e ritaglio GPU
FText(20, 140.0, 145.0, "Benvenuto in PyBitEngine v2! Scrivi sulla tastiera o premi A sul Gamepad.", "Segoe UI", 24.0, 0.96, 0.98, 1.0)
FTextSetMaxWidth(20, 400.0)
FTextSetAlign(20, PBE_TEXT_ALIGN_CENTER)
FTextSetLineSpacing(20, 1.28)
FTextOutline(20, 0.16, 0.04, 0.07, 0.14, 1.0)
FTextShadow(20, 2.0, 3.0, 0.0, 0.0, 0.0, 0.65, 0.12)
FTextClip(20, 1)
FTextSpace(20, PBE_SPACE_HUD); FTextZ(20, 120)

print("Misura testo:", FTextMeasure("PyBitEngine v2", "Segoe UI", 24.0, 400.0))
FSceneEndTag()

# Input testuale Unicode (Char Event) + Gamepad A + conferma chiusura finestra
typed = [""]
def on_char(ch):
    typed[0] = (typed[0] + ch)[-28:]
    FTextContent(20, "Input: " + typed[0])

FNewCharEvent(win, on_char)
FNewGamepadButtonEvent(0, PBE_GAMEPAD_A, lambda pressed: print("Gamepad A:", pressed))
FNewWindowCloseEvent(win, lambda: True)  # Restituisci False per annullare la chiusura!
FNewKeyEvent(EVENT_PRESS, KEY_F9, win, lambda: print("Memoria:", FEngineMemoryReport(dx)))
FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, lambda: (FSceneFreeTag(1), FWindowClose(win)))

FDx12Loop(dx)
FDx12Free(dx)
`,
  },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchWorkflows(
  query: string,
  category: WorkflowCategory | 'all' = 'all'
): GoalWorkflow[] {
  const pool =
    category === 'all'
      ? GOAL_WORKFLOWS
      : GOAL_WORKFLOWS.filter((wf) => wf.category === category);

  const q = normalizeText(query);
  if (!q) return pool;

  const tokens = q.split(' ').filter((t) => t.length >= 2);
  if (tokens.length === 0) return pool;

  const scored: Array<{ wf: GoalWorkflow; score: number }> = [];

  for (const wf of pool) {
    const titleNorm = normalizeText(wf.title);
    const goalNorm = normalizeText(wf.studentGoal);
    const whyNorm = normalizeText(wf.whyStepsMatter);
    const kwNorm = wf.keywords.map(normalizeText);
    const apisNorm = wf.steps.flatMap((s) => s.apis.map(normalizeText));
    const troubleNorm = normalizeText(
      wf.troubleshooting.map((t) => `${t.symptom} ${t.fix}`).join(' ')
    );

    let score = 0;
    if (titleNorm.includes(q)) score += 90;
    if (goalNorm.includes(q)) score += 70;
    if (kwNorm.some((k) => k === q)) score += 110;
    if (kwNorm.some((k) => k.includes(q) || q.includes(k))) score += 55;
    if (apisNorm.some((a) => a === q)) score += 100;

    let matchedTokens = 0;
    for (const tok of tokens) {
      let tokHit = false;
      if (titleNorm.includes(tok)) {
        score += 36;
        tokHit = true;
      }
      if (kwNorm.some((k) => k === tok)) {
        score += 40;
        tokHit = true;
      } else if (kwNorm.some((k) => k.includes(tok))) {
        score += 22;
        tokHit = true;
      }
      if (apisNorm.some((a) => a.includes(tok))) {
        score += 28;
        tokHit = true;
      }
      if (goalNorm.includes(tok)) {
        score += 18;
        tokHit = true;
      }
      if (whyNorm.includes(tok) || troubleNorm.includes(tok)) {
        score += 10;
        tokHit = true;
      }
      if (tokHit) matchedTokens += 1;
    }

    // Bonus when all query words match this workflow
    if (tokens.length >= 2 && matchedTokens === tokens.length) {
      score += 50;
    }

    if (score > 0) {
      scored.push({ wf, score });
    }
  }

  return scored.sort((a, b) => b.score - a.score).map((x) => x.wf);
}

/**
 * Helper to avoid recommending the exact same function as its own prerequisite/after step.
 */
function dedupeRefs(refs: DependencyApiRef[], selfName: string): DependencyApiRef[] {
  const seen = new Set<string>([selfName]);
  const out: DependencyApiRef[] = [];
  for (const r of refs) {
    if (!seen.has(r.name)) {
      seen.add(r.name);
      out.push(r);
    }
  }
  return out;
}

/**
 * Returns the exact prerequisite ("Prima") and companion ("Dopo / Insieme") dependency chain
 * for ANY of the 1,280 PyBitEngine functions so a student immediately knows what else
 * must be called for the function to produce the expected visible/audible result.
 */
export function getFunctionDependencyChain(fn: PbeFunction): FunctionDependencyChain {
  const n = fn.name;
  const mod = fn.module;
  const grp = fn.group;

  const isRect = mod === 'PBE_RECT';
  const isText = mod === 'PBE_TEXT';
  const isSprite = mod === 'PBE_SPRITE';
  const isLine = mod === 'PBE_LINE';
  const isMedia = mod === 'PBE_MEDIA';

  const isParticle = mod === 'PBE_PARTICLE';

  const creatorApi = isRect
    ? { name: 'FRect', reason: 'Crea prima il rettangolo con il suo ID univoco.' }
    : isText
      ? { name: 'FText', reason: 'Crea prima il testo con il suo ID univoco.' }
      : isSprite
        ? { name: 'FSprite', reason: 'Crea prima lo sprite caricando l’immagine con il suo ID.' }
        : isLine
          ? { name: 'FLine', reason: 'Crea prima la linea/percorso vettoriale con il suo ID.' }
          : isMedia
            ? { name: 'FMediaGifSprite', reason: 'Crea prima lo sprite GIF (dopo FMediaGifLoad) con il suo ID.' }
            : isParticle
              ? { name: 'FParticleEmitterCreate', reason: 'Crea prima l’emettitore particellare con il suo `emitter_id`.' }
              : null;

  const spaceApi = isRect
    ? 'FRectSpace'
    : isText
      ? 'FTextSpace'
      : isSprite
        ? 'FSpriteSpace'
        : isLine
          ? 'FLineSpace'
          : isMedia
            ? 'FMediaGifSpace'
            : isParticle
              ? 'FParticleEmitterSpace'
              : null;

  const materialApi = isRect
    ? 'FRectMaterial'
    : isText
      ? 'FTextMaterial'
      : isSprite
        ? 'FSpriteMaterial'
        : isLine
          ? 'FLineMaterial'
          : isMedia
            ? 'FMediaGifMaterial'
            : isParticle
              ? 'FParticleEmitterMaterial'
              : null;

  // 0A) PARTICLES (PBE_PARTICLE)
  if (isParticle) {
    const isCreate = /EmitterCreate/i.test(n);
    const isStartOrBurst = /EmitterStart|EmitterBurst/i.test(n);
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Apre la finestra Win32.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          ...(!isCreate ? [{ name: 'FParticleEmitterCreate', reason: 'Crea l’emettitore e alloca il pool di particelle SoA.' }] : []),
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(isCreate
            ? [
                { name: 'FParticleEmitterConfig', reason: 'Imposta angolo cono, velocità, durata di vita e rate di emissione.' },
                { name: 'FParticleEmitterColor', reason: 'Imposta sfumatura colore da nascita a dissolvenza.' },
                { name: 'FParticleEmitterBlend', reason: 'Usa `PBE_BLEND_ADDITIVE` per fuoco, scintille e magia.' },
              ]
            : []),
          ...(!isStartOrBurst
            ? [
                { name: 'FParticleEmitterStart', reason: 'Avvia l’emissione continua (oppure usa `FParticleEmitterBurst` per esplosioni).' },
              ]
            : []),
          { name: 'FDx12SetBloom', reason: 'Opzionale: aggiunge bagliore HDR sulle particelle additive.' },
          { name: 'FDx12Loop', reason: 'Avvia il tick C nativo che simula e disegna le particelle.' },
        ],
        n
      ),
      whyNeeded:
        '`PBE_PARTICLE` simula fino a migliaia di particelle nativamente in C (`pbe_particle.dll`): dopo `FParticleEmitterCreate` devi configurare forma/velocità e chiamare `FParticleEmitterStart` (flusso continuo) o `FParticleEmitterBurst` (esplosione singola).',
      ifNothingHappens: [
        'Hai chiamato `FParticleEmitterStart(id)` (con `rate > 0`) oppure `FParticleEmitterBurst(id, count)`?',
        'Se le luci dinamiche sono accese, imposta `FParticleEmitterMaterial(id, PBE_MATERIAL_UNLIT)` e `FParticleEmitterBlend(id, PBE_BLEND_ADDITIVE)`.',
      ],
      relatedWorkflowIds: ['native-particles-blend', 'particles-batch-max'],
    };
  }

  // 0B) TILEMAPS & ASYNC/HOT-RELOAD (PBE_SPRITE)
  if (isSprite && (/Tilemap/i.test(n) || /Preload|Reload/i.test(n))) {
    const isTilemap = /Tilemap/i.test(n);
    const isCreate = /TilemapCreate/i.test(n);
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Apre la finestra.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          ...(isTilemap ? [{ name: 'FSpriteLoad', reason: 'Carica il PNG tileset (atlas) per ottenere `tex_id`.' }] : []),
          ...(isTilemap && !isCreate ? [{ name: 'FTilemapCreate', reason: 'Crea prima la griglia tilemap con il suo `tilemap_id`.' }] : []),
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(isTilemap
            ? [
                { name: 'FTilemapSetRegion', reason: 'Popola intere aree della mappa in un colpo solo (`-1` = cella vuota).' },
                { name: 'FTilemapGetTile', reason: 'Legge il tassello in `(col, row)` in O(1) per collisioni piattaforma.' },
              ]
            : [
                { name: 'FSpritePreloadPending', reason: 'Verifica quante texture asincrone sono ancora in caricamento.' },
                { name: 'FSpriteTex', reason: 'Crea gli sprite condividendo la texture caricata.' },
              ]),
          { name: 'FDx12Loop', reason: 'Renderizza la tilemap con frustum culling automatico in GPU.' },
        ],
        n
      ),
      whyNeeded: isTilemap
        ? 'Le Tilemap native disegnano in GPU solo i tasselli visibili nella camera pescando da un unico atlas `tex_id` (`-1` lascia la cella trasparente).'
        : '`FSpritePreloadAsync` decodifica i PNG in background senza bloccare il frame, mentre `FSpriteReload`/`FSpriteReloadId` aggiorna le texture a caldo dal disco.',
      ifNothingHappens: isTilemap
        ? [
            'Verifica che `atlas_cols` e `atlas_rows` in `FTilemapCreate` corrispondano alla griglia reale del file PNG.',
            'Ricorda che una tilemap nasce vuota (`-1`): popola le celle con `FTilemapSetRegion` o `FTilemapSetTile`.',
          ]
        : ['Controlla che il percorso del file esista e che `FSpriteLoad` restituisca un `tex_id >= 0`.'],
      relatedWorkflowIds: ['tilemap-async-reload', 'sprites-gifs-audio'],
    };
  }

  // 0C) VIDEO PLAYER & ANIM LOAD (PBE_MEDIA)
  if (isMedia && (/Video|AnimLoad/i.test(n))) {
    const isVideoLoad = /VideoLoad/i.test(n);
    const isAnim = /AnimLoad/i.test(n);
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Apre la finestra Win32.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          ...(!isVideoLoad && !isAnim ? [{ name: 'FMediaVideoLoad', reason: 'Apre il file video MP4/WMV via Media Foundation e restituisce `video_id`.' }] : []),
        ],
        n
      ),
      afterApis: dedupeRefs(
        isAnim
          ? [
              { name: 'FMediaGifSprite', reason: 'Istanzia l’animazione GIF/APNG/WebP sullo schermo.' },
              { name: 'FDx12Loop', reason: 'Avanza automaticamente i frame in C.' },
            ]
          : [
              { name: 'FMediaVideoSprite', reason: 'Collega il video a uno sprite rettangolare nella scena.' },
              { name: 'FMediaVideoPlay', reason: 'Avvia la riproduzione (usa `FMediaVideoSetLoop` per il loop).' },
              { name: 'FDx12Loop', reason: 'Aggiorna i fotogrammi video in GPU.' },
            ],
        n
      ),
      whyNeeded: isAnim
        ? '`FMediaAnimLoad` rileva automaticamente GIF, APNG e WebP animati restituendo un `asset_id` compatibile con `FMediaGifSprite`.'
        : 'Il Video Player (`FMediaVideoLoad` → `FMediaVideoSprite` → `FMediaVideoPlay`) decodifica MP4 tramite Windows Media Foundation direttamente su una texture sprite DX12.',
      ifNothingHappens: [
        'Hai chiamato sia `FMediaVideoSprite` (per posizionarlo in scena) sia `FMediaVideoPlay(video_id)` (per avviarlo)?',
      ],
      relatedWorkflowIds: ['ui-pro-video-gamepad-tags', 'sprites-gifs-audio'],
    };
  }

  // 0D) CLIP RECT, BLEND, EASING, ONANIMDONE, COLLISION MASK, GETSTATE (SCENE EXTRAS)
  if (/Clip$|Blend$|SetEase$|OnAnimDone$|CollisionMask$|GetState$|Visible$/i.test(n) && creatorApi) {
    const isClip = /Clip$/i.test(n);
    const isEase = /SetEase$|OnAnimDone$/i.test(n);
    const isMask = /CollisionMask$/i.test(n);
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Apre la finestra.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          ...(isClip ? [{ name: 'FDx12ClipRect', reason: 'Definisce prima lo slot scissor `1..255` (slot `0` disattiva il ritaglio).' }] : []),
          creatorApi,
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(isEase ? [{ name: 'FRectGoTo', reason: 'Avvia una transizione C (es. `*GoTo`, `*TransparencyTo`) che userà la curva di easing.' }] : []),
          ...(isMask ? [{ name: 'FRectCollider', reason: 'I layer/mask filtrano le collisioni registrate su questo oggetto.' }] : []),
          { name: 'FDx12Loop', reason: 'Applica lo stato aggiornato durante il rendering DirectX 12.' },
        ],
        n
      ),
      whyNeeded: isClip
        ? 'Ritaglia l’oggetto in GPU dentro il rettangolo definito da `FDx12ClipRect(dx, clip_id, x, y, w, h)` (`clip_id = 0` rimuove il ritaglio).'
        : isEase
          ? 'Le curve `PBE_EASE_*` rendono elastiche e naturali le animazioni native C, mentre `OnAnimDone` notifica Python al completamento.'
          : isMask
            ? 'Le bitmask `(layer, mask)` filtrano le collisioni in C: due oggetti collidono solo se `(layerA & maskB) != 0` e `(layerB & maskA) != 0`.'
            : 'Modifica visibilità, blend mode (`ALPHA`/`ADDITIVE`/`MULTIPLY`) o legge lo stato live dell’entità in memoria C.',
      ifNothingHappens: [
        ...(isClip ? ['Controlla che `clip_id` sia tra `1` e `255` e che tu abbia chiamato `FDx12ClipRect(dx, clip_id, ...)` prima.'] : []),
        ...(isMask ? ['Ricorda che il controllo layer/mask è simmetrico su entrambi gli oggetti coinvolti nella collisione.'] : []),
        'Verifica che l’ID dell’oggetto esista già prima di chiamare questa funzione.',
      ],
      relatedWorkflowIds: isMask ? ['spatial-raycast-hierarchy', 'wasd-collisions'] : ['ui-pro-video-gamepad-tags', 'native-particles-blend'],
    };
  }

  // 0E) SCENE TAGS & ENGINE MEMORY REPORT (PBE_COMMON)
  if (mod === 'PBE_COMMON' && /SceneBeginTag|SceneEndTag|SceneFreeTag|SceneClear|EngineMemoryReport/i.test(n)) {
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Apre la finestra.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'FSceneBeginTag', reason: 'Apre un gruppo di tag prima di creare gli oggetti di un livello.' },
          { name: 'FSceneEndTag', reason: 'Chiude il tag corrente tornando al tag di default 0.' },
          { name: 'FSceneFreeTag', reason: 'Elimina in un colpo solo tutte le entità di tutti i moduli con quel tag.' },
          { name: 'FSceneClear', reason: 'Svuota completamente tutti i moduli della scena e fa memory trim.' },
        ],
        n
      ),
      whyNeeded:
        'Gli orchestratori di `PBE_COMMON` coordinano tutti i moduli contemporaneamente: `FSceneBeginTag`/`FSceneEndTag`/`FSceneFreeTag` gestiscono i cambi livello senza tracciare ID, `FSceneClear` azzera l’intero motore e `FEngineMemoryReport` aggrega la diagnostica RAM/VRAM.',
      ifNothingHappens: [
        'Chiama `FSceneBeginTag(tag)` PRIMA di creare gli oggetti che vuoi raggruppare e `FSceneEndTag()` subito dopo.',
      ],
      relatedWorkflowIds: ['ui-pro-video-gamepad-tags', 'minimal-starter'],
    };
  }

  // 1) MATERIAL (*Material*) — e.g. FTextMaterial, FRectMaterial, FSpriteMaterial, FLineMaterial, FMediaGifMaterial
  if (/Material/i.test(n) && creatorApi) {
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Apre la finestra Win32.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          { name: 'FDx12SetLighting', reason: 'Accende il sistema luci globale (con ambient basso, es. 0.15).' },
          { name: 'FDx12PointLight', reason: 'Aggiunge almeno una sorgente luminosa vicina all’oggetto.' },
          creatorApi,
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(spaceApi
            ? [{ name: spaceApi, reason: 'Sceglie se l’oggetto vive nel mondo illuminato (PBE_SPACE_WORLD) o nell’HUD fisso (PBE_SPACE_HUD).' }]
            : []),
          { name: 'FDx12SetToneMapping', reason: 'Evita che luci forti o colori neon brucino al bianco (ACES).' },
          { name: 'FDx12SetBloom', reason: 'Opzionale: aggiunge l’alone luminoso sui materiali UNLIT brillanti.' },
          { name: 'FDx12Loop', reason: 'Avvia il rendering continuo DirectX 12.' },
        ],
        n
      ),
      whyNeeded:
        'Impostare il materiale (`PBE_MATERIAL_LIT` o `PBE_MATERIAL_UNLIT`) ha effetto visibile SOLO quando il motore luci è stato acceso con `FDx12SetLighting` ed esiste almeno una luce (o un `ambient` ridotto). Per HUD e insegne neon che devono brillare al buio usa `PBE_MATERIAL_UNLIT` insieme allo spazio giusto.',
      ifNothingHappens: [
        'Hai acceso l’ambiente luci con `FDx12SetLighting(dx, True, 1.0, 1.0, 1.0, 0.15)`? Senza di esso tutti gli oggetti restano piatti.',
        'Per vedere un oggetto `PBE_MATERIAL_LIT` illuminato, posiziona almeno una `FDx12PointLight` o `FDx12SpotLight` vicino alle sue coordinate.',
        'Se l’oggetto è un testo HUD diventato scuro, imposta sia `PBE_MATERIAL_UNLIT` sia `PBE_SPACE_HUD`.',
      ],
      relatedWorkflowIds: ['text-lighting', 'spotlight-stealth'],
    };
  }

  // 2) SPACE (*Space*) — WORLD vs HUD
  if (/Space/i.test(n) && creatorApi) {
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Apre la finestra Win32.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          creatorApi,
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(materialApi
            ? [{ name: materialApi, reason: 'Se le luci sono accese, imposta PBE_MATERIAL_UNLIT sugli elementi HUD per mantenerli leggibili.' }]
            : []),
          { name: 'FDx12CameraFollow', reason: 'Muove la camera nel mondo: solo gli elementi PBE_SPACE_HUD restano fermi sullo schermo.' },
          { name: 'FNewWindowEvent', reason: 'Opzionale: riposiziona l’HUD sugli angoli reali quando arriva WINDOW_RESIZE.' },
          { name: 'FDx12Loop', reason: 'Avvia il loop grafico nativo.' },
        ],
        n
      ),
      whyNeeded:
        'Lo spazio (`PBE_SPACE_WORLD` vs `PBE_SPACE_HUD`) determina se l’oggetto segue la camera e lo zoom del mondo oppure resta inchiodato ai pixel della finestra. Se usi anche le luci, ricorda di abbinare `PBE_MATERIAL_UNLIT` agli elementi HUD.',
      ifNothingHappens: [
        'La differenza tra `WORLD` e `HUD` si vede appena sposti/zoomi la camera (`FDx12CameraFollow` o `FDx12CameraZoom`).',
        'Se un testo `PBE_SPACE_HUD` è scuro quando accendi le luci, aggiungi `PBE_MATERIAL_UNLIT`.',
      ],
      relatedWorkflowIds: ['camera-hud-mouse', 'text-lighting', 'multi-pc-scaling'],
    };
  }

  // 3) EXTRUDE (*Extrude*) — 2.5D thickness
  if (/Extrude/i.test(n) && creatorApi) {
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Apre la finestra.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          { name: 'FDx12SetYSort', reason: 'Attiva lo Y-Sort così gli oggetti davanti coprono in modo naturale quelli dietro.' },
          creatorApi,
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'FRectZ', reason: 'Imposta Z negativo (es. -10) sul pavimento così lo Y-Sort non lo disegna sopra gli oggetti estrusi.' },
          { name: 'FDx12SetLighting', reason: 'Opzionale: accende le luci per esaltare ancora di più i volumi 2.5D.' },
          { name: 'FDx12Loop', reason: 'Avvia il rendering.' },
        ],
        n
      ),
      whyNeeded:
        'L’estrusione crea subito le pareti 2.5D dell’oggetto, ma in una vera scena con più muri o personaggi va abbinata a `FDx12SetYSort(dx, True)` e a un pavimento con Z negativo (`FRectZ(id, -10)`) per evitare sovrapposizioni errate.',
      ifNothingHappens: [
        'Controlla che `height` sia maggiore di `0.0` (es. `height=36.0`) e che l’oggetto sia visibile dentro la finestra.',
        'Se il pavimento copre l’estrusione, porta il pavimento su un livello Z più basso (`FRectZ(pav_id, -10)`).',
      ],
      relatedWorkflowIds: ['extrude-25d'],
    };
  }

  // 4) NORMAL MAP (*NormalMap*)
  if (/NormalMap/i.test(n)) {
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          { name: 'FSprite', reason: 'Crea prima lo sprite a cui applicare i rilievi.' },
          { name: 'FSpriteNormalMapLoad', reason: 'Carica in GPU la texture Normal Map PNG e ottiene il suo `normal_tex_id`.' },
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'FSpriteNormalMap', reason: 'Associa `normal_tex_id` allo sprite desiderato.' },
          { name: 'FDx12SetLighting', reason: 'Obbligatorio: attiva le luci dinamiche, altrimenti la Normal Map resta inattiva.' },
          { name: 'FDx12PointLight', reason: 'Aggiunge una luce che colpisce lateralmente i rilievi della Normal Map.' },
          { name: 'FDx12Loop', reason: 'Avvia il motore.' },
        ],
        n
      ),
      whyNeeded:
        'Una Normal Map memorizza le inclinazioni microscopiche della superficie: senza una luce attiva (`FDx12SetLighting` + `FDx12PointLight` o `FDx12SpotLight`) la GPU non ha nessun raggio da riflettere e lo sprite appare piatto.',
      ifNothingHappens: [
        'Verifica che `FSpriteNormalMapLoad` abbia restituito un ID `>= 0` (percorso file valido).',
        'Accendi `FDx12SetLighting(dx, True, ...)` e aggiungi almeno una `FDx12PointLight` vicina allo sprite con `FSpriteMaterial(..., PBE_MATERIAL_LIT)`.',
      ],
      relatedWorkflowIds: ['extrude-25d', 'spotlight-stealth'],
    };
  }

  // 5) DX12 LIGHTING (FDx12SetLighting / PointLight / SpotLight)
  if (mod === 'PBE_DX12' && grp === 'Illuminazione 2D') {
    const isGlobal = /SetLighting/i.test(n);
    const isAttach = /Attach/i.test(n);
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Crea la finestra Win32.' },
          { name: 'FDx12Init', reason: 'Restituisce il contesto `dx` richiesto come primo argomento.' },
          ...(!isGlobal
            ? [{ name: 'FDx12SetLighting', reason: 'Accende il sistema luci globale (con ambient basso, es. 0.15).' }]
            : []),
          ...(isAttach
            ? [
                { name: 'FRect', reason: 'Crea prima l’oggetto bersaglio a cui agganciare la luce.' },
                { name: 'FDx12PointLight', reason: 'Crea prima la luce con lo stesso `light_id` da agganciare.' },
              ]
            : []),
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(isGlobal
            ? [{ name: 'FDx12PointLight', reason: 'Aggiunge almeno una luce, altrimenti con ambient basso tutta la scena resta al buio.' }]
            : []),
          { name: 'FTextMaterial', reason: 'Imposta PBE_MATERIAL_LIT sugli oggetti da illuminare e PBE_MATERIAL_UNLIT su HUD/neon.' },
          { name: 'FDx12SetToneMapping', reason: 'Mantiene morbidi i colori intensi quando si sommano più luci (ACES).' },
          { name: 'FDx12SetShadows', reason: 'Opzionale: attiva ombre morbide agganciando i blocker agli ostacoli.' },
          { name: 'FDx12Loop', reason: 'Avvia il loop grafico.' },
        ],
        n
      ),
      whyNeeded:
        'L’illuminazione 2D è una catena a 3 anelli: `FDx12SetLighting` accende il sistema e regola il buio (`ambient`), le luci (`FDx12PointLight`/`FDx12SpotLight`) emettono luce nello spazio mondo, e i materiali (`*Material`) scelgono chi reagisce (`LIT`) e chi resta sempre luminoso (`UNLIT`, come l’HUD).',
      ifNothingHappens: [
        'Assicurati di aver chiamato `FDx12SetLighting(dx, True, 1.0, 1.0, 1.0, 0.15)`: senza questo passo le luci non vengono calcolate.',
        'Metti un pavimento o uno sfondo (`FRect` con `FRectZ(id, -10)`) dietro agli oggetti: sul nero assoluto una luce non si vede!',
        'Controlla che `radius` e coordinate `(x, y)` della luce raggiungano gli oggetti che vuoi illuminare.',
      ],
      relatedWorkflowIds: ['text-lighting', 'spotlight-stealth', 'shadows-scene'],
    };
  }

  // 6) DX12 SHADOWS
  if (mod === 'PBE_DX12' && grp === 'Ombre 2D e Blocker') {
    const isGlobal = /SetShadows/i.test(n);
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          { name: 'FDx12SetLighting', reason: 'Attiva le luci (senza luci non esistono ombre).' },
          { name: 'FDx12PointLight', reason: 'Posiziona almeno una luce che genera i raggi da bloccare.' },
          ...(!isGlobal
            ? [
                { name: 'FDx12SetShadows', reason: 'Abilita il pass ombre in GPU prima di agganciare i blocker.' },
                { name: 'FRect', reason: 'Crea l’oggetto ostacolo (o Sprite/Line) a cui agganciare il blocker.' },
              ]
            : []),
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(isGlobal
            ? [{ name: 'FDx12ShadowBlockerAttach', reason: 'Obbligatorio: dichiara quali muri/oggetti bloccano la luce.' }]
            : []),
          { name: 'FRectZ', reason: 'Metti un pavimento dietro gli ostacoli (Z = -10) su cui l’ombra possa proiettarsi.' },
          { name: 'FDx12Loop', reason: 'Avvia il rendering.' },
        ],
        n
      ),
      whyNeeded:
        'Le ombre richiedono contemporaneamente luci accese (`FDx12SetLighting` + una luce), pass ombre abilitato (`FDx12SetShadows`), almeno un blocker agganciato (`FDx12ShadowBlocker*`) e un pavimento chiaro/visibile su cui l’ombra si possa vedere.',
      ifNothingHappens: [
        'Hai chiamato sia `FDx12SetShadows(dx, 1, 8.0)` sia `FDx12ShadowBlockerAttach(...)`?',
        'C’è un pavimento `PBE_MATERIAL_LIT` dietro gli ostacoli? Sul nero puro l’ombra non è distinguibile.',
      ],
      relatedWorkflowIds: ['shadows-scene'],
    };
  }

  // 7) DX12 REFLECTIONS
  if (mod === 'PBE_DX12' && grp === 'Riflessi Planari') {
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          { name: 'FRect', reason: 'Crea prima gli oggetti/sfondi posizionati SOPRA la riva da riflettere.' },
          { name: 'FText', reason: 'Opzionale: insegne o testi sopra la riva da vedere riflessi nell’acqua.' },
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'FDx12SetBloom', reason: 'Opzionale: fa brillare i riflessi delle luci sull’acqua.' },
          { name: 'FDx12Loop', reason: 'Avvia il motore.' },
        ],
        n
      ),
      whyNeeded:
        'Le superfici riflettenti specchiano in tempo reale gli elementi della scena che si trovano al di sopra del loro bordo superiore (`y`) entro `fade_distance`.',
      ifNothingHappens: [
        'Controlla che ci siano oggetti visibili *sopra* la coordinata `y` della superficie riflettente entro `fade_distance`.',
        'Verifica che `opacity` sia > `0.15` (es. `0.45–0.65`).',
      ],
      relatedWorkflowIds: ['water-reflections'],
    };
  }

  // 8) DX12 POST-PROCESSING (Bloom / ToneMapping / Exposure / Vignette / YSort)
  if (mod === 'PBE_DX12' && grp === 'Post-Processing GPU') {
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Crea la finestra Win32.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12 e restituisce `dx`.' },
          { name: 'FRect', reason: 'Popola la scena con elementi visibili su cui applicare il post-processing.' },
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'FDx12SetToneMapping', reason: 'Abbina sempre ACES Tone Mapping al Bloom per colori HDR puliti.' },
          { name: 'FDx12SetBloom', reason: 'Aggiunge alone luminoso attorno a oggetti luminosi o `UNLIT`.' },
          { name: 'FDx12SetLighting', reason: 'Opzionale: combina il post-processing con luci dinamiche HDR.' },
          { name: 'FDx12Loop', reason: 'Avvia il motore grafico.' },
        ],
        n
      ),
      whyNeeded:
        'Il post-processing GPU (Bloom, Tone Mapping, Vignette) lavora sull’immagine finale HDR: per notare il Bloom servono colori chiari o luci con `intensity > 1.2` superiori a `threshold`, preferibilmente insieme a `FDx12SetToneMapping(dx, PBE_TONEMAP_ACES)`.',
      ifNothingHappens: [
        'Nel Bloom, se `threshold` è troppo alto (es. `1.0`) e non hai luci HDR, nessun pixel supera la soglia: prova `threshold=0.72, intensity=0.85`.',
      ],
      relatedWorkflowIds: ['text-lighting', 'vector-laser-bloom', 'water-reflections'],
    };
  }

  // 9) DX12 CAMERA & PARALLAX
  if (mod === 'PBE_DX12' && grp === 'Camera 2D e Parallasse') {
    const isScreenToWorld = /ScreenToWorld/i.test(n);
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Crea la finestra.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          ...(isScreenToWorld
            ? [{ name: 'FNewMouseEvent', reason: 'Riceve le coordinate schermo `(mx, my)` del clic da convertire.' }]
            : [{ name: 'FRect', reason: 'Crea il personaggio/mappa nello spazio mondo (PBE_SPACE_WORLD).' }]),
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'FTextSpace', reason: 'Sposta punteggi e menu in PBE_SPACE_HUD così non scappano quando la camera si muove.' },
          { name: 'FDx12CameraBounds', reason: 'Limita la camera ai bordi reali della mappa.' },
          { name: 'FDx12ScreenToWorld', reason: 'Converte i clic del mouse in coordinate del mondo anche con camera spostata o zoomata.' },
          { name: 'FDx12Loop', reason: 'Avvia il motore.' },
        ],
        n
      ),
      whyNeeded:
        'Quando muovi o zoomi la camera, tutto ciò che è in `PBE_SPACE_WORLD` si sposta: ricordati sempre di mettere l’interfaccia in `PBE_SPACE_HUD` e di convertire i clic del mouse con `FDx12ScreenToWorld`.',
      ifNothingHappens: [
        'Se un oggetto non si muove con la camera, controlla di non averlo messo in `PBE_SPACE_HUD`.',
        'In `FDx12CameraFollow`, assicurati di passare la costante tipo giusta (`PBE_WORLD_RECT`, `PBE_WORLD_SPRITE`...) e un `target_id` già creato.',
      ],
      relatedWorkflowIds: ['camera-hud-mouse', 'multi-pc-scaling'],
    };
  }

  // 10) COLLIDERS (*Collider*)
  if (/Collider/i.test(n)) {
    const isWindowCol = /WindowCollider/i.test(n);
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Crea la finestra (richiesta da *WindowCollider).' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          ...(creatorApi ? [creatorApi] : [{ name: 'FRect', reason: 'Crea entrambi gli oggetti prima di registrarne la collisione.' }]),
          ...(!isWindowCol
            ? [{ name: 'FRectMoving', reason: 'Muove l’oggetto con la fisica nativa C (Swept-AABB anti-tunneling).' }]
            : []),
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'FRectColliderStop', reason: 'Disattiva la collisione quando un oggetto viene distrutto o raccolto.' },
          { name: 'FWorldIntersects', reason: 'Alternativa per controllare 10+ oggetti diversi senza il limite di 1 slot sorgente.' },
          { name: 'FDx12Loop', reason: 'Esegue i controlli di collisione in C ad ogni frame.' },
        ],
        n
      ),
      whyNeeded:
        'Due regole fondamentali dei collider C: (1) entrambi gli ID devono esistere già; (2) in `*Collider` / `*ColliderStatic`, lasciare `color=None` **nasconde automaticamente** il 2° oggetto (come hitbox invisibile), e ogni sorgente `id` ha **1 solo slot attivo** (una seconda chiamata sullo stesso `id` sostituisce la prima).',
      ifNothingHappens: [
        'Il secondo oggetto è scomparso? Passa `color=(r, g, b, a)` per lasciarlo visibile!',
        'Hai 5 muri ma funziona solo l’ultimo? Registra ogni muro come sorgente (`FRectColliderStatic(muro_id, player_id, cb, color=...)`) oppure usa la versione `*Batch`.',
      ],
      relatedWorkflowIds: ['wasd-collisions'],
    };
  }

  // 11) MOVEMENT & NATIVE ANIMATIONS (*Moving* / *Stop* / *Follow*)
  if (/(Moving|Follow|MoveStop|RectStop|TextStop|SpriteStop|LineStop|MediaGifStop)/i.test(n)) {
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Apre la finestra.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          ...(creatorApi ? [creatorApi] : [{ name: 'FRect', reason: 'Crea l’oggetto prima di avviarlo in movimento.' }]),
          { name: 'FNewKeyEvent', reason: 'Collega i tasti PRESS/RELEASE per avviare e fermare il movimento.' },
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'FRectStop', reason: 'Ferma l’oggetto al rilascio del tasto (`EVENT_RELEASE`).' },
          { name: 'FNewWindowEvent', reason: 'Ascolta `WINDOW_INACTIVE` per fermare il moto se l’utente fa Alt+Tab.' },
          { name: 'FRectWindowCollider', reason: 'Impedisce all’oggetto in movimento di uscire dalla finestra.' },
          { name: 'FDx12Loop', reason: 'Integra il movimento in C ad ogni frame.' },
        ],
        n
      ),
      whyNeeded:
        'Il movimento nativo (`*Moving`, `*Follow`) gira interamente nel motore C senza `while True`: va abbinato a `FNewKeyEvent` (`EVENT_PRESS` + `EVENT_RELEASE`), a `*Stop` e a `FNewWindowEvent(WINDOW_INACTIVE)` per evitare che i tasti restino incastrati.',
      ifNothingHappens: [
        'Controlla l’ordine dei parametri: in `FRectMoving(id, mask, speed)` la maschera (`RECT_MOVE_X` o `RECT_MOVE_Y`) è il 2° argomento e la velocità in px/s è il 3°!',
        'Assicurati che `FDx12Loop(dx)` venga chiamato alla fine dello script.',
      ],
      relatedWorkflowIds: ['wasd-collisions', 'camera-hud-mouse'],
    };
  }

  // 12) LINE STYLING (FLineDash / FLineGradient / FLineStyle)
  if (isLine && grp === 'Aspetto, Stile e Colore') {
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Crea la finestra.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          { name: 'FLinePath', reason: 'Crea prima il tracciato della linea (o FLine / FLinePolyline) con il suo ID.' },
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'FLineMaterial', reason: 'Imposta PBE_MATERIAL_UNLIT per un laser sempre acceso anche al buio.' },
          { name: 'FDx12SetBloom', reason: 'Aggiunge l’alone neon attorno alla linea.' },
          { name: 'FDx12Loop', reason: 'Avvia il motore.' },
        ],
        n
      ),
      whyNeeded:
        'Stile, tratteggio e gradiente si applicano sempre a una linea già creata (`FLine`, `FLinePath` o `FLinePolyline`). Per ottenere un effetto laser/neon al buio, abbinali a `FLineMaterial(id, PBE_MATERIAL_UNLIT)` + `FDx12SetBloom`.',
      ifNothingHappens: [
        'In `FLineGradient`, passa sempre una lista di coppie `(offset, (r, g, b, a))` con offset da `0.0` a `1.0`.',
        'Verifica che la linea abbia uno spessore `width >= 2.0` per rendere ben visibili punte, tratteggi e sfumature.',
      ],
      relatedWorkflowIds: ['vector-laser-bloom'],
    };
  }

  // 13) TEXT COUNTER
  if (/Counter/i.test(n) && isText) {
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Crea la finestra.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          { name: 'FText', reason: 'Crea prima l’oggetto testo con il suo ID, font, posizione e colore.' },
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'FTextSpace', reason: 'Imposta PBE_SPACE_HUD così il punteggio resta fisso in alto.' },
          { name: 'FTextMaterial', reason: 'Se usi le luci, imposta PBE_MATERIAL_UNLIT così il punteggio resta luminoso.' },
          { name: 'FDx12Loop', reason: 'Avvia il motore.' },
        ],
        n
      ),
      whyNeeded:
        '`FTextCounter` aggiorna un testo già creato con `FText`: la stringa `format` deve contenere `{}` (es. `"Punti: {}"`) nel punto dove inserire il numero.',
      ifNothingHappens: [
        'Controlla di aver incluso `{}` dentro `format` (es. `"Stelle: {}"`) e di aver creato prima `FText(id, ...)`.',
        'Per azzerare o aggiornare il valore, richiama semplicemente `FTextCounter(id, "Stelle: {}", value=nuovo_valore)`.',
      ],
      relatedWorkflowIds: ['ui-buttons-counters', 'text-lighting'],
    };
  }

  // 14) AUDIO (PBE_AUDIO)
  if (mod === 'PBE_AUDIO') {
    const isInit = /AudioInit/i.test(n);
    const isLoad = /Load/i.test(n);
    return {
      beforeApis: dedupeRefs(
        [
          ...(!isInit ? [{ name: 'FAudioInit', reason: 'Obbligatorio: inizializza il motore XAudio2 prima di ogni altra chiamata audio.' }] : []),
          ...(!isInit && !isLoad ? [{ name: 'FAudioLoadWav', reason: 'Carica la traccia WAV (o FAudioLoadMp3) per ottenere `track_id`.' }] : []),
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(isInit ? [{ name: 'FAudioLoadWav', reason: 'Carica effetti WAV o musica MP3 (FAudioLoadMp3).' }] : []),
          ...(isInit || isLoad
            ? [
                { name: 'FAudioStart', reason: 'Avvia musica di sottofondo continua (`loop=True`).' },
                { name: 'FAudioPlayOneShot', reason: 'Riproduce effetti brevi sovrapponibili (spari, salti, monete).' },
              ]
            : []),
          { name: 'FAudioShutdown', reason: 'Chiude pulitamente il backend XAudio2 alla fine dello script.' },
        ],
        n
      ),
      whyNeeded:
        'Tutte le funzioni di `PBE_AUDIO` dipendono da `FAudioInit()` chiamato una volta all’inizio e da un `track_id` caricato con `FAudioLoadWav`/`FAudioLoadMp3`. Per effetti rapidi che si sovrappongono usa sempre `FAudioPlayOneShot`.',
      ifNothingHappens: [
        'Hai chiamato `FAudioInit()` prima di caricare il file?',
        'Controlla che `FAudioLoadWav` / `FAudioLoadMp3` restituisca un ID `>= 0` (altrimenti il percorso del file non è stato trovato).',
      ],
      relatedWorkflowIds: ['sprites-gifs-audio'],
    };
  }

  // 15) MEDIA GIF (PBE_MEDIA)
  if (isMedia) {
    const isLoad = /GifLoad/i.test(n);
    const isCreate = /GifSprite/i.test(n);
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Crea la finestra.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          ...(!isLoad ? [{ name: 'FMediaGifLoad', reason: 'Decodifica prima il file `.gif` e restituisce `asset_id`.' }] : []),
          ...(!isLoad && !isCreate ? [{ name: 'FMediaGifSprite', reason: 'Istanzia la GIF sullo schermo con un `sprite_id`.' }] : []),
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(isLoad ? [{ name: 'FMediaGifSprite', reason: 'Posiziona sullo schermo l’asset GIF appena caricato.' }] : []),
          { name: 'FMediaGifSetSpeed', reason: 'Regola la velocità di riproduzione dell’animazione GIF.' },
          { name: 'FDx12Loop', reason: 'Avanza automaticamente i frame della GIF in C.' },
        ],
        n
      ),
      whyNeeded:
        'Una GIF usa due ID distinti: prima `asset_id = FMediaGifLoad("file.gif")` carica i frame in memoria, poi `FMediaGifSprite(sprite_id, asset_id, ...)` la disegna nella scena (anche più volte riutilizzando lo stesso `asset_id`).',
      ifNothingHappens: [
        'Controlla che `FMediaGifLoad` abbia restituito un `asset_id >= 0` e di aver passato quello (non il percorso stringa!) a `FMediaGifSprite`.',
      ],
      relatedWorkflowIds: ['sprites-gifs-audio'],
    };
  }

  // 16) WORLD (PBE_WORLD — Orbits, Chains, Attach, Spatial Queries, Raycast, Intersects)
  if (mod === 'PBE_WORLD') {
    const isOrbit = /Orbit/i.test(n);
    const isChain = /Chain/i.test(n);
    const isAttach = /Attach|Detach/i.test(n);
    const isQueryOrRay = /Query|Raycast/i.test(n);
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Crea la finestra.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          { name: 'FRect', reason: 'Crea PRIMA tutti gli oggetti coinvolti (genitore, figli, bersagli o segmenti) con FRect/FSprite/FText/FLine.' },
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(isOrbit ? [{ name: 'FWorldOrbitStop', reason: 'Ferma l’orbita quando uno scudo/satellite viene distrutto.' }] : []),
          ...(isAttach ? [{ name: 'FWorldDetach', reason: 'Scollega il figlio dal genitore quando serve (es. torretta distrutta).' }] : []),
          ...(isQueryOrRay ? [{ name: 'FWorldRaycastAll', reason: 'Ottiene tutti gli impatti lungo un raggio ordinati per distanza.' }] : []),
          ...(isChain
            ? [
                { name: 'FWorldChainAppend', reason: 'Allunga la catena a runtime (es. quando il serpente mangia una mela).' },
                { name: 'FWorldChainRemove', reason: 'Rimuove la catena quando la partita ricomincia.' },
              ]
            : []),
          { name: 'FDx12Loop', reason: 'Aggiorna automaticamente orbite, gerarchie e catene in C ad ogni frame.' },
        ],
        n
      ),
      whyNeeded: isAttach
        ? '`FWorldAttach` crea una gerarchia parent-child nativa in C (`PBE_ATTACH_POS`, `PBE_ATTACH_ROT`, `PBE_ATTACH_ALL`): muovendo o ruotando il genitore, il figlio segue automaticamente.'
        : isQueryOrRay
          ? 'Le Spatial Query (`FWorldQueryCircle`, `FWorldQueryRect`) e i Raycast (`FWorldRaycast`, `FWorldRaycastAll`) interrogano la scena in C filtrando per bitmask `PBE_QUERY_*`.'
          : '`PBE_WORLD` collega oggetti già esistenti di qualsiasi tipo (`PBE_WORLD_RECT`, `PBE_WORLD_SPRITE`, `PBE_WORLD_TEXT`, `PBE_WORLD_LINE`). Usa `FWorldOrbitDeg` (o `degrees=True`) se pensi in gradi al secondo!',
      ifNothingHappens: [
        'Verifica di aver creato tutti gli ID coinvolti PRIMA di chiamare questa funzione.',
        ...(isQueryOrRay
          ? ['Controlla che `type_mask` includa il tipo reale dei bersagli (`PBE_QUERY_RECT`, `PBE_QUERY_SPRITE`, `PBE_QUERY_ALL`).']
          : ['Usa la costante `PBE_WORLD_*` corrispondente al tipo reale dell’oggetto; su `FWorldOrbit` passa `degrees=True` o usa `FWorldOrbitDeg` se lavori in gradi.']),
      ],
      relatedWorkflowIds: isAttach || isQueryOrRay ? ['spatial-raycast-hierarchy'] : isOrbit || isChain ? ['orbits-chains'] : ['wasd-collisions', 'spatial-raycast-hierarchy'],
    };
  }

  // 17) EVENTS (PBE_EVENT)
  if (mod === 'PBE_EVENT') {
    const isWidget =
      /Widget|(Rect|Text|Sprite|MediaGif|Line)Mouse/i.test(n) || grp === 'Eventi Mouse su Widget';
    const isMousePolling = /MousePos|WidgetHitTest|WidgetIsHovered/i.test(n);
    const isMouse = /Mouse/i.test(n);
    const widgetCreator = /TextMouse/i.test(n)
      ? { name: 'FText', reason: 'Crea prima l’oggetto testo con il suo `text_id`.' }
      : /SpriteMouse/i.test(n)
        ? { name: 'FSprite', reason: 'Crea prima lo sprite con il suo `sprite_id`.' }
        : /MediaGifMouse/i.test(n)
          ? { name: 'FMediaGifLoad', reason: 'Carica prima la GIF e istanziala con `FMediaGifSprite`.' }
          : /LineMouse/i.test(n)
            ? { name: 'FLine', reason: 'Crea prima la linea/polilinea con il suo `line_id`.' }
            : { name: 'FRect', reason: 'Crea prima il widget (Rect/Text/Sprite/MediaGif/Line) con il suo ID.' };
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Crea la finestra target a cui agganciare gli eventi.' },
          { name: 'FDx12Init', reason: 'Inizializza il loop grafico che smista gli eventi Win32.' },
          ...(isWidget ? [widgetCreator] : []),
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(isWidget
            ? [
                {
                  name: 'FWindowSetCursor',
                  reason: 'Opzionale: imposta `PBE_CURSOR_HAND` in Enter e `FWindowResetCursor` in Leave.',
                },
                {
                  name: 'FEventWidgetIsHovered',
                  reason: 'Interroga in qualsiasi momento se il widget è sotto il puntatore (camera + parallasse Z).',
                },
              ]
            : []),
          ...(isMouse && !isWidget
            ? [
                {
                  name: 'FDx12ScreenToWorld',
                  reason: 'Converte `(mx, my)` della finestra in coordinate mondo se usi camera/zoom.',
                },
                {
                  name: 'FEventMousePos',
                  reason: 'Legge l’ultima posizione `(x, y)` del mouse anche fuori da una callback.',
                },
              ]
            : []),
          { name: 'FNewWindowEvent', reason: 'Ascolta `WINDOW_INACTIVE` / `WINDOW_RESIZE` per input e proporzioni sicure.' },
          { name: 'FDx12Loop', reason: 'Avvia la pompa messaggi nativa: senza FDx12Loop le callback non scattano mai!' },
        ],
        n
      ),
      whyNeeded: isMousePolling
        ? 'Le API di polling mouse/widget di `PBE_EVENT` interrogano in C la posizione client del cursore e l’hit-test esatto sui widget (già compensato per `PBE_SPACE_HUD`/`WORLD`, camera, zoom e parallasse Z).'
        : 'Gli eventi PyBitEngine sono callback native invocate dentro `FDx12Loop(dx)`: registrano la risposta a tastiera, mouse su finestra, mouse su singoli widget (con `MouseLeave` sempre prima di `MouseEnter`) o finestra prima di entrare nel loop.',
      ifNothingHappens: [
        'Assicurati di chiamare `FDx12Loop(dx)` dopo aver registrato gli eventi e di chiamare le API `PBE_EVENT` dal thread principale che ha creato la finestra.',
        'Nei widget mouse generici (`FNewWidgetMouse*`), usa `PBE_WIDGET_RECT`, `PBE_WIDGET_TEXT`, `PBE_WIDGET_SPRITE`, `PBE_WIDGET_MEDIA` o `PBE_WIDGET_LINE` (oppure usa le scorciatoie tipizzate `FNewRectMouse*`, `FNewSpriteMouse*`, ecc.).',
      ],
      relatedWorkflowIds: isWidget
        ? ['ui-buttons-counters']
        : isMouse
          ? ['camera-hud-mouse', 'ui-buttons-counters']
          : ['wasd-collisions', 'multi-pc-scaling'],
    };
  }

  // 18) WINDOW (PBE_WINDOW)
  if (mod === 'PBE_WINDOW') {
    const isCreate = n === 'FWindow' || n === 'Window';
    const isTransparent = /Transparent/i.test(n);
    const isCursor = /Cursor/i.test(n) || grp === 'Cursore del Mouse';
    return {
      beforeApis: dedupeRefs(
        [...(!isCreate ? [{ name: 'FWindow', reason: 'Crea prima la finestra e ottiene il suo `HWND`.' }] : [])],
        n
      ),
      afterApis: dedupeRefs(
        [
          ...(isCursor
            ? [
                {
                  name: 'FNewRectMouseEnterEvent',
                  reason: 'Abbina `FWindowSetCursor(win, PBE_CURSOR_HAND)` all’hover su un pulsante.',
                },
                {
                  name: 'FWindowResetCursor',
                  reason: 'Ripristina la freccia di sistema (`PBE_CURSOR_ARROW`) all’uscita dal widget.',
                },
              ]
            : []),
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12 sulla finestra appena creata.' },
          ...(isTransparent
            ? [{ name: 'FNewKeyEvent', reason: 'Aggiungi ESC -> FWindowClose se usi PBE_BORDERLESS senza pulsante X.' }]
            : [{ name: 'FNewWindowEvent', reason: 'Opzionale: reagisce a WINDOW_RESIZE per scalare la scena su qualsiasi monitor.' }]),
          { name: 'FDx12Loop', reason: 'Mantiene aperta la finestra e disegna i frame.' },
          { name: 'FDx12Free', reason: 'Libera la GPU dopo la chiusura.' },
        ],
        n
      ),
      whyNeeded: isCursor
        ? 'Le API Cursore di `PBE_WINDOW` cambiano il puntatore Win32 della finestra (`PBE_CURSOR_*`, oppure file `.cur`/`.ani`) gestendo automaticamente `WM_SETCURSOR`. Ricorda che `0` è `ERROR_SUCCESS` in Win32 e che `PBE_CURSOR_ARROW == 0` (confronta `FWindowGetCursor(win) is None`, mai `if not ...`).'
        : '`FWindow` crea solo la finestra vuota di Windows: per vedere grafica, testi o luci devi sempre passare `win` a `FDx12Init(win, ...)` e chiudere lo script con `FDx12Loop(dx)`.',
      ifNothingHappens: isCursor
        ? [
            'Controlla il codice Win32 restituito (`0 == ERROR_SUCCESS`, non `True`/`False`): `87` indica parametro/costante invalida, `1400` indica HWND non valido.',
            'Per `FWindowGetCursor(win)`, usa `if cur is None:` perché `PBE_CURSOR_ARROW` vale `0`!',
          ]
        : [
            'Se la finestra si apre e si chiude in un istante, manca `FDx12Loop(dx)` alla fine del programma.',
          ],
      relatedWorkflowIds: isTransparent
        ? ['desktop-overlay']
        : isCursor
          ? ['ui-buttons-counters', 'minimal-starter']
          : ['minimal-starter', 'multi-pc-scaling'],
    };
  }

  // 19) PACK & COMMON & MAX·BATCH / HIGH-PERF LANES
  if (mod === 'PBE_PACK' || mod === 'PBE_COMMON' || fn.isBatch || grp === 'Corsie Dati Ad Alte Prestazioni') {
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Crea la finestra.' },
          { name: 'FDx12Init', reason: 'Inizializza DirectX 12.' },
          { name: 'FDx12SetRectFormat', reason: 'Opzionale: imposta il formato GPU compatto SoA per decine di migliaia di elementi.' },
          { name: 'NewFloats', reason: 'Alloca buffer C contigui una sola volta fuori dal loop (corsia MAX).' },
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'PackGridXY', reason: 'Riempie coordinate in C/SIMD senza cicli Python.' },
          { name: 'RectBatchRangeXYFast', reason: 'Invia migliaia di elementi in una sola chiamata C alla GPU.' },
          { name: 'FDx12SetProfiling', reason: 'Opzionale: misura i tempi reali in nanosecondi con FDx12ProfileNs.' },
          { name: 'FDx12Loop', reason: 'Avvia il motore grafico.' },
        ],
        n
      ),
      whyNeeded:
        'Le corsie `BATCH`, `MAX` e `PBE_PACK` lavorano insieme: allochi i buffer C una volta sola (`NewFloats`/`NewColors`), li riempi in C (`Pack*`), e invii migliaia di oggetti in una sola chiamata GPU (`*Batch*` / `*Range*`).',
      ifNothingHappens: [
        'Nelle funzioni `MAX` (senza `F` davanti) passa tutti i parametri posizionali e buffer `ctypes` creati da `New*` (mai liste Python).',
        'Assicurati che `count` corrisponda esattamente alla dimensione dei buffer allocati.',
      ],
      relatedWorkflowIds: ['particles-batch-max'],
    };
  }

  // 20) DX12 LIFECYCLE / PROFILER / GPU LANES
  if (mod === 'PBE_DX12') {
    const isProfiler = grp === 'Profiler e Diagnostica';
    return {
      beforeApis: dedupeRefs(
        [
          { name: 'FWindow', reason: 'Crea la finestra Win32 da passare a FDx12Init.' },
          ...(n !== 'FDx12Init' && n !== 'Dx12Init'
            ? [{ name: 'FDx12Init', reason: 'Inizializza DirectX 12 e restituisce il contesto `dx`.' }]
            : []),
          ...(isProfiler && !/SetProfiling/i.test(n)
            ? [{ name: 'FDx12SetProfiling', reason: 'Abilita la raccolta dei tempi GPU/CPU prima di leggerli.' }]
            : []),
        ],
        n
      ),
      afterApis: dedupeRefs(
        [
          { name: 'FRect', reason: 'Popola la scena con rettangoli, testi (`FText`), sprite (`FSprite`) o linee (`FLine`).' },
          { name: 'FDx12Loop', reason: 'Avvia il ciclo di rendering nativo.' },
          { name: 'FDx12Free', reason: 'Libera pulitamente il contesto DirectX 12 alla chiusura.' },
        ],
        n
      ),
      whyNeeded:
        'Quasi tutte le funzioni di `PBE_DX12` ricevono come primo argomento il contesto `dx` creato da `FDx12Init(win, ...)` e producono il risultato grafico quando parte `FDx12Loop(dx)`.',
      ifNothingHappens: [
        'Controlla di passare sempre il `dx` restituito da `FDx12Init(win, ...)` e di avviare `FDx12Loop(dx)`.',
      ],
      relatedWorkflowIds: isProfiler ? ['particles-batch-max'] : ['minimal-starter'],
    };
  }

  // 21) DEFAULT FOR ALL VISUAL PRIMITIVES (PBE_RECT, PBE_TEXT, PBE_SPRITE, PBE_LINE — creation, transforms, style, Z)
  const isCreation = grp === 'Creazione e Ciclo di Vita' || n === creatorApi?.name;
  const isZ = /Z$/i.test(n) || /ZBatch/i.test(n);
  return {
    beforeApis: dedupeRefs(
      [
        { name: 'FWindow', reason: 'Apre la finestra Win32.' },
        { name: 'FDx12Init', reason: 'Inizializza la GPU DirectX 12.' },
        ...(!isCreation && creatorApi ? [creatorApi] : []),
      ],
      n
    ),
    afterApis: dedupeRefs(
      [
        ...(isZ
          ? [{ name: 'FDx12SetYSort', reason: 'Opzionale: attiva Y-Sort per ordinare gli oggetti sullo stesso livello Z in 2.5D.' }]
          : []),
        ...(spaceApi
          ? [{ name: spaceApi, reason: 'Decide se vive nel mondo (`PBE_SPACE_WORLD`) o fisso sullo schermo (`PBE_SPACE_HUD`).' }]
          : []),
        ...(materialApi
          ? [{ name: materialApi, reason: 'Decide se reagisce alle luci (`PBE_MATERIAL_LIT`) o brilla sempre (`PBE_MATERIAL_UNLIT`).' }]
          : []),
        { name: 'FDx12Loop', reason: 'Avvia il rendering continuo così l’oggetto appare sullo schermo.' },
      ],
      n
    ),
    whyNeeded: isCreation
      ? 'Creare un oggetto lo registra nella memoria del motore C, ma per vederlo sullo schermo servono `FWindow`, `FDx12Init` e `FDx12Loop(dx)` — più `*Space` e `*Material` se usi camera o luci.'
      : 'Questa funzione modifica un oggetto già esistente tramite il suo `id`: assicurati di averlo prima creato e di avviare `FDx12Loop(dx)`.',
    ifNothingHappens: [
      'Verifica che l’ID passato corrisponda a un oggetto già creato (e non eliminato) e che le coordinate `(x, y)` siano dentro la finestra.',
      'Se usi luci dinamiche con `ambient` basso e l’oggetto appare scuro, metti una `FDx12PointLight` vicina oppure imposta `PBE_MATERIAL_UNLIT`.',
    ],
    relatedWorkflowIds: isText
      ? ['text-lighting', 'minimal-starter']
      : isLine
        ? ['vector-laser-bloom', 'minimal-starter']
        : isSprite
          ? ['sprites-gifs-audio', 'extrude-25d']
          : ['minimal-starter', 'wasd-collisions'],
  };
}
