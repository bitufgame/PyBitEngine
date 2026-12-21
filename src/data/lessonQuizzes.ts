export interface LessonQuiz {
  lessonIndex: number;
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  correctFeedback: string;
  wrongHint: string;
}

/**
 * 21 lesson-aligned, plausible-distractor verification quizzes — one per tutorial lesson (0..20).
 *
 * Coherence & anti-guessing design:
 * - Strictly on-topic: every question tests what was actually taught in lesson `i`.
 * - Zero forward spoilers: uses only APIs, constants, and concepts taught in lessons `0..i`.
 * - Zero length bias: 7 shortest, 7 middle, 7 longest correct answers across lessons 0..20.
 * - Balanced `correctIndex` across 0, 1, and 2 (7 each) plus runtime shuffling.
 */
export const LESSON_QUIZZES: Record<number, LessonQuiz> = {
  0: {
    lessonIndex: 0,
    question:
      'Nel modello di PyBitEngine presentato nella Lezione 0, qual è il ruolo esatto dell’ID numerico e di un flag come `PBE_WINDOWED`?',
    options: [
      'L’ID identifica l’oggetto per aggiornarlo dopo; il flag è un interruttore on/off con nome',
      'L’ID stabilisce l’ordine alfabetico degli import Python; il flag attiva automaticamente tutte le luci, le ombre e l’audio del gioco',
      'L’ID indica il numero di fotogrammi al secondo di quell’oggetto sullo schermo, mentre il flag `PBE_WINDOWED` serve soltanto per salvare i punteggi su disco alla chiusura',
    ],
    correctIndex: 0, // SHORTEST
    correctFeedback:
      'Esatto! Ogni oggetto ha un ID numerico scelto da te per ritrovarlo e aggiornarlo, mentre i flag in maiuscolo (come `PBE_WINDOWED`) accendono o spengono opzioni con un nome chiaro.',
    wrongHint:
      'Rileggi le tre parole chiave della Lezione 0: ID di un oggetto (per spostarlo, colorarlo o nasconderlo) e Flag (interruttore acceso/spento con nome).',
  },
  1: {
    lessonIndex: 1,
    question:
      'Vuoi creare con `FWindow` una finestra ridimensionabile classica ma senza cursore del mouse visibile, posizionandola verso il basso dello schermo. Quale scelta è corretta?',
    options: [
      'Usare `PBE_WINDOWED` da solo e passare una `y` negativa per scendere',
      'Sostituire `PBE_WINDOWED` con `PBE_BORDERLESS` perché solo i preset senza cornice nascondono il cursore, e impostare `FNewWinPos` con `(0, 0)` al centro della finestra',
      'Combinare `PBE_WINDOWED | PBE_HIDECURSOR` e ricordare che `(0, 0)` è in alto a sinistra con `y` verso il basso',
    ],
    correctIndex: 2, // MIDDLE
    correctFeedback:
      'Perfetto! L’operatore `|` unisce più flag ("e anche"), e nella grafica 2D l’origine `(0, 0)` sta nell’angolo in alto a sinistra con `y` crescente verso il basso.',
    wrongHint:
      'Ricorda le due regole della Lezione 1: i flag si combinano con `|` e la coordinata `y` aumenta scendendo verso il basso dello schermo.',
  },
  2: {
    lessonIndex: 2,
    question:
      'Nel tuo primo programma completo con `FDx12Init`, `FDx12Color`, `FDx12Loop` e `FDx12Free`, quale regola sull’ordine delle chiamate e sui colori RGBA è corretta?',
    options: [
      'I colori RGBA vanno passati come interi `0..255` e gli oggetti grafici vanno creati subito dopo `FDx12Loop` così il ciclo li mostra in tempo reale',
      'Gli oggetti vanno creati dopo `FDx12Init` e prima di `FDx12Loop`, i colori usano valori `0.0..1.0` e `FDx12Free` libera la scheda video quando chiudi la finestra',
      'Con `PBE_VSYNC_ON` i colori si invertono e `FDx12Free` va chiamato prima di `FDx12Loop`',
    ],
    correctIndex: 1, // LONGEST
    correctFeedback:
      'Esatto! La sequenza corretta è `FWindow` → `FDx12Init` → creazione oggetti → `FDx12Loop` → `FDx12Free`, e ogni canale RGBA in PyBitEngine va da `0.0` a `1.0`.',
    wrongHint:
      'Controlla la Lezione 2: `FDx12Loop` resta attivo finché la finestra è aperta, e i canali colore sono numeri tra `0.0` e `1.0`.',
  },
  3: {
    lessonIndex: 3,
    question:
      'Hai già creato un rettangolo giocatore con `FRect(PLAYER, ...)` prima di `FDx12Loop`. Qual è il modo corretto di spostarlo, ordinarlo rispetto allo sfondo e leggerne posizione e dimensioni?',
    options: [
      'Aggiornarlo con `FRectMove`, ordinare i piani con `FRectZ` e leggere `(rc, x, y, w, h)` con `FRectBounds`',
      'Ricreare `FRect(PLAYER, ...)` a ogni fotogramma con nuove coordinate e chiamare `FRectExists(PLAYER)` per portare il rettangolo in primo piano',
      'Chiamare `FRectRemove(PLAYER)` prima di ogni spostamento, poi `FRectRounded` per assegnargli un piano Z superiore allo sfondo e leggere le dimensioni tramite `FRectColor`',
    ],
    correctIndex: 0, // SHORTEST
    correctFeedback:
      'Ottimo! Si crea il rettangolo una volta sola e lo si aggiorna con `FRectMove`, `FRectSize` o `FRectColor`; con `FRectZ` gestisci chi sta davanti e con `FRectBounds` leggi `(rc, x, y, w, h)`.',
    wrongHint:
      'Rileggi la Lezione 3: non ricreare mai lo stesso rettangolo ogni fotogramma; usa `FRectMove`, `FRectZ` e `FRectBounds`.',
  },
  4: {
    lessonIndex: 4,
    question:
      'Uno sprite pixel-art ha già attivo il flag `SPRITE_NEAREST`. Quale chiamata a `FSpriteFlags(id, mask, flags)` accende `SPRITE_FLIP_X` lasciando intatto `SPRITE_NEAREST`?',
    options: [
      'Chiamare `FSpriteFlags(id, 0, SPRITE_FLIP_X)` passando `0` come maschera',
      'Passare `FSpriteFlags(id, SPRITE_NEAREST, SPRITE_FLIP_X)` così il motore disattiva temporaneamente il filtro pixel-art e applica lo specchiamento tramite `FSpriteCrop`',
      'Chiamare `FSpriteFlags(id, SPRITE_FLIP_X, SPRITE_FLIP_X)` così modifichi solo il bit di flip senza toccare `SPRITE_NEAREST`',
    ],
    correctIndex: 2, // MIDDLE
    correctFeedback:
      'Esatto! In `FSpriteFlags(id, mask, flags)`, `mask` indica su quali interruttori intervenire: lasciando `SPRITE_NEAREST` fuori dalla maschera, il filtro pixel-art resta acceso.',
    wrongHint:
      'Controlla il significato di `mask` e `flags` in `FSpriteFlags` nella Lezione 4: `mask` sceglie quali flag modificare, lasciando invariati gli altri.',
  },
  5: {
    lessonIndex: 5,
    question:
      'Registrando una callback da tastiera con `FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, win, esci)`, perché devi scrivere `esci` SENZA le parentesi `()`?',
    options: [
      'Perché con `esci()` Python eseguirebbe subito la funzione all’avvio passando il suo valore di ritorno (`None`) invece di consegnare la callback a PyBitEngine',
      'Perché le parentesi `()` sono ammesse solo negli eventi `MOUSE_CLICKED`',
      'Perché usando le parentesi la callback verrebbe eseguita soltanto dopo la chiusura di `FDx12Loop`, ignorando tutte le pressioni durante la partita',
    ],
    correctIndex: 0, // LONGEST
    correctFeedback:
      'Perfetto! A `FNewKeyEvent` (e a tutti gli eventi `FNew*Event`) va passato il riferimento alla funzione senza `()`, così sarà il motore a chiamarla quando avviene l’evento.',
    wrongHint:
      'Pensa a cosa succede in Python quando aggiungi `()` al nome di una funzione: la stai eseguendo immediatamente invece di passarla come callback.',
  },
  6: {
    lessonIndex: 6,
    question:
      'Vuoi far muovere il giocatore in modo fluido mentre tiene premuto un tasto e fermare il movimento su entrambi gli assi quando serve. Quale approccio è corretto?',
    options: [
      'Chiamare `FRectMove` solo dentro `EVENT_REPEAT` e usare `FRectGoTo` a velocità nulla quando il giocatore rilascia il tasto, evitando `RECT_MOVE_X` e `RECT_MOVE_Y`',
      'Avviare `FRectMoving` su `EVENT_PRESS` e fermare con `FRectStop(..., RECT_MOVE_X | RECT_MOVE_Y)` su `EVENT_RELEASE`',
      'Usare `FRectRandomMove` con `RECT_MOVE_X` su `EVENT_PRESS` e disattivarlo con `FRectColoring` su `EVENT_RELEASE` per mantenere la velocità costante',
    ],
    correctIndex: 1, // SHORTEST
    correctFeedback:
      'Esatto! La coppia `FRectMoving` su `EVENT_PRESS` e `FRectStop` su `EVENT_RELEASE` garantisce movimento fluido e reattivo, e `RECT_MOVE_X | RECT_MOVE_Y` agisce su entrambi gli assi.',
    wrongHint:
      'Rileggi la Lezione 6: per muovere un oggetto in pixel al secondo usa `FRectMoving` alla pressione e `FRectStop` al rilascio, combinando gli assi con `|`.',
  },
  7: {
    lessonIndex: 7,
    question:
      'Devi gestire più monete verso lo stesso `PLAYER`, e capire in `FNewRectWindowEvent` se il giocatore ha toccato il bordo sinistro. Quale coppia di regole è corretta?',
    options: [
      'Usare `PLAYER` come primo argomento su tutte le monete e leggere `edges == RECT_EDGE_LEFT`',
      'Mettere ogni moneta come primo argomento in `FRectCollider(moneta, PLAYER, ...)` e testare il bordo con `edges & RECT_EDGE_LEFT`',
      'Registrare ogni moneta con `FRectHitTest` usando `PLAYER` come sorgente unica in `FRectColliderStatic`, e combinare `RECT_WINDOW_TOUCH` con `RECT_EDGE_LEFT` tramite `|` dentro la callback',
    ],
    correctIndex: 1, // MIDDLE
    correctFeedback:
      'Giusto! Ogni ID sorgente (primo argomento) ha 1 solo slot collider attivo, quindi conviene mettere ciascuna moneta come sorgente; sui bordi si controlla un flag singolo con `&`.',
    wrongHint:
      'Ricorda le due regole della Lezione 7: slot unico sul primo argomento di `FRectCollider` e operatore `&` per leggere un singolo bordo da `edges`.',
  },
  8: {
    lessonIndex: 8,
    question:
      'In un gioco con musica di sottofondo ed effetti rapidi (salti, monete, spari), quale gestione del ciclo audio è corretta?',
    options: [
      'Inizializzare con `FAudioInit`, usare `FAudioStart(..., loop=True)` più `FAudioPause`/`FAudioResume` per la musica, `FAudioPlayOneShot` per gli effetti sovrapponibili e chiudere con `FAudioShutdown`',
      'Caricare solo file GIF con `FMediaGifLoad` per gli effetti sonori, usare `FAudioPlayOneShot` per la colonna sonora in loop e saltare `FAudioInit` perché non è richiesto',
      'Avviare ogni sparo con `FAudioStart` senza `FAudioShutdown` all’uscita',
    ],
    correctIndex: 0, // LONGEST
    correctFeedback:
      'Perfetto! XAudio2 si apre con `FAudioInit` e si chiude con `FAudioShutdown`; `FAudioStart(..., loop=True)` gestisce musica e pause, mentre `FAudioPlayOneShot` riproduce SFX brevi senza troncarli.',
    wrongHint:
      'Distinguere la musica in loop controllabile (`FAudioStart`/`Pause`/`Resume`) dagli effetti rapidi sovrapponibili (`FAudioPlayOneShot`), senza dimenticare avvio e chiusura del sistema audio.',
  },
  9: {
    lessonIndex: 9,
    question:
      'Attivi `FDx12CameraFollow` su una mappa grande 2400×1400: vuoi che la telecamera non mostri mai il vuoto oltre i muri e che il punteggio resti fisso sullo schermo. Cosa usi?',
    options: [
      'Sposti sia i muri sia il punteggio in `PBE_SPACE_WORLD` e disattivi `FDx12CameraFollow` quando il giocatore si avvicina a metà mappa',
      'Imposti `FDx12CameraBounds` sulla mappa e assegni `PBE_SPACE_HUD` al punteggio con `FTextSpace`',
      'Riduci `FDx12CameraZoom` sotto `0.5` finché tutta la mappa sta nella finestra e richiami `FDx12WorldToScreen` sul testo punteggio per impedirgli di seguire la telecamera',
    ],
    correctIndex: 1, // SHORTEST
    correctFeedback:
      'Esatto! `FDx12CameraBounds` vincola la telecamera ai limiti reali del livello, mentre `FTextSpace(..., PBE_SPACE_HUD)` mantiene il punteggio inchiodato alla finestra.',
    wrongHint:
      'Rileggi la Lezione 9: quale funzione blocca la camera nei confini della mappa e quale spazio tiene fermo l’HUD sullo schermo?',
  },
  10: {
    lessonIndex: 10,
    question:
      'Su un portatile 1366×768 e su un monitor 2560×1440, perché chiamare solo `FDx12CameraZoom` dentro `WINDOW_RESIZE` non basta a tenere proporzionati anche i testi del punteggio?',
    options: [
      'Perché `FDx12CameraZoom` funziona solo con `SPRITE_NEAREST` attivo e blocca `FTextMove`',
      'Perché `FDx12CameraZoom` scala solo `PBE_SPACE_WORLD`, mentre l’HUD (`PBE_SPACE_HUD`) usa pixel reali e va aggiornato con `FTextSize`/`FTextBounds`/`FTextMove`',
      'Perché `WINDOW_RESIZE` non viene inviato quando l’utente allarga la finestra su monitor ultrawide 21:9, quindi occorre ricreare l’intera finestra e richiamare `FDx12CameraLookAt` ogni secondo',
    ],
    correctIndex: 1, // MIDDLE
    correctFeedback:
      'Esatto! La camera adatta solo `PBE_SPACE_WORLD`; gli elementi in `PBE_SPACE_HUD` lavorano in pixel reali della finestra e vanno riscalati e riposizionati dentro `WINDOW_RESIZE`.',
    wrongHint:
      'Ricorda la distinzione tra `PBE_SPACE_WORLD` (scalato da `FDx12CameraZoom`) e `PBE_SPACE_HUD` (ancorato ai pixel reali della finestra).',
  },
  11: {
    lessonIndex: 11,
    question:
      'In un game loop controllato `while FDx12Alive(dx):` con stati `"MENU"`, `"PLAYING"`, `"PAUSED"`, `"GAME_OVER"`, quali chiamate devi mantenere sempre nel ciclo e perché si clampa `dt = min(now - last, 0.05)`?',
    options: [
      'Eseguire sempre `FDx12PollEvents(dx)` e `FDx12Draw(dx)` (anche in `"PAUSED"` per ridisegnare finestra e menu) e clampare `dt` per evitare salti enormi dopo pause o trascinamento finestra',
      'Sospendere sia `FDx12PollEvents(dx)` sia `FDx12Draw(dx)` appena lo stato passa a `"PAUSED"`',
      'Richiamare `FDx12Loop(dx)` dentro il `while` al posto di `FDx12Draw(dx)` e aumentare `dt` a `0.5` secondi così i movimenti risultano identici su monitor 60 Hz e 240 Hz',
    ],
    correctIndex: 0, // LONGEST
    correctFeedback:
      'Ottimo! In `"PAUSED"` si ferma solo la logica di gioco (`if state == "PLAYING":`), ma eventi e rendering continuano; il clamp su `dt` protegge da scatti e salti dopo pause o trascinamento della finestra.',
    wrongHint:
      'Quando il gioco è in pausa deve fermarsi la fisica, non la gestione eventi né il ridisegno dello schermo; inoltre `dt` va limitato verso l’alto.',
  },
  12: {
    lessonIndex: 12,
    question:
      'In uno sparatutto molto frenetico vuoi mantenere 60–240 FPS senza creare e distruggere decine di proiettili al secondo. Come applichi l’Object Pooling?',
    options: [
      'Chiami `FRectRemove` appena un proiettile colpisce un bersaglio e poi lo ricrei con `FRect` sullo stesso ID dentro un timer, aggiungendo `FDx12CameraShake` per nascondere eventuali rallentamenti',
      'Pre-crei un pool fisso nascosto con `FRectHide` e ricicli gli slot con `FRectMove` e `FRectShow`',
      'Nascondi lo schermo con `FDx12CameraShake` finché ci sono più di 10 proiettili attivi e aggiorni `FTextCounterAdd` solo a fine partita',
    ],
    correctIndex: 1, // SHORTEST
    correctFeedback:
      'Perfetto! L’Object Pooling alloca gli slot una volta all’avvio del livello (`FRectHide`) e li riutilizza con `FRectMove` + `FRectShow`, evitando continue creazioni e rimozioni.',
    wrongHint:
      'Rileggi la sezione Object Pooling della Lezione 12: si creano in anticipo i proiettili nascosti e li si mostra/riposiziona al bisogno.',
  },
  13: {
    lessonIndex: 13,
    question:
      'In un gioco top-down con `FDx12SetYSort(dx, True)` e uno sfondo di montagne lontane gestito con `FDx12CameraParallax`, quale configurazione è corretta?',
    options: [
      'Pavimento a `Z = 0` e montagne lontane con fattore parallasse `1.5` così scorrono più veloci del giocatore',
      'Pavimento a `Z = 900` sopra gli alberi così resta sempre visibile mentre cammini, e montagne lontane con fattore parallasse `0.0` abbinato a `FRectExtrude` con `height` negativo',
      'Pavimento su `Z` negativo (es. `-20`) sotto la scena a `Z = 0`, e montagne lontane con fattore `< 1.0` (es. `0.35`)',
    ],
    correctIndex: 2, // MIDDLE
    correctFeedback:
      'Esatto! Con Y-Sort attivo il pavimento deve stare su un `Z` negativo (`-20`) per non coprire mai il giocatore; nella parallasse gli strati lontani scorrono più piano (`factor < 1.0`).',
    wrongHint:
      'Ricorda le due regole della Lezione 13: pavimento su `Z` negativo con Y-Sort attivo e montagne lontane con fattore parallasse inferiore a `1.0`.',
  },
  14: {
    lessonIndex: 14,
    question:
      'Hai acceso `FDx12SetLighting` e aggiunto una `FDx12SpotLight`, ma i muri non reagiscono alla luce e non proiettano ombre. Quali passaggi obbligatori mancano?',
    options: [
      'Abbassare `ambient` in `FDx12SetLighting`, impostare `PBE_MATERIAL_LIT` con `FRectMaterial` sui muri, attivare `FDx12SetShadows` e agganciare i muri (non il pavimento) con `FDx12ShadowBlockerAttach`',
      'Spostare i muri in `PBE_SPACE_HUD` e cambiare il materiale del pavimento in `PBE_MATERIAL_UNLIT`',
      'Caricare una normal map con `FSpriteNormalMapLoad` anche sui rettangoli e alzare `ambient` a `1.0` in `FDx12SetLighting` così le ombre risaltano di più',
    ],
    correctIndex: 0, // LONGEST
    correctFeedback:
      'Esatto! Servono tutti gli anelli della catena: `ambient` calibrata in `FDx12SetLighting`, materiale `PBE_MATERIAL_LIT` sugli oggetti illuminati, `FDx12SetShadows` acceso e blocker solo sugli ostacoli.',
    wrongHint:
      'Rileggi la catena obbligatoria delle luci nella Lezione 14: ambiente calibrato, luce attiva, materiale `PBE_MATERIAL_LIT`, ombre accese e `FDx12ShadowBlockerAttach` sui muri.',
  },
  15: {
    lessonIndex: 15,
    question:
      'Stai aggiungendo una pozzanghera riflettente e post-processing in una scena notturna. Quale combinazione mantiene buona resa visiva e prestazioni GPU?',
    options: [
      'Usare il piano riflettente globale sull’intero schermo con `blur` alto su più pannelli sovrapposti e disattivare il tone mapping con `PBE_TONEMAP_NONE`',
      'Spegnere `FDx12SetBloom` e impostare `FDx12SetVignette` al massimo così solo le scritte `PBE_MATERIAL_UNLIT` si riflettono nella zona d’acqua creata con `FDx12PlanarReflectionAttach`',
      'Delimitare l’acqua con `FDx12PlanarReflectionRect`, calibrare `FDx12SetBloom`/`FDx12SetVignette` e usare `PBE_TONEMAP_ACES`',
    ],
    correctIndex: 2, // SHORTEST
    correctFeedback:
      'Perfetto! `FDx12PlanarReflectionRect` limita il calcolo alla sola zona d’acqua, `FDx12SetBloom` e `FDx12SetVignette` calibrati esaltano l’atmosfera e `PBE_TONEMAP_ACES` evita colori bruciati.',
    wrongHint:
      'Controlla i consigli GPU della Lezione 15: quando l’acqua è circoscritta conviene delimitare il riflesso alla zona visibile e usare un Tone Mapping cinematografico.',
  },
  16: {
    lessonIndex: 16,
    question:
      'Vuoi far orbitare uno scudo rettangolare attorno a una scritta compiendo circa 1 giro al secondo, e creare un widget desktop in cui i clic passano attraverso. Cosa usi?',
    options: [
      'Passi velocità `6.28` rad/s a `FWorldOrbit` tra `PBE_WORLD_RECT` e `PBE_WORLD_TEXT`, e usi `PBE_OVERLAY` (che include `PBE_CLICKTHROUGH`)',
      'Passi `360.0` gradi/s a `FWorldChainCreate` e nascondi la finestra con `FWindowClearTransparentRects`',
      'Passi `1.0` giro/s a `FWorldOrbitStop` per mantenere attivo il satellite, e crei la finestra con `PBE_FIXED` sperando che `PBE_CLICKTHROUGH` lasci passare i clic verso il desktop sottostante',
    ],
    correctIndex: 0, // MIDDLE
    correctFeedback:
      'Esatto! `FWorldOrbit` misura la velocità in radianti al secondo (`6.28` ≈ 1 giro completo/s) anche tra tipi diversi, mentre `PBE_OVERLAY` include `PBE_CLICKTHROUGH` per lasciar passare i clic.',
    wrongHint:
      'Ricorda unità e preset della Lezione 16: `FWorldOrbit` usa radianti al secondo (`6.28` ≈ 1 giro/s) e `PBE_OVERLAY` combina trasparenza e `PBE_CLICKTHROUGH`.',
  },
  17: {
    lessonIndex: 17,
    question:
      'Devi generare e aggiornare 5.000 piastrelle o stelle in blocco invece di eseguire 5.000 chiamate a `FRect`. Perché `FPackGrid` + `PackIds`/`PackFloats` + `FRectBatch` è così più veloce?',
    options: [
      'Perché `FRectBatch` salta la creazione degli oggetti e aggiorna soltanto un fotogramma su due',
      'Perché converte liste e griglie una volta in blocchi contigui pronti per il C e spedisce migliaia di entità al motore in un’unica chiamata nativa con `FRectBatch`/`FRectZBatch`',
      'Perché `FPackGrid` sposta automaticamente tutte le piastrelle in `PBE_SPACE_HUD` e `PBE_BATCH_STAGGER` dimezza il numero di rettangoli disegnati ogni frame',
    ],
    correctIndex: 1, // LONGEST
    correctFeedback:
      'Perfetto! Impacchettare i dati una volta in memoria contigua con `PBE_PACK` e `PBE_COMMON` e inviare tutto con `FRectBatch`/`FRectZBatch` abbatte migliaia di chiamate Python→C in un solo passaggio.',
    wrongHint:
      'Confronta 5.000 chiamate singole da Python al motore contro una singola chiamata nativa su dati già impacchettati in blocchi contigui.',
  },
  18: {
    lessonIndex: 18,
    question:
      'Quando passi alla modalità MAX (es. `Rect`, `PackGridXY`, `RectBatchRangeXYFast` con buffer `NewFloats`/`NewColors`), cosa cambia rispetto alle funzioni `F*`?',
    options: [
      'Le funzioni MAX sono disponibili solo per immagini `FSprite`, aggiungono valori di default extra e obbligano a ricreare un nuovo buffer `NewFloats` a ogni singolo fotogramma del gioco',
      'Le funzioni MAX attivano in automatico `FDx12SetOpaqueMode` e disabilitano tutte le collisioni del gioco per guadagnare velocità anche con soli 20 rettangoli',
      'Sono puntatori C diretti senza wrapper né default: riusano buffer `New*` azzerando l’overhead Python',
    ],
    correctIndex: 2, // SHORTEST
    correctFeedback:
      'Esatto! La corsia MAX espone direttamente i puntatori C senza wrapper Python né argomenti di default, lavorando su buffer riutilizzabili allocati una volta sola con `New*`.',
    wrongHint:
      'Rileggi la Lezione 18: confronta la comodità dei wrapper `F*` con la chiamata C diretta su buffer riutilizzabili `New*` della modalità MAX.',
  },
  19: {
    lessonIndex: 19,
    question:
      'Abiliti `FDx12SetProfiling(dx, 1)` e con `FDx12ProfileNs` vedi che il tempo più alto è in `PBE_PROFILE_GPU`. Quale intervento tra le leve hardware di PyBitEngine attacca direttamente quel collo di bottiglia?',
    options: [
      'Aumentare `FDx12SetMaxFrameLatency` a `1` e aggiungere una Spatial Hash Grid per saltare `FDx12Draw`',
      'Disattivare `PackOffsetXY` e tornare a creare nuovi rettangoli in Python a ogni fotogramma così il garbage collector riduce l’utilizzo della memoria video durante il rendering',
      'Ridurre banda VRAM con `PBE_RECT_GPU_XY_RGBA8_SOA` (12 byte) e attivare `FDx12SetOpaqueMode(dx, 1)` senza trasparenze',
    ],
    correctIndex: 2, // MIDDLE
    correctFeedback:
      'Eccellente! Quando il profiler indica un collo di bottiglia su `PBE_PROFILE_GPU`, agisci su banda VRAM (`PBE_RECT_GPU_XY_RGBA8_SOA`), alpha blending (`FDx12SetOpaqueMode`), ombre e riflessi.',
    wrongHint:
      'Controlla la distinzione della Lezione 19 tra `PBE_PROFILE_SCENE` (CPU/Python), `PBE_PROFILE_GPU` (banda e pixel su scheda video) e `PBE_PROFILE_PRESENT` (attesa monitor).',
  },
  20: {
    lessonIndex: 20,
    question:
      'Mentre esegui il debug finale prima del rilascio, quale affermazione su codici errore, diagnostica e chiusura pulita è interamente corretta?',
    options: [
      'Tutte le funzioni di ogni modulo restituiscono `True` o `False` e `FDx12Free` chiude anche l’audio',
      'Le chiamate `PBE_RECT` segnalano successo con `1` mentre `FDx12LastError` e `FEventLastError` servono solo dopo aver chiamato `FDx12Free(dx)` a fine partita',
      'Quasi tutte le NORMAL restituiscono `PBE_OK` (`0`) o negativi su errore (`PBE_ERR_DUPLICATE_ID`, `PBE_ERR_NOT_FOUND`); diagnostichi con `FDx12LastError`/`FEventLastError` e chiudi audio e sprite prima di `FDx12Free`',
    ],
    correctIndex: 2, // LONGEST
    correctFeedback:
      'Esatto! Conoscere i codici `PBE_OK`/`PBE_ERR_*`, interrogare `FDx12LastError` e `FEventLastError` e chiudere ordinatamente audio, sprite/GIF e infine `FDx12Free` previene bug e leak.',
    wrongHint:
      'Rileggi la Lezione 20: codici negativi di errore (`PBE_OK = 0`), diagnostica tramite `FDx12LastError`/`FEventLastError` e ordine pulito di chiusura prima di `FDx12Free`.',
  },
};
