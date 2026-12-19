export type GlossaryCategory = 'system' | 'graphics' | 'math' | 'performance';

export interface GlossaryTerm {
  id: string;
  term: string;
  aliases: string[];
  category: GlossaryCategory;
  simpleMeaning: string;
  technicalNote: string;
  inPyBitEngine: string;
  patterns: RegExp[];
}

export const GLOSSARY_CATEGORY_META: Record<
  GlossaryCategory,
  { label: string; accentText: string }
> = {
  system: { label: 'Finestre & Sistema', accentText: 'text-sky-300' },
  graphics: { label: 'Grafica 2D & 2.5D', accentText: 'text-fuchsia-300' },
  math: { label: 'Matematica, Input & Fisica', accentText: 'text-emerald-300' },
  performance: { label: 'C, DLL & Performance', accentText: 'text-amber-300' },
};

export const GLOSSARY_TERMS: GlossaryTerm[] = [
  // =========================================================================
  // 1. FINESTRE & SISTEMA
  // =========================================================================
  {
    id: 'hwnd',
    term: 'HWND (Handle della finestra)',
    aliases: ['handle finestra', 'window handle', 'win'],
    category: 'system',
    simpleMeaning:
      'È il "numero di targa" unico che Windows assegna alla finestra del tuo gioco quando la crei. Non è la finestra in sé, ma il bigliettino che consegni alle altre funzioni per dire "agisci su QUESTA finestra".',
    technicalNote:
      'In Win32, HWND (Handle to a Window) è un puntatore/identificatore opaco (void* / intptr_t). Se la creazione fallisce vale 0 o NULL (None in Python).',
    inPyBitEngine:
      'Lo ottieni scrivendo `win = FWindow(None, "Gioco", 80, 60, 1280, 720, PBE_WINDOWED)` e lo passi poi a `FDx12Init(win, ...)` e agli eventi (`FNewKeyEvent`, `FNewWindowEvent`).',
    patterns: [/\bHWND\b/i, /\bFWindow\b/, /\bhandle finestra\b/i],
  },
  {
    id: 'client-area',
    term: 'Area client & PBE_CLIENTSIZE',
    aliases: ['client size', 'area interna', 'bordi win32'],
    category: 'system',
    simpleMeaning:
      'Una finestra Windows ha una cornice esterna (barra del titolo con la X, bordi laterali) e uno spazio interno bianco/nero dove disegni davvero il gioco: quello spazio interno è l’"area client".',
    technicalNote:
      'Senza PBE_CLIENTSIZE, chiedere 1280×720 include i ~39 px della barra del titolo e lascia meno spazio al gioco. Con PBE_CLIENTSIZE attivo, la DLL calcola AdjustWindowRectEx così l’area disegnabile misura esattamente 1280×720.',
    inPyBitEngine:
      'Il preset `PBE_WINDOWED` include già `PBE_CLIENTSIZE` automaticamente, quindi i tuoi pixel `(0, 0)` sono l’angolo in alto a sinistra dentro la finestra.',
    patterns: [/\barea client\b/i, /\bPBE_CLIENTSIZE\b/i, /\bpixel client\b/i],
  },
  {
    id: 'return-codes',
    term: 'Codici di ritorno (PBE_OK, 0, NULL, negativi)',
    aliases: ['PBE_OK', 'PBE_ERR', 'NULL', 'codice negativo', 'codici errore'],
    category: 'system',
    simpleMeaning:
      'Quando chiami una funzione del motore, lei ti risponde con un numero per dirti com’è andata: `0` (`PBE_OK`) significa "tutto perfetto!", un numero negativo (`-2`, `-3`, `-5`...) significa "c’è stato un errore preciso", e `0`/`None` (`NULL`) su funzioni che creano qualcosa (come `FWindow`) significa "non sono riuscito a crearlo".',
    technicalNote:
      'In linguaggio C è standard usare `0` per successo e codici negativi per errori (`-1` non inizializzato, `-2` ID duplicato, `-3` non trovato, `-4` memoria finita, `-5` argomento invalido, `-6` thread sbagliato/timer).',
    inPyBitEngine:
      'Puoi stampare il risultato per fare debug: es. `res = FRect(1, ...)` → se `res == PBE_OK` (0) è andato bene, se `res == -2` avevi già usato l’ID 1!',
    patterns: [/\bPBE_OK\b/, /\bPBE_ERR_/i, /\bNULL\b/, /\bPBE_EV_/i, /\bPBE_AUDIO_ERR_/i],
  },
  {
    id: 'thread-safety',
    term: 'Thread & Thread safety (Thread della finestra)',
    aliases: ['thread finestra', 'ERROR_INVALID_THREAD_ID', 'PBE_EV_WRONG_THREAD', 'multithreading'],
    category: 'system',
    simpleMeaning:
      'Immagina il programma come un cuoco in cucina: normalmente c’è un solo cuoco ("thread principale") che esegue una riga dopo l’altra. Windows pretende che a toccare finestra, input e grafica DirectX 12 sia sempre lo stesso cuoco che ha creato la finestra.',
    technicalNote:
      'Una funzione è "thread-safe" quando può essere chiamata contemporaneamente da più thread senza corrompere dati. In PyBitEngine `PBE_PACK` è thread-safe; `PBE_WINDOW`, `PBE_EVENT` e `PBE_DX12` hanno affinità al thread della finestra.',
    inPyBitEngine:
      'Finché scrivi il gioco normalmente senza usare `threading.Thread`, sei già sempre sul thread giusto! Se usi un thread secondario per calcoli pesanti, non chiamare `FDx12*` o `FNewKeyEvent` da lì (otterresti `-6` o `ERROR_INVALID_THREAD_ID`).',
    patterns: [/\bthread\b/i, /\bERROR_INVALID_THREAD_ID\b/, /\bPBE_EV_WRONG_THREAD\b/],
  },
  {
    id: 'dpi-v2',
    term: 'DPI Awareness V2 (Monitor 4K e Zoom Windows)',
    aliases: ['DPI', 'Per-Monitor DPI', 'scalatura windows', 'pixel fisici'],
    category: 'system',
    simpleMeaning:
      'Sui portatili moderni e monitor 4K, Windows ingrandisce icone e scritte al 125% o 150%. I programmi vecchi vengono stirati e sfocati da Windows; grazie al "DPI Awareness V2", PyBitEngine riceve sempre i pixel veri e nitidissimi dello schermo.',
    technicalNote:
      'pbe_window.dll invoca SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2) all’avvio.',
    inPyBitEngine:
      'Poiché la finestra usa pixel reali, gestisci sempre l’evento `WINDOW_RESIZE` con `FDx12CameraZoom` (vedi la guida "Proporzioni su Qualsiasi PC") così il gioco ha le stesse proporzioni sia su un portatile HD sia su un 4K.',
    patterns: [/\bDPI\b/i, /\bpixel fisici\b/i],
  },
  {
    id: 'callback-events',
    term: 'Callback & Architettura Event-Driven',
    aliases: ['evento', 'listener', 'zero frame-loop', 'FDx12Loop'],
    category: 'system',
    simpleMeaning:
      'Una "callback" è una tua funzione Python che consegni al motore dicendogli: "non eseguirla adesso, ma chiamala tu automaticamente nel momento esatto in cui il giocatore preme Spazio o tocca una moneta".',
    technicalNote:
      'Event-driven significa guidato dagli eventi: il motore C gira dentro `FDx12Loop(dx)` a 60–240 FPS e risveglia Python solo quando serve, evitando loop `while` pesanti in Python.',
    inPyBitEngine:
      'Esempio: `FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, salta)` — nota che scrivi `salta` SENZA le parentesi `()`, perché stai passando la funzione stessa, non il suo risultato!',
    patterns: [/\bcallback\b/i, /\blistener\b/i, /\bevent-driven\b/i, /\bFNewKeyEvent\b/],
  },
  {
    id: 'bitmask-flags',
    term: 'Flag & Bitmask (Operatori | e &)',
    aliases: ['maschera bit', 'flags', 'mask', 'OR bit a bit', 'AND bit a bit'],
    category: 'system',
    simpleMeaning:
      'Un **flag** è un interruttore con un nome parlante che accende o spegne un’opzione. Con **`|`** («e anche») combini più flag insieme (es. `PBE_WINDOWED | PBE_HIDECURSOR` o `RECT_MOVE_X | RECT_MOVE_Y`); con **`&`** controlli se un singolo flag è acceso (es. `if edges & RECT_EDGE_LEFT:`).',
    technicalNote:
      'Ogni costante rappresenta una potenza di 2 (un singolo bit: 1, 2, 4, 8...). In `FSpriteFlags(id, mask, flags)`, `mask` indica su quali bit intervenire e `flags` indica quali accendere (lasciando intatti tutti gli altri).',
    inPyBitEngine:
      'Esempi: `PBE_WINDOWED | PBE_HIDECURSOR` per la finestra, `FSpriteFlags(id, SPRITE_FLIP_X, SPRITE_FLIP_X)` per specchiare uno Sprite, `RECT_MOVE_X | RECT_MOVE_Y` per muovere su entrambi gli assi.',
    patterns: [/\bbitmask\b/i, /\bmask\b/i, /\bflag\b/i, /\bPBE_DATA_/],
  },
  {
    id: 'win32-dll',
    term: 'Win32 & DLL (Libreria Dinamica C)',
    aliases: ['DLL', 'libreria nativa', 'pbe_window.dll', 'API Win32'],
    category: 'system',
    simpleMeaning:
      'Una DLL (file `.dll` su Windows) è un modulo di codice compilato in linguaggio C super veloce. Python è facilissimo da scrivere ma lento nei calcoli grafici pesanti; PyBitEngine fa scrivere a te Python pulito mentre le sue 10 DLL C svolgono il lavoro pesante sulla scheda video.',
    technicalNote:
      'Win32 è il set di API di sistema di Microsoft Windows per finestre, tastiera, mouse e timer ad alta precisione (QueryPerformanceCounter).',
    inPyBitEngine:
      'Non devi mai scrivere codice C: quando importi `from PyBitEngine import ...`, Python carica automaticamente le DLL dedicate (`pbe_dx12.dll`, `pbe_rect.dll`, `pbe_audio.dll`, ecc.).',
    patterns: [/\bWin32\b/i, /\bDLL\b/, /\bQPC\b/],
  },

  // =========================================================================
  // 2. GRAFICA 2D & 2.5D
  // =========================================================================
  {
    id: 'space-world-hud',
    term: 'Spazio Mondo (WORLD) vs HUD (Schermo)',
    aliases: ['PBE_SPACE_WORLD', 'PBE_SPACE_HUD', 'interfaccia utente', 'UI'],
    category: 'graphics',
    simpleMeaning:
      'Gli oggetti in `WORLD` (default) vivono dentro il livello: se la camera si sposta a destra o fa zoom, alberi, nemici e giocatore scorrono. Gli oggetti in `HUD` sono invece "incollati al vetro dello schermo": punteggio, cuori e pulsanti restano sempre fermi nell’angolo!',
    technicalNote:
      'Gli shader DX12 applicano la matrice View/Projection della camera 2D solo alle entità con `space == PBE_SPACE_WORLD (0)` e la saltano per `PBE_SPACE_HUD (1)`.',
    inPyBitEngine:
      'Ricorda di chiamare `FTextSpace(id, PBE_SPACE_HUD)` o `FRectSpace(id, PBE_SPACE_HUD)` su vite, punteggi e menu, e spesso anche `*Material(id, PBE_MATERIAL_UNLIT)` così non si scuriscono con le luci 2D.',
    patterns: [/\bPBE_SPACE_HUD\b/, /\bPBE_SPACE_WORLD\b/, /\bHUD\b/],
  },
  {
    id: 'rgba-alpha',
    term: 'Colori RGBA (0.0 – 1.0) & Canale Alpha',
    aliases: ['RGBA', 'alpha', 'opacità', 'trasparenza', 'normalizzato'],
    category: 'graphics',
    simpleMeaning:
      'Ogni colore è formato da 4 numeri tra `0.0` e `1.0`: Rosso (`r`), Verde (`g`), Blu (`b`) e Trasparenza (`a` = Alpha, dove `0.0` è invisibile e `1.0` è solido). Se sei abituato ai colori 0–255 (es. Photoshop), basta dividere per 255!',
    technicalNote:
      'La GPU DirectX 12 calcola luci e sfumature in virgola mobile lineare `[0.0, 1.0]` (e valori `> 1.0` in HDR per far scattare il Bloom).',
    inPyBitEngine:
      'Bianco = `(1.0, 1.0, 1.0, 1.0)`, Rosso puro = `(1.0, 0.0, 0.0, 1.0)`, Azzurro semi-trasparente = `(0.2, 0.75, 1.0, 0.5)`.',
    patterns: [/\bRGBA\b/i, /\balpha\b/i, /\b0\.0.*1\.0\b/],
  },
  {
    id: 'premultiplied-mipmap',
    term: 'Alpha Premoltiplicato & Mipmap',
    aliases: ['premoltiplicato', 'mipmap', 'WIC'],
    category: 'graphics',
    simpleMeaning:
      'Quando un’immagine PNG trasparente viene rimpicciolita o ruotata, spesso compare un brutto bordino nero o seghettato. L’"alpha premoltiplicato" elimina il bordino nero e le "mipmap" (copie pre-rimpicciolite dell’immagine) evitano lo sfarfallio quando la guardi da lontano.',
    technicalNote:
      'pbe_sprite.dll decodifica via WIC (Windows Imaging Component), premoltiplica RGB×A e genera automaticamente la catena mipmap 2×2 in memoria GPU.',
    inPyBitEngine:
      'È tutto automatico con `FSprite` e `FSpriteLoad`! Solo se fai pixel-art retro con pixel volutamente squadrati, attiva `SPRITE_NEAREST` con `FSpriteFlags`.',
    patterns: [/\bpremoltiplicat/i, /\bmipmap/i, /\bWIC\b/, /\bSPRITE_NEAREST\b/],
  },
  {
    id: 'spritesheet-uv',
    term: 'Sprite Sheet & Ritaglio UV (FSpriteCrop)',
    aliases: ['sprite sheet', 'spritesheet', 'crop', 'UV', 'fotogrammi'],
    category: 'graphics',
    simpleMeaning:
      'Invece di salvare 30 file PNG separati per far camminare un personaggio, nei giochi 2D si mettono tutti i fotogrammi in un’unica immagine a griglia chiamata **Sprite Sheet**. Con `FSpriteCrop` ritagli di volta in volta solo il quadratino del fotogramma corrente!',
    technicalNote:
      '`FSpriteCrop(id, x, y, w, h)` usa coordinate in pixel dell’immagine sorgente e le converte automaticamente in coordinate UV normalizzate `[0.0, 1.0]` sulla GPU.',
    inPyBitEngine:
      'Carica il foglio con `tex = FSpriteLoad("hero_sheet.png")`, crea lo sprite e seleziona un riquadro con `FSpriteCrop(30, 32.0, 0.0, 32.0, 32.0)`.',
    patterns: [/\bsprite ?sheet\b/i, /\bFSpriteCrop\b/, /\bFSpriteUv\b/i],
  },
  {
    id: 'z-order-ysort',
    term: 'Z-Order & Y-Sort (Profondità 2.5D)',
    aliases: ['Z-order', 'livello Z', 'Y-Sort', 'top-down'],
    category: 'graphics',
    simpleMeaning:
      '`Z` decide quale oggetto viene disegnato sopra un altro (come fogli impilati: Z basso = dietro, Z alto = davanti). `Y-Sort` è un trucco automatico per giochi visti dall’alto: chi ha i piedi più in basso sullo schermo viene disegnato davanti a chi sta più in alto, così puoi camminare sia davanti sia dietro a un albero o a una casa!',
    technicalNote:
      'Con `FDx12SetYSort(dx, True)`, gli oggetti nello stesso layer Z vengono ordinati per coordinata Y inferiore (`y + h`).',
    inPyBitEngine:
      'Metti pavimenti a `Z = -100`, personaggi ed edifici a `Z = 0` con Y-Sort attivo, e interfaccia HUD in `PBE_SPACE_HUD` o `Z = +1000`.',
    patterns: [/\bY-?Sort\b/i, /\bZ-?order\b/i, /\bpiano Z\b/i, /\blivello Z\b/i],
  },
  {
    id: 'extrude-25d',
    term: 'Estrusione 2.5D (height, lean_x, bevel)',
    aliases: ['estrusione', '2.5D', 'lean_x', 'bevel', 'shade_front'],
    category: 'graphics',
    simpleMeaning:
      'Prende un oggetto piatto 2D (un rettangolo, uno sprite o una scritta) e lo "alza verso il cielo" trasformandolo visivamente in un blocco 3D con tetto e pareti ombreggiate, senza costringerti a imparare la programmazione 3D!',
    technicalNote:
      '`height` è l’altezza in pixel; `lean_x` è l’inclinazione laterale in pixel (es. `8.0` o `-8.0`); `shade_front` e `shade_side` scuriscono i lati; `bevel` aggiunge un bordo luminoso smussato.',
    inPyBitEngine:
      'Basta una riga: `FRectExtrude(id, height=40.0, lean_x=8.0, bevel=0.35)`. La collisione resta sul rettangolo base 2D così il personaggio può camminare dietro al tetto.',
    patterns: [/\bestrusion/i, /\blean_x\b/i, /\bbevel\b/i, /\b2\.5D\b/],
  },
  {
    id: 'normal-map-material',
    term: 'Normal Map & Materiale LIT vs UNLIT',
    aliases: ['PBE_MATERIAL_LIT', 'PBE_MATERIAL_UNLIT', 'normal map', 'tangent-space'],
    category: 'graphics',
    simpleMeaning:
      '`LIT` (default) significa che l’oggetto reagisce alle luci e alle ombre 2D; `UNLIT` significa che brilla del suo colore pieno anche al buio totale (perfetto per testi, laser e HUD). Una "Normal Map" è una seconda immagine blu-viola che insegna alle luci dove sono i piccoli rilievi (mattoni, crepe, armature) su uno sprite piatto.',
    technicalNote:
      'Le normal map codificano vettori normali tangent-space `(X, Y, Z)` nei canali RGB e devono avere le stesse identiche dimensioni della texture diffusa.',
    inPyBitEngine:
      'Carica con `nm = FSpriteNormalMapLoad("pietra_n.png")` e applica con `FSpriteNormalMap(id, nm)`. Per HUD e laser usa `*Material(id, PBE_MATERIAL_UNLIT)`.',
    patterns: [/\bnormal map\b/i, /\bPBE_MATERIAL_/i, /\bUNLIT\b/, /\bLIT\b/],
  },
  {
    id: 'hdr-bloom-tonemap',
    term: 'HDR, Bloom & Tone Mapping (ACES / Reinhard)',
    aliases: ['Bloom', 'HDR', 'ACES', 'Reinhard', 'soft_knee', 'Tone Mapping'],
    category: 'graphics',
    simpleMeaning:
      'In un gioco con luci forti, un laser o una torcia possono essere "più luminosi del bianco normale" (HDR). Il **Bloom** crea il classico alone morbido attorno alle cose molto luminose; il **Tone Mapping** (`ACES`) comprime in modo elegante quella luce sul monitor così non diventa una macchia bianca accecante.',
    technicalNote:
      'Il Bloom estrae luminanza sopra `threshold` con ginocchio morbido `soft_knee` e sfocatura `radius ∈ (0, 8]`; ACES applica una curva filmica S-curve prima dell’output 8-bit.',
    inPyBitEngine:
      'Accoppia quasi sempre `FDx12SetBloom(dx, 1, threshold=0.82, intensity=1.1, radius=1.5)` con `FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, exposure=1.05)`.',
    patterns: [/\bBloom\b/i, /\bHDR\b/, /\bTone ?Mapping\b/i, /\bACES\b/, /\bsoft_knee\b/i],
  },
  {
    id: 'shadows-pcf',
    term: 'Ombre Morbide PCF & Occlusori (Shadow Blocker)',
    aliases: ['PCF', '5-tap', 'occlusore', 'shadow blocker', 'softness'],
    category: 'graphics',
    simpleMeaning:
      'Per avere ombre realistiche servono due cose: una luce (PointLight o SpotLight) e gli "occlusori" (cioè gli oggetti a cui dici "tu blocchi la luce"). Il filtro **PCF** sfuma i bordi dell’ombra campionando 5 punti vicini così l’ombra sembra morbida e reale invece che ritagliata con le forbici.',
    technicalNote:
      'In pbe_dx12.c `softness == 0` usa 1 tap netto, `softness ∈ (0, 64]` usa filtraggio 5-tap PCF. Per Sprite trasparenti usa `FDx12ShadowBlockerAlphaAttach`.',
    inPyBitEngine:
      'Attiva con `FDx12SetShadows(dx, True, softness=6.0)` e aggancia a un muro/personaggio con `FDx12ShadowBlockerAttach` o `FDx12ShadowBlockerAlphaAttach`.',
    patterns: [/\bPCF\b/, /\bocclusor/i, /\bShadowBlocker/i, /\bsoftness\b/i],
  },
  {
    id: 'reflection-parallax',
    term: 'Riflesso Planare & Parallasse',
    aliases: ['planar reflection', 'parallasse', 'parallax', 'fade_distance'],
    category: 'graphics',
    simpleMeaning:
      'Il **Riflesso Planare** crea uno specchio d’acqua o un pavimento lucido che riflette automaticamente ciò che ci passa sopra. La **Parallasse** fa scorrere lo sfondo lontano (montagne, nuvole) più lentamente del terreno vicino quando la camera si muove, proprio come quando guardi dal finestrino di un treno!',
    technicalNote:
      '`CameraParallax` moltiplica lo spostamento camera per `(fx, fy)` su una fascia inclusiva `[z_min, z_max]`.',
    inPyBitEngine:
      'Acqua in 1 riga: `FDx12PlanarReflectionRect(dx, 1, x, y, w, h, opacity=0.45, fade_distance=220.0, blur=2.0)`. Parallasse: `FDx12CameraParallax(dx, -300, -200, fx=0.25, fy=0.0)`.',
    patterns: [/\brifless[oi]\b/i, /\bparallass/i, /\bParallax\b/, /\bPlanarReflection\b/],
  },
  {
    id: 'sdf-atlas',
    term: 'Atlas SDF (Testi sempre nitidi)',
    aliases: ['SDF', 'DirectWrite', 'atlas glifi', 'glifo'],
    category: 'graphics',
    simpleMeaning:
      'Un "glifo" è il disegno di una singola lettera. Invece di salvare mille immagini sfocate per ogni grandezza di testo, PyBitEngine disegna ogni lettera una volta sola in una mappa matematica chiamata **Atlas SDF** (Signed Distance Field): così puoi ingrandire una scritta a tutto schermo e i bordi restano comunque affilati come vettori!',
    technicalNote:
      'DirectWrite rasterizza a 48 px in un atlas SDF 8-bit dinamico da 1024×1024 fino a 4096×4096 px; `FTextSize` modifica solo 32 byte in GPU senza ri-rasterizzare.',
    inPyBitEngine:
      'Usa 2 o 3 font coerenti in tutto il gioco (es. `"Segoe UI"` e `"Consolas"`) e usa `FTextCounter` per numeri che cambiano ogni secondo.',
    patterns: [/\bSDF\b/, /\bDirectWrite\b/i, /\batlas\b/i, /\bglif[oi]\b/i],
  },
  {
    id: 'swapchain-vsync-fps',
    term: 'Swapchain, Triplo Buffering, FPS & V-Sync',
    aliases: ['V-Sync', 'tearing', 'triplo buffering', 'FPS', 'FRAME_COUNT'],
    category: 'graphics',
    simpleMeaning:
      '**FPS** sono i fotogrammi (disegni) al secondo (60 = fluido, 144 = fluidissimo). La **Swapchain** è il meccanismo a 3 fogli ("triplo buffering") con cui la scheda video disegna il prossimo fotogramma dietro le quinte mentre tu guardi quello pronto. Il **V-Sync** sincronizza il cambio foglio al monitor così l’immagine non appare mai "spezzata" a metà (tearing).',
    technicalNote:
      'pbe_dx12.c usa 3 backbuffer (`FRAME_COUNT = 3`) e `FDx12SetFps(dx, 0)` abilita V-Sync; valori `1..1000` usano Present(N) o timer waitable + spin QPC.',
    inPyBitEngine:
      'Lascia `FDx12SetVSync(dx, PBE_VSYNC_ON)` (default consigliato) oppure usa `FDx12SetFps(dx, 60)` se vuoi un tetto FPS fisso.',
    patterns: [/\bswapchain\b/i, /\bV-?Sync\b/i, /\btriplo buffering\b/i, /\btearing\b/i, /\bFRAME_COUNT\b/],
  },

  // =========================================================================
  // 3. MATEMATICA, INPUT & FISICA
  // =========================================================================
  {
    id: 'coords-screen-world',
    term: 'Coordinate 2D (X, Y) & ScreenToWorld',
    aliases: ['coordinate schermo', 'coordinate mondo', 'ScreenToWorld', 'pixel'],
    category: 'math',
    simpleMeaning:
      'Nei giochi 2D il punto `(0, 0)` è l’angolo in ALTO A SINISTRA: `X` cresce andando verso DESTRA e `Y` cresce andando verso il BASSO (al contrario della matematica a scuola!). Quando la camera si muove o fa zoom, `FDx12ScreenToWorld` traduce il punto dove hai cliccato col mouse nel punto esatto del livello.',
    technicalNote:
      'Inverte la matrice della camera DX12 (posizione, zoom, rotazione e shake) da pixel client della finestra a unità mondo.',
    inPyBitEngine:
      'Dentro una callback mouse scrivi sempre: `wx, wy = FDx12ScreenToWorld(dx, mx, my)` prima di spostare un oggetto o sparare verso il cursore.',
    patterns: [/\bScreenToWorld\b/, /\bWorldToScreen\b/, /\bcoordinate mondo\b/i],
  },
  {
    id: 'hitbox-swept-aabb',
    term: 'Hitbox, Swept-AABB & Anti-Tunneling (TOI)',
    aliases: ['swept-AABB', 'TOI', 'tunneling', 'time-of-impact', 'hitbox', 'collider'],
    category: 'math',
    simpleMeaning:
      'La **hitbox** è la scatola invisibile che controlla se due oggetti si urtano. Nei giochi semplici, un proiettile molto veloce rischia di "teletrasportarsi" attraverso un muro sottile tra un frame e l’altro (effetto **tunneling**). Lo **Swept-AABB (TOI)** calcola l’istante esatto dell’urto lungo il percorso così nessun muro viene mai attraversato!',
    technicalNote:
      'AABB = Axis-Aligned Bounding Box; TOI = Time of Impact. pbe_rect.c azzera solo la componente di velocità perpendicolare alla parete consentendo lo scorrimento fluido.',
    inPyBitEngine:
      'Usa `FRectColliderStatic(PLAYER, MURO, on_urto, color=...)` per muri e pavimenti fissi, e `FRectCollider(PLAYER, MONETA, on_presa, color=...)` per oggetti raccoglibili o nemici.',
    patterns: [/\bswept-?AABB\b/i, /\btunneling\b/i, /\bTOI\b/, /\bhitbox\b/i, /\bColliderStatic\b/],
  },
  {
    id: 'delta-time-gameloop',
    term: 'Delta Time (dt) & Game Loop Controllato',
    aliases: ['delta time', 'dt', 'game loop', 'FDx12PollEvents', 'FDx12Draw'],
    category: 'math',
    simpleMeaning:
      '**Delta time (`dt`)** è il tempo in secondi trascorso dal fotogramma precedente (circa `0.016` a 60 FPS). Moltiplicando velocità e timer per `dt` (`x += speed * dt`), il tuo gioco corre alla stessa identica velocità sia su un PC a 60 Hz sia su uno a 240 Hz!',
    technicalNote:
      'Con il loop manuale `while FDx12Alive() and FDx12PollEvents(dx): ... FDx12Draw(dx)` puoi aggiornare fisica, stati e timer ogni frame usando `time.perf_counter()` (limitando `dt` es. `min(dt, 0.05)`).',
    inPyBitEngine:
      'Usa `FDx12Loop(dx)` per giochi semplici basati su eventi, oppure `FDx12PollEvents(dx)` + `FDx12Draw(dx)` quando gestisci timer, ondate e stati di gioco personalizzati (vedi Lezione 11).',
    patterns: [/\bdelta ?time\b/i, /\bgame loop\b/i, /\bFDx12PollEvents\b/, /\bFDx12Draw\b/],
  },
  {
    id: 'obb-sat',
    term: 'OBB / SAT (Collisioni su Oggetti Ruotati)',
    aliases: ['OBB', 'SAT', 'hit-test'],
    category: 'math',
    simpleMeaning:
      'Se un rettangolo o una spada sono inclinati di 45°, una scatola dritta sarebbe troppo grande e sbagliata. **OBB / SAT** è l’algoritmo matematico che ruota anche la scatola di collisione così gli urti restano precisi anche quando gli oggetti girano!',
    technicalNote:
      'OBB = Oriented Bounding Box; SAT = Separating Axis Theorem. Per Sprite, Testi e Linee PyBitEngine controlla persino la maschera pixel/SDF oltre a una soglia di opacità `threshold ∈ [1, 255]`.',
    inPyBitEngine:
      'Usato automaticamente da `FWorldIntersects`, `FLineWidgetCollider` e dai collider ruotati senza dover scrivere una sola riga di trigonometria.',
    patterns: [/\bOBB\b/, /\bSAT\b/, /\bWorldIntersects\b/],
  },
  {
    id: 'radians-turns',
    term: 'Radianti vs Gradi vs Giri (Turns)',
    aliases: ['radianti', 'turns', 'giri', 'math.radians'],
    category: 'math',
    simpleMeaning:
      'Esistono 3 modi per misurare un angolo: i **gradi** che conosciamo tutti (360° = un giro completo), i **radianti** usati dalla fisica (`6.283` ≈ 2π = un giro, `1.57` = 90°), e i **giri / turns** (`1.0` = un giro completo, `0.5` = mezzo giro).',
    technicalNote:
      'In PyBitEngine: rotazioni (`*Rotate`, `SpotLight`) usano GRADI; `FWorldOrbit` usa RADIANTI/secondo; `PackCircle`/`PackRainbow` usano GIRI (`turns`).',
    inPyBitEngine:
      'Per non sbagliare mai con `FWorldOrbit`, scrivi `import math` e passa `math.radians(90)` invece di ricordare `1.57`!',
    patterns: [/\bradiant[ie]\b/i, /\bturns\b/i, /\bgiri\b/i, /\bWorldOrbit\b/],
  },
  {
    id: 'finite-nan-inf',
    term: 'Float Finiti, NaN & Inf',
    aliases: ['NaN', 'Inf', 'float finito', 'finiti'],
    category: 'math',
    simpleMeaning:
      'Un `float` è un numero con la virgola (es. `12.5`). Se per sbaglio nel codice dividi per zero o fai la radice di un numero negativo, il computer produce valori "rotti" chiamati **NaN** ("Not a Number", non è un numero) o **Inf** (Infinito). Il motore li blocca subito per non far impazzire la scheda video!',
    technicalNote:
      'Le DLL C validano con `isfinite(x)` e restituiscono `-5` (`PBE_ERR_INVALID_ARG`) se ricevono NaN o ±Inf.',
    inPyBitEngine:
      'Quando normalizzi una direzione `(dx, dy)` in Python, controlla sempre che `length > 0` prima di dividere per `length`!',
    patterns: [/\bNaN\b/, /\bInf\b/, /\bfloat finit/i, /\bnumeri normali e finiti\b/i],
  },
  {
    id: 'bezier-cap-join',
    term: 'Curve di Bézier, Cap, Join & Miter Limit',
    aliases: ['Bézier', 'miter_limit', 'cap', 'join', 'polilinea'],
    category: 'math',
    simpleMeaning:
      'Una **curva di Bézier** è una linea curva morbida guidata da "punti calamita" (punti di controllo). **Cap** decide la forma delle due estremità della linea (piatta, tonda o quadrata); **Join** decide come si incontrano due segmenti in un angolo; **Miter Limit** evita che angoli strettissimi creino punte lunghe chilometri.',
    technicalNote:
      'pbe_line.c usa appiattimento adattivo (tolerance default `0.25 px`, max 4M vertici) e `miter_limit ∈ [1.0, 1000.0]`.',
    inPyBitEngine:
      'Per laser e traiettorie morbide usa `FLineStyle(id, PBE_LINE_CAP_ROUND, PBE_LINE_JOIN_ROUND)` con `FLinePath` (comandi Bézier `"Q"` / `"C"`).',
    patterns: [/\bBézier\b/i, /\bmiter_limit\b/i, /\bpolilinea\b/i, /\bPBE_LINE_CAP_/],
  },
  {
    id: 'audio-pcm-oneshot',
    term: 'Audio PCM, XAudio2 & One-Shot',
    aliases: ['PCM', 'XAudio2', 'Media Foundation', 'one-shot', 'pan stereo'],
    category: 'math',
    simpleMeaning:
      '**PCM** è il suono "spacchettato" e pronto in RAM così parte all’istante senza ritardi (anche se il file originale era un `.mp3`). **One-Shot** significa "spara e dimentica": puoi far suonare 10 monete o 10 spari sovrapposti uno sull’altro senza che il secondo tagli il primo!',
    technicalNote:
      'pbe_audio.dll usa XAudio2 per il mixing a bassissima latenza e Windows Media Foundation per decodificare MP3/WAV complessi (cap 512 MB PCM per traccia).',
    inPyBitEngine:
      'Usa `FAudioStart(musica, loop=True)` per la colonna sonora e `FAudioPlayOneShot(sfx, volume=0.8, pan=0.0)` per salti, colpi e monete.',
    patterns: [/\bPCM\b/, /\bXAudio2\b/i, /\bone-?shot\b/i, /\bMedia Foundation\b/i],
  },

  // =========================================================================
  // 4. C, DLL & PERFORMANCE
  // =========================================================================
  {
    id: 'normal-vs-max',
    term: 'Wrapper NORMAL (F*) vs Puntatore MAX',
    aliases: ['wrapper', 'puntatore DLL', 'NORMAL', 'MAX', 'corsia'],
    category: 'performance',
    simpleMeaning:
      'Immagina un’auto con cambio automatico e airbag (**NORMAL**, funzioni che iniziano con `F` come `FRect`) contro un’auto da Formula 1 senza aiuti (**MAX**, senza `F`, come `Rect`). NORMAL è sicura, ha valori predefiniti comodi e va benissimo per il 95% del gioco; MAX parla diretto al motore C per velocità estrema.',
    technicalNote:
      'Le funzioni NORMAL sono wrapper Python che validano argomenti, gestiscono default e convertono liste/callback prima di chiamare il puntatore ctypes MAX verso la stessa DLL C.',
    inPyBitEngine:
      'Inizia SEMPRE in NORMAL (`F*`)! Puoi mescolare liberamente NORMAL e MAX nello stesso gioco, passando a MAX solo se devi aggiornare 20.000+ particelle ogni frame.',
    patterns: [/\bwrapper\b/i, /\bpuntatore.*DLL\b/i, /\bcorsia MAX\b/i],
  },
  {
    id: 'c-abi-ctypes',
    term: 'ABI C & ctypes',
    aliases: ['ABI', 'ctypes', 'posizionale obbligatorio'],
    category: 'performance',
    simpleMeaning:
      '**ctypes** è il ponte integrato in Python che permette di chiamare funzioni scritte in linguaggio C dentro una DLL. **ABI C** sono le regole rigide della porta d’ingresso del codice C: richiede esattamente il numero e il tipo di dati stabiliti, nell’ordine esatto, senza omissioni.',
    technicalNote:
      'In modalità MAX ogni parametro ha un tipo C esatto (`c_int32`, `c_float`, `POINTER(c_float)`, `c_wchar_p`) e non supporta argomenti nominali né valori di default.',
    inPyBitEngine:
      'Nelle schede MAX di questa documentazione vedi sia i tipi `ctypes` sia il prototipo C esatto estratto dai file `.c`/`.h`.',
    patterns: [/\bABI\b/, /\bctypes\b/i],
  },
  {
    id: 'batch-lane',
    term: 'Corsia BATCH & Riciclo Automatico',
    aliases: ['BATCH', 'FPack', 'riciclati ciclicamente'],
    category: 'performance',
    simpleMeaning:
      'Chiamare `FRect(...)` 5.000 volte in un ciclo `for` fa attraversare il ponte Python→C 5.000 volte. Con una funzione **BATCH** (`FRectBatch`) spedisci tutti i 5.000 rettangoli in UN SOLO viaggio! E se passi 1 o 2 colori per 5.000 rettangoli, il motore li ripete da solo in automatico.',
    technicalNote:
      'Abbatte drasticamente l’overhead delle chiamate FFI (Foreign Function Interface) tra interprete CPython e DLL native.',
    inPyBitEngine:
      'Usa `NORMAL · BATCH` (`FRectBatch`, `FRectMoveBatch`) da 300 a 5.000 oggetti, e `MAX · BATCH` (`RectBatchRangeXYFast`) fino a 100.000+ oggetti.',
    patterns: [/\bBATCH\b/, /\bricicla/i, /\bDataBatch\b/],
  },
  {
    id: 'soa-zerocopy-buffer',
    term: 'Buffer Contiguo, SoA & Zero-Copy (Borrow*)',
    aliases: ['SoA', 'zero-copy', 'Borrow', 'buffer ctypes', 'write-combined'],
    category: 'performance',
    simpleMeaning:
      'Un **buffer contiguo** è una fila ordinata di numeri attaccati uno all’altro in RAM (senza spazi vuoti), molto più veloce di una lista Python. **SoA** ("Structure of Arrays") mette tutte le X in una fila e tutte le Y in un’altra così la CPU le elabora a blocchi. **Zero-Copy (`Borrow*`)** fa leggere al motore C direttamente dai TUOI buffer `ctypes` (`x[]`, `y[]`, `rgba8[]`) durante `Dx12Draw` senza fare copie intermedie.',
    technicalNote:
      'Con `PBE_RECT_GPU_XY_RGBA8_SOA` ogni rettangolo occupa solo 12 byte; i buffer `ctypes` prestati a `RectBorrowRangeXYC`/`SpriteBorrowRangeXYC` devono restare vivi in Python, non vanno modificati durante `Dx12Draw` e richiedono una scena densa/contigua senza Z custom, animazioni native o collider attivi.',
    inPyBitEngine:
      'In `PBE_PACK` alloca i buffer UNA sola volta con `NewFloats(N)` fuori dal loop e aggiornali sul posto con `Pack*`.',
    patterns: [/\bSoA\b/, /\bzero-?copy\b/i, /\bBorrow/i, /\bbuffer ctypes\b/i, /\bwrite-combined\b/i],
  },
  {
    id: 'simd',
    term: 'SIMD (AVX-512 / AVX2 / SSE2)',
    aliases: ['AVX2', 'AVX-512', 'SSE2'],
    category: 'performance',
    simpleMeaning:
      'Normalmente un processore somma un numero alla volta. **SIMD** ("una sola istruzione, tanti dati") permette alla CPU di sommare 4, 8 o 16 coordinate nello stesso identico istante: è come spostare 8 scatole insieme con un carrello invece di una alla volta a mano!',
    technicalNote:
      'pbe_pack.c rileva le capacità della CPU a runtime (CPUID) e seleziona automaticamente il kernel AVX-512, AVX2, SSE2 o scalare.',
    inPyBitEngine:
      'Attivo automaticamente dentro `PackOffsetXY` senza alcuna configurazione da parte tua.',
    patterns: [/\bSIMD\b/, /\bAVX2\b/, /\bAVX-512\b/, /\bSSE2\b/],
  },
  {
    id: 'int32-int64-uint64',
    term: 'int32, int64 & uint64 generazionale',
    aliases: ['int32', 'int64', 'uint64', 'generazionale', 'overflow'],
    category: 'performance',
    simpleMeaning:
      'Indicano quanto può essere grande un numero intero in C: `int32` arriva fino a ±2 miliardi (più che sufficiente per gli ID degli oggetti); `int64` arriva a ±9 miliardi di miliardi (usato nei punteggi `FTextCounter`); `uint64 generazionale` è un ID evento sempre nuovo che impedisce per errore di cancellare un evento sbagliato.',
    technicalNote:
      'Gli ID evento usano `(generation << 32) | (index + 1)` così riutilizzare uno slot interno non collide mai con un vecchio `event_id`.',
    inPyBitEngine:
      'Scegli semplici numeri interi positivi e ordinati per i tuoi ID (es. 1–99 giocatore, 100–999 mappa, 1000+ nemici, 9000+ HUD).',
    patterns: [/\bint32\b/i, /\bint64\b/i, /\buint64\b/i, /\bgenerazional/i],
  },
  {
    id: 'gc-cfunctype',
    term: 'Garbage Collector (GC) & Callback CFUNCTYPE (solo MAX)',
    aliases: ['CFUNCTYPE', 'Garbage Collector', 'refcount'],
    category: 'performance',
    simpleMeaning:
      'Python ha uno "spazzino" automatico (Garbage Collector) che butta via dalla memoria gli oggetti che non sono salvati in nessuna variabile. In modalità **MAX**, se passi una callback creata al volo senza salvarla in una lista Python, lo spazzino la butta via e quando premi il tasto il gioco va in crash!',
    technicalNote:
      'I wrapper NORMAL (`FNewKeyEvent`, `FRectCollider`, ecc.) tengono automaticamente in vita un riferimento interno; i puntatori diretti MAX C ABI no.',
    inPyBitEngine:
      'In NORMAL non devi preoccupartene! Solo se usi MAX salva ogni `cb = CB0(mia_fn)` in una lista globale `KEEP_ALIVE.append(cb)`.',
    patterns: [/\bCFUNCTYPE\b/, /\bGarbage Collector\b/i, /\brefcount\b/i],
  },
  {
    id: 'profiler-ns',
    term: 'Profiler GPU & Nanosecondi (ns)',
    aliases: ['nanosecondi', 'profiler', 'FDx12ProfileNs'],
    category: 'performance',
    simpleMeaning:
      'Un **profiler** è il cronometro del meccanico: ti dice esattamente quanti millisecondi sta spendendo la scheda video e quanti il processore per disegnare ogni fotogramma. Un **nanosecondo** è un miliardesimo di secondo (dividi per `1_000_000` per avere i millisecondi; a 60 FPS hai 16,6 ms a disposizione per frame!).',
    technicalNote:
      'pbe_dx12.c misura 15 stadi interni (`PBE_PROFILE_GPU` .. `PBE_PROFILE_SIGNAL`, indici 0–14) tramite GPU Timestamp Queries e QueryPerformanceCounter.',
    inPyBitEngine:
      'Accendilo solo quando misuri le prestazioni con `FDx12SetProfiling(dx, True)` e leggi i tempi con `FDx12ProfileNs(dx, PBE_PROFILE_GPU) / 1_000_000`.',
    patterns: [/\bnanosecond/i, /\bprofiler\b/i, /\bPBE_PROFILE_/],
  },
  {
    id: 'virtual-resolution',
    term: 'Risoluzione Virtuale & Aspect Ratio (16:9 / 21:9)',
    aliases: ['risoluzione virtuale', 'aspect ratio', 'proporzioni', 'ultrawide', 'letterbox'],
    category: 'graphics',
    simpleMeaning:
      'Invece di progettare il gioco in pixel fissi del tuo monitor, scegli una tela logica unica (es. `1280×720`) e al ridimensionamento della finestra calcoli uno **zoom uniforme** (`min(w/1280, h/720)`). Così il gioco non si stira e non si taglia mai su portatili 16:9, monitor 4K o schermi ultrawide 21:9!',
    technicalNote:
      'In PyBitEngine `FDx12CameraZoom` scala tutto lo spazio WORLD in GPU con lo stesso fattore su X e Y, mentre `PBE_SPACE_HUD` resta ancorato in pixel reali ai 4 angoli dello schermo.',
    inPyBitEngine:
      'Collega `WINDOW_RESIZE` con `FNewWindowEvent` per aggiornare `FDx12CameraZoom(dx, zoom)`, `FDx12CameraLookAt` e riposizionare gli elementi HUD (vedi Lezione 10).',
    patterns: [/\brisoluzione virtuale\b/i, /\baspect ratio\b/i, /\bultrawide\b/i, /\bWINDOW_RESIZE\b/],
  },
  {
    id: 'game-feel-juice',
    term: 'Game Feel («Juice»), Hitstop & Coyote Time',
    aliases: ['game feel', 'juice', 'hitstop', 'coyote time', 'jump buffering', 'i-frames'],
    category: 'math',
    simpleMeaning:
      'Il **Game Feel** è l’insieme dei piccoli dettagli che fanno sembrare un gioco vivo e soddisfacente: un leggero tremolio della camera sugli urti, un **hitstop** (pausa di 40–70 ms sul colpo), il **coyote time** (ti lascia saltare anche un attimo dopo aver lasciato il bordo di una piattaforma) e gli **i-frames** (lampeggio di invincibilità dopo aver preso danno).',
    technicalNote:
      'Sono tutte tecniche puramente temporali basate su `dt` (pochi float e contatori) che non costano praticamente nulla in CPU o GPU.',
    inPyBitEngine:
      'Combina `FDx12CameraShake(dx, amplitude, duration, frequency)` con brevi timer `hitstop` e lampeggi `FRectColor` nel tuo game loop controllato (vedi Lezione 12).',
    patterns: [/\bgame feel\b/i, /\bhitstop\b/i, /\bcoyote time\b/i, /\bCameraShake\b/],
  },
  {
    id: 'object-pooling',
    term: 'Object Pooling (Riutilizzo Oggetti)',
    aliases: ['object pooling', 'pool', 'pre-allocare', 'riutilizzo'],
    category: 'performance',
    simpleMeaning:
      'Invece di creare e distruggere continuamente proiettili o nemici durante la partita, li crei **una sola volta all’avvio** tenendoli nascosti, e quando servono li sposti e li mostri. Elimina gli scatti improvvisi e mantiene gli ID puliti e prevedibili!',
    technicalNote:
      'Evita allocazioni/deallocazioni frequenti sul lato Python e nel registro C delle primitive, mantenendo memoria piatta e frame-time costante.',
    inPyBitEngine:
      'Pre-crea un pool di ID con `FRect` + `FRectHide(id)`, poi riutilizzali al volo con `FRectMove(id, x, y)` + `FRectShow(id)` quando spari (vedi Lezione 12).',
    patterns: [/\bobject pooling\b/i, /\bpooling\b/i, /\bFRectHide\b/, /\bFRectShow\b/],
  },
  {
    id: 'spatial-hash-grid',
    term: 'Spatial Hash Grid & Zero-GC',
    aliases: ['spatial hash grid', 'griglia spaziale', 'zero-gc', 'garbage collector', 'O(N)'],
    category: 'performance',
    simpleMeaning:
      'Se controlli ogni proiettile contro ogni nemico, con 1.000 oggetti fai 1.000.000 di controlli al frame (`O(N²)`). Una **griglia spaziale** divide la mappa in celle (es. `64×64 px`) così controlli solo i pochi vicini nella stessa cella (`O(N)`). **Zero-GC** significa invece non creare nuove liste/array dentro il loop ogni fotogramma, così il Garbage Collector di Python non causa micro-blocchi.',
    technicalNote:
      'In Python un dizionario `cell = (int(x // cell_size), int(y // cell_size))` riduce drasticamente il costo collisioni; sul lato GPU i buffer `NewFloats`/`NewColors` riutilizzati azzerano le allocazioni.',
    inPyBitEngine:
      'Combina una Spatial Hash Grid in Python con buffer pre-allocati (`NewFloats`, `PackOffsetXY`) e `RectBatchRangeXYFast` per decine di migliaia di entità fluide (vedi Lezione 19).',
    patterns: [/\bspatial hash\b/i, /\bgriglia spaziale\b/i, /\bzero-?gc\b/i, /\bgarbage collector\b/i],
  },
];

/**
 * Pure helper: inspects any list of documentation strings (e.g. validationRules,
 * errorCodes, nativeBehavior, warnings, limits, wrapperNote) and returns the
 * distinct GlossaryTerms referenced in them, preserving logical priority order.
 */
export function matchGlossaryTermsInTexts(
  texts: string[],
  maxTerms = 6
): GlossaryTerm[] {
  const combined = texts.filter(Boolean).join('\n');
  if (!combined.trim()) return [];

  const matched: GlossaryTerm[] = [];
  for (const term of GLOSSARY_TERMS) {
    if (term.patterns.some((re) => re.test(combined))) {
      matched.push(term);
      if (matched.length >= maxTerms) break;
    }
  }
  return matched;
}

/**
 * Pure helper: filters glossary terms by free-text query and optional category.
 */
export function filterGlossaryTerms(
  query: string,
  category: GlossaryCategory | 'all' = 'all'
): GlossaryTerm[] {
  const q = query.trim().toLowerCase();
  return GLOSSARY_TERMS.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    const haystack = [
      item.term,
      ...item.aliases,
      item.simpleMeaning,
      item.technicalNote,
      item.inPyBitEngine,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
