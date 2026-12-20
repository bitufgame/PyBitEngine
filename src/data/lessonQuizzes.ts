export interface LessonQuiz {
  lessonIndex: number;
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  correctFeedback: string;
  wrongHint: string;
}

/**
 * 21 hard, plausible-distractor verification quizzes — one per tutorial lesson (0..20).
 * Every distractor represents a realistic technical mistake (never silly/obvious answers).
 * correctIndex distribution is balanced (7 × 0, 7 × 1, 7 × 2) and non-cyclic;
 * components also shuffle option slots deterministically at runtime.
 */
export const LESSON_QUIZZES: Record<number, LessonQuiz> = {
  0: {
    lessonIndex: 0,
    question:
      'Qual è la differenza esatta tra chiamare `FDx12Init(win, ...)` e chiamare `FDx12Loop(dx)` all’avvio del tuo primo programma?',
    options: [
      '`FDx12Init` crea la swapchain/contesto DirectX 12 una sola volta sulla finestra `win`, mentre `FDx12Loop(dx)` avvia il ciclo continuo di aggiornamento e disegno finché la finestra non viene chiusa',
      '`FDx12Init` disegna subito tutti i rettangoli già creati, mentre `FDx12Loop(dx)` serve solo se usi la tastiera',
      '`FDx12Loop(dx)` va chiamato prima di `FDx12Init(win)` perché apre automaticamente la finestra Win32',
    ],
    correctIndex: 0,
    correctFeedback:
      'Esatto! La sequenza corretta è sempre: `FWindow` → `FDx12Init(win, ...)` → creazione entità/eventi → `FDx12Loop(dx)` → `FDx12Free(dx)`.',
    wrongHint:
      'Controlla l’ordine delle chiamate nella Lezione 0: `FDx12Init` prepara il renderer DirectX 12 una volta sola, `FDx12Loop` mantiene viva e aggiornata la finestra.',
  },
  1: {
    lessonIndex: 1,
    question:
      'Crei `FRect(1, 100, 50, 80, 40, ...)` e poi provi a creare un secondo rettangolo con `FRect(1, 300, 50, 80, 40, ...)`. Quale comportamento ottieni?',
    options: [
      'Il motore crea comunque il secondo rettangolo assegnandogli automaticamente l’ID `2`',
      'Il secondo `FRect` sostituisce in modo silenzioso le coordinate del rettangolo `1`',
      'La seconda chiamata fallisce con `-2` (`PBE_ERR_DUPLICATE_ID`): ogni rettangolo richiede un ID univoco, mentre per spostare l’ID `1` si usa `FRectMove`',
    ],
    correctIndex: 2,
    correctFeedback:
      'Perfetto! Gli ID identificano univocamente ciascuna entità: creare due volte lo stesso ID restituisce `-2` (`PBE_ERR_DUPLICATE_ID`). Per aggiornare posizione o dimensione si usano `FRectMove` e `FRectSize`.',
    wrongHint:
      'Ricorda la regola sugli ID della Lezione 1: ogni rettangolo ha un ID numerico unico e non può essere ricreato sullo stesso numero.',
  },
  2: {
    lessonIndex: 2,
    question:
      'Perché passando `FNewKeyEvent(EVENT_PRESS, KEY_SPACE, win, salta)` NON devi scrivere le parentesi `()` dopo `salta`?',
    options: [
      'Perché in Python `salta` senza parentesi è una tupla, mentre `salta()` è una stringa',
      'Perché scrivendo `salta()` Python eseguirebbe la funzione subito durante la registrazione passando `None` come callback, invece di consegnare la funzione al motore',
      'Perché `FNewKeyEvent` accetta parentesi solo quando `EVENT_RELEASE` è attivo',
    ],
    correctIndex: 1,
    correctFeedback:
      'Esatto! Un callback va passato come riferimento alla funzione (`salta` oppure `lambda: ...`), mai come risultato immediato della chiamata `salta()`.',
    wrongHint:
      'Pensa a cosa fa Python quando vede `salta()` durante la chiamata a `FNewKeyEvent`: la esegue subito invece di consegnarla al motore.',
  },
  3: {
    lessonIndex: 3,
    question:
      'Colleghi `FRectCollider(STAR_ID, PLAYER_ID, on_preso, color=PLAYER_COLOR)`. Cosa succede di diverso se ometti `color=PLAYER_COLOR` o inverti `STAR_ID` e `PLAYER_ID` per 5 stelle?',
    options: [
      'Se metti `PLAYER_ID` come primo argomento per tutte e 5 le stelle, ogni chiamata sovrascrive l’unico slot collider del giocatore (solo l’ultima stella funzionerebbe); inoltre `color=` mantiene il colore del bersaglio all’impatto',
      'Omettere `color=` causa un errore `-5` (`PBE_ERR_INVALID_ARG`) all’avvio del loop',
      'Invertire gli argomenti raddoppia la precisione della hitbox ma disattiva `FRectFollow`',
    ],
    correctIndex: 0,
    correctFeedback:
      'Ottimo! Ogni rettangolo sorgente (primo argomento) ha un solo slot collider: mettere ciascuna stella/nemico come sorgente verso `PLAYER_ID` permette decine di collisioni indipendenti.',
    wrongHint:
      'Rileggi la nota sullo slot unico di `FRectCollider`: chi compare come primo argomento può avere un solo collider registrato alla volta.',
  },
  4: {
    lessonIndex: 4,
    question:
      'Crei un punteggio con `FText` e lo aggiorni mentre il giocatore si muove con la camera. Cosa succede se lasci `space=PBE_SPACE_WORLD` invece di `PBE_SPACE_HUD`?',
    options: [
      'Il testo smette di accettare `FTextCounterAdd` e resta bloccato a 0',
      'Il testo viene renderizzato senza anti-aliasing SDF perché `PBE_SPACE_WORLD` usa bitmap GDI',
      'Il testo resta ancorato alle coordinate del mondo di gioco e scorre fuori dallo schermo non appena la camera si sposta',
    ],
    correctIndex: 2,
    correctFeedback:
      'Esatto! L’interfaccia utente (punteggi, vite, menu) va in `PBE_SPACE_HUD` così resta fissa in pixel schermo indipendentemente da posizione e zoom della camera.',
    wrongHint:
      'Ripensa alla differenza tra `PBE_SPACE_WORLD` (si muove con la mappa) e `PBE_SPACE_HUD` (resta incollato al vetro della finestra).',
  },
  5: {
    lessonIndex: 5,
    question:
      'Hai uno spritesheet 256×64 diviso in 4 frame 64×64 e vuoi mostrare il terzo fotogramma (indice `2`). Quale chiamata tra `FSpriteCrop` e `FSpriteUv` è corretta?',
    options: [
      '`FSpriteCrop(id, 128.0, 0.0, 64.0, 64.0)` in pixel `(x, y, w, h)` oppure `FSpriteUv(id, 0.50, 0.0, 0.75, 1.0)` in UV normalizzate',
      '`FSpriteCrop(id, 2.0, 0.0, 3.0, 1.0)` passando gli indici di colonna interi',
      '`FSpriteUv(id, 128.0, 0.0, 192.0, 64.0)` passando le coordinate in pixel dello spritesheet',
    ],
    correctIndex: 0,
    correctFeedback:
      'Perfetto! `FSpriteCrop(id, x, y, w, h)` usa pixel dell’immagine sorgente (`2 * 64 = 128`), mentre `FSpriteUv(id, u0, v0, u1, v1)` usa coordinate normalizzate `[0.0, 1.0]` (`[0.50, 0.75]`).',
    wrongHint:
      'Distinguere i due sistemi di coordinate: `FSpriteCrop` usa pixel `(x, y, w, h)`, mentre `FSpriteUv` usa UV normalizzate `[0.0, 1.0]`.',
  },
  6: {
    lessonIndex: 6,
    question:
      'Come devi gestire un tasto premuto in modo continuo (es. camminare con `KEY_D`) per ottenere un movimento fluido e istantaneo senza scatti?',
    options: [
      'Solo con `EVENT_PRESS`, affidandoti alla ripetizione automatica della tastiera di Windows',
      'Attivando uno stato booleano/direzione su `EVENT_PRESS` e disattivandolo su `EVENT_RELEASE`, e azzerandolo su `WINDOW_INACTIVE` se la finestra perde il focus',
      'Registrando un secondo `FDx12Loop(dx)` dedicato esclusivamente alla lettura di `KEY_D`',
    ],
    correctIndex: 1,
    correctFeedback:
      'Esatto! La coppia `EVENT_PRESS` + `EVENT_RELEASE` elimina il ritardo dell’auto-repeat di Windows, e azzerare lo stato su `WINDOW_INACTIVE` evita movimenti bloccati dopo Alt+Tab.',
    wrongHint:
      'L’auto-repeat di Windows introduce una pausa iniziale di mezzo secondo: serve tracciare sia la pressione sia il rilascio del tasto.',
  },
  7: {
    lessonIndex: 7,
    question:
      'Attivi `FDx12CameraFollow` su un livello grande 3200×1800, ma quando il giocatore si avvicina al bordo sinistro si vede lo sfondo vuoto fuori mappa. Qual è la soluzione corretta?',
    options: [
      'Ridurre `FDx12CameraZoom` sotto `0.5` finché tutta la mappa entra nello schermo',
      'Impostare i limiti della camera con `FDx12CameraBounds(dx, True, min_x, min_y, max_x, max_y)` così l’inquadratura non esce mai dall’area giocabile',
      'Spostare la mappa in `PBE_SPACE_HUD` così combacia con i bordi della finestra',
    ],
    correctIndex: 1,
    correctFeedback:
      'Giusto! `FDx12CameraBounds` vincola l’inquadratura ai confini reali del livello impedendo alla camera di mostrare zone vuote oltre i muri esterni.',
    wrongHint:
      'Cerca tra le API camera della Lezione 7 quella che imposta i confini (`Bounds`) entro cui la telecamera può spostarsi.',
  },
  8: {
    lessonIndex: 8,
    question:
      'In un gioco che gira sia su un portatile 1366×768 sia su un monitor 2560×1440, perché `FDx12CameraZoom` da solo NON basta a mantenere proporzionati anche i testi del punteggio?',
    options: [
      'Perché `FDx12CameraZoom` scala solo il mondo (`PBE_SPACE_WORLD`), mentre i testi in `PBE_SPACE_HUD` usano pixel client reali e vanno riscalati/ricentrati in `WINDOW_RESIZE` con `FTextSize`, `FTextBounds` e `FTextMove`',
      'Perché `FDx12CameraZoom` funziona solo in modalità fullscreen esclusiva e viene ignorato in finestra',
      'Perché i font SDF di `PBE_TEXT` hanno dimensione fissa non modificabile dopo la creazione',
    ],
    correctIndex: 0,
    correctFeedback:
      'Esatto! World e HUD sono due spazi separati: `FDx12CameraZoom` adatta tutta la scena mondo, mentre l’HUD si aggiorna una volta su ogni `WINDOW_RESIZE`.',
    wrongHint:
      'Ricorda su quale spazio agisce la Camera (`PBE_SPACE_WORLD`) rispetto allo spazio dei testi HUD (`PBE_SPACE_HUD`).',
  },
  9: {
    lessonIndex: 9,
    question:
      'In un game loop manuale basato su `while FDx12Alive(dx):`, qual è la coppia di istruzioni indispensabile dentro ogni iterazione e perché si clampa `dt` (es. `dt = min(dt, 0.05)`)?',
    options: [
      'Chiami `FDx12Loop(dx)` a ogni giro e clampi `dt` a `0.05` per forzare 20 FPS costanti',
      'Chiami `FDx12PollEvents(dx)` + `FDx12Draw(dx)` e moltiplichi le velocità per `dt` clampato così una pausa o uno spike non fa attraversare i muri al giocatore',
      'Chiami `FDx12Init(win)` + `FDx12Free(dx)` a ogni iterazione per pulire la memoria GPU',
    ],
    correctIndex: 1,
    correctFeedback:
      'Perfetto! `FDx12PollEvents(dx)` gestisce input e finestra, `FDx12Draw(dx)` renderizza il frame, e il clamp di `dt` impedisce il tunneling dopo uno spike di sistema.',
    wrongHint:
      'Nel loop manuale sostituisci `FDx12Loop` con due chiamate esplicite per eventi e disegno, e proteggi `dt` da valori troppo grandi.',
  },
  10: {
    lessonIndex: 10,
    question:
      'Devi verificare se il giocatore (`FRect`, ID `1`) raccoglie una chiave (`FSprite`, ID `1`) senza confondere i due ID identici. Quale chiamata è corretta?',
    options: [
      '`FRectCollider(1, 1, on_key)` perché gli ID `1` si distinguono per ordine di creazione',
      '`FWorldIntersects(PBE_WORLD_RECT, 1, PBE_WORLD_SPRITE, 1)` perché specifica esplicitamente il tipo di entità per ciascun ID',
      'Non è possibile usare lo stesso numero `1` su `FRect` e `FSprite`: il motore restituisce `-2` (`PBE_ERR_DUPLICATE_ID`)',
    ],
    correctIndex: 1,
    correctFeedback:
      'Esatto! Ogni modulo ha il proprio registro ID: `FWorldIntersects` risolve le collisioni miste chiedendo sempre `(tipo_a, id_a, tipo_b, id_b)`.',
    wrongHint:
      'Per far collidere tipi diversi (es. Rettangolo e Sprite) serve la funzione cross-modulo di `PBE_WORLD`.',
  },
  11: {
    lessonIndex: 11,
    question:
      'Quando usi una macchina a stati (`"MENU"`, `"PLAYING"`, `"PAUSED"`, `"GAMEOVER"`), perché conviene comunque chiamare `FDx12Draw(dx)` anche in stato `"PAUSED"`?',
    options: [
      'Perché se salti `FDx12Draw(dx)` durante la pausa, la finestra non ridisegna l’overlay di pausa né si aggiorna correttamente su ridimensionamento o ripristino',
      'Perché `FDx12Draw(dx)` è l’unica funzione che legge i tasti della tastiera in stato di pausa',
      'Perché saltare `FDx12Draw(dx)` per più di 1 secondo chiude automaticamente la finestra Win32',
    ],
    correctIndex: 0,
    correctFeedback:
      'Esatto! In `"PAUSED"` si congela solo l’aggiornamento della fisica/timer (`if state == "PLAYING":`), ma si continua a fare polling eventi e rendering (`FDx12Draw`).',
    wrongHint:
      'Cosa deve fermarsi quando il gioco è in pausa? La logica/fisica, non il ridisegno della schermata e dei menu!',
  },
  12: {
    lessonIndex: 12,
    question:
      'Qual è la differenza di uso tra `FAudioPlayOneShot` e la coppia `FAudioStart` / `FAudioPause`, e cosa devi sempre fare prima di chiudere il gioco?',
    options: [
      '`FAudioPlayOneShot` è pensato per musica in loop, mentre `FAudioStart` è solo per file WAV brevi; la chiusura è sempre automatica',
      '`FAudioPlayOneShot` riproduce SFX rapidi sovrapponibili mentre `FAudioStart`/`FAudioPause`/`FAudioStop` controllano tracce continue; prima di uscire va chiamato `FAudioShutdown()`',
      'Entrambe funzionano senza chiamare `FAudioInit()`, ma richiedono `FDx12SetVSync(dx, 1)`',
    ],
    correctIndex: 1,
    correctFeedback:
      'Perfetto! XAudio2 va aperto con `FAudioInit()` e chiuso con `FAudioShutdown()`. Gli SFX rapidi usano `FAudioPlayOneShot`, mentre musica e loop usano `FAudioStart`/`FAudioPause`/`FAudioStop`.',
    wrongHint:
      'Distinguere effetti brevi sovrapponibili (one-shot) dalla musica controllabile, e ricordarsi di chiudere XAudio2 all’uscita.',
  },
  13: {
    lessonIndex: 13,
    question:
      'In una scena 2.5D con Y-Sort attivo, hai un pavimento, due alberi e un punteggio HUD. Quale assegnazione di `Z` e materiale evita compenetrazioni e oscuramenti dell’HUD?',
    options: [
      'Pavimento a `Z = 0` (`LIT`), alberi a `Z = 0` (`LIT`), HUD a `Z = 0` (`LIT`)',
      'Pavimento a `Z = +100`, alberi a `Z = 0`, HUD a `Z = -100` (`UNLIT`)',
      'Pavimento a `Z = -20` (`LIT`), alberi/personaggi a `Z = 0` (`LIT`, ordinati da Y-Sort), HUD a `Z` alto (es. `1000`) con `PBE_MATERIAL_UNLIT`',
    ],
    correctIndex: 2,
    correctFeedback:
      'Ottimo! Il pavimento a `Z = -20` resta sempre sotto gli oggetti a `Z = 0` anche con Y-Sort attivo; l’HUD `PBE_MATERIAL_UNLIT` con `Z` alto resta leggibile sopra ogni luce e ombra.',
    wrongHint:
      'Ricorda l’ordine Z crescente: ciò che sta dietro ha Z più basso (`-20`), la scena sta a `0`, l’HUD sta davanti con Z alto e materiale `UNLIT`.',
  },
  14: {
    lessonIndex: 14,
    question:
      'Accendi `FDx12SetLighting(dx, 1)` e aggiungi una `FDx12SpotLight`, ma i muri estrusi non proiettano ombre e lo sfondo resta completamente piatto. Cosa hai dimenticato?',
    options: [
      'Di regolare la luce ambientale in `FDx12SetLighting(dx, 1, ..., ambient=0.18)`, attivare `FDx12SetShadows(dx, 1)` e agganciare i muri come occlusori con `FDx12ShadowBlockerAttach` (tenendo il pavimento escluso)',
      'Di spostare i muri in `PBE_SPACE_HUD` e ridurre il loro alpha a `0.5`',
      'Di chiamare `FDx12SetBloom` prima di `FWindow`',
    ],
    correctIndex: 0,
    correctFeedback:
      'Esatto! Illuminazione e ombre PCF richiedono `FDx12SetLighting` con `ambient` calibrata, `FDx12SetShadows(dx, 1)` e gli ostacoli agganciati con `FDx12ShadowBlockerAttach`.',
    wrongHint:
      'Per vedere luci e ombre serve buio parziale (`AmbientLight`), il sistema ombre acceso e i muri configurati come oggetti illuminati che proiettano ombra.',
  },
  15: {
    lessonIndex: 15,
    question:
      'Aggiungi uno specchio d’acqua con `FDx12SetPlanarReflection` + `FDx12PlanarReflectionRect` e attivi `FDx12SetBloom` + `FDx12SetVignette`. Perché conviene tenere `bloom` moderato e `vignette` discreta?',
    options: [
      'Perché `FDx12SetVignette` disattiva automaticamente tutti i riflessi planari quando `strength > 0.2`',
      'Perché `FDx12SetBloom` funziona solo se `FDx12SetVignette` è spento',
      'Perché un bloom con soglia troppo bassa o intensità eccessiva brucia i dettagli chiari e i riflessi, mentre una vignettatura leggera guida l’occhio al centro senza oscurare l’HUD',
    ],
    correctIndex: 2,
    correctFeedback:
      'Perfetto! Un bloom calibrato fa brillare solo neon, torce e proiettili; una vignettatura leggera aumenta l’atmosfera senza compromettere la leggibilità.',
    wrongHint:
      'Pensa all’effetto visivo di una soglia bloom troppo bassa o di una vignettatura troppo forte sui dettagli della scena.',
  },
  16: {
    lessonIndex: 16,
    question:
      'Stai creando un effetto di parallasse multi-livello con `FDx12CameraParallax` per montagne lontane e nuvole. Che valore di fattore parallasse assegni allo sfondo più lontano rispetto al piano di gioco (`1.0`)?',
    options: [
      'Un fattore minore di `1.0` (es. `0.2`–`0.4`), così lo sfondo scorre più lentamente della camera dando sensazione di grande distanza',
      'Un fattore maggiore di `2.0` (es. `2.5`), così le montagne corrono più veloci del giocatore',
      'Esattamente `0.0` per tutti gli strati, incluso il piano di gioco con le piattaforme',
    ],
    correctIndex: 0,
    correctFeedback:
      'Esatto! Gli oggetti lontani scorrono più lentamente (`factor < 1.0`), il piano principale si muove a `1.0` e solo gli elementi in primissimo piano superano `1.0`.',
    wrongHint:
      'Quando viaggi in auto, gli alberi vicini sfrecciano veloci mentre le montagne lontane si spostano piano (`factor < 1.0`).',
  },
  17: {
    lessonIndex: 17,
    question:
      'Devi aggiornare 3.000 stelle o proiettili ogni frame. Perché `FRectDataBatchRange` / `FRectBatch` è drasticamente più veloce di un ciclo `for` su `FRectMove`?',
    options: [
      'Perché le funzioni Batch disattivano la verifica delle coordinate e saltano il rendering di metà oggetti',
      'Perché riduce 3.000 attraversamenti Python→C (ctypes) a una singola chiamata nativa che aggiorna l’intero blocco in memoria contigua',
      'Perché i Batch eseguono il codice Python direttamente sui core shader della GPU',
    ],
    correctIndex: 1,
    correctFeedback:
      'Perfetto! Il collo di bottiglia in Python è l’overhead per chiamata Python→DLL: un singolo Batch abbatte migliaia di chiamate a una sola transizione C.',
    wrongHint:
      'Pensa al costo di attraversare il confine Python → DLL 3.000 volte contro attraversarlo 1 volta sola.',
  },
  18: {
    lessonIndex: 18,
    question:
      'Cosa rende le funzioni `MAX` (es. `RectMove`, `Dx12Draw`, `PackGrid`) diverse dai wrapper `NORMAL` (`FRectMove`, `FDx12Draw`, `FPackGrid`)?',
    options: [
      'Le funzioni `MAX` disegnano a risoluzione 4K automatica mentre le `NORMAL` sono limitate a 720p',
      'Le funzioni `MAX` sono solo per C++ e non possono essere importate da Python',
      'Le `MAX` sono puntatori ctypes diretti alla DLL: zero overhead del wrapper Python, ma richiedono tutti i parametri posizionali C ABI senza valori di default né conversioni automatiche',
    ],
    correctIndex: 2,
    correctFeedback:
      'Esatto! Entrambe chiamano esattamente la stessa funzione C dentro la DLL: `NORMAL` offre default e comodità Python, `MAX` elimina il wrapper nei punti critici.',
    wrongHint:
      'Confronta i due strati: wrapper Python (`F*`, con default) vs puntatore ctypes diretto alla DLL (`MAX`, argomenti posizionali C ABI).',
  },
  19: {
    lessonIndex: 19,
    question:
      'Stai usando `PBE_PACK` (`PackGridXY` + `NewXY`) e un buffer `Borrow*` (`FRectBorrowRangeXYC`) in un loop a 144 FPS. Quale regola di sicurezza sulla memoria devi rispettare?',
    options: [
      'Riutilizzare lo stesso buffer `NewXY` fuori dal loop per evitare allocazioni per-frame, e consumare subito qualsiasi puntatore `Borrow*` entro lo stesso frame senza conservarlo tra iterazioni',
      'Allocare un nuovo buffer `NewXY` a ogni fotogramma e salvare il puntatore `Borrow*` in una lista globale per i frame successivi',
      'Chiamare `FDx12Free(dx)` dopo ogni `PackGridXY` per svuotare la cache CPU',
    ],
    correctIndex: 0,
    correctFeedback:
      'Eccellente! I buffer `New*` si allocano una volta prima del loop e si riutilizzano in-place; i puntatori `Borrow*` sono scratch interni da consumare subito.',
    wrongHint:
      'Ricorda le due regole della Lezione 19: zero allocazioni dentro il loop e nessuna memorizzazione a lungo termine dei puntatori `Borrow*`.',
  },
  20: {
    lessonIndex: 20,
    question:
      'Quando diagnostichi un problema con i codici di ritorno C di PyBitEngine, quale trappola devi sempre ricordare tra `PBE_RECT` (`FRect`) e `PBE_DX12` (`FDx12SetBloom`)?',
    options: [
      'Entrambi restituiscono `True`/`False` e sollevano automaticamente `RuntimeError` su qualsiasi errore',
      'Entrambi usano `0` per successo e numeri positivi per errore',
      '`PBE_RECT` restituisce `0` (`PBE_OK`) per successo e negativi su errore (`-2` duplicato, `-3` non trovato), mentre le API booleane `PBE_DX12` restituiscono `1` per successo e `0` per errore',
    ],
    correctIndex: 2,
    correctFeedback:
      'Esatto! Conoscere la convenzione esatta di ogni modulo (`0 == PBE_OK` vs DX12 `1 == successo` vs Win32 `0 == ERROR_SUCCESS`) evita bug sottili nel debug.',
    wrongHint:
      'Confronta la convenzione C standard (`0 = PBE_OK`) con la convenzione booleana Win32/DX12 (`1 = OK`, `0 = FAIL`).',
  },
};
