"""Generate the browser API catalogue from the public Python modules."""
from __future__ import annotations

import ctypes
import inspect
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(__file__).with_name("api-data.js")
EXPORT_OUT = ROOT / "PyBitEngine" / "src" / "_api_exports.py"
sys.path.insert(0, str(ROOT))

MODULES = (
    ("PBE_COMMON", "Dati e batch"),
    ("PBE_WINDOW", "Finestre"),
    ("PBE_EVENT", "Input ed eventi"),
    ("PBE_DX12", "Renderer DX12"),
    ("PBE_RECT", "Rettangoli"),
    ("PBE_TEXT", "Testo"),
    ("PBE_SPRITE", "Sprite e texture"),
    ("PBE_LINE", "Linee e curve"),
    ("PBE_MEDIA", "GIF e media"),
    ("PBE_AUDIO", "Audio"),
    ("PBE_WORLD", "Orbite e catene"),
    ("PBE_PACK", "Dati e batch"),
)

# Keep the historical wildcard re-export order used by PyBitEngine/src/__init__.py.
EXPORT_MODULES = (
    "PBE_WINDOW", "PBE_EVENT", "PBE_RECT", "PBE_TEXT", "PBE_SPRITE",
    "PBE_PACK", "PBE_WORLD", "PBE_MEDIA", "PBE_AUDIO", "PBE_DX12", "PBE_LINE",
)

