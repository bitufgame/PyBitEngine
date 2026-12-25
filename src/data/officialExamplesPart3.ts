import type { OfficialExampleGuide } from './officialExamplesTypes';

export const OFFICIAL_EXAMPLES_PART_3: OfficialExampleGuide[] = [
  {
    "id": "particelle-blend-timescale",
    "fileName": "esempio_particelle_blend_timescale.py",
    "title": "Particelle Native GPU, Blend Additivo & Slow-Motion",
    "subtitle": "Emettitori SoA in C (fuoco continuo + esplosioni Burst al clic), Bloom HDR, TimeScale e Linear Color Space.",
    "category": "lighting-fx",
    "difficulty": "Base",
    "totalLines": 108,
    "summary": "Dimostra il nuovo modulo nativo PBE_PARTICLE: un falò continuo con cono e gravità negativa, esplosioni radiali on-demand con FParticleEmitterBurst, somma luminosa PBE_BLEND_ADDITIVE amplificata dal Bloom HDR e slow-motion globale a 0.25x con FDx12SetTimeScale.",
    "whatYouSee": "Un braciere scuro al centro emette un flusso vivo di fiamme dorate/arancioni che si fondono in luce additiva con Bloom HDR; ogni clic del mouse fa esplodere 150 scintille ciano con gravità verso il basso, e premendo SPAZIO tutto rallenta fluidamente a un quarto di velocità.",
    "controls": [
      {
        "key": "Click sinistro",
        "action": "Sposta l’emettitore 2 sul cursore e spara un Burst di 150 scintille ciano"
      },
      {
        "key": "SPAZIO",
        "action": "Alterna TimeScale normale (1.0x) e Slow-Motion (0.25x)"
      },
      {
        "key": "C",
        "action": "Alterna spazio colore PBE_COLORSPACE_LINEAR / PBE_COLORSPACE_SRGB"
      },
      {
        "key": "ESC",
        "action": "Chiude la finestra"
      }
    ],
    "relatedLessons": [
      12,
      14,
      15
    ],
    "relatedApis": [
      "FParticleEmitterCreate",
      "FParticleEmitterConfig",
      "FParticleEmitterColor",
      "FParticleEmitterSize",
      "FParticleEmitterGravity",
      "FParticleEmitterBlend",
      "FParticleEmitterStart",
      "FParticleEmitterBurst",
      "FParticleCount",
      "FDx12SetTimeScale",
      "FDx12SetColorSpace",
      "FDx12SetBloom"
    ],
    "lineByLine": [
      {
        "lineRange": [
          1,
          25
        ],
        "title": "Docstring e import PBE_PARTICLE + DX12 Pro",
        "explanation": "Importa finestra, pipeline HDR/TimeScale/ColorSpace e l’intero set di controllo degli emettitori particellari nativi PBE_PARTICLE.",
        "engineNote": "Tutte le particelle vengono aggiornate dentro pbe_particle.dll senza alcun loop Python."
      },
      {
        "lineRange": [
          26,
          37
        ],
        "title": "Inizializzazione finestra, Linear Color Space, Bloom & PointLight",
        "explanation": "Imposta PBE_COLORSPACE_LINEAR, Tone Mapping ACES, Bloom selettivo (threshold=0.70) e una PointLight calda sopra il braciere."
      },
      {
        "lineRange": [
          38,
          63
        ],
        "title": "Scena base ed Emettitore Fuoco continuo (Start)",
        "explanation": "Crea pavimento e braciere, poi configura l’emettitore 1 (1.400 particelle max, cono -90° verso l’alto, gravità -42, PBE_BLEND_ADDITIVE, UNLIT) e lo avvia con FParticleEmitterStart(1)."
      },
      {
        "lineRange": [
          64,
          79
        ],
        "title": "Emettitore Burst on-demand e barra HUD UNLIT",
        "explanation": "Crea l’emettitore 2 con rate=0.0 (emette solo quando chiami FParticleEmitterBurst) e una barra HUD fissa con PBE_SPACE_HUD + PBE_MATERIAL_UNLIT."
      },
      {
        "lineRange": [
          80,
          108
        ],
        "title": "Callback interattive (Burst, Slow-Mo, ColorSpace) e loop DX12",
        "explanation": "Collega click sinistro a FParticleEmitterMove + Burst(150), SPAZIO a FDx12SetTimeScale(0.25/1.0), C al cambio Color Space e avvia FDx12Loop."
      }
    ],
    "functionBreakdown": [
      {
        "name": "refresh_hud()",
        "lines": [
          82,
          85
        ],
        "role": "Aggiorna la barra diagnostica HUD",
        "details": "Legge FDx12GetTimeScale(dx) e il conteggio live FParticleCount() aggiornando il testo 901."
      },
      {
        "name": "trigger_burst(mx, my)",
        "lines": [
          87,
          90
        ],
        "role": "Esplosione particellare nel punto cliccato",
        "details": "Sposta l’emettitore 2 alle coordinate del mouse e spara 150 scintille in una singola chiamata C."
      },
      {
        "name": "toggle_slowmo()",
        "lines": [
          92,
          95
        ],
        "role": "Attiva/Disattiva Bullet-Time globale",
        "details": "Scala il delta time nativo del motore tra 1.0x e 0.25x rallentando fiamme e scintille senza cambiare la logica."
      }
    ],
    "fixesAndCaveats": [
      "Un emettitore appena creato con FParticleEmitterCreate nasce inattivo: chiama sempre FParticleEmitterStart(id) per flusso continuo o FParticleEmitterBurst(id, n) per esplosioni.",
      "Con FDx12SetLighting attivo, imposta FParticleEmitterMaterial(id, PBE_MATERIAL_UNLIT) così le particelle non vengano oscurate dall’ambient scuro."
    ],
    "graphicsTips": [
      "Combina PBE_BLEND_ADDITIVE con alpha finale 0.0 in FParticleEmitterColor e FDx12SetBloom per fiamme ed esplosioni morbide senza bordi netti.",
      "Usa PBE_COLORSPACE_LINEAR insieme a PBE_TONEMAP_ACES per sfumature di fuoco fisicamente realistiche senza aloni grigi."
    ],
    "optimizations": [
      "Riusa un unico emettitore Burst (rate=0.0) spostandolo con FParticleEmitterMove prima di FParticleEmitterBurst invece di creare nuovi emettitori a ogni impatto.",
      "Se conosci il budget massimo della scena, pre-alloca all’avvio con FParticleReserve(emitters=16, particles=8192)."
    ]
  },
  {
    "id": "tilemap-camera-wrap",
    "fileName": "esempio_tilemap_camera_wrap.py",
    "title": "Tilemap Nativa, Texture Wrap & Hot-Reload Asincrono",
    "subtitle": "Livello a griglia 48×12 con frustum culling GPU, cielo ripetuto PBE_SPRITE_WRAP, preload async e reload a caldo F5.",
    "category": "camera-lines",
    "difficulty": "Intermedio",
    "totalLines": 99,
    "summary": "Mostra come costruire un platformer a scorrimento laterale con FTilemapCreate + FTilemapSetRegion (un solo atlas 4×4 e frustum culling automatico), uno sfondo cielo infinito con PBE_SPRITE_WRAP, lookup collisioni O(1) tramite FTilemapGetTile e hot-reload dell’atlas con F5.",
    "whatYouSee": "Un mondo orizzontale con cielo stellato ripetuto senza cuciture, terreno a doppia fascia, piattaforme sospese con casse, personaggio ciano seguito fluidamente dalla camera con bounds e barra HUD con ispezione cella O(1).",
    "controls": [
      {
        "key": "A / D",
        "action": "Muove il personaggio lungo la mappa 48×12 con CameraFollow e CameraBounds"
      },
      {
        "key": "G",
        "action": "Interroga in O(1) il tassello sotto il personaggio tramite FTilemapGetTile"
      },
      {
        "key": "F5",
        "action": "Ricarica l’atlas tileset dal disco a caldo con FSpriteReloadId"
      },
      {
        "key": "ESC",
        "action": "Chiude la finestra"
      }
    ],
    "relatedLessons": [
      4,
      9,
      13
    ],
    "relatedApis": [
      "FTilemapCreate",
      "FTilemapSetRegion",
      "FTilemapSetTile",
      "FTilemapGetTile",
      "FTilemapZ",
      "FTilemapBlend",
      "FSpriteFlags",
      "FSpriteUv",
      "FSpritePreloadAsync",
      "FSpritePreloadPending",
      "FSpriteReloadId",
      "FDx12CameraFollow",
      "FDx12CameraBounds"
    ],
    "lineByLine": [
      {
        "lineRange": [
          1,
          23
        ],
        "title": "Docstring e import Tilemap, Sprite Pro & Camera",
        "explanation": "Importa tutte le API di tilemap, preload asincrono, hot-reload, wrap UV e camera nativa con bounds."
      },
      {
        "lineRange": [
          24,
          40
        ],
        "title": "Preload Asincrono e Sfondo infinito PBE_SPRITE_WRAP",
        "explanation": "Avvia FSpritePreloadAsync per decodificare i PNG in background, poi abilita il sampler ripetuto PBE_SPRITE_WRAP sul cielo con UV (0, 0) -> (6, 2)."
      },
      {
        "lineRange": [
          41,
          53
        ],
        "title": "Creazione Tilemap 48×12 e popolamento regioni",
        "explanation": "Crea la griglia da un atlas 4×4 e popola terreno e piattaforme con FTilemapSetRegion e FTilemapSetTile (le celle non scritte restano -1 = vuote)."
      },
      {
        "lineRange": [
          54,
          66
        ],
        "title": "Personaggio, CameraFollow con Bounds e HUD",
        "explanation": "Aggancia la camera al giocatore dentro i limiti esatti della mappa (MAP_COLS * TILE_SZ) e prepara la barra HUD fissa."
      },
      {
        "lineRange": [
          67,
          99
        ],
        "title": "Movimento anti-stuck, lookup O(1) e Hot-Reload F5",
        "explanation": "Implementa WASD sicuro su Alt+Tab, legge la cella corrente tramite FRectGetState + FTilemapGetTile e ricarica l’atlas a caldo con FSpriteReloadId."
      }
    ],
    "functionBreakdown": [
      {
        "name": "sync_move()",
        "lines": [
          69,
          74
        ],
        "role": "Movimento orizzontale nativo in C",
        "details": "Imposta FRectMoving / FRectStop senza ritardi di key-repeat Windows e azzera su WINDOW_INACTIVE."
      },
      {
        "name": "inspect_tile_below()",
        "lines": [
          76,
          83
        ],
        "role": "Collision lookup O(1) su Tilemap",
        "details": "Converte le coordinate live da FRectGetState in (col, row) e legge l’indice tassello in tempo costante con FTilemapGetTile."
      },
      {
        "name": "hot_reload_atlas()",
        "lines": [
          85,
          87
        ],
        "role": "Aggiorna la texture atlas a runtime",
        "details": "Ricarica il PNG modificato su disco con FSpriteReloadId senza riavviare lo script."
      }
    ],
    "fixesAndCaveats": [
      "Le celle vuote di una Tilemap valgono -1 (non 0: l’indice 0 è il primo tassello in alto a sinistra dell’atlas).",
      "Per ripetere una texture con FSpriteUv oltre 1.0 devi prima attivare il flag PBE_SPRITE_WRAP via FSpriteFlags(id, PBE_SPRITE_WRAP, PBE_SPRITE_WRAP)."
    ],
    "graphicsTips": [
      "Abbina lo sfondo PBE_SPRITE_WRAP su Z=-100 con FDx12CameraParallax per un cielo infinito con effetto profondità a costo GPU quasi nullo."
    ],
    "optimizations": [
      "FTilemapCreate esegue frustum culling automatico in GPU: anche mappe 200×60 disegnano solo i ~250 tasselli visibili nella finestra.",
      "Usa FTilemapSetRegion per caricare blocchi interi di mappa in una singola chiamata C invece di migliaia di FTilemapSetTile."
    ]
  },
  {
    "id": "raycast-gerarchia-audio",
    "fileName": "esempio_raycast_gerarchia_audio.py",
    "title": "Raycast, Gerarchia Parent-Child, Radar & Audio Pro",
    "subtitle": "Torretta agganciata con FWorldAttach, drone OrbitDeg, linea di vista FWorldRaycast, QueryCircle e mixer Audio 4 Bus.",
    "category": "games-showcase",
    "difficulty": "Intermedio",
    "totalLines": 133,
    "summary": "Integra la nuova fisica spaziale di PBE_WORLD con PBE_AUDIO Pro: un carro armato con torretta figlia (FWorldAttach), drone orbitante in gradi (FWorldOrbitDeg), filtri CollisionMask, raggio laser FWorldRaycast con audio spaziale 2D a pitch variato, radar circolare FWorldQueryCircle e musica in streaming con fade morbido.",
    "whatYouSee": "Un carro armato ciano con torretta gialla solidale e drone verde in orbita, quattro ostacoli colorati nell’arena, un raggio laser che si accorcia esattamente sul punto d’impatto del primo ostacolo colpito e una barra HUD con la telemetria del raycast e del radar.",
    "controls": [
      {
        "key": "W / A / S / D",
        "action": "Muove il carro armato trascinando automaticamente torretta e drone"
      },
      {
        "key": "SPAZIO",
        "action": "Spara FWorldRaycast, evidenzia il bersaglio colpito e riproduce SFX spaziale 2D"
      },
      {
        "key": "Q",
        "action": "Esegue una scansione radar FWorldQueryCircle di raggio 290 px"
      },
      {
        "key": "M",
        "action": "Sfuma la musica in streaming (FAudioStreamFadeTo)"
      },
      {
        "key": "ESC",
        "action": "Chiude pulitamente stream, XAudio2 e DirectX 12"
      }
    ],
    "relatedLessons": [
      6,
      11,
      12
    ],
    "relatedApis": [
      "FWorldAttach",
      "FWorldOrbitDeg",
      "FWorldRaycast",
      "FWorldQueryCircle",
      "FRectCollisionMask",
      "FRectGetState",
      "FAudioBusVolume",
      "FAudioStreamOpen",
      "FAudioStreamFadeTo",
      "FAudioSetSpatial",
      "FAudioPlayOneShotEx",
      "FAudioIsLost",
      "FAudioRecover"
    ],
    "lineByLine": [
      {
        "lineRange": [
          1,
          27
        ],
        "title": "Docstring e import World Pro + Audio Pro",
        "explanation": "Importa gerarchia, raycast, spatial query, collision mask e l’intero sottosistema mixer/streaming/spaziale di PBE_AUDIO."
      },
      {
        "lineRange": [
          28,
          42
        ],
        "title": "Setup Mixer a 4 Bus e Streaming colonna sonora",
        "explanation": "Inizializza XAudio2, regola separatamente MASTER/MUSIC/SFX e apre la musica in streaming sul bus MUSIC."
      },
      {
        "lineRange": [
          43,
          55
        ],
        "title": "Gerarchia Parent-Child (FWorldAttach) e Drone (FWorldOrbitDeg)",
        "explanation": "Crea il corpo 10, aggancia la torretta 11 con PBE_ATTACH_ALL e mette in orbita il drone 12 a 135°/s senza convertire in radianti."
      },
      {
        "lineRange": [
          56,
          77
        ],
        "title": "Ostacoli con CollisionMask, linea laser e HUD",
        "explanation": "Crea 4 bersagli con bitmask simmetrica (LAYER_TARGET <-> LAYER_TANK), la linea laser 50 e la barra HUD."
      },
      {
        "lineRange": [
          78,
          133
        ],
        "title": "Raycast + Audio Spaziale, Radar QueryCircle e cleanup sicuro",
        "explanation": "Implementa sparo raycast con attenuazione spaziale e recovery audio automatico, scansione circolare, fade musica e chiusura ordinata nel blocco finally."
      }
    ],
    "functionBreakdown": [
      {
        "name": "fire_raycast()",
        "lines": [
          87,
          104
        ],
        "role": "Linea di vista + Audio Spaziale 2D",
        "details": "Lancia FWorldRaycast filtrato su PBE_QUERY_RECT, accorcia la FLine al punto di impatto, verifica FAudioIsLost/Recover e spara SFX con pitch random."
      },
      {
        "name": "scan_radar()",
        "lines": [
          106,
          111
        ],
        "role": "Interrogazione spaziale circolare",
        "details": "Chiama FWorldQueryCircle intorno al centro del carro armato per trovare tutte le entità nel raggio radar."
      },
      {
        "name": "toggle_music()",
        "lines": [
          113,
          116
        ],
        "role": "Fade fluido sul bus musica",
        "details": "Usa FAudioStreamFadeTo(1, target, 0.7) per azzerare o ripristinare la traccia senza tagli bruschi."
      }
    ],
    "fixesAndCaveats": [
      "Con FRectCollisionMask la collisione scatta solo se il filtro combacia in entrambe le direzioni: (layerA & maskB) != 0 E (layerB & maskA) != 0.",
      "Chiudi sempre gli stream con FAudioStreamClose(id) prima di FAudioShutdown() nel blocco finally."
    ],
    "graphicsTips": [
      "Aggiornare una FLine esistente con FLineSetPoints(50, [(ox, oy), (hx, hy)]) al punto esatto restituito da FWorldRaycast rende visivamente immediato il feedback del laser."
    ],
    "optimizations": [
      "Usa sempre bitmask specifiche (PBE_QUERY_RECT) invece di PBE_QUERY_ALL quando sai che i muri sono solo rettangoli: eviti test inutili su testi e linee.",
      "Preferisci FAudioStreamOpen per tracce musicali lunghe e FAudioLoadWav + FAudioPlayOneShotEx per effetti brevi ripetuti."
    ]
  },
  {
    "id": "ui-tipografia-clip-easing",
    "fileName": "esempio_ui_tipografia_clip_easing.py",
    "title": "UI Pro: Tipografia Multilinea, Clip Rect, Easing & Char Event",
    "subtitle": "Font custom, FTextMeasure, contorno/ombra SDF, ritaglio GPU FDx12ClipRect, curve PBE_EASE_OUT_BACK e input testo Unicode.",
    "category": "basics-batch",
    "difficulty": "Intermedio",
    "totalLines": 104,
    "summary": "Mostra gli strumenti moderni per costruire menu, dialoghi e moduli di input professionali in PyBitEngine v2: testi multilinea centrati con contorno e ombra, ritaglio hardware scissor (slot 1..255), animazione elastica con callback OnAnimDone, input Unicode con FNewCharEvent e integrazione Clipboard Windows.",
    "whatYouSee": "Un pannello dialogo ritagliato in GPU con testo multilinea centrato dotato di contorno scuro e ombra morbida, una card ciano a destra che rimbalza elasticamente con PBE_EASE_OUT_BACK quando premi E e un box inferiore dove appare in tempo reale tutto ciò che digiti sulla tastiera.",
    "controls": [
      {
        "key": "Tastiera",
        "action": "Digita testo Unicode (inclusi accenti e Backspace) tramite FNewCharEvent"
      },
      {
        "key": "E",
        "action": "Anima la card con curva PBE_EASE_OUT_BACK e notifica FRectOnAnimDone"
      },
      {
        "key": "C",
        "action": "Copia il testo negli appunti Windows con FWindowSetClipboard / GetClipboard"
      },
      {
        "key": "ESC",
        "action": "Chiude la finestra"
      }
    ],
    "relatedLessons": [
      4,
      7,
      10
    ],
    "relatedApis": [
      "FTextLoadFont",
      "FTextMeasure",
      "FTextOutline",
      "FTextShadow",
      "FTextSetMaxWidth",
      "FTextSetAlign",
      "FTextSetLineSpacing",
      "FTextClip",
      "FDx12ClipRect",
      "FRectSetEase",
      "FRectOnAnimDone",
      "FRectVisible",
      "FNewCharEvent",
      "FWindowSetClipboard",
      "FWindowGetClipboard",
      "FWindowSetMinMaxSize"
    ],
    "lineByLine": [
      {
        "lineRange": [
          1,
          21
        ],
        "title": "Docstring e import UI Pro, Tipografia & Clipboard",
        "explanation": "Importa finestra con vincoli minimi, clipboard, Clip Rect, Easing, OnAnimDone, tipografia DirectWrite Pro e Char Event."
      },
      {
        "lineRange": [
          22,
          37
        ],
        "title": "Vincoli finestra, LoadFont e definizione Clip Rect slot 1",
        "explanation": "Imposta dimensione minima con FWindowSetMinMaxSize, registra un font custom e definisce lo slot scissor GPU 1 con FDx12ClipRect."
      },
      {
        "lineRange": [
          38,
          53
        ],
        "title": "Tipografia multilinea centrata con Outline, Shadow e Measure",
        "explanation": "Imposta MaxWidth prima di Align CENTER, regola l’interlinea 1.32x, aggiunge contorno e ombra morbida, ritaglia dentro lo slot 1 e misura le dimensioni esatte."
      },
      {
        "lineRange": [
          54,
          73
        ],
        "title": "Card con Easing OUT_BACK, target invisibili e box input",
        "explanation": "Configura FRectSetEase(30, PBE_EASE_OUT_BACK) con due target nascosti via FRectVisible(id, False) e crea il pannello input inferiore."
      },
      {
        "lineRange": [
          74,
          104
        ],
        "title": "Callback OnAnimDone, Char Event Unicode, Clipboard e loop",
        "explanation": "Collega FRectOnAnimDone, gestisce caratteri e Backspace in FNewCharEvent, copia/legge gli appunti Windows e avvia FDx12Loop."
      }
    ],
    "functionBreakdown": [
      {
        "name": "on_anim_done(entity_id, anim_kind)",
        "lines": [
          76,
          79
        ],
        "role": "Callback nativa di fine animazione",
        "details": "Notifica Python appena la transizione C con easing raggiunge il target."
      },
      {
        "name": "on_char(ch)",
        "lines": [
          86,
          91
        ],
        "role": "Input testuale Unicode",
        "details": "Riceve i caratteri già composti dal layout tastiera di Windows (inclusi accenti e maiuscole) e aggiorna il campo testo."
      },
      {
        "name": "copy_to_clipboard()",
        "lines": [
          93,
          96
        ],
        "role": "Integrazione Appunti Windows",
        "details": "Scrive con FWindowSetClipboard e verifica la lettura con FWindowGetClipboard."
      }
    ],
    "fixesAndCaveats": [
      "Usa sempre slot 1..255 in FDx12ClipRect: lo slot 0 significa «nessun ritaglio».",
      "Chiama sempre FTextSetMaxWidth(id, width > 0) prima di FTextSetAlign(id, PBE_TEXT_ALIGN_CENTER / RIGHT).",
      "In pbe_text.c il parametro width di FTextOutline e softness di FTextShadow sono in unità SDF [0.0, 0.45] (non pixel): valori oltre 0.45 ritornano PBE_ERR_INVALID_ARG (-5)."
    ],
    "graphicsTips": [
      "Abbinare un leggero FTextOutline (0.16 in unità SDF, range valido 0.0–0.45) e FTextShadow (dx=2, dy=3, softness=0.12) mantiene leggibili i testi HUD sopra sfondi sia chiari sia scuri."
    ],
    "optimizations": [
      "Calcola il layout una volta sola all’avvio o su WINDOW_RESIZE usando FTextMeasure invece di ricalcolarlo a ogni frame.",
      "Nascondi i marker target con FRectVisible(id, False) così non consumano alcun pixel shader."
    ]
  },
  {
    "id": "video-gamepad-scene-tags",
    "fileName": "esempio_video_gamepad_scene_tags.py",
    "title": "Produzione v2: Video MP4, Gamepad, RawMouse & Scene Tags",
    "subtitle": "Cutscene Media Foundation, XInput + Rumble, FPS Cursor Lock, Drag-Drop file, conferma chiusura, Scene Tags e RAII AlignedBuffer.",
    "category": "games-showcase",
    "difficulty": "Avanzato",
    "totalLines": 124,
    "summary": "Riunisce le funzionalità di produzione avanzate di PyBitEngine v2 in un unico template pronto per giochi completi: riproduzione video MP4 su sprite, cambio livello in una riga con FSceneBeginTag/FSceneFreeTag, Gamepad XInput con vibrazione, modalità FPS LockCursor + RawMouse, drag-and-drop file, intercettazione chiusura finestra, telemetria FEngineMemoryReport e buffer SIMD RAII.",
    "whatYouSee": "A sinistra il player video MP4 integrato nella scena DX12, a destra una griglia di 6 card di livello create dentro FSceneBeginTag(100) che cambiano colore e rigenerazione istantanea premendo T, e in alto una barra HUD live con stato monitor, buffer RAII, Gamepad e conferma uscita.",
    "controls": [
      {
        "key": "T",
        "action": "Esegue FSceneFreeTag(100) e rigenera il livello successivo in una sola chiamata"
      },
      {
        "key": "L",
        "action": "Blocca/Sblocca il cursore (FWindowLockCursor) attivando i delta FNewRawMouseEvent"
      },
      {
        "key": "P / R",
        "action": "Mette in pausa/riprende o riavvolge il video MP4 (FMediaVideoSeek)"
      },
      {
        "key": "Gamepad A",
        "action": "Attiva FGamepadRumble e legge lo stato analogico FGamepadGetState(0)"
      },
      {
        "key": "F9",
        "action": "Mostra il report memoria globale FEngineMemoryReport(dx)"
      },
      {
        "key": "X / ESC",
        "action": "Prima pressione bloccata da FNewWindowCloseEvent (return False), seconda esce"
      }
    ],
    "relatedLessons": [
      10,
      18,
      20
    ],
    "relatedApis": [
      "FMediaVideoLoad",
      "FMediaVideoSprite",
      "FMediaVideoPlay",
      "FMediaVideoPause",
      "FMediaVideoSeek",
      "FMediaVideoSetLoop",
      "FNewGamepadButtonEvent",
      "FGamepadGetState",
      "FGamepadRumble",
      "FNewRawMouseEvent",
      "FWindowLockCursor",
      "FWindowGetMonitors",
      "FNewDropFileEvent",
      "FNewWindowCloseEvent",
      "FSceneBeginTag",
      "FSceneEndTag",
      "FSceneFreeTag",
      "FSceneClear",
      "FEngineMemoryReport",
      "FPackAlignedBuffer"
    ],
    "lineByLine": [
      {
        "lineRange": [
          1,
          25
        ],
        "title": "Docstring e import stack Produzione v2",
        "explanation": "Importa Video Media Foundation, Gamepad XInput, RawMouse, DropFile, WindowClose, Scene Tags, Memory Report e AlignedBuffer RAII."
      },
      {
        "lineRange": [
          26,
          45
        ],
        "title": "Buffer RAII AlignedBuffer, Monitor & Video Player MP4",
        "explanation": "Alloca un buffer SIMD 64B-aligned in un blocco with (auto-free garantito), interroga i monitor Windows e carica/avvia un video MP4 su sprite."
      },
      {
        "lineRange": [
          46,
          69
        ],
        "title": "HUD permanente (tag=0) e generatore livelli con FSceneBeginTag",
        "explanation": "Mantiene l’HUD sul tag 0 mentre raggruppa tutte le entità del livello dentro TAG_LEVEL=100, così FSceneFreeTag(100) pulisce tutto al cambio livello."
      },
      {
        "lineRange": [
          70,
          104
        ],
        "title": "Callback cambio livello, FPS Lock, Video, Gamepad, DropFile e Chiusura",
        "explanation": "Gestisce cambio tag, FWindowLockCursor + RawMouse, pausa video, rumble XInput, file trascinati e la conferma chiusura (return False su prima richiesta)."
      },
      {
        "lineRange": [
          105,
          124
        ],
        "title": "Registrazione eventi, loop e cleanup globale FSceneClear",
        "explanation": "Registra tutti i listener e nel blocco finally scarica il video e svuota l’intera scena multi-modulo con FSceneClear(dx, trim=True)."
      }
    ],
    "functionBreakdown": [
      {
        "name": "build_tagged_level(level_num)",
        "lines": [
          55,
          66
        ],
        "role": "Cambio livello zero-tracking con Scene Tags",
        "details": "Chiama FSceneFreeTag(100), apre FSceneBeginTag(100), crea tutte le entità del nuovo livello e chiude con FSceneEndTag()."
      },
      {
        "name": "on_gamepad_a(pressed)",
        "lines": [
          86,
          89
        ],
        "role": "Feedback aptico e polling XInput",
        "details": "Attiva i motori low/high di FGamepadRumble(0, ...) e legge lo stato completo del controller con FGamepadGetState(0)."
      },
      {
        "name": "on_close_confirm()",
        "lines": [
          98,
          103
        ],
        "role": "Intercettazione sicura della chiusura",
        "details": "Restituisce False alla prima richiesta di chiusura per chiedere conferma senza perdere i progressi."
      }
    ],
    "fixesAndCaveats": [
      "Crea sempre gli elementi HUD permanenti PRIMA di FSceneBeginTag(tag) o DOPO FSceneEndTag() (sul tag 0), altrimenti FSceneFreeTag(tag) eliminerebbe anche l’HUD!",
      "In FNewWindowCloseEvent solo un ritorno esplicito `False` blocca la chiusura: `None` o `True` lasciano chiudere la finestra."
    ],
    "graphicsTips": [
      "Imposta FMediaVideoSetLoop(video_id, True) per usare brevi clip MP4 come sfondi animati nei menu principali del gioco."
    ],
    "optimizations": [
      "Usa sempre `with FPackAlignedBuffer(nbytes, align=64) as buf:` per prevenire memory leak anche in presenza di eccezioni.",
      "Chiama `FSceneClear(dx, trim=True)` nei cambi di stato pesanti (es. fine partita -> menu) per restituire subito RAM e VRAM al sistema."
    ]
  }
];
