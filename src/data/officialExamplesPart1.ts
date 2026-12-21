import type { OfficialExampleGuide } from './officialExamplesTypes';

export const OFFICIAL_EXAMPLES_PART_1: OfficialExampleGuide[] = [
  // =========================================================================
  // 1. esempio_nuove_funzioni_rect.py (44 righe)
  // =========================================================================
  {
    id: 'nuove-funzioni-rect',
    fileName: 'esempio_nuove_funzioni_rect.py',
    title: 'Movimenti Autonomi Rect (GoTo, Follow, Random, Fade)',
    subtitle: '4 comportamenti nativi in C senza alcun game loop Python',
    category: 'basics-batch',
    difficulty: 'Base',
    totalLines: 44,
    summary:
      'Mostra in appena 44 righe come delegare completamente al motore C di `PBE_RECT` il movimento guidato da tastiera (`FRectMoving`), il raggiungimento di un punto (`FRectGoTo`), l’inseguimento continuo di un bersaglio mobile (`FRectFollow`), il vagare casuale normalizzato (`FRectRandomMove`) e la dissolvenza graduale (`FRectTransparencyTo`).',
    whatYouSee:
      'Una finestra 900×600 scura con 4 quadrati colorati: il quadrato 1 azzurro raggiunge la posizione iniziale del giocatore (2, viola/rosa); il quadrato 3 verde continua a inseguire il giocatore ovunque lo sposti con le frecce; il quadrato 4 giallo vaga casualmente nelle 8 direzioni mentre sfuma in trasparenza.',
    controls: [
      { key: 'Frecce Su/Giù/Sinistra/Destra', action: 'Cambia direzione continua del Rect 2 (giocatore)' },
    ],
    relatedLessons: [3, 6],
    relatedApis: [
      'FWindow',
      'FDx12Init',
      'FDx12SetFps',
      'FRect',
      'FRectGoTo',
      'FRectMoving',
      'FRectFollow',
      'FRectRandomMove',
      'FRectTransparencyTo',
      'FNewKeyEvent',
      'FDx12Loop',
      'FDx12Free',
    ],
    lineByLine: [
      {
        lineRange: [1, 6],
        title: 'Import, creazione finestra e avvio DirectX 12',
        explanation:
          'Riga 1 importa tutte le API di PyBitEngine. Le righe 3–4 aprono una finestra 900×600 con `PBE_WINDOWED | PBE_NOPAINT` (disattiva il ridisegno GDI di Windows per evitare sfarfallii). Riga 5 inizializza DirectX 12 con sfondo blu-notte `(0.08, 0.09, 0.12, 1.0)` e riga 6 limita il renderer a 60 FPS.',
        engineNote:
          'Nota sull’import: negli script distribuiti dopo l’installazione del pacchetto usa `from PyBitEngine import ...` (senza `.src`).',
      },
      {
        lineRange: [8, 11],
        title: 'Creazione di Rect 1, Rect 2 e ordine GoTo one-shot',
        explanation:
          'Riga 9 crea il quadrato `1` (azzurro, 45×45) in `(60, 80)` e riga 10 crea il quadrato `2` (magenta, 55×55) in `(650, 400)`. Riga 11 lancia `FRectGoTo(1, 2, RECT_MOVE_X | RECT_MOVE_Y, 220.0)`: il motore calcola in C la posizione attuale di `2` e muove `1` verso quel punto a 220 px/s, poi si ferma una volta arrivato.',
        engineNote:
          'Differenza chiave: `FRectGoTo` fissa il bersaglio al momento della chiamata; se il Rect 2 si sposta dopo, il Rect 1 arriva dove il 2 era partito.',
      },
      {
        lineRange: [13, 30],
        title: 'Controllo direzionale del giocatore con 4 callback',
        explanation:
          'Le righe 13–23 definiscono 4 funzioni che chiamano `FRectMoving(2, ...)` usando le maschere esclusive `RECT_MOVE_Y_ONLY` e `RECT_MOVE_X_ONLY` (che azzerano automaticamente l’altro asse). Le righe 26–29 collegano le 4 frecce tramite `FNewKeyEvent(EVENT_PRESS, ...)`.',
        engineNote:
          'Usare `RECT_MOVE_X_ONLY` invece di `RECT_MOVE_X` impedisce che resti attiva la velocità verticale precedente quando giri di 90°.',
      },
      {
        lineRange: [32, 41],
        title: 'Inseguimento continuo (Follow), movimento casuale e fade',
        explanation:
          'Righe 33–35 creano il Rect `3` (verde) e attivano `FRectFollow(3, 2, RECT_MOVE_X | RECT_MOVE_Y, 150.0)`: a differenza di `FRectGoTo`, il motore C ricalcola la direzione verso `2` a ogni fotogramma. Righe 38–39 creano il Rect `4` (giallo) con `FRectRandomMove` (velocità diagonale già normalizzata a 130 px/s) e riga 42 avvia una dissolvenza graduale fino ad alpha `0.15` con velocità `0.35/s` tramite `FRectTransparencyTo`.',
      },
      {
        lineRange: [43, 44],
        title: 'Loop principale nativo e rilascio GPU',
        explanation:
          'Riga 43 avvia `FDx12Loop(dx12)` che blocca Python mentre il motore C anima tutti e 4 i rettangoli a 60 FPS. Quando chiudi la finestra, riga 44 libera risorse GPU e swapchain con `FDx12Free(dx12)`.',
      },
    ],
    functionBreakdown: [
      {
        name: 'move_player_up',
        lines: [13, 14],
        role: 'Muove il Rect 2 verso l’alto',
        details:
          'Chiama `FRectMoving(2, RECT_MOVE_Y_ONLY, -240.0)`: imposta velocità verticale negativa (su in coordinate schermo) azzerando la componente X.',
      },
      {
        name: 'move_player_down',
        lines: [16, 17],
        role: 'Muove il Rect 2 verso il basso',
        details:
          'Chiama `FRectMoving(2, RECT_MOVE_Y_ONLY, 240.0)`: muove il giocatore verso il basso a 240 px/s.',
      },
      {
        name: 'move_player_left',
        lines: [19, 20],
        role: 'Muove il Rect 2 a sinistra',
        details:
          'Chiama `FRectMoving(2, RECT_MOVE_X_ONLY, -240.0)`: muove a sinistra a 240 px/s fermando qualsiasi moto verticale residuo.',
      },
      {
        name: 'move_player_right',
        lines: [22, 23],
        role: 'Muove il Rect 2 a destra',
        details:
          'Chiama `FRectMoving(2, RECT_MOVE_X_ONLY, 240.0)`: muove a destra a 240 px/s.',
      },
    ],
    fixesAndCaveats: [
      'Mancano `EVENT_RELEASE` + `FRectStop(2)` e `FRectWindowCollider(2, ...)`: in un gioco vero, senza questi due elementi il Rect 2 non si ferma al rilascio della freccia e può uscire oltre i bordi della finestra.',
      'Manca un blocco `try ... finally` con `FDx12Free(dx12)` e `FWindowClose(win)` e manca `KEY_ESCAPE` per chiudere rapidamente.',
      'Sostituisci `from PyBitEngine.src import *` con import espliciti `from PyBitEngine import FWindow, FDx12Init, ...` per compatibilità con il pacchetto installato.',
    ],
    graphicsTips: [
      'Sostituisci `FRect` con `FRectRounded(..., radius=10)` e aggiungi un bordo sottile `FRectBorder` per far risaltare immediatamente i 4 ruoli (giocatore, inseguitore, pattuglia, bersaglio).',
      'Aggiungi etichette piccole con `FText` o un colore di sfondo leggermente più contrastato per distinguere a colpo d’occhio GoTo da Follow.',
    ],
    optimizations: [
      'Questo script ha già **0 iterazioni Python per frame**: tutta la cinematica (`GoTo`, `Follow`, `RandomMove`, `TransparencyTo`) gira nei loop C interni di `pbe_rect.dll`.',
      'Se moltiplichi gli inseguitori da 1 a 500, usa `FRectBatch` per la creazione e `FRectRandomMoveBatch` / `FRectColorBatch` invece di chiamate singole in un ciclo `for`.',
    ],
  },

  // =========================================================================
  // 2. esempio_text.py (127 righe)
  // =========================================================================
  {
    id: 'text-showcase',
    fileName: 'esempio_text.py',
    title: 'Laboratorio Completo PBE_TEXT + Batch 120 Glifi',
    subtitle: 'Font multipli, Unicode, animazioni testo, contatore nativo e 120 caratteri in batch',
    category: 'basics-batch',
    difficulty: 'Base',
    totalLines: 127,
    summary:
      'Una panoramica completa del modulo `PBE_TEXT` che convive con `PBE_RECT`: testa font diversi (`Segoe UI`, `Arial`, `Consolas`), trasparenza, caratteri Unicode/CJK, testo multilinea (`\\n`), movimento/inseguimento di testi, `FTextColoring`, `FTextSizing`, contatore formattato `FTextCounter` e creazione istantanea di 120 testi con `FTextBatch` + `PBE_PACK`.',
    whatYouSee:
      'Finestra 1000×640 con 4 pannelli scuri, un rettangolo arancione che scorre dietro, esempi di font e caratteri giapponesi/coreani a sinistra, testi animati (Coloring, Fade, Random, Player+Follow+GoTo) a destra e una matrice di 120 simboli `#` arcobaleno nella parte bassa.',
    controls: [
      { key: 'Frecce', action: 'Sposta il testo "Player" (inseguito dal testo "Follow")' },
      { key: '1 / 2 / 3', action: 'Teletrasporta testo / cicla colore / rimuove il testo 3' },
      { key: '4 / 5 / 6', action: 'Avvia/ferma crescita font (`FTextSizing`) / ingrandisce titolo a 64 pt' },
      { key: '7', action: 'Incrementa il contatore nativo (`FTextCounterAdd`)' },
      { key: '8 / 9', action: 'Avvia arcobaleno sfasato o tremolio su tutti i 120 `#` in batch' },
      { key: 'ESC', action: 'Chiude la finestra' },
    ],
    relatedLessons: [4, 17],
    relatedApis: [
      'FText',
      'FTextMoving',
      'FTextFollow',
      'FTextGoTo',
      'FTextColoring',
      'FTextTransparencyTo',
      'FTextRandomMove',
      'FTextCounter',
      'FTextCounterAdd',
      'FTextMove',
      'FTextColor',
      'FTextRemove',
      'FTextSizing',
      'FTextSizingStop',
      'FTextSize',
      'FTextBatch',
      'FTextColoringBatch',
      'FTextRandomMoveBatch',
      'FPackIdRange',
      'FPackGrid',
      'FPackRainbow',
    ],
    lineByLine: [
      {
        lineRange: [1, 12],
        title: 'Setup finestra, DirectX 12 e tabella ID testi',
        explanation:
          'Righe 1–6 creano finestra 1000×640 e renderer DX12 a 60 FPS. Righe 9–12 definiscono costanti leggibili (`T_TITLE..T_HELP` da 1 a 18) così ogni chiamata di modifica o rimozione usa un nome parlante invece di numeri magici.',
      },
      {
        lineRange: [14, 21],
        title: 'Pannelli di sfondo e rettangolo mobile convivente',
        explanation:
          'Righe 15–18 disegnano 4 pannelli `FRect` che organizzano la schermata in titolo, colonna sinistra, colonna destra e footer comandi. Righe 19–20 creano un rettangolo arancione (`ID 5`) animato in C con `FRectMoving` per dimostrare che Rect e Text coesistono nello stesso renderer.',
      },
      {
        lineRange: [23, 34],
        title: 'Font diversi, Alpha, Unicode completo, multilinea e scorrimento',
        explanation:
          'Righe 24–29 istanziano 4 `FText` con `Segoe UI`, `Arial` (con alpha `0.5`), caratteri Unicode/giapponesi/coreani (supportati dal backend DirectWrite UTF-16) e `Consolas` su 3 righe grazie a `\\n`. Righe 32–33 avviano uno scorrimento orizzontale continuo con `FTextMoving`.',
      },
      {
        lineRange: [36, 47],
        title: 'Player testuale, Follow, GoTo e 4 callback di controllo',
        explanation:
          'Righe 36–41 applicano le stesse primitive cinematiche dei rettangoli direttamente ai testi: `FTextFollow` fa inseguire `T_PLAYER` da `T_FOLLOW`, mentre `FTextGoTo` manda `T_GOTO` verso `[target]`. Righe 43–46 collegano le frecce a `FTextMoving` su asse esclusivo.',
      },
      {
        lineRange: [49, 60],
        title: 'Coloring ciclico, Fade, Sizing e RandomMove',
        explanation:
          'Righe 50–59 preparano 4 animazioni native sui testi della colonna destra: ciclo palette continuo (`FTextColoring`), trasparenza graduale (`FTextTransparencyTo`), testo pronto per `FTextSizing` e moto casuale (`FTextRandomMove`).',
      },
      {
        lineRange: [62, 84],
        title: 'Modifiche istantanee, rimozione e contatore formattato nativo',
        explanation:
          'Righe 62–68 creano i testi interattivi dei tasti 1–7 e la barra di aiuto. Riga 73 configura `FTextCounter(T_COUNTER, "contatore: {}", 0)`: il segnaposto `{}` viene formattato in C quando premi `7` (`FTextCounterAdd`), senza ricreare stringhe Python. Righe 75–83 gestiscono il ciclo di posizioni (`do_jump`) e colori (`do_color`).',
      },
      {
        lineRange: [86, 98],
        title: 'Sezione BATCH: 120 testi generati in C con PBE_PACK',
        explanation:
          'Righe 88–91 generano 120 ID (`100..219`), una griglia a 40 colonne (`FPackGrid`) e 30 colori HSV (`FPackRainbow`), creando tutti i 120 glifi `#` in una sola chiamata `FTextBatch`. Righe 93–97 definiscono gli effetti di gruppo `FTextColoringBatch(..., stagger=True)` e `FTextRandomMoveBatch`.',
      },
      {
        lineRange: [99, 127],
        title: 'Azioni tasti 3–9, binding eventi e loop principale',
        explanation:
          'Righe 99–109 raccolgono le callback brevi (`do_remove`, `do_sizing_start/stop`, `do_big_title`, `do_counter`, `close_window`). Righe 111–124 registrano tutti i tasti su `EVENT_PRESS`; righe 126–127 avviano `FDx12Loop` e liberano `dx12`.',
      },
    ],
    functionBreakdown: [
      {
        name: 'player_up / player_down / player_left / player_right',
        lines: [43, 46],
        role: 'Sposta il testo Player nelle 4 direzioni',
        details:
          'Usa `FTextMoving` con `TEXT_MOVE_Y_ONLY` / `TEXT_MOVE_X_ONLY` a ±220 px/s; `T_FOLLOW` lo insegue automaticamente in C.',
      },
      {
        name: 'do_jump & do_color',
        lines: [75, 83],
        role: 'Cicla posizione e colore di due testi via indice globale',
        details:
          'Usa modulo `% len(...)` per ruotare tra 4 coordinate (`FTextMove`) o 4 tinte RGB (`FTextColor`) con una riga per pressione.',
      },
      {
        name: 'do_batch_coloring & do_batch_shake',
        lines: [93, 97],
        role: 'Applica animazioni simultanee ai 120 `#`',
        details:
          '`FTextColoringBatch(B_IDS, 0.15, RAINBOW, stagger=True)` crea un’onda arcobaleno sfalsata; `FTextRandomMoveBatch` anima tutti i 120 caratteri insieme.',
      },
      {
        name: 'do_remove / do_sizing_start / do_sizing_stop / do_big_title / do_counter',
        lines: [99, 106],
        role: 'Dimostra rimozione, ridimensionamento dinamico e contatore C',
        details:
          'Mostra `FTextRemove`, crescita fluida `FTextSizing(T_SIZING, 10.0)`, cambio font immediato `FTextSize(T_TITLE, 64)` e incremento `FTextCounterAdd(T_COUNTER, 1)`.',
      },
      {
        name: 'close_window',
        lines: [108, 109],
        role: 'Chiude pulitamente la finestra su ESC',
        details: 'Invoca `FWindowClose(win)` per terminare `FDx12Loop(dx12)`.',
      },
    ],
    fixesAndCaveats: [
      'Se premi `3` (`do_remove`) una seconda volta, `FTextRemove(T_REMOVE)` restituirà `PBE_ERR_NOT_FOUND` (-3): innocuo qui perché il ritorno non è controllato, ma in un gioco conviene tenere un flag booleano o ignorare `-3`.',
      '`T_MOVER` parte a `y=120` dentro lo stesso pannello di `T_ALPHA` (`y=135`): spostarlo a `y=395` nella fascia dedicata allo scorrimento evita sovrapposizioni.',
      'Ricorda di avvolgere `FDx12Loop` in `try ... finally: FDx12Free(dx12)` per evitare leak DX12 se una callback lancia un’eccezione.',
    ],
    graphicsTips: [
      'Quando usi `PBE_TEXT` in una scena con luci dinamiche (`FDx12SetLighting`), aggiungi `FTextMaterial(id, PBE_MATERIAL_UNLIT)` e `FTextSpace(id, PBE_SPACE_HUD)` sui testi UI per mantenerli sempre nitidi.',
      'Per centrare con precisione un testo dentro un pannello o pulsante, leggi le metriche reali con `FTextBounds(id)` e sottrai `bx, by` (bearing del glifo).',
    ],
    optimizations: [
      'Usa sempre `FTextCounter` + `FTextCounterAdd` per punteggi, munizioni e timer veloci invece di formattare stringhe f-string in Python a ogni fotogramma.',
      'La griglia da 120 caratteri dimostra il pattern perfetto: `FPackIdRange` + `FPackGrid` + `FTextBatch` riduce 120 chiamate ctypes a 1 singolo passaggio verso la DLL.',
    ],
  },

  // =========================================================================
  // 3. esempio_batch_rect.py (50 righe)
  // =========================================================================
  {
    id: 'batch-rect',
    fileName: 'esempio_batch_rect.py',
    title: '1.000 Rect in Una Chiamata (FRectBatch + PBE_PACK)',
    subtitle: 'Griglia 40×25 animata a 60 FPS senza alcun loop Python',
    category: 'basics-batch',
    difficulty: 'Base',
    totalLines: 50,
    summary:
      'Dimostra la potenza combinata di `PBE_PACK` e delle API `Batch` di `PBE_RECT`: crea 1.000 quadrati in una sola chiamata C e li trasforma all’istante in onde arcobaleno, sciame casuale, dissolvenza di gruppo o anello circolare.',
    whatYouSee:
      'Una griglia compatta 40×25 di 1.000 quadratini 18×18 colorati ad arcobaleno ciclico che, premendo i tasti 1–6, pulsano di colore a onda, si disperdono, sfumano, cambiano palette o si dispongono perfettamente su un cerchio.',
    controls: [
      { key: '1', action: 'Avvia onda di colore sfasata (`FRectColoringBatch` con `stagger=True`)' },
      { key: '2', action: 'Ferma il coloring e avvia movimento casuale di gruppo (`FRectRandomMoveBatch`)' },
      { key: '3', action: 'Dissolvenza di gruppo fino ad alpha 0.15 (`FRectTransparencyToBatch`)' },
      { key: '4', action: 'Nuova palette casuale da 30 colori (`FPackRandomColors` + `FRectColorBatch`)' },
      { key: '5', action: 'Dispone tutti i 1.000 rettangoli su una circonferenza (`FPackCircle` + `FRectMoveBatch`)' },
      { key: '6', action: 'Ferma tutto e ripristina griglia e opacità iniziale' },
      { key: 'ESC', action: 'Chiude la finestra' },
    ],
    relatedLessons: [17],
    relatedApis: [
      'FPackIdRange',
      'FPackGrid',
      'FPackRainbow',
      'FPackRandomColors',
      'FPackCircle',
      'FRectBatch',
      'FRectColoringBatch',
      'FRectColoringStopBatch',
      'FRectRandomMoveBatch',
      'FRectTransparencyToBatch',
      'FRectTransparencyBatch',
      'FRectColorBatch',
      'FRectMoveBatch',
      'FRectPathStopBatch',
    ],
    lineByLine: [
      {
        lineRange: [1, 10],
        title: 'Finestra, DX12 e dimensioni della griglia',
        explanation:
          'Righe 1–6 aprono la finestra 900×600 e inizializzano DirectX 12 a 60 FPS. Righe 8–9 impostano `COLS=40, ROWS=25`, producendo `COUNT = 1000` entità.',
      },
      {
        lineRange: [11, 18],
        title: 'Generazione dei 3 pacchetti in C e creazione di 1.000 Rect in 1 chiamata',
        explanation:
          'Riga 12 crea gli ID `1..1000` (`FPackIdRange`), riga 13 genera le 1.000 coordinate `(x, y)` della griglia (`FPackGrid`), riga 14 genera 30 colori HSV (`FPackRainbow`). Riga 17 crea tutti i 1.000 rettangoli 18×18 in una singola chiamata `FRectBatch`: la DLL ricicla automaticamente i 30 colori (`PALETTE[i % 30]`).',
        engineNote:
          'Il broadcast ciclico di dimensioni `(18, 18)` e palette da 30 colori evita di allocare 1.000 copie identiche in memoria.',
      },
      {
        lineRange: [19, 39],
        title: 'Le 6 azioni interattive in stile batch',
        explanation:
          'Ogni funzione (righe 19–39) invia una singola operazione vettoriale all’intero gruppo `IDS`: `coloring()` avvia transizioni sfasate, `shake()` attiva moto casuale, `fade()` dissolve in alpha, `recolor()` applica 30 colori random, `circle()` ridispone i 1.000 elementi su un cerchio di raggio 250 px, `reset()` ferma percorsi/colori e riporta tutto a `POS` con alpha `1.0`.',
      },
      {
        lineRange: [41, 50],
        title: 'Binding tasti 1–6 / ESC e avvio loop',
        explanation:
          'Righe 41–47 associano i tasti 1–6 ed ESC; righe 49–50 avviano il loop DirectX 12 e liberano le risorse alla chiusura.',
      },
    ],
    functionBreakdown: [
      {
        name: 'coloring',
        lines: [19, 20],
        role: 'Onda arcobaleno sfasata su 1.000 Rect',
        details: 'Chiama `FRectColoringBatch(IDS, 0.2, PALETTE, stagger=True)` così ogni rettangolo parte da una fase diversa della palette.',
      },
      {
        name: 'shake',
        lines: [22, 24],
        role: 'Dispersione casuale di gruppo',
        details: 'Arresta prima il coloring con `FRectColoringStopBatch(IDS)` e avvia `FRectRandomMoveBatch` a 40 px/s su X e Y.',
      },
      {
        name: 'fade',
        lines: [26, 27],
        role: 'Dissolvenza animata simultanea',
        details: 'Usa `FRectTransparencyToBatch(IDS, (0.15, 0.5))` per portare tutti i 1.000 rettangoli ad alpha 0.15.',
      },
      {
        name: 'recolor',
        lines: [29, 30],
        role: 'Nuova palette casuale istantanea',
        details: 'Genera 30 colori RGBA luminosi con `FPackRandomColors` e li applica ciclicamente con `FRectColorBatch`.',
      },
      {
        name: 'circle',
        lines: [32, 33],
        role: 'Formazione circolare istantanea',
        details: 'Calcola 1.000 punti su ellisse/cerchio `(450, 300, 250, 250)` in C tramite `FPackCircle` e sposta il batch con `FRectMoveBatch`.',
      },
      {
        name: 'reset',
        lines: [35, 39],
        role: 'Ripristino completo della griglia',
        details: 'Ferma movimenti (`FRectPathStopBatch`) e colori (`FRectColoringStopBatch`), ripristina alpha `1.0` e riporta tutti i Rect alle posizioni `POS`.',
      },
    ],
    fixesAndCaveats: [
      'Bug UX sottile: se premi `2` (`shake`) e poi `5` (`circle`), `circle()` non chiama `FRectPathStopBatch(IDS)` prima di `FRectMoveBatch`, quindi i rettangoli si mettono in cerchio ma continuano subito a disperdersi! Aggiungi `FRectPathStopBatch(IDS)` in testa a `circle()`.',
      'In `circle()` il buffer `FPackCircle(...)` viene rigenerato a ogni pressione del tasto `5`: pre-calcolarlo una volta fuori dalla funzione (come fa `esempio_con_pack.py`) elimina allocazioni ripetute.',
    ],
    graphicsTips: [
      'Prova `FRectRoundedBatch(IDS, POS, (18, 18), 5.0, PALETTE)` al posto di `FRectBatch` e attiva `FDx12SetBloom(dx12, 1, 0.72, 0.8, 1.1, 0.5)` per trasformare i 1.000 quadrati in LED neon pulsanti.',
    ],
    optimizations: [
      'Con `FRectBatch` e `PBE_PACK` sei già ~10×–30× più veloce di un loop Python; se vuoi salire a 20.000–100.000 quadrati a 144 FPS, passa alla corsia MAX (`PackGridXY` + `RectBatchRangeXYFast`) su buffer `NewFloats` pre-allocati.',
      'Pre-calcola una sola volta `FPackCircle(...)` all’avvio invece di ricrearlo dentro `circle()`: così ogni passaggio griglia → cerchio con `FRectMoveBatch` avviene a zero allocazioni.',
    ],
  },

  // =========================================================================
  // 4. esempio_con_pack.py (48 righe)
  // =========================================================================
  {
    id: 'con-pack',
    fileName: 'esempio_con_pack.py',
    title: 'Benchmark Dati: CON PBE_PACK (Generazione Nativa C)',
    subtitle: 'Prepara ID, griglia, arcobaleno e cerchio direttamente nella DLL C',
    category: 'basics-batch',
    difficulty: 'Intermedio',
    totalLines: 48,
    summary:
      'Script gemello di `esempio_senza_pack.py` pensato per misurare con `time.perf_counter()` quanto tempo serve per preparare 1.000 ID, coordinate griglia, palette HSV e coordinate cerchio usando i generatori nativi di `PBE_PACK`.',
    whatYouSee:
      'Stampa in console il numero di rettangoli creati (`1000`) e il tempo in millisecondi della fase di preparazione nativa (di solito una frazione di millisecondo), poi apre la griglia interattiva 40×25.',
    controls: [
      { key: '1', action: 'Avvia onda di colore sfasata (`FRectColoringBatch`)' },
      { key: '2', action: 'Sposta tutti i 1.000 rettangoli sul cerchio pre-calcolato `CIRCLE`' },
      { key: '3', action: 'Avvia moto casuale su tutto il gruppo' },
      { key: '4', action: 'Ripristina griglia `POS` e colori `PALETTE`' },
      { key: 'ESC', action: 'Chiude la finestra' },
    ],
    relatedLessons: [17, 18],
    relatedApis: [
      'FPackIdRange',
      'FPackGrid',
      'FPackRainbow',
      'FPackCircle',
      'FRectBatch',
      'FRectColoringBatch',
      'FRectMoveBatch',
      'FRectRandomMoveBatch',
      'FRectPathStopBatch',
      'FRectColorBatch',
    ],
    lineByLine: [
      {
        lineRange: [1, 13],
        title: 'Import `time` + PyBitEngine e setup finestra DX12',
        explanation:
          'Riga 3 importa `time` per il cronometro ad alta risoluzione `perf_counter()`. Righe 6–12 creano la finestra `900×600`, inizializzano DX12 a 60 FPS e fissano `COUNT = 1000`.',
      },
      {
        lineRange: [14, 24],
        title: 'Sezione cronometrata: 4 chiamate native PBE_PACK + creazione batch',
        explanation:
          'Righe 15–20 misurano il tempo totale per generare `IDS`, `POS`, `PALETTE` e `CIRCLE` interamente nella DLL C (`pbe_pack.dll`). Riga 22 invia i buffer pronti a `FRectBatch`, riga 23 stampa i millisecondi impiegati.',
        engineNote:
          'Nota il miglioramento rispetto a `esempio_batch_rect.py`: `CIRCLE` è pre-calcolato una sola volta all’avvio e riutilizzato a costo zero premendo `2`.',
      },
      {
        lineRange: [25, 39],
        title: 'Callback interattive 1–4',
        explanation:
          'Righe 25–39 definiscono `coloring`, `circle`, `shake` e `reset`: tutte operano sul buffer `IDS` già impacchettato senza costruire liste Python.',
      },
      {
        lineRange: [41, 48],
        title: 'Eventi tastiera e avvio loop',
        explanation:
          'Righe 41–45 registrano i 4 tasti + ESC; righe 47–48 avviano `FDx12Loop(dx12)` e rilasciano il contesto DX12.',
      },
    ],
    functionBreakdown: [
      {
        name: 'coloring',
        lines: [25, 26],
        role: 'Attiva onda arcobaleno sfasata',
        details: 'Riusa direttamente `IDS` e `PALETTE` generati da `PBE_PACK`.',
      },
      {
        name: 'circle',
        lines: [28, 29],
        role: 'Sposta la griglia sul cerchio pre-calcolato',
        details: 'Passa `CIRCLE` già pronto a `FRectMoveBatch` con zero ricalcolo trigonometrico.',
      },
      {
        name: 'shake',
        lines: [31, 33],
        role: 'Dispersione casuale',
        details: 'Ferma il coloring e avvia `FRectRandomMoveBatch` su X e Y.',
      },
      {
        name: 'reset',
        lines: [35, 39],
        role: 'Ripristina posizioni e palette originali',
        details: 'Ferma percorsi/coloring e riapplica `POS` e `PALETTE` in due chiamate batch.',
      },
    ],
    fixesAndCaveats: [
      'Aggiungi `FRectPathStopBatch(IDS)` in testa a `circle()` per evitare che lo `shake` resti attivo se premi `2` subito dopo `3`.',
      'Avvolgi `FDx12Loop(dx12)` in `try ... finally` con `FDx12Free(dx12)` e `FWindowClose(win)`.',
    ],
    graphicsTips: [
      'Aumentando `COLS, ROWS` a `100, 60` (6.000 elementi) con dimensione `(7, 7)` e passo `9` ottieni un effetto particellare/mosaico spettacolare ancora fluidissimo.',
    ],
    optimizations: [
      'Confronta l’output in console di questo file con `esempio_senza_pack.py` portando `COUNT` a 20.000 o 50.000: con `PBE_PACK` la preparazione resta nell’ordine dei millisecondi e non crea tuple Python.',
      'Ricorda che `PBE_PACK` non tocca né Win32 né DirectX 12: puoi quindi preparare buffer geometrici anche in un worker thread se generi livelli enormi in background.',
    ],
  },

  // =========================================================================
  // 5. esempio_senza_pack.py (54 righe)
  // =========================================================================
  {
    id: 'senza-pack',
    fileName: 'esempio_senza_pack.py',
    title: 'Benchmark Dati: SENZA PBE_PACK (Confronto Python Puro)',
    subtitle: 'La stessa scena costruita con list comprehension, math e colorsys per il confronto',
    category: 'basics-batch',
    difficulty: 'Intermedio',
    totalLines: 54,
    summary:
      'Esempio gemello di `esempio_con_pack.py`: genera gli stessi 1.000 rettangoli costruendo liste e tuple in Python puro (`colorsys.hsv_to_rgb`, `math.cos`, `math.sin`) e convertendole poi con gli helper `PackIds`, `PackFloats` e `PackColors` di `PBE_COMMON`. Serve a toccare con mano il costo del marshalling Python rispetto a `PBE_PACK`.',
    whatYouSee:
      'Stessa resa visiva identica a `esempio_con_pack.py` (1.000 rettangoli 40×25), ma in console stampa il tempo impiegato dalle list comprehension Python + conversione ctypes.',
    controls: [
      { key: '1 / 2 / 3 / 4', action: 'Coloring sfasato / Cerchio / Shake casuale / Reset' },
      { key: 'ESC', action: 'Chiude la finestra' },
    ],
    relatedLessons: [17, 18],
    relatedApis: [
      'PackIds',
      'PackFloats',
      'PackColors',
      'FRectBatch',
      'FRectColoringBatch',
      'FRectMoveBatch',
      'FRectRandomMoveBatch',
      'FRectPathStopBatch',
      'FRectColorBatch',
    ],
    lineByLine: [
      {
        lineRange: [1, 15],
        title: 'Import standard Python (`colorsys`, `math`, `time`) e setup finestra',
        explanation:
          'A differenza di `esempio_con_pack.py`, qui servono anche `colorsys` e `math` per calcolare HSV e trigonometria lato Python. Righe 8–14 aprono finestra 900×600 e inizializzano DX12.',
      },
      {
        lineRange: [16, 30],
        title: 'Costruzione manuale in Python + impacchettamento ctypes (`PBE_COMMON`)',
        explanation:
          'Riga 18 converte `range(1, 1001)` in array ctypes con `PackIds`. Righe 19–20 allocano 1.000 tuple `(x, y)` in una list comprehension e le copiano in `PackFloats`. Righe 21–22 convertono 30 tinte HSV con `colorsys.hsv_to_rgb` + `PackColors`. Righe 23–25 calcolano 1.000 `cos`/`sin` in Python per `CIRCLE`. Righe 28–29 creano i 1.000 Rect e stampano il tempo di preparazione.',
        engineNote:
          'Anche usando `PackFloats` (che è già meglio di passare liste grezze ripetutamente), la creazione delle tuple Python intermedie costa sia CPU sia pressione sul Garbage Collector.',
      },
      {
        lineRange: [31, 45],
        title: 'Callback batch 1–4 identiche alla versione CON pack',
        explanation:
          'Una volta che `IDS`, `POS`, `PALETTE` e `CIRCLE` sono array ctypes contigui, le chiamate `FRectColoringBatch`, `FRectMoveBatch`, `FRectRandomMoveBatch` e `reset` hanno esattamente la stessa velocità a runtime!',
      },
      {
        lineRange: [47, 54],
        title: 'Eventi tastiera e loop principale',
        explanation:
          'Righe 47–54 registrano i tasti `1..4` ed `ESC`, eseguono `FDx12Loop(dx12)` e liberano DX12.',
      },
    ],
    functionBreakdown: [
      {
        name: 'coloring / circle / shake / reset',
        lines: [31, 45],
        role: 'Azioni batch su buffer già impacchettati',
        details:
          'Dimostrano un principio fondamentale: il costo di `PackIds`/`PackFloats`/`PackColors` si paga SOLO nella fase di preparazione; se li prepari prima del loop, l’esecuzione successiva è nativa.',
      },
    ],
    fixesAndCaveats: [
      'Non eseguire mai list comprehension + `PackFloats(...)` dentro un game loop a 60/144 FPS: usale solo all’avvio del livello, oppure sostituiscile con `PBE_PACK` (`FPackGrid`, `PackGridXY`).',
      'Come nella versione CON pack, aggiungi `FRectPathStopBatch(IDS)` in `circle()` per fermare lo shake prima di spostare i Rect.',
    ],
    graphicsTips: [
      'Usa questo script quando ti servono forme matematiche personalizzate che non esistono in `PBE_PACK` (es. spirali di Fibonacci, curve di Lissajous, mappe caricate da JSON) — preparandole UNA sola volta al caricamento della scena.',
    ],
    optimizations: [
      'Regola pratica: per griglie, cerchi, linee, ID sequenziali e palette HSV/random usa sempre `PBE_PACK`; per geometrie custom generate una sola volta all’avvio, `PackIds`/`PackFloats`/`PackColors` sono perfetti e zero-overhead durante il gameplay.',
      'Mantieni i buffer ctypes `IDS`, `POS`, `PALETTE` e `CIRCLE` in variabili persistenti (o attributi di scena) così `FRectMoveBatch` e `FRectColorBatch` non devono ri-impacchettare liste Python ad ogni pressione di tasto.',
    ],
  },

  // =========================================================================
  // 6. esempio_vignette.py (223 righe)
  // =========================================================================
  {
    id: 'vignette-gpu',
    fileName: 'esempio_vignette.py',
    title: 'Vignettatura GPU Fullscreen & Paesaggio Procedurale RGBA',
    subtitle: 'Effetto cinematografico globale in un singolo pass DX12 + 3 preset interattivi',
    category: 'lighting-fx',
    difficulty: 'Intermedio',
    totalLines: 223,
    summary:
      'Costruisce un tramonto completo (cielo, sole con alone, due catene montuose, riflesso spezzato sull’acqua e stelle) in un buffer RGBA puro senza asset esterni, lo carica come Sprite GPU e dimostra `FDx12SetVignette` con 3 preset (`CINEMA`, `SOFT`, `NOTTE BLU`) e pulsanti di stato.',
    whatYouSee:
      'Una schermata 1120×720 elegante con header grafico, un grande tramonto panoramico al centro e 4 pillole in basso che mostrano in tempo reale intensità, raggio, morbidezza e tinta RGB della vignettatura GPU.',
    controls: [
      { key: '0', action: 'Spegne la vignettatura per confronto istantaneo' },
      { key: '1 / 2 / 3', action: 'Applica i preset Cinema, Soft o Notte Blu (tinta colorata)' },
      { key: 'SPAZIO', action: 'Accende/spegne mantenendo il preset selezionato' },
      { key: 'R / ESC', action: 'Ripristina Cinema / chiude la finestra' },
    ],
    relatedLessons: [15],
    relatedApis: [
      'FDx12SetVignette',
      'Dx12LastError',
      'FSpriteLoadRGBA',
      'FSpriteTex',
      'FRectRounded',
      'FRectColor',
      'FText',
      'FTextContent',
      'FTextColor',
      'FDx12Loop',
      'FDx12Free',
    ],
    lineByLine: [
      {
        lineRange: [1, 40],
        title: 'Costanti layout, dizionario PRESETS e mappa ID pillole',
        explanation:
          'Righe 19–39 fissano la finestra `1120×720` con fascia paesaggio alta `480 px`, definiscono i 3 preset `(nome, intensity, radius, softness, tint_rgb, descrizione)` e mappano gli ID dei 4 rettangoli arrotondati (`PILL_RECTS`) e relativi testi (`PILL_TEXTS`).',
      },
      {
        lineRange: [42, 50],
        title: 'Helper di validazione `_require` e interpolazione colore `_mix`',
        explanation:
          '`_require` trasforma subito eventuali codici negativi PBE (`< 0`) in `RuntimeError` leggibile; `_mix` esegue interpolazione lineare (`lerp`) tra due triple RGB intere.',
      },
      {
        lineRange: [52, 110],
        title: 'Generatore procedurale del tramonto RGBA (`_landscape_rgba`)',
        explanation:
          'Alloca un `bytearray(1120 * 480 * 4)` (circa 2,15 MB), pre-calcola i profili sinusoidali delle montagne lontane (`far`) e vicine (`near`), sfuma cielo (y < 330) e mare (y >= 330), disegna disco solare + alone quadratico + riflesso spezzato sull’acqua e aggiunge 72 stelle deterministiche (`random.Random(12)`).',
      },
      {
        lineRange: [113, 147],
        title: 'Costruzione UI e caricamento texture GPU (`_build_scene`)',
        explanation:
          'Righe 115–127 creano i divisori `FRect` e i testi header. Righe 129–133 caricano i pixel generati in GPU con `FSpriteLoadRGBA` e li mostrano a `(0, 118)` con `FSpriteTex`. Righe 135–147 creano i testi stato/parametri e le 4 pillole `FRectRounded` con spaziatura accumulata in `x`.',
      },
      {
        lineRange: [150, 184],
        title: 'Controller di stato `VignetteDemo`',
        explanation:
          'Memorizza `preset` ed `enabled`. Il metodo `apply()` invoca `FDx12SetVignette(dx, enabled, intensity, radius, softness, r, g, b)` controllando `result != 1` (convenzione booleana DX12!), aggiorna i testi `110` e `111` con `FTextContent` e colora di ciano la pillola attiva.',
      },
      {
        lineRange: [187, 223],
        title: 'Entry point `main()`, binding tastiera e nota MAX',
        explanation:
          'Righe 187–216 aprono la finestra, inizializzano DX12 dentro `try ... finally`, costruiscono la scena, applicano Cinema, registrano i tasti `0..3`, `SPAZIO`, `R`, `ESC` e avviano `FDx12Loop`. Righe 222–223 mostrano la chiamata equivalente MAX `Dx12SetVignette`.',
      },
    ],
    functionBreakdown: [
      {
        name: '_require',
        lines: [42, 45],
        role: 'Controllo errori per API PBE (`< 0`)',
        details: 'Solleva `RuntimeError` se una funzione entità restituisce `None` o un codice `PBE_ERR_*` negativo.',
      },
      {
        name: '_mix',
        lines: [48, 49],
        role: 'Interpolazione lineare RGB 0..255',
        details: 'Fonde due colori tupla `(r, g, b)` in base al fattore `amount` in `[0.0, 1.0]`.',
      },
      {
        name: '_landscape_rgba',
        lines: [52, 110],
        role: 'Genera l’immagine del tramonto in RAM',
        details: 'Produce `bytes` RGBA8888 (1120×480) pronto per `FSpriteLoadRGBA` senza richiedere file PNG esterni.',
      },
      {
        name: '_build_scene',
        lines: [113, 147],
        role: 'Popola header, Sprite tramonto e barra preset',
        details: 'Crea tutti i `FRect`, `FRectRounded`, `FText` e lo Sprite panoramico una sola volta prima del loop.',
      },
      {
        name: 'VignetteDemo.apply & toggle',
        lines: [150, 184],
        role: 'Applica il preset GPU e sincronizza la UI',
        details:
          'Verifica `FDx12SetVignette(...) != 1` (corretto per DX12!) e aggiorna testi e colori delle 4 pillole.',
      },
      {
        name: 'main',
        lines: [187, 216],
        role: 'Ciclo di vita sicuro con `try / finally`',
        details: 'Garantisce sempre `FDx12Free(dx)` e `FWindowClose(window)` anche in caso di errore.',
      },
    ],
    fixesAndCaveats: [
      'La vignettatura è un pass di post-processing globale applicato all’intero backbuffer: con `CINEMA` (`intensity=0.78`), anche i testi negli angoli in basso si scuriscono leggermente. Nei giochi lascia almeno 40–60 px di margine interno per gli elementi HUD.',
      'Le 4 pillole in basso sono solo indicatori visivi da tastiera: puoi renderle subito cliccabili col mouse aggiungendo 4 `FNewWidgetMouseEvent(PBE_WIDGET_RECT, PILL_RECTS[k], MOUSE_CLICKED, MOUSE_LEFT, ...)`.',
    ],
    graphicsTips: [
      'Usa una tinta blu profonda `(0.015, 0.025, 0.08)` o rosso scuro `(0.26, 0.02, 0.03)` invece del nero puro `(0, 0, 0)`: il risultato appare molto più ricco, e una vignetta rossa temporanea è perfetta come feedback quando il giocatore subisce danno!',
    ],
    optimizations: [
      'Il doppio ciclo Python su `1120 × 480 = 537.600` pixel impiega ~300–600 ms all’avvio: per un avvio istantaneo genera lo sfondo a 1/4 della risoluzione (`280×120`, 16× più veloce!) e lascialo scalare fluidamente dal filtro bilineare GPU di `FSpriteTex(..., WIDTH, SCENE_HEIGHT)`.',
      'A runtime la vignettatura è un solo fullscreen triangle shader DX12: costo GPU quasi nullo (< 0.05 ms).',
    ],
  },

  // =========================================================================
  // 7. esempio_point_light.py (169 righe)
  // =========================================================================
  {
    id: 'point-light',
    fileName: 'esempio_point_light.py',
    title: 'Point Light 2D HDR + Luci Agganciate a Orbite C',
    subtitle: '6 luci HDR sommate in GPU che seguono Sprite, Rect e Text orbitanti',
    category: 'lighting-fx',
    difficulty: 'Intermedio',
    totalLines: 169,
    summary:
      'Mostra il sistema di illuminazione dinamica 2D di `PBE_DX12` abbinato a `PBE_WORLD`: 60 quadrati creati in batch, 3 entità di tipo diverso (Sprite lanterna, Rect, Text) che orbitano in C con `FWorldOrbit` trascinandosi ciascuna la propria Point Light (`FDx12PointLightAttach`) con accumulo HDR.',
    whatYouSee:
      'Una griglia di 60 mattonelle illuminate da una luce blu fissa, una luce rossa regolabile (fino a intensità 8.0 HDR!) e 3 luci colorate che orbitano attorno al centro. Premendo `H` la lanterna sparisce insieme alla sua luce.',
    controls: [
      { key: 'SPAZIO', action: 'Accende/spegne tutta l’illuminazione (confronto diretto)' },
      { key: '1 / 2 / 3', action: 'Cambia ambiente: Notte (0.18), Crepuscolo (0.45), Giorno (1.0)' },
      { key: 'Su / Giù', action: 'Aumenta/riduce l’intensità HDR della luce rossa (0.0 .. 8.0)' },
      { key: 'H', action: 'Nasconde/mostra lo Sprite lanterna (la luce agganciata lo segue!)' },
      { key: 'ESC', action: 'Chiude la finestra' },
    ],
    relatedLessons: [14, 16],
    relatedApis: [
      'FDx12SetLighting',
      'FDx12PointLightBatch',
      'FDx12PointLightAttach',
      'FDx12PointLightIntensity',
      'FDx12PointLightCount',
      'FWorldOrbit',
      'FSpriteLoadRGBA',
      'FSpriteTex',
      'FSpriteHide',
      'FSpriteShow',
      'FRectBatch',
      'FTextContent',
    ],
    lineByLine: [
      {
        lineRange: [1, 32],
        title: 'Preset ambientali e ID entità/luci',
        explanation:
          'Righe 25–31 configurano finestra `1120×720`, 3 preset di luce ambientale (`NOTTE`, `CREPUSCOLO`, `GIORNO`), 6 ID luce (`1..6`) e gli ID degli oggetti orbitanti (`CENTER_RECT`, `ORB_RECT`, `LANTERN_SPRITE`, `TITLE_TEXT`).',
      },
      {
        lineRange: [34, 51],
        title: 'Validazione `_require` e sprite lanterna procedurale (`_lantern_rgba`)',
        explanation:
          '`_lantern_rgba(36)` genera una sfera calda 36×36 con gradiente radiale da giallo pallido ad arancio e bordo alpha morbido, senza file esterni.',
      },
      {
        lineRange: [53, 80],
        title: 'Griglia 5×12 in batch e 3 orbite native `FWorldOrbit`',
        explanation:
          'Righe 55–60 creano 60 mattonelle grigio chiaro in un solo `FRectBatch` (le mattonelle chiare ricevono benissimo i colori delle luci). Righe 62–79 creano testi, pannello inferiore, un centro invisibile (`alpha=0.0`) e avviano 3 orbite C a raggi e velocità angolari diverse (anche negative per rotazione antioraria) su Sprite, Rect e Text!',
      },
      {
        lineRange: [83, 95],
        title: 'Creazione batch delle 6 luci e aggancio automatico (`_build_lights`)',
        explanation:
          'Righe 85–92 creano tutte e 6 le luci in un colpo solo con `FDx12PointLightBatch`: ogni record è `(x, y, radius, falloff, r, g, b, intensity)`. Righe 93–95 agganciano le luci 3, 4 e 5 rispettivamente allo Sprite, al Rect e al Text: da questo momento è il motore C ad aggiornare `(x, y)` delle luci ogni frame.',
      },
      {
        lineRange: [98, 129],
        title: 'Classe `LightDemo`: controllo live di ambiente, intensità e visibilità',
        explanation:
          '`apply()` invoca `FDx12SetLighting`, aggiorna l’intensità della luce rossa con `FDx12PointLightIntensity` e legge il numero attivo di luci con `FDx12PointLightCount`. `toggle_lantern()` chiama `FSpriteHide`/`FSpriteShow`: quando lo Sprite è nascosto, la sua luce agganciata si spegne automaticamente in C!',
      },
      {
        lineRange: [132, 169],
        title: 'Main loop sicuro e nota sulle API MAX equivalenti',
        explanation:
          'Righe 132–159 gestiscono creazione, binding tastiera (`lambda v=value:` evita il bug di late-binding nei cicli Python!), loop e `finally`. Righe 165–169 illustrano i corrispettivi MAX (`Dx12PointLightBatchRange`, `Dx12PointLightDataBatchRange`).',
      },
    ],
    functionBreakdown: [
      {
        name: '_lantern_rgba',
        lines: [40, 50],
        role: 'Genera la texture radiale della lanterna',
        details: 'Usa distanza dal centro normalizzata per calcolare alpha morbido e sfumatura calda RGB.',
      },
      {
        name: '_build_scene',
        lines: [53, 80],
        role: 'Crea la griglia 60 mattonelle e le 3 orbite C',
        details: 'Dimostra che `FWorldOrbit` funziona in modo identico su `PBE_WORLD_SPRITE`, `PBE_WORLD_RECT` e `PBE_WORLD_TEXT`.',
      },
      {
        name: '_build_lights',
        lines: [83, 95],
        role: 'Inizializza 6 Point Light e ne aggancia 3 agli oggetti',
        details: 'Le luci agganciate partono a `(0, 0)` perché il motore C sovrascrive le loro coordinate al primo tick con il centro dell’entità agganciata.',
      },
      {
        name: 'LightDemo (apply, set_ambient, toggle, red_step, toggle_lantern)',
        lines: [98, 129],
        role: 'Gestisce i controlli interattivi della demo',
        details: 'Limita la luce rossa in `[0.0, 8.0]` per mostrare sia luce normale che sovraesposizione HDR.',
      },
    ],
    fixesAndCaveats: [
      'Attenzione a `L_PANEL` (luce 6): serve solo perché il pannello in basso (`902`) e i testi (`210`, `211`) sono lasciati `LIT`. In un gioco reale imposta `PBE_MATERIAL_UNLIT` sull’HUD così risparmi una luce GPU (raggio 700 px!) e i testi restano leggibili anche con luci spente.',
      'Riga 93–95 chiama `_require(FDx12PointLightAttach(...))`: per le API DX12 che restituiscono `0 = PBE_OK` vs `1 = OK`, controlla sempre nella scheda API (qui `FDx12PointLightAttach` restituisce `0 = PBE_OK` e negativi su errore, quindi `_require` è corretto; invece `FDx12SetLighting` restituisce `1 = OK` ed è correttamente verificata con `!= 1`!).',
    ],
    graphicsTips: [
      'Aggiungi `FDx12SetToneMapping(dx, PBE_TONEMAP_ACES, 1.0)` + `FDx12SetBloom(dx, 1, 0.85, 0.7, 1.2, 0.5)`: quando spingi la luce rossa oltre `2.0`, invece di tagliare brutalmente a bianco piatto ottieni un bagliore HDR cinematografico!',
    ],
    optimizations: [
      'Usare `FDx12PointLightAttach` + `FWorldOrbit` azzera completamente il traffico Python-C per frame: puoi avere decine di proiettili/torce illuminate con 0% di CPU Python.',
      'Riduci sempre `radius` al minimo visivamente necessario (evita luci enormi da 700 px come `L_PANEL` se non servono), perché luci più piccole riducono l’overdraw GPU.',
    ],
  },

  // =========================================================================
  // 8. esempio_materiali.py (155 righe)
  // =========================================================================
  {
    id: 'materiali-lit-unlit',
    fileName: 'esempio_materiali.py',
    title: 'Materiali 2D: LIT vs UNLIT su Rect, Text, Sprite e GIF',
    subtitle: 'Come tenere nitidi HUD, neon e GIF mentre il mondo reagisce alle luci',
    category: 'lighting-fx',
    difficulty: 'Intermedio',
    totalLines: 155,
    summary:
      'Confronta fianco a fianco due righe identiche composte da tutte e 4 le famiglie visuali (`Rect`, `Text`, `Sprite`, `GIF`): la riga superiore è `PBE_MATERIAL_LIT` (riceve luce ambientale e luci puntiformi) mentre quella inferiore è `PBE_MATERIAL_UNLIT` (mantiene il proprio colore puro anche al buio). Include una GIF animata generata in memoria e un test di alpha blending UNLIT su LIT.',
    whatYouSee:
      'Due righe di 4 colonne (quadrato rosso-arancio, scritta "Luce", sprite arancio, GIF lampeggiante rosso/blu) illuminate da una luce blu fissa e da una calda orbitante, più due rettangoli sovrapposti semitrasparenti a sinistra.',
    controls: [
      { key: 'SPAZIO', action: 'Accende/spegne l’illuminazione globale (da spenta LIT e UNLIT sono identici)' },
      { key: 'M', action: 'Commuta l’intera riga bassa tra UNLIT e LIT con 3 chiamate batch' },
      { key: '1 / 2 / 3', action: 'Cambia ambiente: Notte, Crepuscolo, Giorno' },
      { key: 'ESC', action: 'Chiude la finestra' },
    ],
    relatedLessons: [14],
    relatedApis: [
      'FRectMaterial',
      'FRectMaterialBatch',
      'FTextMaterialBatch',
      'FSpriteMaterialBatch',
      'FMediaGifLoad',
      'FMediaGifSprite',
      'FSpriteLoadRGBA',
      'FSpriteTex',
      'FWorldOrbit',
      'FDx12PointLightBatch',
      'FDx12PointLightAttach',
      'FDx12SetLighting',
    ],
    lineByLine: [
      {
        lineRange: [1, 35],
        title: 'Header, preset ambientali e griglia di ID',
        explanation:
          'Righe 22–34 importano `tempfile` e `Path` (per scrivere una mini-GIF temporanea senza sporcare il disco), definiscono i 3 ambienti e fissano le coordinate delle 2 righe (`LIT` a `y=190`, `UNLIT` a `y=430`) e delle 4 colonne `COL_X`.',
      },
      {
        lineRange: [37, 49],
        title: 'Generatore di GIF89a binaria 1×1 a 2 frame (`_write_gif`)',
        explanation:
          'Scrive i byte esatti di una GIF89a animata valida (frame rosso 0.5 s + frame blu 0.5 s) in un file temporaneo: un trucco utilissimo per creare test self-contained senza dipendere da asset esterni.',
      },
      {
        lineRange: [52, 75],
        title: 'Creazione delle 4 famiglie + test alpha blending + orbita luce',
        explanation:
          'Righe 53–67 creano una texture 1×1 arancione, l’header e le 2 righe identiche di `FRect`, `FText`, `FSpriteTex` e `FMediaGifSprite`. Righe 69–71 mettono un rettangolo giallo semitrasparente (`alpha=0.5`) `UNLIT` sopra un rettangolo verde `LIT` per dimostrare che la trasparenza si fonde correttamente fra materiali diversi. Righe 73–75 creano la luce calda orbitante in C.',
      },
      {
        lineRange: [78, 83],
        title: 'Setup delle 2 luci (`_build_lights`)',
        explanation:
          'Crea con `FDx12PointLightBatch` una luce blu statica a `(300, 330)` e una luce calda agganciata al rettangolo invisibile `ORBIT_RECT`.',
      },
      {
        lineRange: [86, 115],
        title: 'Classe `MaterialDemo`: cambio materiale in batch per famiglia',
        explanation:
          'Guarda `apply_bottom()` (righe 98–103): usa `FRectMaterialBatch`, `FTextMaterialBatch` e `FSpriteMaterialBatch([SPRITE_BASE + 1, GIF_BASE + 1], [self.bottom])`. Nota la regola chiave di PyBitEngine: **una GIF è internamente uno Sprite**, quindi cambia materiale insieme agli Sprite!',
      },
      {
        lineRange: [118, 155],
        title: 'Entry point `main()` con `TemporaryDirectory` e nota MAX',
        explanation:
          'Righe 127–142 usano `with tempfile.TemporaryDirectory() as tmp:` per caricare la GIF con `FMediaGifLoad`, costruire scena e luci, avviare `FDx12Loop` e pulire automaticamente la cartella temporanea all’uscita. Righe 151–155 riportano le API MAX equivalenti (`RectMaterialRange`, `TextMaterialBatch`, `SpriteMaterialBatch`).',
      },
    ],
    functionBreakdown: [
      {
        name: '_write_gif',
        lines: [43, 49],
        role: 'Crea una GIF animata 1×1 a 2 frame su disco',
        details: 'Genera intestazione GIF89a, palette 2 colori e due blocchi Graphic Control Extension da 50 centesimi di secondo.',
      },
      {
        name: '_build_scene',
        lines: [52, 75],
        role: 'Popola le 2 righe di confronto e il test trasparenza',
        details: 'Allinea 4 famiglie su 2 righe così puoi confrontare l’effetto della stessa luce su `LIT` e `UNLIT` contemporaneamente.',
      },
      {
        name: '_build_lights',
        lines: [78, 83],
        role: 'Crea luce statica blu + luce orbitante calda',
        details: 'Usa `FDx12PointLightBatch` + `FDx12PointLightAttach` su un `FRect` invisibile guidato da `FWorldOrbit`.',
      },
      {
        name: 'MaterialDemo.apply_bottom',
        lines: [98, 103],
        role: 'Commuta il materiale della riga bassa in 3 chiamate batch',
        details: 'Passa sia lo Sprite sia la GIF nello stesso `FSpriteMaterialBatch`, confermando che le GIF condividono il pool materiali Sprite.',
      },
    ],
    fixesAndCaveats: [
      'Il pannello di stato in basso (`902`) e i testi dell’header (`200`, `201`, `STATUS_TEXT`, `211`) sono lasciati `LIT`: in modalità `NOTTE` (`ambient=0.18`) si scuriscono. Impostali `PBE_MATERIAL_UNLIT` per renderli sempre leggibili.',
      'Nota una finezza del `with tempfile.TemporaryDirectory()`: qui `FDx12Loop(dx)` gira dentro il blocco `with`, quindi il file GIF esiste per tutto il caricamento; dopo `FMediaGifLoad`, comunque, i frame sono già decodificati in RAM/VRAM.',
    ],
    graphicsTips: [
      'Regola d’oro per giochi 2D/2.5D con luci: usa `LIT` per pavimento, muri, personaggi e casse; usa `UNLIT` per HUD, testi, proiettili laser, gemme magiche e insegne neon (che così innescano subito anche il Bloom HDR!).',
    ],
    optimizations: [
      'Cambia materiale a interi gruppi con `FRectMaterialBatch` / `FSpriteMaterialBatch` (passando 1 solo materiale in lista, es. `[PBE_MATERIAL_UNLIT]`, che la DLL applica in broadcast a tutti gli ID).',
      'Segnare `PBE_MATERIAL_UNLIT` su elementi puramente UI/emissivi salta il calcolo delle luci puntiformi nello shader su quei pixel, rendendo il rendering più leggero nelle scene con molte luci.',
    ],
  },
];