EXACT = {
    "FWindow": "Crea una finestra Win32. Le dimensioni sono in pixel; scegli i flag PBE per finestra standard, fissa, borderless, fullscreen o overlay.",
    "FWindowClose": "Chiude una finestra PBE e libera il relativo stato nativo.",
    "FNewWinFlags": "Cambia gli stili Win32 e i flag PBE durante l'esecuzione, per esempio per passare tra finestra e fullscreen.",
    "FWindowSetTransparentRects": "Ritaglia rettangoli dell'area client: attraverso quei fori si vede il desktop o la finestra sottostante. Coordinate (sinistra, alto, destra, basso).",
    "WindowClearTransparentRects": "Rimuove tutti i fori e ripristina la forma rettangolare della finestra.",
    "FWindowClearTransparentRects": "Rimuove tutti i fori e ripristina la forma rettangolare della finestra.",
    "FDx12Init": "Collega il renderer DirectX 12 a una finestra. Restituisce il contesto da passare alle funzioni FDx12*.",
    "FDx12Loop": "Avvia il ciclo nativo di rendering e aggiornamento; il ciclo non gira in Python.",
    "FDx12Draw": "Elabora i messaggi Win32 pendenti fuori da Dx12Loop, poi disegna e presenta un frame usando il contesto DX12.",
    "FDx12PollEvents": "Elabora i messaggi Win32 pendenti della finestra DX12 senza disegnare un frame.",
    "FDx12Free": "Ferma il renderer e libera le risorse GPU e native del contesto.",
    "FDx12Alive": "Indica se il contesto DX12 è ancora attivo.",
    "FDx12Color": "Imposta il colore di pulizia dello schermo, espresso come RGBA tra 0 e 1.",
    "FRect": "Crea un rettangolo colorato con posizione, dimensioni e colore RGBA.",
    "FRectRounded": "Crea un rettangolo con angoli arrotondati e antialiasing.",
    "FText": "Crea una scritta con testo, font, dimensione e colore. Il font viene rasterizzato dal backend nativo.",
    "FSpriteLoad": "Carica una texture PNG o JPEG e restituisce il suo ID; l'asset può essere riutilizzato da più Sprite.",
    "FSprite": "Crea uno Sprite da un percorso immagine o da una texture già caricata.",
    "FSpriteTex": "Crea uno Sprite usando l'ID di una texture caricata in precedenza.",
    "FRectHitTest": "Restituisce True se il punto in pixel interi tocca il Rect; ID o coordinate non validi restituiscono False.",
    "FTextHitTest": "Restituisce True se il punto in pixel interi tocca i glifi visibili; ID o coordinate non validi restituiscono False.",
    "FSpriteHitTest": "Restituisce True se il punto in pixel interi tocca lo Sprite; ID o coordinate non validi restituiscono False.",
    "FLineHitTest": "Restituisce True se il punto float tocca lo stroke della Line; ID non valido restituisce False.",
    "FLine": "Crea una linea o curva nativa DX12 (2 punti segmento, 3 Bezier quadratica, 4 cubica, polilinea o sequenza comandi M/L/Q/C/Z) nel namespace PBE_WORLD_LINE.",
    "FLinePath": "Crea una linea da una sequenza eterogenea di comandi path ('M', 'L', 'Q', 'C', 'Z') con estremità, giunzioni e tolleranza configurabili.",
    "FLinePolyline": "Crea una polilinea aperta o chiusa nativa DX12 da una sequenza di punti.",
    "FLineSetPath": "Sostituisce in-place il percorso di una Line esistente mantenendone ID, luci, ombre, riflessi e collider.",
    "FLineSetPoints": "Sostituisce in-place i punti di una Line esistente mantenendone l'ID.",
    "FLineSetTolerance": "Imposta la tolleranza adattiva di appiattimento delle curve Bezier in pixel schermo (predefinita 0.25 px).",
    "FLineExists": "Indica se la linea esiste nello spazio nativo Line (PBE_WORLD_LINE).",
    "FLineRemove": "Rimuove la linea dallo spazio nativo Line e libera geometria, vertici GPU e callback.",
    "FLineMove": "Sposta la linea aggiornando geometria DX12, bounds e collisioni.",
    "FLineSize": "Ridimensiona i bounds della linea con scala indipendente X/Y senza deformare le proporzioni di spessore oltre gli assi trasformati.",
    "FLineScale": "Applica fattori di scala orizzontale e verticale (anche non uniformi) aggiornando spessore trasformato, rendering e collisioni.",
    "FLineWidth": "Cambia lo spessore locale dello stroke mantenendo fisso il centrolinea e l'eventuale rotazione.",
    "FLineRotation": "Ruota la linea in gradi attorno al centro geometrico.",
    "FLineStyle": "Imposta stile di estremità (cap), giunzione (join) e miter_limit della linea.",
    "LineCap": "Imposta lo stile delle estremità (BUTT/FLAT, ROUND, SQUARE).",
    "FLineCap": "Imposta lo stile delle estremità (BUTT/FLAT, ROUND, SQUARE).",
    "LineJoin": "Imposta lo stile delle giunzioni (MITER, ROUND, BEVEL) e l'eventuale miter_limit.",
    "FLineJoin": "Imposta lo stile delle giunzioni (MITER, ROUND, BEVEL) e l'eventuale miter_limit.",
    "FLineColor": "Imposta colore e opacità RGBA della linea (rimuove l'eventuale gradiente).",
    "FLineTransparency": "Imposta l'opacità complessiva della linea modulando colore uniforme o fermate del gradiente.",
    "FLineGradient": "Applica un gradiente multi-stop RGBA lungo la lunghezza normalizzata del percorso.",
    "FLineGradientClear": "Rimuove il gradiente e ripristina il colore uniforme della linea.",
    "FLineDash": "Imposta un pattern di tratteggio (anche con lunghezza dispari) e un offset iniziale.",
    "FLineDashClear": "Rimuove il tratteggio rendendo nuovamente continuo lo stroke.",
    "FLineBounds": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto della linea.",
    "FLineDataBatchRangeSoA": "Aggiorna posizione, dimensione e colore di un intervallo Line da stream SoA contigui, con una sola chiamata nativa e senza array di ID temporaneo.",
    "FLineZ": "Imposta il livello di profondità Z-order condiviso con Rect, Text e Sprite.",
    "FLineHide": "Nasconde la linea senza rimuoverla (spegne anche ombre, riflessi e luci agganciate).",
    "FLineShow": "Mostra una linea precedentemente nascosta.",
    "FLineHitTest": "Verifica il contatto esatto di un punto con lo stroke triangolato effettivo della linea (esclusi gli spazi del tratteggio).",
    "FLineIntersectsLine": "Verifica l'intersezione geometrica esatta fra due stroke di linea.",
    "FLineIntersectsRect": "Verifica l'intersezione geometrica esatta fra lo stroke della linea e un rettangolo.",
    "FLineIntersectsWidget": "Verifica l'intersezione esatta fra lo stroke della linea e Rect (anche ruotati/arrotondati/cavi), Text (alpha glifi e fori), Sprite/GIF (alpha/fori/rotazione/scala/ritaglio/flip) o un'altra Line.",
    "FLineWidgetCollider": "Registra un callback nativo edge-triggered fra una Line e qualsiasi widget (Rect, Text, Sprite/GIF, Line).",
    "FLineWidgetColliderStop": "Rimuove un callback nativo registrato con FLineWidgetCollider.",
    "FLineCollider": "Registra un callback di collisione Line-Line con la semantica edge-triggered dei collider nativi.",
    "FLineColliderStatic": "Registra una collisione Line-Line con bersaglio statico.",
    "FLineColliderStop": "Rimuove il callback collider associato a una coppia di Line.",
    "FLineMaterial": "Imposta il materiale di rendering della linea (PBE_MATERIAL_LIT o PBE_MATERIAL_UNLIT).",
    "FDx12LineLightAttach": "Aggancia una luce puntiforme alla linea tramite PBE_WORLD_LINE; segue spostamento, resize, percorso e rimozione.",
    "FDx12LineShadowAttach": "Aggancia un occlusore d'ombra ai contorni reali mondo della linea (inclusi fori dei percorsi chiusi).",
    "FDx12LineShadowDetach": "Rimuove il blocker d'ombra associato alla linea.",
    "FDx12LineReflectionAttach": "Aggancia una superficie riflettente orizzontale ai bounds live della linea.",
    "FDx12LineReflectionPanelAttach": "Aggancia un pannello riflettente locale a posizione, dimensioni e rotazione della linea.",
    "Dx12ShadowBlockerLineAttach": "Collega un occlusore d'ombra ai contorni reali mondo di una Line nativa.",
    "FDx12ShadowBlockerLineAttach": "Collega un occlusore d'ombra ai contorni reali mondo di una Line nativa (PBE_WORLD_LINE).",
    "FMediaGifLoad": "Decodifica una GIF e restituisce l'ID dell'asset animato.",
    "FMediaGifSprite": "Crea un Sprite animato collegato all'asset GIF caricato.",
    "FMediaGifStopMovement": "Ferma il movimento nativo dello Sprite GIF senza arrestare la riproduzione dei frame.",
    "FMediaGifStopMovementBatch": "Ferma il movimento nativo di più Sprite GIF senza arrestare la riproduzione dei frame.",
    "FAudioInit": "Avvia il backend audio Windows (Media Foundation e XAudio2). Va chiamata prima di caricare o riprodurre tracce.",
    "FAudioLoadMp3": "Decodifica un MP3 e restituisce l'ID della traccia pronta per la riproduzione.",
    "FAudioLoadWav": "Decodifica un WAV e restituisce l'ID della traccia pronta per la riproduzione.",
    "FAudioStart": "Avvia la traccia indicata. Puoi scegliere se ripeterla in loop.",
    "FAudioSetVolume": "Imposta il volume della voce attiva tra 0 (muto) e 1 (volume pieno).",
    "FAudioSetPan": "Sposta la voce attiva a sinistra o a destra: -1 sinistra, 0 centro, 1 destra. Richiede uscita stereo.",
    "FWorldOrbit": "Fa orbitare un oggetto attorno a un altro, anche se appartengono a tipi diversi (Rect, Text o Sprite).",
    "FWorldChainCreate": "Crea una catena di oggetti esistenti, ad esempio un serpente o una scia che segue la testa.",
    "FPackGrid": "Genera in C le posizioni di una griglia e restituisce un buffer riutilizzabile per le API batch.",
    "FPackGridXY": "Genera in C due buffer separati X e Y: utili per creare rapidamente molti elementi.",
    "FPackIdRange": "Genera una sequenza di ID contigui senza un ciclo Python.",
    "PackColors": "Converte colori RGB o RGBA in un array ctypes RGBA float32 da passare ai wrapper NORMAL.",
    "PackIds": "Converte ID Python in un array ctypes int32 contiguo per le chiamate NORMAL.",
    "PackFloats": "Converte numeri o gruppi numerici in un array ctypes float32 contiguo.",
    "PackInts": "Converte numeri o gruppi numerici in un array ctypes int32 contiguo.",
    "NewIds": "Alloca una volta un buffer int32 per gli ID; riempilo con PackIdRange e riusalo in MAX.",
    "NewFloats": "Alloca una volta un buffer float32 riutilizzabile per i dati MAX.",
    "NewXY": "Alloca un buffer di coppie X/Y float32 per i generatori nativi MAX.",
    "NewColors": "Alloca un buffer float32 RGBA per palette e batch MAX.",
    "NewI64": "Alloca un buffer int64 riutilizzabile per i generatori MAX.",
    "NewU32": "Alloca un buffer uint32 riutilizzabile, utile anche per colori RGBA8 impacchettati.",
    "NewBytes": "Alloca un buffer uint8 per risultati e maschere native.",
    "EventKeyAdd": "Registra un callback nativo per una combinazione di evento tastiera e tasto.",
    "EventMouseAdd": "Registra un callback nativo per un evento di pulsante del mouse.",
    "EventMouseEnterAdd": "Registra un callback per l'ingresso del puntatore nell'area client.",
    "EventMouseLeaveAdd": "Registra un callback per l'uscita del puntatore dall'area client.",
    "EventMouseWheelAdd": "Registra un callback per lo scorrimento verticale della rotella.",
    "EventMouseHWheelAdd": "Registra un callback per lo scorrimento orizzontale della rotella.",
    "EventLastError": "Restituisce l'ultimo errore del sottosistema eventi.",
    "FEventLastError": "Restituisce l'ultimo errore del sottosistema eventi.",
    "Dx12AcquireRectUpload": "Acquisisce i puntatori ai buffer upload Rect del renderer per il percorso MAX.",
    "Dx12LastError": "Restituisce l'ultimo errore registrato dall'inizializzazione DX12.",
    "Dx12SetPlanarReflection": "Configura il riflesso speculare della scena rispetto a un piano orizzontale esteso alla finestra.",
    "FDx12SetPlanarReflection": "Configura il riflesso speculare della scena rispetto a un piano orizzontale esteso alla finestra.",
    "Dx12PlanarReflectionRect": "Registra una superficie riflettente rettangolare locale con piano, opacità, dissolvenza, blur e tinta.",
    "FDx12PlanarReflectionRect": "Registra una superficie riflettente rettangolare locale con piano, opacità, dissolvenza, blur e tinta.",
    "Dx12PlanarReflectionAttach": "Aggancia una superficie riflettente ai bounds di un Rect, Text, Sprite o GIF.",
    "FDx12PlanarReflectionAttach": "Aggancia una superficie riflettente ai bounds di un Rect, Text, Sprite o GIF.",
    "Dx12PlanarReflectionPanel": "Registra un pannello riflettente locale orientato da due punti, con profondità e lato controllabili.",
    "FDx12PlanarReflectionPanel": "Registra un pannello riflettente locale orientato da due punti, con profondità e lato controllabili.",
    "Dx12PlanarReflectionRemove": "Rimuove una superficie riflettente locale registrata.",
    "FDx12PlanarReflectionRemove": "Rimuove una superficie riflettente locale registrata.",
    "Dx12SetShadows": "Attiva le ombre morbide delle Point Light e ne imposta la morbidezza in pixel.",
    "FDx12SetShadows": "Attiva le ombre morbide delle Point Light e ne imposta la morbidezza in pixel.",
    "Dx12ShadowBlocker": "Aggiunge o aggiorna un occlusore rettangolare che blocca le Point Light.",
    "FDx12ShadowBlocker": "Aggiunge o aggiorna un occlusore rettangolare che blocca le Point Light.",
    "Dx12ShadowBlockerAttach": "Aggancia l'occlusore ai bounds di un Rect, Text, Sprite o GIF; per gli Sprite estrae la sagoma alpha.",
    "FDx12ShadowBlockerAttach": "Aggancia l'occlusore ai bounds di un Rect, Text, Sprite o GIF; per gli Sprite estrae la sagoma alpha.",
    "Dx12ShadowBlockerAlphaAttach": "Estrae contorni e fori dal canale alpha dello Sprite con soglia configurabile.",
    "FDx12ShadowBlockerAlphaAttach": "Estrae contorni e fori dal canale alpha dello Sprite con soglia configurabile.",
    "Dx12ShadowBlockerPolygon": "Registra un occlusore d'ombra poligonale statico con numero dinamico di vertici in coordinate client.",
    "FDx12ShadowBlockerPolygon": "Registra un occlusore d'ombra poligonale statico con numero dinamico di vertici in coordinate client.",
    "Dx12ShadowBlockerPolygonAttach": "Aggancia una sagoma poligonale d'ombra normalizzata ai bounds live di Rect, Text o Sprite.",
    "FDx12ShadowBlockerPolygonAttach": "Aggancia una sagoma poligonale d'ombra normalizzata ai bounds live di Rect, Text o Sprite.",
    "Dx12PlanarReflectionPanelAttach": "Aggancia un pannello inclinato ai punti locali di un oggetto mobile e segue anche la rotazione Sprite.",
    "FDx12PlanarReflectionPanelAttach": "Aggancia un pannello inclinato ai punti locali di un oggetto mobile e segue anche la rotazione Sprite.",
    "Dx12ShadowBlockerRemove": "Rimuove un occlusore registrato per le ombre.",
    "FDx12ShadowBlockerRemove": "Rimuove un occlusore registrato per le ombre.",
    "Dx12PointLight": "Crea o aggiorna una luce puntiforme identificata da ID nel renderer.",
    "Dx12PointLightCount": "Restituisce il numero di luci attualmente registrate nel renderer.",
    "Dx12RectBytes": "Restituisce il numero di byte GPU usati dal buffer Rect corrente.",
    "Dx12ScalingIsNone": "Indica se il renderer sta mostrando il contenuto alla scala nativa.",
    "FNewWinParent": "Imposta o cambia la finestra padre Win32. Passa None per rendere la finestra indipendente.",
    "NewWinParent": "Imposta o cambia la finestra padre Win32 usando la firma nativa MAX.",
    "FNewWinPos": "Sposta una finestra alle coordinate dello schermo x e y.",
    "NewWinPos": "Sposta una finestra alle coordinate dello schermo usando la firma nativa MAX.",
    "FNewWinTitle": "Cambia il testo mostrato nella barra del titolo della finestra.",
    "NewWinTitle": "Cambia il titolo della finestra usando la firma nativa MAX.",
    "FNewKeyEvent": "Registra una callback per la pressione o il rilascio di un tasto sulla finestra indicata.",
    "NewKeyEvent": "Registra un evento tastiera Win32 con la callback indicata (ABI nativa MAX).",
    "FNewMouseEvent": "Registra una callback per un evento o pulsante del mouse, eventualmente limitato a un target.",
    "NewMouseEvent": "Registra un evento mouse Win32 con target, pulsante e callback (ABI nativa MAX).",
    "FNewMouseEnterEvent": "Registra una callback eseguita quando il puntatore entra nell'area della finestra.",
    "FNewMouseLeaveEvent": "Registra una callback eseguita quando il puntatore esce dall'area della finestra.",
    "FNewMouseWheelEvent": "Registra una callback per la rotellina verticale del mouse.",
    "FNewMouseHWheelEvent": "Registra una callback per la rotellina orizzontale del mouse.",
    "FNewWindowEvent": "Registra una callback per il tipo di messaggio o evento Win32 specificato.",
    "NewWindowEvent": "Registra un evento Win32 della finestra con la callback indicata (ABI nativa MAX).",
    "FNewRectWindowEvent": "Registra una callback quando un rettangolo tocca o oltrepassa i bordi della finestra.",
    "NewRectWindowEvent": "Registra il contatto fra un Rect e la finestra con callback (ABI nativa MAX).",
    "FNewWinSize": "Imposta larghezza e altezza della finestra in pixel.",
    "NewWinSize": "Imposta larghezza e altezza della finestra usando la firma nativa MAX.",
    "FNewMouseMoveEvent": "Registra una callback per il movimento del puntatore del mouse.",
    "FNewWidgetMouseEvent": "Registra una callback per i pulsanti del mouse su un widget (Rect, Text, Sprite/GIF o Line), con hit-test nativo.",
    "NewWidgetMouseEvent": "Registra una callback per i pulsanti del mouse su un widget tramite ABI nativa MAX.",
    "FNewWidgetMouseMoveEvent": "Registra una callback per il movimento del puntatore sopra un widget specifico.",
    "NewWidgetMouseMoveEvent": "Registra una callback per il movimento del puntatore sopra un widget (ABI nativa MAX).",
    "FNewWidgetMouseEnterEvent": "Registra una callback quando il puntatore entra nella sagoma di un widget.",
    "FNewWidgetMouseLeaveEvent": "Registra una callback quando il puntatore esce dalla sagoma di un widget.",
    "EventMouseMoveAdd": "Registra una callback per il movimento del mouse e riceve le coordinate aggiornate.",
    "EventSetReleaseHook": "Imposta la funzione nativa da chiamare quando viene rilasciato il sottosistema eventi.",
    "FRemoveEvent": "Rimuove un evento registrato e rilascia il riferimento alla callback Python.",
    "FRemoveWindowEvents": "Rimuove tutti gli eventi associati alla finestra e rilascia le callback Python.",
    "RemoveEvent": "Rimuove un evento registrato usando la firma nativa MAX.",
    "RemoveWindowEvents": "Rimuove tutti gli eventi associati alla finestra (ABI nativa MAX).",
    "Dx12DrawProceduralGrid": "Disegna una griglia procedurale nel renderer DX12 senza creare un Rect per ogni cella.",
    "FDx12DrawProceduralGrid": "Disegna una griglia procedurale nel renderer DX12 senza creare un Rect per ogni cella.",
    "Dx12PointLightAttach": "Collega una luce puntiforme a un oggetto della scena, così ne segue la posizione.",
    "FDx12PointLightAttach": "Collega una luce puntiforme a un oggetto della scena, così ne segue la posizione.",
    "Dx12PointLightDetach": "Scollega la luce puntiforme dall'oggetto seguito.",
    "FDx12PointLightDetach": "Scollega la luce puntiforme dall'oggetto seguito.",
    "Dx12PointLightExists": "Controlla se il renderer contiene una luce puntiforme con l'ID indicato.",
    "FDx12PointLightExists": "Controlla se il renderer contiene una luce puntiforme con l'ID indicato.",
    "Dx12PointLightMove": "Sposta una luce puntiforme alle coordinate indicate.",
    "FDx12PointLightMove": "Sposta una luce puntiforme alle coordinate indicate.",
    "Dx12PointLightColor": "Imposta colore RGB e intensità (4° valore, non alpha) della luce puntiforme.",
    "FDx12PointLightColor": "Imposta colore RGB e intensità (4° valore, non alpha) della luce puntiforme.",
    "Dx12PointLightIntensity": "Imposta la luminosità della luce puntiforme.",
    "FDx12PointLightIntensity": "Imposta la luminosità della luce puntiforme.",
    "Dx12PointLightRadius": "Imposta raggio e morbidezza della luce puntiforme.",
    "FDx12PointLightRadius": "Imposta raggio e morbidezza della luce puntiforme.",
    "Dx12PointLightRemove": "Rimuove una luce puntiforme dal renderer.",
    "FDx12PointLightRemove": "Rimuove una luce puntiforme dal renderer.",
    "Dx12PointLightBatch": "Crea o aggiorna più luci puntiformi DX12 da ID e record compatti.",
    "Dx12PointLightBatchRange": "Crea o aggiorna più luci puntiformi DX12 con ID consecutivi e record compatti.",
    "Dx12PointLightDataBatch": "Aggiorna in blocco i campi delle luci puntiformi DX12 selezionati dalla maschera.",
    "Dx12PointLightDataBatchRange": "Aggiorna i campi di luci puntiformi DX12 con ID consecutivi, selezionati dalla maschera.",
    "FDx12PointLightBatch": "Crea o aggiorna più luci puntiformi DX12 da ID e record compatti.",
    "FDx12PointLightBatchRange": "Crea o aggiorna più luci puntiformi DX12 con ID consecutivi e record compatti.",
    "FDx12PointLightDataBatch": "Aggiorna in blocco i campi delle luci puntiformi DX12 selezionati dalla maschera.",
    "FDx12PointLightDataBatchRange": "Aggiorna i campi di luci puntiformi DX12 con ID consecutivi, selezionati dalla maschera.",
    "Dx12SetOpaqueMode": "Attiva o disattiva il percorso opaco del renderer DX12.",
    "FDx12SetOpaqueMode": "Attiva o disattiva il percorso opaco del renderer DX12.",
    "Dx12SetProfiling": "Attiva o disattiva la raccolta dei tempi del profiler DX12.",
    "FDx12SetProfiling": "Attiva o disattiva la raccolta dei tempi del profiler DX12.",
    "Dx12SetRectFormat": "Seleziona il formato dati GPU usato per i rettangoli.",
    "FDx12SetRectFormat": "Seleziona il formato dati GPU usato per i rettangoli.",
    "Dx12SetRectUniformSize": "Imposta una dimensione comune per i rettangoli del renderer.",
    "FDx12SetRectUniformSize": "Imposta una dimensione comune per i rettangoli del renderer.",
    "Dx12SetProceduralGrid": "Configura la griglia procedurale del renderer DX12.",
    "FDx12SetProceduralGrid": "Configura la griglia procedurale del renderer DX12.",
    "FDx12SetYSort": "Abilita o disabilita l'ordinamento nativo Y-Sort in C a parità di Z per Rect, Text, Sprite/GIF e Line.",
    "Dx12SetYSort": "Abilita o disabilita l'ordinamento nativo Y-Sort in C a parità di Z (ABI nativa MAX).",
    "FDx12CameraParallax": "Configura la parallasse per una banda Z nel renderer DX12 senza loop Python per frame.",
    "Dx12CameraParallax": "Configura la parallasse per una banda Z nel renderer DX12 (ABI nativa MAX).",
    "FDx12CameraParallaxClear": "Rimuove tutte le bande di parallasse registrate nella camera DX12.",
    "Dx12CameraParallaxClear": "Rimuove tutte le bande di parallasse nella camera DX12 (ABI nativa MAX).",
    "Dx12PackRectFrameXYC": "Prepara un frame di rettangoli nel layout XY e colore compatto richiesto dal renderer DX12.",
    "FDx12Screenshot": "Cattura il backbuffer GPU e restituisce in memoria il buffer RGBA8 (w, h, buf), oppure None in caso di errore.",
    "Dx12Screenshot": "Legge il backbuffer GPU direttamente in un buffer RGBA8 in memoria fornito dal chiamante (ABI nativa MAX).",
    "FWorldChainAppend": "Aggiunge un oggetto esistente alla fine di una catena di inseguimento.",
    "WorldChainAppend": "Aggiunge un oggetto esistente alla fine di una catena (ABI nativa MAX).",
    "FWorldChainRemove": "Rimuove una catena di inseguimento e libera i suoi collegamenti.",
    "WorldChainRemove": "Rimuove una catena di inseguimento (ABI nativa MAX).",
    "FWorldOrbitStop": "Ferma l'orbita attiva identificata dall'ID indicato.",
    "WorldOrbitStop": "Ferma un'orbita attiva (ABI nativa MAX).",
    "FWorldIntersects": "Verifica l'intersezione geometrica esatta fra due oggetti di tipo qualsiasi (Rect, Text, Sprite/GIF o Line).",
    "WorldIntersects": "Verifica l'intersezione geometrica esatta fra due oggetti (ABI nativa MAX).",
    "FAudioPlayOneShot": "Carica o riusa e riproduce una traccia audio one-shot sovrapposta senza fermare le voci precedenti.",
    "AudioPlayOneShot": "Avvia una riproduzione audio one-shot sovrapposta tramite ABI nativa MAX.",
    "FAudioIsPlaying": "Indica se la traccia audio specificata è attualmente in riproduzione (1 sì, 0 no).",
    "AudioIsPlaying": "Controlla in nativo se la traccia audio specificata è in riproduzione.",
    "FMediaGifMaterial": "Imposta il materiale LIT/UNLIT dello Sprite GIF animato.",
    "FMediaGifMaterialBatch": "Imposta in blocco il materiale LIT/UNLIT per un gruppo di Sprite GIF.",
    "FMediaGifMaterialRange": "Imposta il materiale LIT/UNLIT per un intervallo consecutivo di Sprite GIF.",
    "FPackRandomColors": "Riempie un buffer con colori casuali RGBA.",
    "PackRandomRGBA": "Riempie un buffer con colori casuali RGBA usando la firma nativa MAX.",
    "PackRandomF": "Riempie un buffer con float casuali nell'intervallo specificato.",
    "NewRectData": "Alloca un buffer di record Rect da riempire e riutilizzare nelle chiamate batch MAX.",
    "NewSpriteData": "Alloca un buffer di record Sprite da riempire e riutilizzare nelle chiamate batch MAX.",
    "NewTextData": "Alloca un buffer di record Text da riempire e riutilizzare nelle chiamate batch MAX.",
    "RectPaletteIsActive": "Indica se è attiva la corsia GPU specializzata con palette Rect.",
    "FRectPaletteIsActive": "Indica se è attiva la corsia GPU specializzata con palette Rect.",
    "FRectBounds": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto del Rect (anche ruotato).",
    "FRectScale": "Applica fattori di scala X/Y al Rect mantenendone centro e rotazione.",
    "FTextBounds": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto del Text.",
    "FTextScale": "Applica fattori di scala X/Y al Text.",
    "FSpriteBounds": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto dello Sprite.",
    "FSpriteScale": "Applica fattori di scala X/Y allo Sprite.",
    "FSpriteImage": "Carica un'immagine da file e sostituisce la texture associata allo Sprite.",
    "SpriteImage": "Carica e sostituisce la texture dello Sprite dal percorso file indicato (ABI nativa MAX).",
    "FSpriteImageBatch": "Carica e sostituisce in blocco le texture degli Sprite dai percorsi file indicati.",
    "SpriteImageBatch": "Carica e sostituisce in blocco le texture degli Sprite da percorsi file (ABI nativa MAX).",
    "FSpriteCrop": "Limita la porzione visibile dello Sprite usando coordinate (x, y, w, h) in pixel della texture.",
    "SpriteCrop": "Limita la porzione visibile dello Sprite usando coordinate (x, y, w, h) in pixel della texture (ABI nativa MAX).",
    "FSpriteFlags": "Imposta i flag di rendering dello Sprite, come flip orizzontale o verticale.",
    "FSpriteUv": "Imposta il rettangolo UV della texture usato dallo Sprite.",
    "FSpriteUV": "Alias compatibile per impostare il rettangolo UV della texture dello Sprite.",
    "FLineBatchRange": "Crea o aggiorna più Line con ID consecutivi e record di configurazione in una chiamata nativa.",
    "FPackIdShuffle": "Mescola in modo nativo gli ID di un buffer usando il seed specificato.",
    "FPackLine": "Genera in C posizioni equidistanti lungo una linea tra due punti.",
    "FPackRectData": "Prepara record di posizione, dimensione e colore Rect per un batch nativo.",
    "FPackSpriteData": "Prepara record di posizione, dimensione e colore Sprite per un batch nativo.",
    "FPackTextData": "Prepara record di posizione, dimensione e colore Text per un batch nativo.",
    "FPackLineData": "Prepara record di posizione, dimensione e colore Line per un batch nativo.",
    "FPackTileDirect": "Copia ciclicamente un pattern in un buffer di destinazione write-only senza leggerlo.",
    "PackTileDirect": "Copia ciclicamente un pattern in memoria upload write-combined senza leggerla.",
    "FPackOffsetXY": "Applica uno spostamento scalare X/Y a due array SoA float32 separati in una chiamata nativa.",
    "PackOffsetXY": "Applica uno spostamento a coordinate X/Y separate in una singola operazione nativa.",
}

