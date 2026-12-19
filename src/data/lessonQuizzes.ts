export interface LessonQuiz {
  lessonIndex: number;
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  correctFeedback: string;
  wrongHint: string;
}

/**
 * 21 micro-verifiche progressive (una per ciascuna lezione del Tutorial da Zero).
 * Ogni domanda verifica il concetto chiave appena studiato prima di sbloccare la lezione successiva.
 */
export const LESSON_QUIZZES: Record<number, LessonQuiz> = {
  0: {
    lessonIndex: 0,
    question:
      'In PyBitEngine, come vengono identificati gli oggetti sullo schermo (rettangoli, testi, sprite) e quali funzioni conviene usare all’inizio?',
    options: [
      'Gli oggetti non hanno ID e bisogna scrivere subito codice C++ per ogni forma',
      'Ogni oggetto ha un numero ID scelto da te, e all’inizio si usano sempre le funzioni NORMAL che iniziano con F (es. FRect, FText)',
      'Si parte dalle funzioni MAX senza F perché hanno tutti i valori di default automatici',
    ],
    correctIndex: 1,
    correctFeedback:
      'Esatto! Ogni oggetto usa un ID numerico scelto da te e le funzioni NORMAL (F*) sono sicure e comode per creare giochi completi.',
    wrongHint:
      'Rileggi i due pilastri della Lezione 0: ogni oggetto ha un numero ID unico e le funzioni per iniziare iniziano sempre con la lettera F.',
  },
  1: {
    lessonIndex: 1,
    question:
      'Come combini due flag della finestra — ad esempio finestra standard (`PBE_WINDOWED`) e cursore nascosto (`PBE_HIDECURSOR`) — in PyBitEngine?',
    options: [
      'Li passi come stringa di testo: "PBE_WINDOWED + PBE_HIDECURSOR"',
      'Chiami FWindow due volte di fila, una per ogni flag',
      'Li unisci con l’operatore barra verticale | : PBE_WINDOWED | PBE_HIDECURSOR',
    ],
    correctIndex: 2,
    correctFeedback:
      'Perfetto! L’operatore | significa «e anche» e accende più interruttori (flag) nello stesso parametro.',
    wrongHint:
      'Ricorda la regola d’oro dei flag: per combinare più opzioni in un solo parametro si usa la barra verticale |.',
  },
  2: {
    lessonIndex: 2,
    question:
      'Che intervallo di numeri usa PyBitEngine per i colori RGB/Alpha in `FDx12Init(win, r, g, b, a)` e cosa fa `FDx12Loop(dx)`?',
    options: [
      'Colori decimali da 0.0 a 1.0 (non 0–255), e FDx12Loop tiene vivo il gioco disegnando a 60+ FPS in C fino alla chiusura',
      'Colori interi da 0 a 255, e FDx12Loop disegna un solo fotogramma e poi termina subito',
      'Colori in formato esadecimale "#FF0000", mentre FDx12Loop serve solo per l’audio',
    ],
    correctIndex: 0,
    correctFeedback:
      'Corretto! I colori vanno sempre da 0.0 a 1.0 e FDx12Loop avvia il ciclo grafico nativo DirectX 12.',
    wrongHint:
      'Controlla i due concetti della Lezione 2: i colori sono normalizzati tra 0.0 e 1.0 e FDx12Loop fa girare il motore grafico fino alla chiusura.',
  },
  3: {
    lessonIndex: 3,
    question:
      'Quale ordine di coordinate usa lo schermo 2D e cosa succede se crei due rettangoli con lo stesso ID?',
    options: [
      '(0, 0) è al centro dello schermo e due Rect possono condividere sempre lo stesso ID',
      '(0, 0) è l’angolo in alto a sinistra con Y che cresce verso il basso; due Rect con lo stesso ID generano errore PBE_ERR_DUPLICATE_ID (-2)',
      'Y cresce verso l’alto e il secondo Rect cancella automaticamente il primo',
    ],
    correctIndex: 1,
    correctFeedback:
      'Esatto! (0, 0) è in alto a sinistra e ogni Rect attivo deve avere il proprio ID univoco.',
    wrongHint:
      'Ricorda: sullo schermo l’asse Y cresce scendendo verso il basso, e per modificare un Rect esistente si usano FRectMove/FRectColor invece di ricreare lo stesso ID.',
  },
  4: {
    lessonIndex: 4,
    question:
      'A cosa serve `FSpriteCrop` e perché `FSpriteFlags(id, mask, flags)` riceve sia `mask` sia `flags`?',
    options: [
      'FSpriteCrop ridimensiona la finestra e FSpriteFlags cambia il testo di un FText',
      'FSpriteCrop cancella la texture dalla RAM e mask è il colore rosso',
      'FSpriteCrop ritaglia un singolo fotogramma da uno Sprite Sheet; mask dice quali flag modificare e flags decide se accenderli (1) o spegnerli (0)',
    ],
    correctIndex: 2,
    correctFeedback:
      'Ottimo! Con FSpriteCrop animi personaggi da uno sprite sheet e con mask/flags controlli esattamente quali flag accendere o spegnere.',
    wrongHint:
      'Rileggi la sezione Sprite Sheet & Flag della Lezione 4: crop ritaglia un riquadro della texture, mentre mask sceglie quali interruttori toccare.',
  },
  5: {
    lessonIndex: 5,
    question:
      'Perché in un gioco conviene salvare i tasti premuti in un `set` (`EVENT_PRESS` / `EVENT_RELEASE`) e svuotarlo su `WINDOW_INACTIVE`?',
    options: [
      'Per avere controllo immediato anche con più tasti premuti insieme (diagonali) ed evitare che il personaggio resti bloccato in corsa se fai Alt+Tab',
      'Perché Python non permette di usare FNewKeyEvent con più di un tasto alla volta',
      'Perché WINDOW_INACTIVE aumenta gli FPS della scheda video',
    ],
    correctIndex: 0,
    correctFeedback:
      'Perfetto! Il set di tasti premuti + pulizia su WINDOW_INACTIVE è il pattern professionale per un input sempre reattivo e senza tasti incastrati.',
    wrongHint:
      'Pensa a cosa succede se tieni premuto D e premi Alt+Tab: Windows non invia l’evento di rilascio, quindi senza WINDOW_INACTIVE il tasto resterebbe "bloccato".',
  },
  6: {
    lessonIndex: 6,
    question:
      'Qual è la differenza pratica tra `FRectMove` e `FRectMoving(id, RECT_MOVE_X | RECT_MOVE_Y, speed)`?',
    options: [
      'Sono identiche, cambia solo il colore del rettangolo',
      'FRectMove teletrasporta subito a una coordinata; FRectMoving fa scorrere l’oggetto in C a velocità costante (px/s) sugli assi scelti coi flag',
      'FRectMoving funziona solo sui testi mentre FRectMove funziona solo sugli sprite',
    ],
    correctIndex: 1,
    correctFeedback:
      'Esatto! FRectMoving delega il moto fluido al motore C in pixel al secondo, usando i flag RECT_MOVE_X e RECT_MOVE_Y.',
    wrongHint:
      'Ricorda: Move imposta una posizione istantanea, mentre Moving avvia un movimento continuo a velocità costante in C.',
  },
  7: {
    lessonIndex: 7,
    question:
      'Nelle collisioni con `FRectCollider`, perché è importante passare `color=...` se il secondo rettangolo deve restare visibile e come controlli quale bordo è stato toccato in `FNewRectWindowEvent`?',
    options: [
      'Il parametro color cambia la gravità, e i bordi si controllano con edges + RECT_EDGE_LEFT',
      'FRectCollider funziona solo tra testi e non supporta i bordi della finestra',
      'Senza color il secondo Rect diventa una hitbox invisibile; per testare un singolo bordo nel bitmask edges si usa l’operatore & (es. edges & RECT_EDGE_LEFT)',
    ],
    correctIndex: 2,
    correctFeedback:
      'Bravissimo! Con | combini i flag e con & controlli quali bit sono accesi — ora hai sbloccato anche il Gioco 1 (Facile)!',
    wrongHint:
      'Ricorda i due trucchi chiave della Lezione 7: passa color= su FRectCollider per mantenere visibile il bersaglio, e usa & per verificare un singolo flag di bordo.',
  },
  8: {
    lessonIndex: 8,
    question:
      'Qual è la differenza tra `FAudioStart` e `FAudioPlayOneShot` dopo `FAudioInit()`?',
    options: [
      'FAudioStart avvia una traccia continua (ideale per musica in loop), mentre FAudioPlayOneShot sovrappone suoni brevi (monete, spari, salti) senza tagliarli',
      'FAudioStart carica le GIF animate e FAudioPlayOneShot chiude la finestra',
      'FAudioPlayOneShot funziona senza aver chiamato FAudioInit()',
    ],
    correctIndex: 0,
    correctFeedback:
      'Perfetto! Musica di sottofondo con FAudioStart(..., loop=True) ed effetti rapidi sovrapposti con FAudioPlayOneShot.',
    wrongHint:
      'Pensa al suono di 3 monete raccolte in un secondo: serve una voce sovrapposta (OneShot) oppure una traccia singola?',
  },
  9: {
    lessonIndex: 9,
    question:
      'Quando muovi o fai zoom con la Camera 2D (`FDx12CameraFollow` / `FDx12CameraZoom`), come impedisci al punteggio e ai cuori di uscire dallo schermo?',
    options: [
      'Aumenti lo zoom della camera a 10.0',
      'Imposti lo spazio HUD con FTextSpace(id, PBE_SPACE_HUD) / FRectSpace(id, PBE_SPACE_HUD) così restano incollati allo schermo',
      'Sposti il punteggio con FRectRandomMove ogni secondo',
    ],
    correctIndex: 1,
    correctFeedback:
      'Esatto! Gli oggetti in PBE_SPACE_WORLD seguono la mappa e la camera; gli oggetti in PBE_SPACE_HUD restano fissi sullo schermo.',
    wrongHint:
      'Rileggi la differenza tra PBE_SPACE_WORLD e PBE_SPACE_HUD nella Lezione 9.',
  },
  10: {
    lessonIndex: 10,
    question:
      'Perché conviene progettare il mondo su una risoluzione virtuale fissa (es. `1280×720`) e aggiornare `FDx12CameraZoom` dentro `WINDOW_RESIZE`?',
    options: [
      'Perché PyBitEngine funziona solo a 1280×720 e non può cambiare dimensione',
      'Perché WINDOW_RESIZE disattiva automaticamente i testi HUD',
      'Così il gioco resta proporzionato su portatili 1366×768, monitor 16:9, 21:9 e 4K senza mai tagliare l’arena, e con FDx12ScreenToWorld il mouse resta sempre preciso',
    ],
    correctIndex: 2,
    correctFeedback:
      'Esatto! Risoluzione virtuale + zoom camera su WINDOW_RESIZE + HUD ancorato ai bordi + FDx12ScreenToWorld è la formula universale per giochi perfetti su ogni PC.',
    wrongHint:
      'Rileggi la Lezione 10: progettando su 1280×720 e scalando con la camera, ogni schermo vede il gioco con le giuste proporzioni.',
  },
  11: {
    lessonIndex: 11,
    question:
      'Quali sono le 3 chiamate che formano un Game Loop controllato con `dt` (delta time) per gestire una macchina a stati (`MENU`, `PLAYING`, `PAUSED`, `GAME_OVER`) e salvare il record in JSON?',
    options: [
      'while FDx12Alive(): FDx12PollEvents(dx) → aggiorna logica con dt → FDx12Draw(dx)',
      'Chiamare FDx12Loop(dx) dentro un ciclo for da 1 a 100',
      'Ricreare FWindow e FDx12Init a ogni fotogramma',
    ],
    correctIndex: 0,
    correctFeedback:
      'Fantastico! Ora sai strutturare un gioco reale con stati, delta time, cartelle pulite e record in JSON — e se hai completato Gioco 1, hai sbloccato il Gioco 2 (Medio)!',
    wrongHint:
      'Guarda il ciclo della Lezione 11: controlla se il motore è vivo (FDx12Alive), leggi gli eventi (FDx12PollEvents) e disegna il frame (FDx12Draw).',
  },
  12: {
    lessonIndex: 12,
    question:
      'A cosa serve l’**Object Pooling** nei giochi 2D con molti proiettili o nemici, e cos’è l’**Hitstop** nel Game Feel?',
    options: [
      'L’Object Pooling distrugge la finestra ogni 5 secondi e l’Hitstop chiude il gioco',
      'L’Object Pooling pre-alloca un pool fisso di oggetti e li riutilizza con FRectHide/FRectShow/FRectMove evitando creazioni continue; l’Hitstop è una micro-pausa di ~45 ms su un colpo per dare peso all’impatto',
      'Sono due funzioni riservate solo alle immagini GIF animate',
    ],
    correctIndex: 1,
    correctFeedback:
      'Bravissimo! Hai completato tutto il Livello 2 (Intermedio): ora conosci Game Feel, Object Pooling e prestazioni 2D, e hai sbloccato il Livello 3 (2.5D & Luci)!',
    wrongHint:
      'Rileggi la Lezione 12: invece di creare e cancellare continuamente proiettili con FRect/FRectRemove, li pre-allochi una volta sola e li mostri/nascondi al volo.',
  },
  13: {
    lessonIndex: 13,
    question:
      'Come funziona `FDx12SetYSort(dx, True)` in un gioco top-down / RPG 2.5D e a cosa serve `FRectExtrude`?',
    options: [
      'Y-Sort ruota la camera di 90 gradi e FRectExtrude cancella i bordi del rettangolo',
      'Entrambe servono solo a cambiare la risoluzione del monitor',
      'Y-Sort ordina automaticamente chi sta davanti in base alla posizione Y (più in basso = più vicino); FRectExtrude aggiunge volume e spessore 2.5D',
    ],
    correctIndex: 2,
    correctFeedback:
      'Esatto! Y-Sort gestisce la profondità naturale tra personaggio e alberi/muri, e l’estrusione dona vero rilievo 2.5D.',
    wrongHint:
      'Pensa a un personaggio che cammina dietro o davanti a un albero: l’ordine dipende dalla sua coordinata verticale Y.',
  },
  14: {
    lessonIndex: 14,
    question:
      'Se hai acceso le luci (`FDx12SetLighting`) e creato una lampada (`FDx12PointLight`), perché un testo HUD può apparire troppo scuro o invisibile?',
    options: [
      'Perché se non imposti FTextMaterial(id, PBE_MATERIAL_UNLIT) sui testi HUD (o PBE_MATERIAL_LIT sugli oggetti nel mondo illuminati), reagisce al buio della scena',
      'Perché le luci funzionano solo sui rettangoli e mai sui testi',
      'Perché FDx12SetShadows spegne tutti i font Windows',
    ],
    correctIndex: 0,
    correctFeedback:
      'Corretto! Il sistema di materiali (PBE_MATERIAL_LIT vs PBE_MATERIAL_UNLIT) controlla chi riceve le luci e chi brilla sempre nitido, risparmiando anche calcoli GPU superflui.',
    wrongHint:
      'Ricorda i due materiali della Lezione 14: LIT riceve la luce dinamica della scena, UNLIT resta sempre visibile al suo colore pieno.',
  },
  15: {
    lessonIndex: 15,
    question:
      'In che ordine conviene combinare Bloom neon (`FDx12SetBloom`) e Tone Mapping (`FDx12SetToneMapping`) per avere bagliori cinematografici senza bruciare i bianchi?',
    options: [
      'Imposti Bloom threshold=0.0 e disattivi il renderer DX12',
      'Imposti una soglia Bloom (es. threshold=0.80) e attivi PBE_TONEMAP_ACES per comprimere con naturalezza le luci intense',
      'Usi FDx12SetPlanarReflection al posto del Tone Mapping',
    ],
    correctIndex: 1,
    correctFeedback:
      'Esatto! Bloom + ACES Tone Mapping lavorano insieme per far brillare solo le luci e i neon senza saturare l’intera scena.',
    wrongHint:
      'Rileggi la sezione Post-Processing della Lezione 15: la soglia threshold decide quali luci brillano e ACES evita bianchi bruciati.',
  },
  16: {
    lessonIndex: 16,
    question:
      'Quale unità usa `FWorldOrbit` per la velocità angolare e quale flag finestra serve per creare finestre trasparenti sopra il desktop?',
    options: [
      'FWorldOrbit usa chilometri orari e gli overlay usano PBE_GAME_FULLSCREEN',
      'FWorldOrbit funziona solo su linee e non esiste nessun flag per finestre trasparenti',
      'FWorldOrbit usa radianti al secondo (es. 1.57 ≈ 90°/s), e le finestre overlay usano il flag PBE_OVERLAY con FWindowSetTransparentRects',
    ],
    correctIndex: 2,
    correctFeedback:
      'Perfetto! Hai completato tutto il Livello 3: ora hai sbloccato anche il Livello 4 · Esperto (Batch, MAX e Ottimizzazione Estrema)!',
    wrongHint:
      'Controlla i due dettagli chiave della Lezione 16: velocità di orbita in radianti/s (non gradi) e flag PBE_OVERLAY per la trasparenza sul desktop.',
  },
  17: {
    lessonIndex: 17,
    question:
      'Perché `FPackGrid` + `FRectBatch` è enormemente più veloce di un ciclo `for` Python con 5.000 chiamate `FRect`?',
    options: [
      'Perché genera le coordinate e aggiorna tutti i 5.000 rettangoli in una singola chiamata nativa C alla GPU, eliminando 5.000 passaggi Python→C',
      'Perché riduce il numero di pixel dello schermo',
      'Perché disegna solo il primo rettangolo e nasconde gli altri',
    ],
    correctIndex: 0,
    correctFeedback:
      'Esatto! Ridurre migliaia di chiamate Python a 1 sola chiamata Batch è il segreto delle prestazioni — e se hai completato Gioco 2, ora è sbloccato Gioco 3 (Difficile)!',
    wrongHint:
      'Pensa al costo di attraversare il confine Python → DLL C 5.000 volte per frame contro 1 sola chiamata unica.',
  },
  18: {
    lessonIndex: 18,
    question:
      'Qual è la regola fondamentale della corsia esperta `MAX` (funzioni senza `F` davanti, come `RectBatchRangeXYFast`)?',
    options: [
      'Le funzioni MAX accettano normali liste Python e hanno il doppio dei parametri opzionali',
      'Zero wrapper Python e zero valori di default: tutti gli argomenti sono posizionali obbligatori e i buffer ctypes (NewFloats/NewColors) si allocano una volta sola fuori dal loop',
      'Le funzioni MAX servono solo a stampare testo in console',
    ],
    correctIndex: 1,
    correctFeedback:
      'Impeccabile! La corsia MAX azzera l’overhead Python allocando i buffer ctypes una sola volta fuori dal frame loop.',
    wrongHint:
      'Ricorda la differenza chiave tra NORMAL (wrapper F* con default) e MAX (puntatori DLL diretti ABI C senza default, con buffer New*).',
  },
  19: {
    lessonIndex: 19,
    question:
      'Come individui il vero collo di bottiglia prima di ottimizzare, e perché una **Griglia Spaziale (Spatial Hash Grid)** accelera enormemente le collisioni tra centinaia di proiettili e nemici?',
    options: [
      'Disattivi tutte le collisioni e usi solo FWindowClose',
      'Allochi nuovi buffer NewFloats dentro ogni fotogramma per pulire la RAM',
      'Confronti PBE_PROFILE_SCENE (CPU/Python) e PBE_PROFILE_GPU con FDx12ProfileNs; la Griglia Spaziale controlla solo le 9 celle vicine invece di fare N × M confronti su tutta la mappa',
    ],
    correctIndex: 2,
    correctFeedback:
      'Perfetto! Misurare con FDx12ProfileNs, ridurre banda GPU con PBE_RECT_GPU_XY_RGBA8_SOA e abbattere i test O(N²) con una Spatial Hash Grid sono le armi definitive dell’ottimizzazione!',
    wrongHint:
      'Rileggi la Lezione 19: il profiler ti dice se il limite è CPU (SCENE) o scheda video (GPU), e la griglia spaziale evita confronti inutili tra oggetti lontani.',
  },
  20: {
    lessonIndex: 20,
    question:
      'Quali strumenti offre PyBitEngine per diagnosticare bug e misurare i tempi reali GPU/CPU in nanosecondi senza tirare a indovinare?',
    options: [
      'FDx12LastError / FEventLastError per leggere il motivo esatto di un errore, FDx12SetProfiling + FDx12ProfileNs per il profiler e FDx12Screenshot per salvare un frame PNG',
      'Solo print("errore") senza alcun supporto nativo del motore',
      'Bisogna riavviare Windows per leggere i codici di errore PBE_ERR_*',
    ],
    correctIndex: 0,
    correctFeedback:
      'Congratulazioni! Hai completato tutte le 21 lezioni del Tutorial da Zero a Esperto di PyBitEngine!',
    wrongHint:
      'Rileggi la Lezione 20: il motore include funzioni native per l’ultimo errore (LastError), screenshot (FDx12Screenshot) e profiler (FDx12SetProfiling / FDx12ProfileNs).',
  },
};
