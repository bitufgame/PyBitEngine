(() => {
  "use strict";
  const api = window.PBE_API || [];
  const categories = [...new Set(api.map(x => x.category))];
  const lessons = [
    {id:"inizio", title:"Prima di iniziare", short:"Panoramica", text:"PyBitEngine è un motore 2D nativo: Python configura il gioco, mentre C e DirectX 12 gestiscono scena, animazioni, collisioni e rendering.", body:`
      <h2>Due modi di usare la stessa libreria</h2><div class="two-col"><div class="mini-panel"><h4>NORMAL · impara e crea</h4><p>Le funzioni <code class="inline">F*</code> hanno argomenti leggibili, accettano liste comode nei batch e delegano il lavoro alla DLL.</p></div><div class="mini-panel"><h4>MAX · controlla i buffer</h4><p>I nomi senza <code class="inline">F</code> sono puntatori diretti alle funzioni C. Usali quando vuoi preparare e riutilizzare buffer nativi.</p></div></div>
      <h2>La sequenza di un gioco</h2><ol><li>Crea una finestra Win32.</li><li>Inizializza il renderer DirectX 12 su quella finestra.</li><li>Crea gli oggetti della scena e registra gli input.</li><li>Avvia il ciclo nativo. Il rendering continua in C/DX12 senza un loop Python per ogni frame.</li><li>Chiudi la finestra: PBE arresta il loop e libera le risorse collegate.</li></ol>
      <div class="callout note"><b>Import pubblico.</b> Gli esempi usano <code class="inline">from PyBitEngine import ...</code>, il percorso breve previsto per il pacchetto pubblicato.</div>
      <h2>Gli ID identificano gli oggetti</h2><p>Ogni Rect, Text, Sprite, luce e relazione ha un ID intero scelto dal gioco. Riutilizza lo stesso ID per modificarlo o rimuoverlo; usa ID distinti per elementi contemporanei. Le funzioni di creazione restituiscono un codice: <code class="inline">0</code> significa successo e un valore negativo segnala un errore.</p>
      <h2>Versione e piattaforma</h2><p>Il backend documentato qui è Windows, con Win32, DirectX 12, Media Foundation e XAudio2. Servono DLL native compatibili e un dispositivo grafico DX12. NORMAL e MAX condividono la stessa implementazione nativa.</p>`},
    {id:"finestra", title:"1. Crea la finestra", short:"Finestra", text:"Scegli dimensioni e stile: standard ridimensionabile, fissa, borderless, fullscreen o overlay.", body:`
      <h2>Una finestra standard</h2><div class="codeblock"><div class="code-label">Python · NORMAL <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import FWindow, FWindowClose, PBE_WINDOWED

window = FWindow(
    None,                 # finestra padre; None = finestra principale
    "Il mio gioco",       # titolo
    80, 60,                # posizione iniziale x, y
    960, 540,              # larghezza e altezza client
    PBE_WINDOWED           # stile
)
if not window:
    raise RuntimeError("Creazione finestra non riuscita")</code></pre></div>
      <p>Le misure sono in pixel dell'area client quando è attivo <code class="inline">PBE_CLIENTSIZE</code>, già incluso nei preset PBE standard. Il valore restituito è l'handle Win32 da passare a DX12.</p>
      <h2>Preset di stile</h2><ul><li><code class="inline">PBE_STANDARD</code> / <code class="inline">PBE_RESIZABLE</code>: finestra classica con bordo ridimensionabile.</li><li><code class="inline">PBE_FIXED</code>: finestra decorata senza bordo di ridimensionamento.</li><li><code class="inline">PBE_BORDERLESS</code>: finestra senza cornice; puoi aggiungere <code class="inline">WS_THICKFRAME</code> per renderla ridimensionabile.</li><li><code class="inline">PBE_GAME_FULLSCREEN</code>: popup esteso al monitor più vicino; <code class="inline">FNewWinFlags</code> conserva e ripristina la geometria precedente.</li><li><code class="inline">PBE_OVERLAY</code>: overlay topmost, no-activate e click-through.</li></ul>
      <div class="callout"><b>Vedere il desktop attraverso la finestra.</b> <code class="inline">FWindowSetTransparentRects(hwnd, [(x1,y1,x2,y2), ...])</code> ritaglia aperture rettangolari nella forma Win32. Windows compone in quelle zone le finestre sottostanti. Le coordinate sono relative all'area client; <code class="inline">FWindowClearTransparentRects</code> ripristina la forma completa.</div>
      <p>Gli stili <code class="inline">WS_*</code> e <code class="inline">WS_EX_*</code> sono componibili. Le costanti <code class="inline">WS_EX_*</code> PBE sono già impacchettate nei 32 bit alti richiesti dall'API.</p>`},
    {id:"renderer", title:"2. Avvia il renderer", short:"Renderer", text:"Inizializza DirectX 12, scegli il colore di sfondo e lascia che il ciclo nativo disegni i frame.", body:`
      <h2>Collega DX12 alla finestra</h2><div class="codeblock"><div class="code-label">Python · NORMAL <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import FDx12Init, FDx12Loop, FDx12Free

renderer = FDx12Init(window, 0.045, 0.055, 0.08, 1.0)
if not renderer:
    FWindowClose(window)
    raise RuntimeError("Inizializzazione DX12 non riuscita")

FDx12Loop(renderer)  # ciclo nativo; termina quando si chiude la finestra
FDx12Free(renderer)  # sicura anche se la chiusura ha già liberato il contesto</code></pre></div>
      <p>I quattro valori di <code class="inline">FDx12Init</code> sono il colore di pulizia RGBA, ciascuno nell'intervallo 0–1. L'handle restituito è il contesto DX12 per le altre funzioni renderer.</p>
      <h2>Il frame loop resta nativo</h2><p><code class="inline">FDx12Loop</code> gestisce l'aggiornamento delle animazioni e la presentazione. Non mettere <code class="inline">FDx12Draw</code> in un ciclo Python per disegnare ogni elemento: crea o modifica la scena tramite le API e lascia il lavoro ripetitivo al motore.</p>
      <p>Per un gioco con aggiornamento personalizzato, usa gli eventi e le funzioni native temporizzate già disponibili. Le impostazioni <code class="inline">FDx12SetFps</code>, <code class="inline">FDx12SetVSync</code> e <code class="inline">FDx12SetMaxFrameLatency</code> regolano il ritmo del renderer.</p>`},
    {id:"rect", title:"3. Disegna forme", short:"Rect", text:"Crea rettangoli, assegnagli un ID e cambia posizione, colore, dimensioni e profondità.", body:`
      <h2>Crea un Rect</h2><div class="codeblock"><div class="code-label">Python · NORMAL <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import FRect, FRectMove, FRectColor, FRectRemove

PLAYER = 1
FRect(PLAYER, 120, 100, 64, 64, 0.18, 0.72, 0.95, 1.0)
FRectMove(PLAYER, x=180, y=100)
FRectColor(PLAYER, r=1.0, g=0.35, b=0.2)
FRectRemove(PLAYER)</code></pre></div>
      <p>Posizione e dimensioni sono in pixel; colori e alpha sono float tra 0 e 1. Gli ID sono condivisi solo dentro la scena Rect. Per angoli arrotondati usa <code class="inline">FRectRounded</code>; per bordi usa <code class="inline">FRectBorder</code>.</p>
      <h2>Movimento nativo e proprietà visive</h2><p><code class="inline">FRectMoving</code> avvia un movimento continuo; <code class="inline">FRectGoTo</code> raggiunge una destinazione; <code class="inline">FRectFollow</code> segue un altro Rect. Le funzioni <code class="inline">FRectSizing</code> e <code class="inline">FRectColoring</code> animano dimensione e colore nella DLL.</p>
      <p><code class="inline">FRectRotation</code> ruota attorno al centro, <code class="inline">FRectTransparency</code> cambia alpha e <code class="inline">FRectZ</code> controlla la sovrapposizione fra tipi di oggetto. Z più basso viene disegnato prima.</p>`},
    {id:"testo-sprite", title:"4. Aggiungi testo e immagini", short:"Text · Sprite", text:"Mostra testi, carica texture e crea Sprite senza gestire la GPU a mano.", body:`
      <h2>Testo</h2><div class="codeblock"><div class="code-label">Python · NORMAL <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import FText, FTextContent, FTextSize

FText(20, 32, 24, "Ciao, gioco!", "Segoe UI", 32, 1.0, 1.0, 1.0)
FTextContent(20, "Punteggio: 10")
FTextSize(20, 40)</code></pre></div>
      <p>Un Text riceve ID, posizione, stringa, nome font, dimensione e colore. Le righe multiple e Unicode sono supportate. Il motore mantiene atlas e dati dei glifi nativamente.</p>
      <h2>Sprite e texture</h2><div class="codeblock"><div class="code-label">Python · NORMAL <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import FSpriteLoad, FSprite, FSpriteSize, FSpriteUnload

texture = FSpriteLoad("assets/hero.png")
if texture < 0:
    raise RuntimeError("Immagine non caricata")
FSprite(30, 180, 120, texture)  # riusa la texture caricata
FSpriteSize(30, w=96, h=96)
# Quando nessuno Sprite usa più la texture:
FSpriteUnload(texture)</code></pre></div>
      <p>PNG e JPEG vengono caricati dal backend WIC. <code class="inline">FSprite</code> può anche ricevere direttamente un percorso. Alpha, flip, UV e crop sono controllati dal modulo Sprite; le GIF sono Sprite animati.</p>`},
    {id:"input", title:"5. Rispondi all'input", short:"Eventi", text:"Associa callback a tastiera, mouse e finestra; il dispatch degli eventi è nativo.", body:`
      <h2>Associa un tasto</h2><div class="codeblock"><div class="code-label">Python · NORMAL <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import FNewKeyEvent, FWindowClose, EVENT_PRESS, KEY_ESCAPE

def esci():
    FWindowClose(window)

FNewKeyEvent(EVENT_PRESS, KEY_ESCAPE, window, esci)</code></pre></div>
      <p>La callback riceve gli argomenti previsti dal tipo di evento. Una callback senza parametri, come <code class="inline">esci</code>, è adatta a un evento tasto semplice. Per mouse e messaggi finestra consulta le firme nella categoria <em>Input ed eventi</em>.</p>
      <div class="callout warn"><b>Vita della callback.</b> Mantieni un riferimento Python alla callback finché l'evento può scattare. Rimuovi gli eventi non più necessari con <code class="inline">FRemoveEvent</code>; la chiusura della finestra libera automaticamente gli eventi collegati.</div>
      <p>Le costanti <code class="inline">KEY_*</code>, <code class="inline">EVENT_PRESS</code> e i codici di mouse sono definite nel modulo eventi. Non serve interrogare manualmente lo stato di ogni tasto in un loop.</p>`},
    {id:"movimento", title:"6. Anima gli oggetti", short:"Animazioni", text:"Avvia movimenti, destinazioni, inseguimenti, fade e ridimensionamenti direttamente nel motore.", body:`
      <h2>Le animazioni non richiedono un aggiornamento Python per frame</h2><div class="codeblock"><div class="code-label">Python · NORMAL <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import (
    FRectMoving, FRectStop, FRectGoTo, RECT_MOVE_X,
    FRectTransparencyTo, FRectSizing
)

FRectMoving(PLAYER, RECT_MOVE_X, 160)       # 160 pixel al secondo
FRectStop(PLAYER, RECT_MOVE_X)              # ferma l'asse X
FRectGoTo(PLAYER, TARGET, RECT_MOVE_X | RECT_MOVE_Y, 220)  # TARGET è un altro Rect
FRectTransparencyTo(PLAYER, 0.25, 0.8)       # alpha obiettivo, alpha/secondo
FRectSizing(PLAYER, w=30, h=30)               # velocità di crescita, pixel/secondo</code></pre></div>
      <p>Le maschere indicano quali assi o proprietà aggiornare. Le funzioni <code class="inline">*Stop</code>, <code class="inline">*SizingStop</code>, <code class="inline">*ColoringStop</code> e <code class="inline">*PathStop</code> arrestano la relativa animazione. Text e Sprite hanno API parallele; la reference mostra le varianti e i parametri esatti.</p>`},
    {id:"collisioni", title:"7. Collisioni e hit test", short:"Collisioni", text:"Registra coppie di collider e lascia al motore nativo il controllo geometrico.", body:`
      <h2>Collisioni tra oggetti</h2><div class="codeblock"><div class="code-label">Python · NORMAL <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import FRectCollider, FRectColliderStop

def urto(id_oggetto, id_bersaglio):
    print("Contatto:", id_oggetto, id_bersaglio)

FRectCollider(PLAYER, WALL, urto)
# Quando non serve più:
FRectColliderStop(PLAYER)</code></pre></div>
      <p>Rect, Text e Sprite (comprese le GIF) offrono collider dinamici, statici, stop, batch e contatti con la finestra. La callback viene chiamata quando si verifica l'evento; ricerca e test restano in C.</p>
      <h2>Controlla un punto</h2><p><code class="inline">FRectHitTest(id, x, y)</code> e le varianti Sprite/Text verificano se un punto tocca l'oggetto. Le forme e le texture trasparenti hanno regole specifiche: leggi la descrizione della funzione nel riferimento.</p>
      <div class="callout note"><b>MAX e callback.</b> Una rimozione MAX elimina lo stato nativo; per oggetti con callback Python registrate usa il wrapper NORMAL <code class="inline">F*Remove</code>, che pulisce anche i riferimenti Python.</div>`},
    {id:"batch", title:"8. Lavora a gruppi (Batch)", short:"Batch", text:"Aggiorna o crea molti oggetti con una singola chiamata alla DLL, senza loop Python per elemento.", body:`
      <h2>Da singolo elemento a batch</h2><div class="codeblock"><div class="code-label">Python · NORMAL · Batch <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import FPackGrid, FPackIdRange, FRectBatch

count = 1_000
ids = FPackIdRange(1000, count)
positions = FPackGrid(count, 20, 30, 24, 24, cols=40)
colors = [(0.3, 0.65, 1.0, 1.0), (1.0, 0.55, 0.3, 1.0)]
FRectBatch(ids, positions, (18, 18), colors)</code></pre></div>
      <p>Batch accetta liste/tuple comode. I valori multipli sono piatti o raggruppati secondo la funzione; un singolo valore si applica a tutti, e gruppi più corti vengono riutilizzati ciclicamente. Per esempio due colori alternano su mille Rect.</p>
      <h2>Varianti Range e corsie veloci</h2><ul><li><code class="inline">*Batch</code> accetta ID arbitrari.</li><li><code class="inline">*BatchRange</code> crea o aggiorna ID contigui da un primo ID e una quantità.</li><li><code class="inline">*RangeXYFast</code> è una corsia specializzata con vincoli più stretti, utile per scene dense.</li><li><code class="inline">*DataBatch</code> e le varianti SoA trasferiscono più campi insieme.</li></ul>
      <p>Il risultato batch è in genere il numero di elementi applicati; valori negativi sono codici di errore <code class="inline">PBE_ERR_*</code>. Gli ID non validi possono essere saltati secondo il contratto della singola API.</p>`},
    {id:"max", title:"9. Modalità MAX e Pack", short:"MAX · Pack", text:"Quando serve controllo diretto, prepara buffer ctypes riutilizzabili e falli riempire dalle funzioni native Pack*.", body:`
      <h2>Il percorso MAX</h2><p>MAX espone i puntatori ctypes diretti alle DLL: niente wrapper Python aggiuntivo. Devi passare puntatori, conteggi e layout esatti. Non passare liste Python alle funzioni C.</p><div class="codeblock"><div class="code-label">Python · MAX <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import NewIds, NewFloats, NewColors
from PyBitEngine import PackIdRange, PackGridXY, PackRainbow
from PyBitEngine import RectBatchRangeXYFast

count = 100_000
ids = NewIds(count)
x = NewFloats(count)
y = NewFloats(count)
palette = NewColors(24)
PackIdRange(ids, count, 1, 1)
PackGridXY(x, y, count, 8, 8, 4, 4, 250)
PackRainbow(palette, 24, 0, 1, 0.8, 1, 1)
RectBatchRangeXYFast(1, count, x, y, 3, 3, palette, 24)</code></pre></div>
      <p><code class="inline">New*</code> alloca buffer; <code class="inline">Pack*</code> lo riempie in C. Riutilizzali invece di allocare a ogni frame. Le corsie <code class="inline">Borrow*</code> prendono in prestito memoria: mantieni vivi e non modificare quei buffer mentre il renderer può leggerli.</p>
      <div class="callout warn"><b>Regola pratica.</b> Inizia con NORMAL. Passa a MAX solo dopo aver misurato un collo di bottiglia e aver letto la firma ABI. Le due modalità usano lo stesso motore e hanno la stessa funzionalità.</div>`},
    {id:"z-luci", title:"10. Profondità, rotazione e luce", short:"Grafica avanzata", text:"Ordina Rect, Sprite e Text, ruota gli oggetti e usa materiali, luci e vignettatura GPU.", body:`
      <h2>Z e rotazione per istanza</h2><p><code class="inline">FRectZ</code>, <code class="inline">FSpriteZ</code> e <code class="inline">FTextZ</code> usano la stessa scala intera: valori bassi vengono disegnati prima. A parità di Z l'ordine è stabile: Rect, Sprite/GIF, Text. Le funzioni <code class="inline">*Rotation</code> ricevono gradi e ruotano intorno al centro.</p>
      <h2>Materiali, ombre e riflessi</h2><p>Il materiale <code class="inline">LIT</code> riceve luce ambiente e luci; <code class="inline">UNLIT</code> conserva il colore senza illuminazione. Configura il renderer con <code class="inline">FDx12SetLighting</code>, crea le Point Light e collega gli occlusori ai widget con <code class="inline">FDx12ShadowBlockerAttach</code>; <code class="inline">FDx12SetShadows</code> imposta le ombre morbide. Crea più piani locali con <code class="inline">FDx12PlanarReflectionAttach</code> o <code class="inline">FDx12PlanarReflectionRect</code>. Luci, occlusori e superfici seguono Rect, Text, Sprite e GIF.</p>
      <p><code class="inline">FDx12SetVignette</code> controlla un effetto vignettatura GPU. Questi effetti agiscono nel renderer: non creano un elemento Rect per ogni effetto.</p>
      <div class="callout note"><b>Ordine di preparazione.</b> Materiali e formato GPU dei Rect hanno requisiti di inizializzazione documentati: controlla le schede API e gli esempi prima di cambiare il formato dopo aver creato la scena.</div>`},
    {id:"gif-audio", title:"11. GIF e audio", short:"Media · Audio", text:"Carica animazioni e suoni; le voci audio di tracce diverse possono sovrapporsi.", body:`
      <h2>GIF</h2><p>Carica l'asset con <code class="inline">FMediaGifLoad</code>, crea uno Sprite animato con <code class="inline">FMediaGifSprite</code>, poi pausa, riprendi, seleziona un frame o cambia velocità. Quando lo Sprite viene rimosso, anche il player GIF nativo viene eliminato; scarica l'asset quando nessun player lo usa più.</p>
      <h2>Audio Windows</h2><div class="codeblock"><div class="code-label">Python · NORMAL <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import (
    FAudioInit, FAudioLoadWav, FAudioStart,
    FAudioSetVolume, FAudioSetPan, FAudioShutdown
)

FAudioInit()
shot = FAudioLoadWav("assets/shot.wav")
FAudioStart(shot)
FAudioSetVolume(shot, 0.75)
FAudioSetPan(shot, -0.25)  # un po' a sinistra
# Alla chiusura del gioco: FAudioShutdown()</code></pre></div>
      <p>MP3 e WAV sono decodificati da Media Foundation; la riproduzione usa XAudio2. Il volume è 0–1; il pan è -1–1 e richiede un'uscita con almeno due canali. Tracce diverse suonano insieme. Arresta e libera le tracce quando non servono più.</p>`},
    {id:"world", title:"12. Orbite e catene", short:"World", text:"Collega oggetti diversi in orbite e catene, mantenendo logica e aggiornamenti nel motore.", body:`
      <h2>Orbita tra tipi diversi</h2><p>World collega ID esistenti, per esempio un Rect che orbita intorno a un Text. La velocità angolare è in gradi al secondo; fermare la relazione non rimuove gli oggetti.</p><div class="codeblock"><div class="code-label">Python · NORMAL <button class="copy-button">Copia</button></div><pre><code>from PyBitEngine import (
    FWorldOrbit, FWorldOrbitStop, PBE_WORLD_RECT, PBE_WORLD_TEXT
)

FWorldOrbit(PBE_WORLD_RECT, PLAYER, PBE_WORLD_TEXT, TARGET, 70.0, 90.0)
# Quando il gioco cambia stato:
FWorldOrbitStop(PBE_WORLD_RECT, PLAYER)</code></pre></div>
      <h2>Catene</h2><p>Una catena ordina gli ID di segmenti già creati e aggiorna il trail nativamente. È adatta a serpenti, scie e corpi segmentati. Usa i metodi append e remove quando cambia la lunghezza, non spostare ogni segmento con un ciclo Python.</p>`},
    {id:"chiusura", title:"13. Chiudi e diagnostica", short:"Chiusura · debug", text:"Rilascia le risorse al momento giusto e individua errori con codici di ritorno, screenshot e profiler.", body:`
      <h2>Ordine di chiusura consigliato</h2><ol><li>Chiudi la finestra oppure interrompi il loop del gioco.</li><li>Arresta e scarica le tracce audio; chiama <code class="inline">FAudioShutdown</code>.</li><li>Libera asset Sprite e GIF che non servono più.</li><li>Chiama <code class="inline">FDx12Free</code> se il contesto è ancora vivo; è sicura dopo la chiusura nativa.</li></ol>
      <h2>Leggi il risultato delle chiamate</h2><p>Le API di scena restituiscono di norma <code class="inline">PBE_OK = 0</code>, un conteggio non negativo per i batch oppure un codice negativo come <code class="inline">PBE_ERR_NOT_FOUND</code> e <code class="inline">PBE_ERR_INVALID_ARG</code>. Il wrapper normale non converte gli errori in eccezioni: controlla il valore restituito.</p>
      <h2>Screenshot e tempi</h2><p><code class="inline">FDx12Screenshot</code> salva il frame per confronti visivi. Le API profiler misurano le fasi native; confronta i risultati sullo stesso hardware e con workload equivalenti. Cerca “profiling” nella reference per vedere le funzioni disponibili.</p>
      <div class="callout"><b>Licenza.</b> PyBitEngine è distribuita con Mozilla Public License 2.0 (MPL-2.0). In breve, il copyleft riguarda i file coperti e le loro modifiche; un progetto più ampio può combinare file con licenze diverse alle condizioni della MPL. Per distribuire il software, controlla il testo integrale e la FAQ ufficiale. <a href="MPL-2.0.txt" target="_blank" rel="noreferrer">Testo MPL 2.0</a> · <a href="https://www.mozilla.org/en-US/MPL/2.0/FAQ/" target="_blank" rel="noreferrer">FAQ Mozilla ↗</a></div>`}
  ];

  const home = document.getElementById("homeView");
  const tutorial = document.getElementById("tutorialView");
  const apiView = document.getElementById("apiView");
  const lessonNav = document.getElementById("lessonNav");
  const categoryNav = document.getElementById("categoryNav");
  const search = document.getElementById("searchInput");
  const clearSearch = document.getElementById("clearSearch");
  let currentLesson = 0, selectedCategory = "Tutte", selectedMode = "Tutti";
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const setCrumb = text => document.getElementById("crumbPage").textContent = text;
  function show(view){[home,tutorial,apiView].forEach(v=>v.classList.add("hidden"));view.classList.remove("hidden");closeMenu();window.scrollTo({top:0,behavior:"smooth"});}
  function closeMenu(){document.getElementById("sidebar").classList.remove("open");document.getElementById("scrim").classList.remove("show");}
  function buildNav(){
    lessonNav.innerHTML=lessons.map((l,i)=>`<button class="lesson-link" data-lesson="${i}"><span class="lesson-num">${String(i).padStart(2,"0")}</span>${esc(l.short)}</button>`).join("");
    categoryNav.innerHTML=categories.map(c=>`<button class="category-link" data-category="${esc(c)}">${esc(c)}<span>${api.filter(x=>x.category===c).length}</span></button>`).join("");
    document.getElementById("apiCount").textContent=api.length;
    lessonNav.addEventListener("click",e=>{const b=e.target.closest("[data-lesson]");if(b)openLesson(Number(b.dataset.lesson));});
    categoryNav.addEventListener("click",e=>{const b=e.target.closest("[data-category]");if(b){selectedCategory=b.dataset.category;search.value="";renderApi();setCrumb(b.dataset.category);show(apiView);}});
    document.querySelector(".side-api").addEventListener("click",()=>{selectedCategory="Tutte";search.value="";renderApi();setCrumb("Riferimento API");show(apiView);});
  }
  function renderHome(){
    home.innerHTML=`<section class="hero"><div class="eyebrow">Motore 2D · API C nativa · DX12</div><h1>Costruisci il tuo gioco,<br><em>un passo alla volta.</em></h1><p>Una guida completa a PyBitEngine: dal primo HWND ai batch MAX, con spiegazioni accessibili e un catalogo ricercabile delle API.</p><div class="hero-actions"><button class="button primary" id="startPath">Inizia il tutorial <span>→</span></button><button class="button ghost" id="openReference">Esplora tutte le API</button></div><div class="hero-stats"><div class="stat"><b>${lessons.length}</b>passi in ordine</div><div class="stat"><b>${api.length}</b>entry point indicizzati</div><div class="stat"><b>NORMAL · MAX</b>un solo motore nativo</div></div></section>
      <div class="callout note"><b>Come cercare:</b> scrivi il nome di una funzione oppure descrivi cosa vuoi fare. Per esempio: “raggruppare tanti rettangoli”, “mostrare il desktop nella finestra” o “far seguire un oggetto”. I risultati mostrano subito NORMAL, MAX e Batch.</div>
      <div class="section-head"><h2>Il percorso consigliato</h2><p>Segui le lezioni nell'ordine: ogni passo riusa quello precedente.</p></div><div class="path-list">${lessons.slice(1).map((l,i)=>`<button class="path-step" data-lesson="${i+1}"><small>PASSO ${String(i+1).padStart(2,"0")}</small><b>${esc(l.title.replace(/^\\d+\\. /,""))}</b></button>`).join("")}</div>
      <div class="section-head"><h2>Trova una funzione per obiettivo</h2><p>Se non conosci il nome, parti dal risultato che vuoi ottenere.</p></div><div class="start-grid"><button class="start-card" data-query="creare finestra fullscreen borderless"><span class="card-icon">▣</span><b>Creare una finestra</b><p>Dimensioni, stili, fullscreen e aree trasparenti.</p></button><button class="start-card" data-query="raggruppare tanti rect"><span class="card-icon">▦</span><b>Creare tanti elementi</b><p>Batch, range e generatori di dati Pack.</p></button><button class="start-card" data-query="collisioni tra oggetti"><span class="card-icon">◈</span><b>Rilevare collisioni</b><p>Collider tra oggetti o con i bordi della finestra.</p></button><button class="start-card" data-query="suoni musica volume"><span class="card-icon">♫</span><b>Riprodurre audio</b><p>WAV, MP3, volume, pan e voci sovrapposte.</p></button><button class="start-card" data-query="ruotare ordinare davanti dietro"><span class="card-icon">↻</span><b>Comporre la scena</b><p>Rotazione, Z, materiali e luci GPU.</p></button><button class="start-card" data-query="tastiera mouse input evento"><span class="card-icon">⌨</span><b>Gestire l'input</b><p>Eventi nativi per tastiera, mouse e finestra.</p></button></div>`;
    document.getElementById("startPath").onclick=()=>openLesson(1);
    document.getElementById("openReference").onclick=()=>{selectedCategory="Tutte";renderApi();setCrumb("Riferimento API");show(apiView);};
    home.querySelectorAll("[data-lesson]").forEach(b=>b.onclick=()=>openLesson(Number(b.dataset.lesson)));
    home.querySelectorAll("[data-query]").forEach(b=>b.onclick=()=>{search.value=b.dataset.query;runSearch();});
  }
  function openLesson(index){
    currentLesson=Math.max(0,Math.min(index,lessons.length-1));const l=lessons[currentLesson];
    tutorial.innerHTML=`<div class="tutorial-header"><div class="eyebrow">Percorso guidato · ${String(currentLesson).padStart(2,"0")} / ${String(lessons.length-1).padStart(2,"0")}</div><h1>${esc(l.title)}</h1><p>${esc(l.text)}</p></div><article class="tutorial-content">${l.body}<div class="tutorial-nav">${currentLesson?`<button class="button" data-prev><small>← LEZIONE PRECEDENTE</small><b>${esc(lessons[currentLesson-1].title)}</b></button>`:""}${currentLesson<lessons.length-1?`<button class="button next" data-next><small>PROSSIMA LEZIONE →</small><b>${esc(lessons[currentLesson+1].title)}</b></button>`:`<button class="button next" data-ref><small>PASSO SUCCESSIVO</small><b>Apri il riferimento API →</b></button>`}</div></article>`;
    tutorial.querySelector("[data-prev]")?.addEventListener("click",()=>openLesson(currentLesson-1));
    tutorial.querySelector("[data-next]")?.addEventListener("click",()=>openLesson(currentLesson+1));
    tutorial.querySelector("[data-ref]")?.addEventListener("click",()=>{selectedCategory="Tutte";renderApi();show(apiView);setCrumb("Riferimento API");});
    attachCopyButtons(tutorial);setCrumb(l.short);show(tutorial);
    lessonNav.querySelectorAll(".lesson-link").forEach(b=>b.classList.toggle("active",Number(b.dataset.lesson)===currentLesson));
  }
  function semanticTerms(q){
    const terms=q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");let extra=[];
    const add=(re,words)=>{if(re.test(terms))extra.push(...words.split(" "));};
    add(/tanti|molti|sacco|grupp|raggrupp|massa|batch|migliaia/,"batch range gruppo nativo Pack");
    add(/rect|rettangol|quadr/,"Rect FRect Border CornerRadius");
    add(/immagin|foto|texture|png|jpeg|personagg/,"Sprite Load Tex GIF");
    add(/tasto|tastier|mouse|prem|click|input/,"Event Key Mouse");
    add(/suon|musica|audio|wav|mp3/,"Audio Start Load Volume Pan");
    add(/desktop|scrivania|trasparent|vedere attraverso|foro|buc/,"Window TransparentRects Overlay");
    add(/fullscreen|schermo intero|massimizz/,"FULLSCREEN GAME_FULLSCREEN BORDERLESS");
    add(/ruot|rotaz/,"Rotation RectRotation SpriteRotation TextRotation");
    add(/davanti|dietro|profond|livell|ordine z/,"Z RectZ SpriteZ TextZ");
    add(/luce|illumin|vignett|material/,"PointLight Lighting Vignette Material");
    add(/orbita|orbitar|segu|scia|serpente|catena/,"World Orbit Follow Chain");
    return [...new Set(extra)].join(" ").toLowerCase();
  }
  function score(item,q,expanded){
    const query=q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim(),name=item.name.toLowerCase();
    const hay=(item.name+" "+item.category+" "+item.description+" "+item.search).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");let s=0;
    if(query&&name.includes(query))s+=30+(name===query?45:0);
    query.split(/[^a-z0-9_*]+/).filter(t=>t.length>2).forEach(t=>{if(name.includes(t))s+=9;else if(item.category.toLowerCase().includes(t))s+=4;else if(hay.includes(t))s+=2;});
    expanded.split(/\s+/).filter(t=>t.length>2).forEach(t=>{if(name.includes(t))s+=7;else if(hay.includes(t))s+=1;});
    if(/tanti|molti|grupp|batch|sacco|massa/i.test(q)&&item.modes.includes("BATCH"))s+=8;
    if(/normale|normal/i.test(q)&&item.modes.includes("NORMAL"))s+=3;
    if(/max|dirett|buffer/i.test(q)&&item.modes.includes("MAX"))s+=3;return s;
  }
  function badge(mode){return `<span class="badge ${mode.toLowerCase()}">${mode}</span>`;}
  function renderApi(){
    const q=search.value.trim(),expanded=semanticTerms(q);
    const filtered=api.filter(x=>(selectedCategory==="Tutte"||x.category===selectedCategory)&&(selectedMode==="Tutti"||x.modes.includes(selectedMode)));
    const results=q?filtered.map(x=>({item:x,score:score(x,q,expanded)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.item.name.localeCompare(b.item.name)).map(x=>x.item):filtered;
    const catlist=q?categories.filter(c=>results.some(x=>x.category===c)):(selectedCategory==="Tutte"?categories:[selectedCategory]);
    const body=catlist.map(c=>{const items=results.filter(x=>x.category===c);if(!items.length)return "";
      return `<section class="api-category" id="cat-${slug(c)}"><h2>${esc(c)} <span>${items.length} voci</span></h2><div class="api-grid">${items.map(x=>`<article class="api-card"><div class="api-card-head"><code class="api-name">${esc(x.name)}</code><div class="badges">${x.modes.map(badge).join("")}</div></div><p class="api-description">${esc(x.description)}</p><div class="api-signature">${esc(x.signature)}</div></article>`).join("")}</div></section>`;
    }).join("");
    apiView.innerHTML=`<div class="api-hero"><div class="eyebrow">Riferimento completo</div><h1>API, senza perdersi.</h1><p>Cerca per nome o descrivi il tuo obiettivo. Filtra per categoria e modalità. Ogni voce indica se è NORMAL, MAX e/o Batch.</p></div><div class="api-toolbar"><span class="filter-label">Categoria</span><select id="categoryFilter" class="filter-chip" aria-label="Filtra per categoria"><option value="Tutte">Tutte le categorie</option>${categories.map(c=>`<option value="${esc(c)}" ${selectedCategory===c?"selected":""}>${esc(c)}</option>`).join("")}</select><span class="filter-label">Modalità</span>${["Tutti","NORMAL","MAX","BATCH"].map(m=>`<button class="filter-chip ${selectedMode===m?"active":""}" data-mode="${m}">${m}</button>`).join("")}<span class="api-count">${q?results.length+" risultati":""}</span></div>${q&&!results.length?`<div class="api-empty"><b>Nessun comando trovato</b>Prova a descrivere il risultato: “spostare un oggetto”, “gruppo di rettangoli” o “catturare un tasto”.</div>`:body}`;
    apiView.querySelector("#categoryFilter").addEventListener("change",e=>{selectedCategory=e.target.value;renderApi();});
    apiView.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{selectedMode=b.dataset.mode;renderApi();}));
    setCrumb(q?"Risultati API":"Riferimento API");
  }
  function slug(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,"-");}
  function runSearch(){
    const q=search.value.trim();
    if(!q){if(!apiView.classList.contains("hidden"))renderApi();return;}
    const intent=q.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
    selectedCategory="Tutte";
    if(/finestr|window|fullscreen|borderless|overlay|desktop|trasparent/.test(intent))selectedCategory="Finestre";
    else if(/rettangol|\brect\b/.test(intent))selectedCategory="Rettangoli";
    else if(/sprite|texture|immagin|png|jpeg/.test(intent))selectedCategory="Sprite e texture";
    else if(/testo|testi|font|parol/.test(intent))selectedCategory="Testo";
    else if(/tastier|mouse|input|event|tasto|pulsant/.test(intent))selectedCategory="Input ed eventi";
    else if(/dx12|renderer|rendering|gpu|luce|illumin/.test(intent))selectedCategory="Renderer DX12";
    else if(/audio|suon|musica|mp3|wav|volume/.test(intent))selectedCategory="Audio";
    else if(/gif|media/.test(intent))selectedCategory="GIF e media";
    else if(/orbit|orbita|catena|scia|mondo|world/.test(intent))selectedCategory="Orbite e catene";
    if(/tanti|molti|grupp|batch|sacco|massa|in blocco|centinaia|migliaia/.test(intent))selectedMode="BATCH";
    else if(/max|dirett[oa]|buffer nativ|abi/.test(intent))selectedMode="MAX";
    else selectedMode="Tutti";
    renderApi();show(apiView);setCrumb("Ricerca API");
  }
  function attachCopyButtons(root){
    root.querySelectorAll(".copy-button").forEach(btn=>btn.addEventListener("click",async()=>{
      const code=btn.closest(".codeblock").querySelector("code").innerText;
      try{await navigator.clipboard.writeText(code);btn.textContent="Copiato";}
      catch{const ta=document.createElement("textarea");ta.value=code;document.body.appendChild(ta);ta.select();document.execCommand("copy");ta.remove();btn.textContent="Copiato";}
      setTimeout(()=>btn.textContent="Copia",1200);
    }));
  }
  buildNav();renderHome();
  search.addEventListener("input",()=>{document.querySelector(".search-wrap").classList.toggle("has-value",!!search.value);if(search.value.trim())runSearch();else if(!apiView.classList.contains("hidden"))renderApi();});
  clearSearch.addEventListener("click",()=>{search.value="";document.querySelector(".search-wrap").classList.remove("has-value");if(!apiView.classList.contains("hidden"))renderApi();search.focus();});
  document.getElementById("menuButton").addEventListener("click",()=>{document.getElementById("sidebar").classList.add("open");document.getElementById("scrim").classList.add("show");});
  document.getElementById("closeSidebar").addEventListener("click",closeMenu);
  document.getElementById("scrim").addEventListener("click",closeMenu);
  document.addEventListener("keydown",e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();search.focus();}if(e.key==="/"&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)){e.preventDefault();search.focus();}if(e.key==="Escape"&&search.value){search.value="";document.querySelector(".search-wrap").classList.remove("has-value");if(!apiView.classList.contains("hidden"))renderApi();}});
})();