SYNONYMS = {
    "Finestre": "creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop",
    "Input ed eventi": "tastiera mouse click tasti widget input callback wheel rotella evento",
    "Renderer DX12": "render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici",
    "Rettangoli": "rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione",
    "Testo": "scritta font glifi contatore bounds scala testo messaggio",
    "Sprite e texture": "immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala",
    "Linee e curve": "linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso",
    "GIF e media": "gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata",
    "Audio": "suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre",
    "Orbite e catene": "orbita seguire scia serpente catena segmenti intersezione collisione",
    "Dati e batch": "molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow",
}

INTENTS = {
    "tanti rettangoli": "RectBatch RectBatchRange RectBatchRangeXYFast FRectBatch FRectBatchRange PackGrid PackGridXY FRectPaletteIsActive",
    "raggruppare molti elementi": "Batch BatchRange Range Pack NewIds NewFloats NewXY FPackLineData FPackTileDirect FPackOffsetXY",
    "mostrare il desktop attraverso la finestra": "WindowSetTransparentRects FWindowSetTransparentRects WindowClearTransparentRects FWindowClearTransparentRects",
    "finestra a schermo intero": "PBE_FULLSCREEN PBE_GAME_FULLSCREEN FNewWinFlags",
    "far seguire un oggetto": "Follow GoTo WorldOrbit WorldChain FLineGoTo FLineFollow FLineMovingBatch FLinePathStop",
    "eventi mouse e tastiera": "NewKeyEvent EventKeyAdd FNewKeyEvent FNewMouseEvent FNewWidgetMouseEvent FNewWidgetMouseMoveEvent FEventLastError",
    "musica e suoni": "AudioStart AudioLoadMp3 AudioLoadWav AudioSetVolume FAudioPlayOneShot FAudioIsPlaying",
    "cambiare l'ordine davanti dietro": "Z RectZ TextZ SpriteZ LineZ MediaGifZ",
    "ruotare e scalare un oggetto": "Rotation Scale Bounds RectRotation TextRotation SpriteRotation LineRotation FRectScale FTextScale FSpriteScale FLineScale FRectBounds FTextBounds FSpriteBounds FLineBounds",
    "creare effetti luce e materiali": "PointLight Lighting Vignette Material FMediaGifMaterial FMediaGifMaterialBatch",
    "ombre e riflessi 2d": "SetShadows ShadowBlocker ShadowBlockerAttach ShadowBlockerAlphaAttach ShadowBlockerPolygon ShadowBlockerPolygonAttach PlanarReflectionRect PlanarReflectionAttach PlanarReflectionPanel PlanarReflectionPanelAttach PlanarReflectionRemove SetPlanarReflection PointLight",
    "linee e curve 2d": "Line Bezier Curve LineWidth LineCap LineJoin LineRotation FLineBatchRange FLineGoTo FLineFollow FLineRandomMove FLineSizing FLineColoring FLineTransparencyTo FLineMovingBatch FLineMovingStop FLinePathStop LineHitTest LineIntersectsLine LineCollider LineShadowAttach LineReflectionPanelAttach",
    "collisioni e intersezioni": "Collider Intersects FWorldIntersects FLineIntersectsWidget FRectHitTest FTextHitTest FSpriteHitTest FLineHitTest",
}


def signature(fn):
    try:
        return str(inspect.signature(fn))
    except (TypeError, ValueError):
        return "(firma ctypes diretta; vedere ABI MAX)"


def type_name(ctype):
    if ctype is None:
        return "void"
    if ctype is ctypes.c_void_p:
        return "puntatore"
    if ctype is ctypes.c_wchar_p:
        return "stringa wide"
    if ctype is ctypes.c_char_p:
        return "stringa bytes"
    if ctype in (ctypes.c_float, ctypes.c_double):
        return "float"
    if ctype in (ctypes.c_int, ctypes.c_int32, ctypes.c_int64,
                 ctypes.c_long, ctypes.c_ssize_t):
        return "intero con segno"
    if ctype in (ctypes.c_uint, ctypes.c_uint32, ctypes.c_uint64,
                 ctypes.c_size_t, ctypes.c_ubyte, ctypes.c_uint8):
        return "intero senza segno"
    if getattr(ctype, "_type_", None):
        return f"puntatore a {type_name(ctype._type_)}"
    return getattr(ctype, "__name__", str(ctype))


def c_signature(fn):
    args = getattr(fn, "argtypes", None)
    if args is None:
        return "firma ctypes non dichiarata in questo modulo"
    return "(" + ", ".join(f"arg{i + 1}: {type_name(t)}" for i, t in enumerate(args)) + ")"


def operation_description(name, category):
    if name in EXACT:
        return EXACT[name]
    n = name[1:] if name.startswith("F") else name
    family = next((x for x in ("Rect", "Text", "Sprite", "Line", "MediaGif", "Audio", "Dx12", "World", "Pack", "Window", "Event") if n.startswith(x)), "")
    action = n[len(family):] if family else n
    batch_subject = family or category.lower()
    for suffix in ("DataBatchRangeSoA", "DataBatchRangeXYFast", "DataBatchRange",
                   "DataBatch", "PaletteBatchRangeXYFast", "PaletteBatchRange",
                   "PaletteBatch", "BorrowRangeXYC", "BatchRangeXYFast",
                   "BatchRange", "RoundedBatch", "CropBatch", "FlagsBatch",
                   "TexBatchRange", "TexBatch", "UvBatch", "Batch"):
        if action.endswith(suffix):
            modifier = action[:-len(suffix)]
            if suffix == "DataBatchRangeSoA":
                return f"Aggiorna in blocco {batch_subject} esistenti con array separati per posizione, dimensione e colore; la maschera seleziona i campi da applicare."
            if suffix == "DataBatchRangeXYFast":
                return f"Aggiorna in blocco {batch_subject} con ID consecutivi usando array X, Y e colori separati."
            if suffix == "DataBatchRange":
                return f"Aggiorna i campi di {batch_subject} con ID consecutivi usando record compatti e una maschera dei campi."
            if suffix == "DataBatch":
                return f"Aggiorna in blocco {batch_subject} identificati da ID espliciti usando record compatti e una maschera dei campi."
            if suffix.startswith("PaletteBatch"):
                return f"Imposta in blocco il colore di {batch_subject} da una palette indicizzata, per ID espliciti o consecutivi."
            if suffix.startswith("BorrowRange"):
                return f"Crea o aggiorna un intervallo contiguo di {batch_subject} usando buffer nativi presi in prestito; mantienili validi per tutta la chiamata."
            if suffix.startswith("FlagsBatch"):
                return f"Aggiorna in blocco i flag grafici di {batch_subject} selezionati dalla maschera."
            if suffix.startswith("TexBatch"):
                return f"Crea o aggiorna in blocco {batch_subject} associando a ciascun elemento la propria texture."
            if suffix == "UvBatch":
                return f"Imposta in blocco le coordinate UV delle texture per {batch_subject}."
            if suffix == "CropBatch":
                return f"Imposta in blocco le aree di ritaglio della texture (x, y, w, h in pixel) per {batch_subject}."
            if suffix == "RoundedBatch":
                return f"Crea o aggiorna in blocco {batch_subject} con raggio degli angoli e colori specifici."
            if suffix == "Batch" and modifier:
                if family == "Dx12" and modifier.startswith("PointLight"):
                    subject = "luci puntiformi"
                    operation = modifier.removeprefix("PointLight")
                elif family == "MediaGif" and modifier == "Sprite":
                    return "Crea in blocco Sprite animati collegati ad asset GIF, con posizione, dimensione e velocità per elemento."
                else:
                    subject = {"Rect": "Rect", "Text": "Text", "Sprite": "Sprite", "MediaGif": "Sprite GIF"}.get(family, family or category.lower())
                    operation = modifier
                if family == "Dx12" and operation == "Attach":
                    return "Collega in blocco le luci puntiformi ai rispettivi oggetti della scena."
                if family == "Dx12" and operation == "Remove":
                    return "Rimuove in blocco le luci puntiformi indicate dagli ID."
                batch_ops = (
                    ("WindowColliderStop", f"Rimuove in blocco il controllo dei bordi finestra da {subject}"),
                    ("WindowCollider", f"Registra in blocco il contatto fra {subject} e i bordi della finestra"),
                    ("WindowEdgeContact", f"Controlla in blocco quali bordi della finestra toccano gli elementi {subject}"),
                    ("WindowOutOfBounds", f"Controlla in blocco quali elementi {subject} escono dalla finestra"),
                    ("ColliderStatic", f"Registra in blocco collisioni statiche per {subject}"),
                    ("ColliderStop", f"Ferma in blocco i collider di {subject}"),
                    ("Collider", f"Registra in blocco le collisioni degli elementi {subject}"),
                    ("Border", f"Imposta in blocco bordi, spessore e colori di {subject}"),
                    ("Extrude", f"Imposta in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di {subject}"),
                    ("RemoveSprite", f"Rimuove in blocco gli Sprite GIF indicati"),
                    ("Remove", f"Rimuove in blocco gli elementi {subject} identificati dagli ID"),
                    ("Exists", f"Controlla in blocco quali ID {subject} esistono"),
                    ("HitTest", f"Verifica in blocco quali elementi {subject} contengono i punti indicati"),
                    ("Bounds", f"Legge in blocco i limiti (bounding box) mondo di {subject}"),
                    ("Image", f"Carica e sostituisce in blocco la texture degli elementi {subject} dai percorsi file indicati"),
                    ("ChainAppend", "Aggiunge in blocco oggetti esistenti alle catene indicate"),
                    ("ChainRemove", "Rimuove in blocco gli oggetti dalle catene indicate"),
                    ("OrbitStop", "Ferma in blocco le orbite identificate dagli ID"),
                    ("Orbit", "Configura in blocco orbite tra oggetti della scena"),
                    ("CounterAdd", "Incrementa in blocco i contatori indicati"),
                    ("Counter", "Imposta in blocco i valori dei contatori indicati"),
                    ("Content", f"Aggiorna in blocco il contenuto testuale degli elementi {subject}"),
                    ("Set", f"Aggiorna in blocco la proprietà indicata di {subject}"),
                    ("PointLight", "Crea o aggiorna in blocco luci puntiformi nel renderer DX12"),
                    ("RandomMove", f"Avvia in blocco un movimento casuale per {subject}"),
                    ("MovingStop", f"Ferma in blocco il movimento continuo di {subject}"),
                    ("Moving", f"Avvia in blocco il movimento continuo di {subject}"),
                    ("PathStop", f"Ferma in blocco i percorsi attivi di {subject}"),
                    ("GoTo", f"Avvia in blocco il movimento di {subject} verso le destinazioni indicate"),
                    ("Follow", f"Imposta in blocco gli oggetti da seguire per {subject}"),
                    ("TransparencyTo", f"Anima in blocco l'alpha di {subject} verso il valore obiettivo"),
                    ("Transparency", f"Imposta in blocco l'alpha di {subject}"),
                    ("ColoringStop", f"Ferma in blocco le animazioni di colore di {subject}"),
                    ("Coloring", f"Avvia in blocco il cambio ciclico di colore per {subject}"),
                    ("Color", f"Imposta in blocco il colore RGBA di {subject}"),
                    ("SizingStop", f"Ferma in blocco il ridimensionamento di {subject}"),
                    ("Sizing", f"Anima in blocco le dimensioni di {subject}"),
                    ("Size", f"Imposta in blocco larghezza e altezza di {subject}"),
                    ("Scale", f"Imposta in blocco i fattori di scala X/Y di {subject}"),
                    ("Width", f"Imposta in blocco lo spessore dello stroke di {subject}"),
                    ("Style", f"Imposta in blocco cap, join e miter_limit di {subject}"),
                    ("Cap", f"Imposta in blocco lo stile delle estremità di {subject}"),
                    ("Join", f"Imposta in blocco lo stile delle giunzioni di {subject}"),
                    ("Rotation", f"Imposta in blocco la rotazione di {subject}"),
                    ("Material", f"Imposta in blocco il materiale grafico di {subject}"),
                    ("Z", f"Imposta in blocco la profondità di disegno di {subject}"),
                    ("Move", f"Imposta in blocco la posizione X/Y di {subject}"),
                    ("Hide", f"Nasconde in blocco gli elementi {subject}"),
                    ("Show", f"Mostra in blocco gli elementi {subject}"),
                    ("Pause", f"Mette in pausa in blocco le animazioni GIF indicate"),
                    ("Resume", f"Riprende in blocco le animazioni GIF indicate"),
                    ("Stop", f"Ferma in blocco animazioni o movimenti di {subject}"),
                )
                for token, description in batch_ops:
                    if operation.startswith(token):
                        return description + "; elabora gli ID forniti con una singola chiamata nativa."
            if suffix == "Batch" and not modifier:
                return f"Crea o aggiorna più elementi {batch_subject} con una sola chiamata. Gli array contengono ID, posizioni, dimensioni e proprietà visive nell'ordine della firma."
            return f"Crea o aggiorna un intervallo di {batch_subject} con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate."
    batch = "Batch" in action or "Range" in action
    base = action.replace("BatchRangeXYFast", "BatchRangeXYFast").replace("BatchRangeSoA", "BatchRangeSoA")
    rules = (
        (("Remove", "Rimuove"), ("Exists", "Controlla se esiste"), ("HitTest", "Controlla se un punto tocca"),
         ("Load", "Carica"), ("Unload", "Libera"), ("ImageSize", "Legge le dimensioni originali di"),
         ("Image", "Carica e sostituisce la texture di"), ("SetTex", "Sostituisce la texture di"),
         ("CornerRadius", "Imposta il raggio degli angoli di"), ("Border", "Imposta il bordo di"),
         ("ExtrudeRange", "Imposta in blocco l'estrusione 2.5D consecutiva per"),
         ("Extrude", "Imposta l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di"),
         ("Bounds", "Legge il bounding box mondo di"), ("Scale", "Imposta i fattori di scala X/Y di"),
         ("Rotation", "Imposta la rotazione di"), ("Z", "Imposta la profondità di disegno di"),
         ("TransparencyTo", "Anima la trasparenza di"), ("Transparency", "Imposta la trasparenza di"),
         ("ColoringStop", "Ferma il cambio ciclico di colore di"), ("Coloring", "Cambia ciclicamente il colore di"),
         ("Color", "Imposta il colore di"), ("SizingStop", "Ferma il ridimensionamento di"),
         ("Sizing", "Anima il ridimensionamento di"), ("MovingStop", "Ferma il movimento corrente di"),
         ("Moving", "Avvia il movimento continuo di"), ("PathStop", "Ferma il percorso di movimento di"),
         ("RandomMove", "Avvia un movimento casuale per"), ("GoTo", "Sposta verso una destinazione"),
         ("Follow", "Fa seguire un altro oggetto a"), ("Move", "Imposta la posizione di"),
         ("Size", "Imposta le dimensioni di"), ("Hide", "Nasconde"), ("Show", "Mostra"),
         ("Stop", "Ferma le animazioni di"), ("ColliderStatic", "Registra una collisione con bersaglio statico per"),
         ("Collider", "Registra una collisione tra"), ("WindowColliderStop", "Rimuove la collisione di finestra per"),
         ("WindowCollider", "Registra una collisione con i limiti della finestra per"),
         ("WindowEdgeContact", "Controlla quali bordi della finestra tocca"),
         ("WindowOutOfBounds", "Controlla se esce dai limiti della finestra"),
         ("Content", "Cambia o legge il contenuto di"), ("CounterAdd", "Incrementa il contatore"),
         ("Counter", "Imposta il contatore"), ("Pause", "Mette in pausa"), ("Resume", "Riprende"),
         ("SetFrame", "Seleziona il fotogramma corrente di"), ("SetSpeed", "Imposta la velocità di animazione di"),
         ("Stop", "Ferma"), ("Attach", "Collega"), ("Detach", "Scollega"),
         ("Radius", "Imposta raggio e morbidezza della luce"), ("Intensity", "Imposta l'intensità di"),
         ("Vignette", "Configura la vignettatura DX12"), ("Lighting", "Configura l'illuminazione DX12"),
         ("Material", "Imposta il materiale di"), ("SetVolume", "Imposta il volume di"),
         ("SetPan", "Imposta il bilanciamento stereo di"), ("PlayOneShot", "Riproduce in sovrapposizione un suono one-shot con"),
         ("IsPlaying", "Verifica se è in riproduzione"), ("Start", "Avvia la riproduzione di"),
         ("Pause", "Mette in pausa"), ("Resume", "Riprende la riproduzione di"),
         ("Shutdown", "Arresta il backend audio"), ("Init", "Inizializza"), ("Loop", "Avvia il ciclo nativo"),
         ("Draw", "Disegna"), ("Color", "Imposta il colore di pulizia"), ("Screenshot", "Cattura il backbuffer GPU in un buffer RGBA8 in memoria"),
         ("WaitIdle", "Attende che la GPU termini il lavoro"), ("ProfileNs", "Legge i tempi del profiler DX12"),
         ("SetFps", "Imposta il limite di frame al secondo"), ("SetVSync", "Attiva o disattiva VSync"),
         ("SetMaxFrameLatency", "Imposta quanti frame la GPU può accodare"),
         ("Create", "Crea"), ("Append", "Aggiunge elementi a"), ("Chain", "Gestisce una catena di oggetti"),
         ("Orbit", "Configura un'orbita tra oggetti"), ("IdRange", "Genera un intervallo di ID"),
         ("Grid", "Genera posizioni su una griglia"), ("Circle", "Genera posizioni su un cerchio"),
         ("Rainbow", "Genera una palette arcobaleno"), ("Gradient", "Interpola una palette di colori"),
         ("Random", "Genera valori casuali"), ("Linspace", "Genera valori equidistanti"),
         ("Ramp", "Genera una rampa di valori"), ("Affine", "Applica una trasformazione affine ai dati"),
         ("Tile", "Ripete un pattern nel buffer"), ("Pack", "Prepara un buffer nativo per"),
         ("New", "Alloca un buffer riutilizzabile per"), ("Set", "Imposta"))
    )
    for token, verb in rules:
        if token in base:
            subject = family or category.lower()
            if batch:
                return f"{verb} {subject} su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati."
            return f"{verb} {subject}."
    if batch:
        return f"Applica {action} a più elementi o a un intervallo contiguo, in una sola chiamata nativa."
    return f"Esegue {action} nella categoria {category}; la firma mostra i parametri accettati."


def main():
    entries = []
    for module_name, category in MODULES:
        module = __import__(f"PyBitEngine.src.{module_name}", fromlist=["*"])
        for name, value in vars(module).items():
            if name.startswith("_") or name in {"FLAG"}:
                continue
            is_normal = name.startswith("F") and inspect.isfunction(value)
            is_native = isinstance(value, ctypes._CFuncPtr)
            helper = module_name == "PBE_PACK" and name.startswith("New") and inspect.isfunction(value)
            common_pack = module_name == "PBE_COMMON" and name.startswith("Pack") and inspect.isfunction(value)
            if not (is_normal or is_native or helper or common_pack):
                continue
            modes = []
            if is_normal or common_pack:
                modes.append("NORMAL")
            if is_native or helper:
                modes.append("MAX")
            batch = "Batch" in name or "Range" in name
            if batch:
                modes.append("BATCH")
            if is_normal:
                sig = signature(value)
            elif is_native:
                sig = c_signature(value)
            else:
                sig = signature(value)
            desc = (EXACT.get(name) or
                    (EXACT.get(name[1:]) if name.startswith("F") else None) or
                    EXACT.get("F" + name) or operation_description(name, category))
            tokens = f"{name} {category} {SYNONYMS.get(category, '')}"
            entries.append({
                "name": name,
                "category": category,
                "module": module_name,
                "modes": modes,
                "signature": sig,
                "description": desc,
                "search": tokens.lower(),
            })
    # Keep one predictable result per exposed symbol, while retaining F aliases.
    entries.sort(key=lambda e: (MODULES.index((e["module"], e["category"])), e["name"].lower()))
    catalog_source = "window.PBE_API = " + json.dumps(entries, ensure_ascii=False, indent=2) + ";\n"
    exports = {}
    for module_name in EXPORT_MODULES:
        module = __import__(f"PyBitEngine.src.{module_name}", fromlist=["*"])
        for name in vars(module):
            if not name.startswith("_"):
                exports[name] = module_name
        exports[module_name] = module_name
    exports["PBE_COMMON"] = "PBE_COMMON"
    export_source = (
        '"""Generated by docs/site/generate_catalog.py; do not edit by hand."""\n'
        "EXPORTS = {\n"
        + "".join(f"    {name!r}: {module!r},\n" for name, module in sorted(exports.items()))
        + "}\n"
    )
    if "--check" in sys.argv[1:]:
        stale = [path for path, expected in (
            (OUT, catalog_source), (EXPORT_OUT, export_source),
        ) if not path.exists() or path.read_text(encoding="utf-8") != expected]
        if stale:
            raise SystemExit("File API non aggiornati: " + ", ".join(str(path) for path in stale))
        print(f"Catalogo verificato: {len(entries)} simboli in {OUT}")
        print(f"Export lazy verificati: {len(exports)} nomi in {EXPORT_OUT}")
    else:
        OUT.write_text(catalog_source, encoding="utf-8")
        EXPORT_OUT.write_text(export_source, encoding="utf-8")
        print(f"Catalogo generato: {len(entries)} simboli in {OUT}")
        print(f"Export lazy generati: {len(exports)} nomi in {EXPORT_OUT}")


if __name__ == "__main__":
    main()
