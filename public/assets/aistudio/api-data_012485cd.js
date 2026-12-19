window.PBE_API = [
  {
    "name": "PackColors",
    "category": "Dati e batch",
    "module": "PBE_COMMON",
    "modes": [
      "NORMAL"
    ],
    "signature": "(colors)",
    "description": "Converte colori RGB o RGBA in un array ctypes RGBA float32 da passare ai wrapper NORMAL.",
    "search": "packcolors dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackFloats",
    "category": "Dati e batch",
    "module": "PBE_COMMON",
    "modes": [
      "NORMAL"
    ],
    "signature": "(values)",
    "description": "Converte numeri o gruppi numerici in un array ctypes float32 contiguo.",
    "search": "packfloats dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackIds",
    "category": "Dati e batch",
    "module": "PBE_COMMON",
    "modes": [
      "NORMAL"
    ],
    "signature": "(ids)",
    "description": "Converte ID Python in un array ctypes int32 contiguo per le chiamate NORMAL.",
    "search": "packids dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackInts",
    "category": "Dati e batch",
    "module": "PBE_COMMON",
    "modes": [
      "NORMAL"
    ],
    "signature": "(values)",
    "description": "Converte numeri o gruppi numerici in un array ctypes int32 contiguo.",
    "search": "packints dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FNewWinFlags",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "NORMAL"
    ],
    "signature": "(window: ctypes.c_void_p, new_flags: ctypes.c_ulonglong) -> None",
    "description": "Cambia gli stili Win32 e i flag PBE durante l'esecuzione, per esempio per passare tra finestra e fullscreen.",
    "search": "fnewwinflags finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "FNewWinParent",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "NORMAL"
    ],
    "signature": "(window: ctypes.c_void_p, new_parent: ctypes.c_void_p) -> None",
    "description": "Imposta o cambia la finestra padre Win32. Passa None per rendere la finestra indipendente.",
    "search": "fnewwinparent finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "FNewWinPos",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "NORMAL"
    ],
    "signature": "(window: ctypes.c_void_p, new_x: int, new_y: int) -> None",
    "description": "Sposta una finestra alle coordinate dello schermo x e y.",
    "search": "fnewwinpos finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "FNewWinSize",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "NORMAL"
    ],
    "signature": "(window: ctypes.c_void_p, new_w: int, new_h: int) -> None",
    "description": "Imposta larghezza e altezza della finestra in pixel.",
    "search": "fnewwinsize finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "FNewWinTitle",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "NORMAL"
    ],
    "signature": "(window: ctypes.c_void_p, new_title: str) -> None",
    "description": "Cambia il testo mostrato nella barra del titolo della finestra.",
    "search": "fnewwintitle finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "FWindow",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "NORMAL"
    ],
    "signature": "(parent: ctypes.c_void_p = None, title: str = 'PyBitEngine', x: int = 0, y: int = 0, w: int = 800, h: int = 600, flags=1275433870884864) -> ctypes.c_void_p",
    "description": "Crea una finestra Win32. Le dimensioni sono in pixel; scegli i flag PBE per finestra standard, fissa, borderless, fullscreen o overlay.",
    "search": "fwindow finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "FWindowClearTransparentRects",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "NORMAL"
    ],
    "signature": "(window: ctypes.c_void_p) -> int",
    "description": "Rimuove tutti i fori e ripristina la forma rettangolare della finestra.",
    "search": "fwindowcleartransparentrects finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "FWindowClose",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "NORMAL"
    ],
    "signature": "(window: ctypes.c_void_p) -> int",
    "description": "Chiude una finestra PBE e libera il relativo stato nativo.",
    "search": "fwindowclose finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "FWindowSetTransparentRects",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "NORMAL"
    ],
    "signature": "(window: ctypes.c_void_p, rects) -> int",
    "description": "Ritaglia rettangoli dell'area client: attraverso quei fori si vede il desktop o la finestra sottostante. Coordinate (sinistra, alto, destra, basso).",
    "search": "fwindowsettransparentrects finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "NewWinFlags",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno)",
    "description": "Cambia gli stili Win32 e i flag PBE durante l'esecuzione, per esempio per passare tra finestra e fullscreen.",
    "search": "newwinflags finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "NewWinParent",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore)",
    "description": "Imposta o cambia la finestra padre Win32 usando la firma nativa MAX.",
    "search": "newwinparent finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "NewWinPos",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero con segno)",
    "description": "Sposta una finestra alle coordinate dello schermo usando la firma nativa MAX.",
    "search": "newwinpos finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "NewWinSize",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero con segno)",
    "description": "Imposta larghezza e altezza della finestra usando la firma nativa MAX.",
    "search": "newwinsize finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "NewWinTitle",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: stringa wide)",
    "description": "Cambia il titolo della finestra usando la firma nativa MAX.",
    "search": "newwintitle finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "Window",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: stringa wide, arg3: intero con segno, arg4: intero con segno, arg5: intero con segno, arg6: intero con segno, arg7: intero senza segno)",
    "description": "Crea una finestra Win32. Le dimensioni sono in pixel; scegli i flag PBE per finestra standard, fissa, borderless, fullscreen o overlay.",
    "search": "window finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "WindowClearTransparentRects",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Rimuove tutti i fori e ripristina la forma rettangolare della finestra.",
    "search": "windowcleartransparentrects finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "WindowClose",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Chiude una finestra PBE e libera il relativo stato nativo.",
    "search": "windowclose finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "WindowSetTransparentRects",
    "category": "Finestre",
    "module": "PBE_WINDOW",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore a _RECT, arg3: intero senza segno)",
    "description": "Ritaglia rettangoli dell'area client: attraverso quei fori si vede il desktop o la finestra sottostante. Coordinate (sinistra, alto, destra, basso).",
    "search": "windowsettransparentrects finestre creare aprire chiudere finestra ridimensionabile bordo borderless fullscreen schermo intero overlay trasparente desktop"
  },
  {
    "name": "EventKeyAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero con segno, arg4: puntatore)",
    "description": "Registra un callback nativo per una combinazione di evento tastiera e tasto.",
    "search": "eventkeyadd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventLastError",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "()",
    "description": "Restituisce l'ultimo errore del sottosistema eventi.",
    "search": "eventlasterror input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventMouseAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero con segno, arg4: puntatore)",
    "description": "Registra un callback nativo per un evento di pulsante del mouse.",
    "search": "eventmouseadd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventMouseEnterAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore)",
    "description": "Registra un callback per l'ingresso del puntatore nell'area client.",
    "search": "eventmouseenteradd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventMouseHWheelAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore)",
    "description": "Registra un callback per lo scorrimento orizzontale della rotella.",
    "search": "eventmousehwheeladd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventMouseLeaveAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore)",
    "description": "Registra un callback per l'uscita del puntatore dall'area client.",
    "search": "eventmouseleaveadd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventMouseMoveAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore)",
    "description": "Registra una callback per il movimento del mouse e riceve le coordinate aggiornate.",
    "search": "eventmousemoveadd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventMouseWheelAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore)",
    "description": "Registra un callback per lo scorrimento verticale della rotella.",
    "search": "eventmousewheeladd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventSetReleaseHook",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Imposta la funzione nativa da chiamare quando viene rilasciato il sottosistema eventi.",
    "search": "eventsetreleasehook input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventWidgetMouseAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero senza segno, arg2: intero con segno, arg3: intero con segno, arg4: intero con segno, arg5: puntatore)",
    "description": "Esegue WidgetMouseAdd nella categoria Input ed eventi; la firma mostra i parametri accettati.",
    "search": "eventwidgetmouseadd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventWidgetMouseEnterAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero senza segno, arg2: intero con segno, arg3: puntatore)",
    "description": "Esegue WidgetMouseEnterAdd nella categoria Input ed eventi; la firma mostra i parametri accettati.",
    "search": "eventwidgetmouseenteradd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventWidgetMouseHWheelAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero senza segno, arg2: intero con segno, arg3: puntatore)",
    "description": "Esegue WidgetMouseHWheelAdd nella categoria Input ed eventi; la firma mostra i parametri accettati.",
    "search": "eventwidgetmousehwheeladd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventWidgetMouseLeaveAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero senza segno, arg2: intero con segno, arg3: puntatore)",
    "description": "Esegue WidgetMouseLeaveAdd nella categoria Input ed eventi; la firma mostra i parametri accettati.",
    "search": "eventwidgetmouseleaveadd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventWidgetMouseMoveAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero senza segno, arg2: intero con segno, arg3: puntatore)",
    "description": "Imposta la posizione di Event.",
    "search": "eventwidgetmousemoveadd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "EventWidgetMouseWheelAdd",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero senza segno, arg2: intero con segno, arg3: puntatore)",
    "description": "Esegue WidgetMouseWheelAdd nella categoria Input ed eventi; la firma mostra i parametri accettati.",
    "search": "eventwidgetmousewheeladd input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FEventLastError",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "() -> int",
    "description": "Restituisce l'ultimo errore del sottosistema eventi.",
    "search": "feventlasterror input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewKeyEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(event, key, window=None, callback=None)",
    "description": "Registra una callback per la pressione o il rilascio di un tasto sulla finestra indicata.",
    "search": "fnewkeyevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewMouseEnterEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(callback, window=None)",
    "description": "Registra una callback eseguita quando il puntatore entra nell'area della finestra.",
    "search": "fnewmouseenterevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewMouseEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(event, target=None, button=0, callback=None)",
    "description": "Registra una callback per un evento o pulsante del mouse, eventualmente limitato a un target.",
    "search": "fnewmouseevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewMouseHWheelEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(callback, window=None)",
    "description": "Registra una callback per la rotellina orizzontale del mouse.",
    "search": "fnewmousehwheelevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewMouseLeaveEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(callback, window=None)",
    "description": "Registra una callback eseguita quando il puntatore esce dall'area della finestra.",
    "search": "fnewmouseleaveevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewMouseMoveEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(callback, window=None)",
    "description": "Registra una callback per il movimento del puntatore del mouse.",
    "search": "fnewmousemoveevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewMouseWheelEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(callback, window=None)",
    "description": "Registra una callback per la rotellina verticale del mouse.",
    "search": "fnewmousewheelevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewRectWindowEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(mask, rect_id, callback)",
    "description": "Registra una callback quando un rettangolo tocca o oltrepassa i bordi della finestra.",
    "search": "fnewrectwindowevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewWidgetMouseEnterEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(object_type: int, object_id: int, callback) -> int",
    "description": "Registra una callback quando il puntatore entra nella sagoma di un widget.",
    "search": "fnewwidgetmouseenterevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewWidgetMouseEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(object_type: int, object_id: int, event: int, button: int = 0, callback=None) -> int",
    "description": "Registra una callback per i pulsanti del mouse su un widget (Rect, Text, Sprite/GIF o Line), con hit-test nativo.",
    "search": "fnewwidgetmouseevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewWidgetMouseHWheelEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(object_type: int, object_id: int, callback) -> int",
    "description": "Alloca un buffer riutilizzabile per input ed eventi.",
    "search": "fnewwidgetmousehwheelevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewWidgetMouseLeaveEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(object_type: int, object_id: int, callback) -> int",
    "description": "Registra una callback quando il puntatore esce dalla sagoma di un widget.",
    "search": "fnewwidgetmouseleaveevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewWidgetMouseMoveEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(object_type: int, object_id: int, callback) -> int",
    "description": "Registra una callback per il movimento del puntatore sopra un widget specifico.",
    "search": "fnewwidgetmousemoveevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewWidgetMouseWheelEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(object_type: int, object_id: int, callback) -> int",
    "description": "Alloca un buffer riutilizzabile per input ed eventi.",
    "search": "fnewwidgetmousewheelevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FNewWindowEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(event, window=None, callback=None)",
    "description": "Registra una callback per il tipo di messaggio o evento Win32 specificato.",
    "search": "fnewwindowevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FRemoveEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(event_id)",
    "description": "Rimuove un evento registrato e rilascia il riferimento alla callback Python.",
    "search": "fremoveevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "FRemoveWindowEvents",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(window=None)",
    "description": "Rimuove tutti gli eventi associati alla finestra e rilascia le callback Python.",
    "search": "fremovewindowevents input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "NewKeyEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: puntatore, arg4: puntatore)",
    "description": "Registra un evento tastiera Win32 con la callback indicata (ABI nativa MAX).",
    "search": "newkeyevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "NewMouseEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero con segno, arg4: puntatore)",
    "description": "Registra un evento mouse Win32 con target, pulsante e callback (ABI nativa MAX).",
    "search": "newmouseevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "NewRectWindowEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: puntatore)",
    "description": "Registra il contatto fra un Rect e la finestra con callback (ABI nativa MAX).",
    "search": "newrectwindowevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "NewWindowEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore, arg3: puntatore)",
    "description": "Registra un evento Win32 della finestra con la callback indicata (ABI nativa MAX).",
    "search": "newwindowevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "RemoveEvent",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero senza segno)",
    "description": "Rimuove un evento registrato usando la firma nativa MAX.",
    "search": "removeevent input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "RemoveWindowEvents",
    "category": "Input ed eventi",
    "module": "PBE_EVENT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Rimuove tutti gli eventi associati alla finestra (ABI nativa MAX).",
    "search": "removewindowevents input ed eventi tastiera mouse click tasti widget input callback wheel rotella evento"
  },
  {
    "name": "Dx12AcquireRectUpload",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore a puntatore a float, arg3: puntatore a puntatore a float, arg4: puntatore a puntatore a intero senza segno)",
    "description": "Acquisisce i puntatori ai buffer upload Rect del renderer per il percorso MAX.",
    "search": "dx12acquirerectupload renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12Alive",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "()",
    "description": "Indica se il contesto DX12 è ancora attivo.",
    "search": "dx12alive renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraBounds",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Legge il bounding box mondo di Dx12.",
    "search": "dx12camerabounds renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraFollow",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno, arg3: intero con segno, arg4: float, arg5: float, arg6: float)",
    "description": "Fa seguire un altro oggetto a Dx12.",
    "search": "dx12camerafollow renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraFollowStop",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Fa seguire un altro oggetto a Dx12.",
    "search": "dx12camerafollowstop renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraGet",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore a float)",
    "description": "Esegue CameraGet nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "dx12cameraget renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraLookAt",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float, arg3: float)",
    "description": "Esegue CameraLookAt nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "dx12cameralookat renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraMove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float, arg3: float)",
    "description": "Imposta la posizione di Dx12.",
    "search": "dx12cameramove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraParallax",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero con segno, arg4: float, arg5: float)",
    "description": "Configura la parallasse per una banda Z nel renderer DX12 (ABI nativa MAX).",
    "search": "dx12cameraparallax renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraParallaxClear",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Rimuove tutte le bande di parallasse nella camera DX12 (ABI nativa MAX).",
    "search": "dx12cameraparallaxclear renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraParallaxRemove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero con segno)",
    "description": "Rimuove Dx12.",
    "search": "dx12cameraparallaxremove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraReset",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Esegue CameraReset nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "dx12camerareset renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraRotation",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float)",
    "description": "Imposta la rotazione di Dx12.",
    "search": "dx12camerarotation renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraSet",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float, arg3: float, arg4: float, arg5: float)",
    "description": "Imposta Dx12.",
    "search": "dx12cameraset renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraShake",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float, arg3: float, arg4: float)",
    "description": "Esegue CameraShake nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "dx12camerashake renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraShakeStop",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Ferma le animazioni di Dx12.",
    "search": "dx12camerashakestop renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12CameraZoom",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float)",
    "description": "Imposta la profondità di disegno di Dx12.",
    "search": "dx12camerazoom renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12Color",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float, arg3: float, arg4: float, arg5: float)",
    "description": "Imposta il colore di pulizia dello schermo, espresso come RGBA tra 0 e 1.",
    "search": "dx12color renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12Draw",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Elabora i messaggi Win32 pendenti fuori da Dx12Loop, poi disegna e presenta un frame usando il contesto DX12.",
    "search": "dx12draw renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12DrawProceduralGrid",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float, arg3: float)",
    "description": "Disegna una griglia procedurale nel renderer DX12 senza creare un Rect per ogni cella.",
    "search": "dx12drawproceduralgrid renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12Free",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Ferma il renderer e libera le risorse GPU e native del contesto.",
    "search": "dx12free renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12Init",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float, arg3: float, arg4: float, arg5: float)",
    "description": "Collega il renderer DirectX 12 a una finestra. Restituisce il contesto da passare alle funzioni FDx12*.",
    "search": "dx12init renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12LastError",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "()",
    "description": "Restituisce l'ultimo errore registrato dall'inizializzazione DX12.",
    "search": "dx12lasterror renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12Loop",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Avvia il ciclo nativo di rendering e aggiornamento; il ciclo non gira in Python.",
    "search": "dx12loop renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PackRectFrameXYC",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero senza segno, arg4: puntatore a float, arg5: puntatore a float, arg6: puntatore a intero senza segno, arg7: intero senza segno, arg8: float, arg9: float)",
    "description": "Prepara un frame di rettangoli nel layout XY e colore compatto richiesto dal renderer DX12.",
    "search": "dx12packrectframexyc renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PlanarReflectionAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero senza segno, arg4: intero con segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float, arg10: float)",
    "description": "Aggancia una superficie riflettente ai bounds di un Rect, Text, Sprite o GIF.",
    "search": "dx12planarreflectionattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PlanarReflectionPanel",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float, arg10: float, arg11: float, arg12: float, arg13: float)",
    "description": "Registra un pannello riflettente locale orientato da due punti, con profondità e lato controllabili.",
    "search": "dx12planarreflectionpanel renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PlanarReflectionPanelAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero senza segno, arg4: intero con segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float, arg10: float, arg11: float, arg12: float, arg13: float, arg14: float, arg15: float)",
    "description": "Aggancia un pannello inclinato ai punti locali di un oggetto mobile e segue anche la rotazione Sprite.",
    "search": "dx12planarreflectionpanelattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PlanarReflectionRect",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float, arg10: float, arg11: float, arg12: float)",
    "description": "Registra una superficie riflettente rettangolare locale con piano, opacità, dissolvenza, blur e tinta.",
    "search": "dx12planarreflectionrect renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PlanarReflectionRemove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno)",
    "description": "Rimuove una superficie riflettente locale registrata.",
    "search": "dx12planarreflectionremove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLight",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float, arg10: float)",
    "description": "Crea o aggiorna una luce puntiforme identificata da ID nel renderer.",
    "search": "dx12pointlight renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero senza segno, arg4: intero con segno, arg5: float, arg6: float)",
    "description": "Collega una luce puntiforme a un oggetto della scena, così ne segue la posizione.",
    "search": "dx12pointlightattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightAttachBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: puntatore a intero con segno, arg6: puntatore a float)",
    "description": "Collega in blocco le luci puntiformi ai rispettivi oggetti della scena.",
    "search": "dx12pointlightattachbatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Crea o aggiorna più luci puntiformi DX12 da ID e record compatti.",
    "search": "dx12pointlightbatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightBatchRange",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Crea o aggiorna più luci puntiformi DX12 con ID consecutivi e record compatti.",
    "search": "dx12pointlightbatchrange renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightColor",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta colore RGB e intensità (4° valore, non alpha) della luce puntiforme.",
    "search": "dx12pointlightcolor renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightCount",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Restituisce il numero di luci attualmente registrate nel renderer.",
    "search": "dx12pointlightcount renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightDataBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: puntatore a float)",
    "description": "Aggiorna in blocco i campi delle luci puntiformi DX12 selezionati dalla maschera.",
    "search": "dx12pointlightdatabatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightDataBatchRange",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: puntatore a float)",
    "description": "Aggiorna i campi di luci puntiformi DX12 con ID consecutivi, selezionati dalla maschera.",
    "search": "dx12pointlightdatabatchrange renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightDetach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno)",
    "description": "Scollega la luce puntiforme dall'oggetto seguito.",
    "search": "dx12pointlightdetach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightExists",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno)",
    "description": "Controlla se il renderer contiene una luce puntiforme con l'ID indicato.",
    "search": "dx12pointlightexists renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightIntensity",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float)",
    "description": "Imposta la luminosità della luce puntiforme.",
    "search": "dx12pointlightintensity renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightMove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float)",
    "description": "Sposta una luce puntiforme alle coordinate indicate.",
    "search": "dx12pointlightmove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightRadius",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float)",
    "description": "Imposta raggio e morbidezza della luce puntiforme.",
    "search": "dx12pointlightradius renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightRemove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno)",
    "description": "Rimuove una luce puntiforme dal renderer.",
    "search": "dx12pointlightremove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PointLightRemoveBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore a intero con segno, arg3: intero senza segno)",
    "description": "Rimuove in blocco le luci puntiformi indicate dagli ID.",
    "search": "dx12pointlightremovebatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12PollEvents",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Elabora i messaggi Win32 pendenti della finestra DX12 senza disegnare un frame.",
    "search": "dx12pollevents renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12ProfileNs",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno)",
    "description": "Legge i tempi del profiler DX12 Dx12.",
    "search": "dx12profilens renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12RectBytes",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Restituisce il numero di byte GPU usati dal buffer Rect corrente.",
    "search": "dx12rectbytes renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12ScalingIsNone",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Indica se il renderer sta mostrando il contenuto alla scala nativa.",
    "search": "dx12scalingisnone renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12Screenshot",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore, arg3: intero senza segno, arg4: puntatore, arg5: puntatore)",
    "description": "Legge il backbuffer GPU direttamente in un buffer RGBA8 in memoria fornito dal chiamante (ABI nativa MAX).",
    "search": "dx12screenshot renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12ScreenToWorld",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float, arg3: float, arg4: puntatore a float)",
    "description": "Esegue ScreenToWorld nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "dx12screentoworld renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12ScreenToWorldBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float)",
    "description": "Crea o aggiorna un intervallo di Dx12 con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "dx12screentoworldbatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetBloom",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta Dx12.",
    "search": "dx12setbloom renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetFps",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno)",
    "description": "Imposta il limite di frame al secondo Dx12.",
    "search": "dx12setfps renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetLighting",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Configura l'illuminazione DX12 Dx12.",
    "search": "dx12setlighting renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetMaxFrameLatency",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno)",
    "description": "Imposta quanti frame la GPU può accodare Dx12.",
    "search": "dx12setmaxframelatency renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetOpaqueMode",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno)",
    "description": "Attiva o disattiva il percorso opaco del renderer DX12.",
    "search": "dx12setopaquemode renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetPlanarReflection",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float)",
    "description": "Configura il riflesso speculare della scena rispetto a un piano orizzontale esteso alla finestra.",
    "search": "dx12setplanarreflection renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetProceduralGrid",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: puntatore a intero senza segno, arg9: intero senza segno)",
    "description": "Configura la griglia procedurale del renderer DX12.",
    "search": "dx12setproceduralgrid renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetProfiling",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno)",
    "description": "Attiva o disattiva la raccolta dei tempi del profiler DX12.",
    "search": "dx12setprofiling renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetRectFormat",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno)",
    "description": "Seleziona il formato dati GPU usato per i rettangoli.",
    "search": "dx12setrectformat renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetRectUniformSize",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float, arg3: float)",
    "description": "Imposta una dimensione comune per i rettangoli del renderer.",
    "search": "dx12setrectuniformsize renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetShadows",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float)",
    "description": "Attiva le ombre morbide delle Point Light e ne imposta la morbidezza in pixel.",
    "search": "dx12setshadows renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetToneMapping",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno, arg3: float)",
    "description": "Imposta Dx12.",
    "search": "dx12settonemapping renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetVignette",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float)",
    "description": "Configura la vignettatura DX12 Dx12.",
    "search": "dx12setvignette renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetVSync",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno)",
    "description": "Attiva o disattiva VSync Dx12.",
    "search": "dx12setvsync renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SetYSort",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno)",
    "description": "Abilita o disabilita l'ordinamento nativo Y-Sort in C a parità di Z (ABI nativa MAX).",
    "search": "dx12setysort renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12ShadowBlocker",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Aggiunge o aggiorna un occlusore rettangolare che blocca le Point Light.",
    "search": "dx12shadowblocker renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12ShadowBlockerAlphaAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero con segno, arg4: intero senza segno)",
    "description": "Estrae contorni e fori dal canale alpha dello Sprite con soglia configurabile.",
    "search": "dx12shadowblockeralphaattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12ShadowBlockerAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero senza segno, arg4: intero con segno)",
    "description": "Aggancia l'occlusore ai bounds di un Rect, Text, Sprite o GIF; per gli Sprite estrae la sagoma alpha.",
    "search": "dx12shadowblockerattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12ShadowBlockerLineAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero con segno, arg4: intero senza segno)",
    "description": "Collega un occlusore d'ombra ai contorni reali mondo di una Line nativa.",
    "search": "dx12shadowblockerlineattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12ShadowBlockerPolygon",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Registra un occlusore d'ombra poligonale statico con numero dinamico di vertici in coordinate client.",
    "search": "dx12shadowblockerpolygon renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12ShadowBlockerPolygonAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero senza segno, arg4: intero con segno, arg5: intero senza segno, arg6: puntatore a float)",
    "description": "Aggancia una sagoma poligonale d'ombra normalizzata ai bounds live di Rect, Text o Sprite.",
    "search": "dx12shadowblockerpolygonattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12ShadowBlockerRemove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno)",
    "description": "Rimuove un occlusore registrato per le ombre.",
    "search": "dx12shadowblockerremove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SpotLight",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float, arg10: float, arg11: float, arg12: float, arg13: float)",
    "description": "Esegue SpotLight nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "dx12spotlight renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SpotLightBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Crea o aggiorna un intervallo di Dx12 con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "dx12spotlightbatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SpotLightBatchRange",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Crea o aggiorna un intervallo di Dx12 con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "dx12spotlightbatchrange renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SpotLightCone",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float, arg4: float)",
    "description": "Esegue SpotLightCone nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "dx12spotlightcone renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12SpotLightDirection",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero con segno, arg3: float)",
    "description": "Esegue SpotLightDirection nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "dx12spotlightdirection renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12WaitIdle",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore)",
    "description": "Attende che la GPU termini il lavoro Dx12.",
    "search": "dx12waitidle renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12WorldToScreen",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: float, arg3: float, arg4: puntatore a float)",
    "description": "Esegue WorldToScreen nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "dx12worldtoscreen renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "Dx12WorldToScreenBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float)",
    "description": "Crea o aggiorna un intervallo di Dx12 con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "dx12worldtoscreenbatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12Alive",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "() -> bool",
    "description": "Indica se il contesto DX12 è ancora attivo.",
    "search": "fdx12alive renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraBounds",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, enabled: bool | int, min_x: float = 0.0, min_y: float = 0.0, max_x: float = 0.0, max_y: float = 0.0) -> int",
    "description": "Legge il bounding box mondo di Dx12.",
    "search": "fdx12camerabounds renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraFollow",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, kind: int, target_id: int, smooth: float = 0.0, offset_x: float = 0.0, offset_y: float = 0.0) -> int",
    "description": "Fa seguire un altro oggetto a Dx12.",
    "search": "fdx12camerafollow renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraFollowStop",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> int",
    "description": "Fa seguire un altro oggetto a Dx12.",
    "search": "fdx12camerafollowstop renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraGet",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p)",
    "description": "Esegue CameraGet nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "fdx12cameraget renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraLookAt",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, world_x: float, world_y: float) -> int",
    "description": "Esegue CameraLookAt nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "fdx12cameralookat renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraMove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, dx_px: float, dy_px: float) -> int",
    "description": "Imposta la posizione di Dx12.",
    "search": "fdx12cameramove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraParallax",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, z_min: int, z_max: int, fx: float, fy: float | None = None) -> int",
    "description": "Configura la parallasse per una banda Z nel renderer DX12 senza loop Python per frame.",
    "search": "fdx12cameraparallax renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraParallaxClear",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> int",
    "description": "Rimuove tutte le bande di parallasse registrate nella camera DX12.",
    "search": "fdx12cameraparallaxclear renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraParallaxRemove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, z_min: int, z_max: int) -> int",
    "description": "Rimuove Dx12.",
    "search": "fdx12cameraparallaxremove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraReset",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> int",
    "description": "Esegue CameraReset nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "fdx12camerareset renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraRotation",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, degrees: float) -> int",
    "description": "Imposta la rotazione di Dx12.",
    "search": "fdx12camerarotation renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraSet",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, x: float = 0.0, y: float = 0.0, zoom: float = 1.0, rotation: float = 0.0) -> int",
    "description": "Imposta Dx12.",
    "search": "fdx12cameraset renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraShake",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, amplitude: float, duration: float, frequency: float = 24.0) -> int",
    "description": "Esegue CameraShake nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "fdx12camerashake renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraShakeStop",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> int",
    "description": "Ferma le animazioni di Dx12.",
    "search": "fdx12camerashakestop renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12CameraZoom",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, zoom: float) -> int",
    "description": "Imposta la profondità di disegno di Dx12.",
    "search": "fdx12camerazoom renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12Color",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, r: float, g: float, b: float, a: float = 1.0) -> None",
    "description": "Imposta il colore di pulizia dello schermo, espresso come RGBA tra 0 e 1.",
    "search": "fdx12color renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12Draw",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> None",
    "description": "Elabora i messaggi Win32 pendenti fuori da Dx12Loop, poi disegna e presenta un frame usando il contesto DX12.",
    "search": "fdx12draw renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12DrawProceduralGrid",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, ox: float = 0.0, oy: float = 0.0) -> int",
    "description": "Disegna una griglia procedurale nel renderer DX12 senza creare un Rect per ogni cella.",
    "search": "fdx12drawproceduralgrid renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12Free",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> None",
    "description": "Ferma il renderer e libera le risorse GPU e native del contesto.",
    "search": "fdx12free renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12Init",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(window, r: float = 0.0, g: float = 0.0, b: float = 0.0, a: float = 1.0) -> ctypes.c_void_p",
    "description": "Collega il renderer DirectX 12 a una finestra. Restituisce il contesto da passare alle funzioni FDx12*.",
    "search": "fdx12init renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12LastError",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "() -> int",
    "description": "Restituisce l'ultimo errore registrato dall'inizializzazione DX12.",
    "search": "fdx12lasterror renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12Loop",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> None",
    "description": "Avvia il ciclo nativo di rendering e aggiornamento; il ciclo non gira in Python.",
    "search": "fdx12loop renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PlanarReflectionAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, kind: int, target_id: int, opacity: float = 0.42, fade_distance: float = 240.0, blur: float = 2.0, tint=(0.82, 0.9, 1.0)) -> int",
    "description": "Aggancia una superficie riflettente ai bounds di un Rect, Text, Sprite o GIF.",
    "search": "fdx12planarreflectionattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PlanarReflectionPanel",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, p0, p1, depth: float, opacity: float = 0.42, fade_distance: float = 240.0, blur: float = 2.0, tint=(0.82, 0.9, 1.0)) -> int",
    "description": "Registra un pannello riflettente locale orientato da due punti, con profondità e lato controllabili.",
    "search": "fdx12planarreflectionpanel renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PlanarReflectionPanelAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, kind: int, target_id: int, p0, p1, depth: float, opacity: float = 0.42, fade_distance: float = 240.0, blur: float = 2.0, tint=(0.82, 0.9, 1.0)) -> int",
    "description": "Aggancia un pannello inclinato ai punti locali di un oggetto mobile e segue anche la rotazione Sprite.",
    "search": "fdx12planarreflectionpanelattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PlanarReflectionRect",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, x: float, y: float, width: float, height: float, opacity: float = 0.42, fade_distance: float = 240.0, blur: float = 2.0, tint=(0.82, 0.9, 1.0)) -> int",
    "description": "Registra una superficie riflettente rettangolare locale con piano, opacità, dissolvenza, blur e tinta.",
    "search": "fdx12planarreflectionrect renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PlanarReflectionRemove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int) -> int",
    "description": "Rimuove una superficie riflettente locale registrata.",
    "search": "fdx12planarreflectionremove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLight",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, x: float, y: float, radius: float = 160.0, falloff: float = 2.0, r: float = 1.0, g: float = 1.0, b: float = 1.0, intensity: float = 1.0) -> int",
    "description": "Crea o aggiorna una luce puntiforme identificata da ID nel renderer.",
    "search": "fdx12pointlight renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, kind: int, target_id: int, offset_x: float = 0.0, offset_y: float = 0.0) -> int",
    "description": "Collega una luce puntiforme a un oggetto della scena, così ne segue la posizione.",
    "search": "fdx12pointlightattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightAttachBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(dx: ctypes.c_void_p, ids, kind: int, target_ids, offsets=None) -> int",
    "description": "Collega in blocco le luci puntiformi ai rispettivi oggetti della scena.",
    "search": "fdx12pointlightattachbatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(dx: ctypes.c_void_p, ids, records) -> int",
    "description": "Crea o aggiorna più luci puntiformi DX12 da ID e record compatti.",
    "search": "fdx12pointlightbatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightBatchRange",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(dx: ctypes.c_void_p, first_id: int, records) -> int",
    "description": "Crea o aggiorna più luci puntiformi DX12 con ID consecutivi e record compatti.",
    "search": "fdx12pointlightbatchrange renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightColor",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, r: float, g: float, b: float, intensity: float = 1.0) -> int",
    "description": "Imposta colore RGB e intensità (4° valore, non alpha) della luce puntiforme.",
    "search": "fdx12pointlightcolor renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightCount",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> int",
    "description": "Restituisce il numero di luci attualmente registrate nel renderer.",
    "search": "fdx12pointlightcount renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightDataBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(dx: ctypes.c_void_p, ids, mask: int, data) -> int",
    "description": "Aggiorna in blocco i campi delle luci puntiformi DX12 selezionati dalla maschera.",
    "search": "fdx12pointlightdatabatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightDataBatchRange",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(dx: ctypes.c_void_p, first_id: int, mask: int, data) -> int",
    "description": "Aggiorna i campi di luci puntiformi DX12 con ID consecutivi, selezionati dalla maschera.",
    "search": "fdx12pointlightdatabatchrange renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightDetach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int) -> int",
    "description": "Scollega la luce puntiforme dall'oggetto seguito.",
    "search": "fdx12pointlightdetach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightExists",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int) -> bool",
    "description": "Controlla se il renderer contiene una luce puntiforme con l'ID indicato.",
    "search": "fdx12pointlightexists renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightIntensity",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, intensity: float) -> int",
    "description": "Imposta la luminosità della luce puntiforme.",
    "search": "fdx12pointlightintensity renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightMove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, x: float, y: float) -> int",
    "description": "Sposta una luce puntiforme alle coordinate indicate.",
    "search": "fdx12pointlightmove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightRadius",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, radius: float, falloff: float = 2.0) -> int",
    "description": "Imposta raggio e morbidezza della luce puntiforme.",
    "search": "fdx12pointlightradius renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightRemove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int) -> int",
    "description": "Rimuove una luce puntiforme dal renderer.",
    "search": "fdx12pointlightremove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PointLightRemoveBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(dx: ctypes.c_void_p, ids) -> int",
    "description": "Rimuove in blocco le luci puntiformi indicate dagli ID.",
    "search": "fdx12pointlightremovebatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12PollEvents",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> bool",
    "description": "Elabora i messaggi Win32 pendenti della finestra DX12 senza disegnare un frame.",
    "search": "fdx12pollevents renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12ProfileNs",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, stage: int) -> int",
    "description": "Legge i tempi del profiler DX12 Dx12.",
    "search": "fdx12profilens renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12RectBytes",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> int",
    "description": "Restituisce il numero di byte GPU usati dal buffer Rect corrente.",
    "search": "fdx12rectbytes renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12ScalingIsNone",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> bool",
    "description": "Indica se il renderer sta mostrando il contenuto alla scala nativa.",
    "search": "fdx12scalingisnone renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12Screenshot",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p)",
    "description": "Cattura il backbuffer GPU e restituisce in memoria il buffer RGBA8 (w, h, buf), oppure None in caso di errore.",
    "search": "fdx12screenshot renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12ScreenToWorld",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, screen_x: float, screen_y: float)",
    "description": "Esegue ScreenToWorld nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "fdx12screentoworld renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12ScreenToWorldBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(dx: ctypes.c_void_p, points)",
    "description": "Crea o aggiorna un intervallo di Dx12 con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "fdx12screentoworldbatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetBloom",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, enabled: int = 1, threshold: float = 0.85, intensity: float = 0.65, radius: float = 1.0, soft_knee: float = 0.5) -> int",
    "description": "Imposta Dx12.",
    "search": "fdx12setbloom renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetFps",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, fps: int) -> int",
    "description": "Imposta il limite di frame al secondo Dx12.",
    "search": "fdx12setfps renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetLighting",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, enabled: int = 1, r: float = 1.0, g: float = 1.0, b: float = 1.0, ambient: float = 0.25) -> int",
    "description": "Configura l'illuminazione DX12 Dx12.",
    "search": "fdx12setlighting renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetMaxFrameLatency",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, frames: int = 1) -> int",
    "description": "Imposta quanti frame la GPU può accodare Dx12.",
    "search": "fdx12setmaxframelatency renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetOpaqueMode",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, enabled: int = 1) -> int",
    "description": "Attiva o disattiva il percorso opaco del renderer DX12.",
    "search": "fdx12setopaquemode renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetPlanarReflection",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, enabled: int = 1, plane_y: float = 400.0, opacity: float = 0.42, fade_distance: float = 240.0, blur: float = 2.0, tint=(0.82, 0.9, 1.0)) -> int",
    "description": "Configura il riflesso speculare della scena rispetto a un piano orizzontale esteso alla finestra.",
    "search": "fdx12setplanarreflection renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetProceduralGrid",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, count: int, cols: int, x0: float, y0: float, tile_w: float, tile_h: float, colors) -> int",
    "description": "Configura la griglia procedurale del renderer DX12.",
    "search": "fdx12setproceduralgrid renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetProfiling",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, enabled: int = 1) -> int",
    "description": "Attiva o disattiva la raccolta dei tempi del profiler DX12.",
    "search": "fdx12setprofiling renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetRectFormat",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, format: int = 0) -> int",
    "description": "Seleziona il formato dati GPU usato per i rettangoli.",
    "search": "fdx12setrectformat renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetRectUniformSize",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, w: float, h: float) -> int",
    "description": "Imposta una dimensione comune per i rettangoli del renderer.",
    "search": "fdx12setrectuniformsize renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetShadows",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, enabled: int = 1, softness: float = 8.0) -> int",
    "description": "Attiva le ombre morbide delle Point Light e ne imposta la morbidezza in pixel.",
    "search": "fdx12setshadows renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetToneMapping",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, mode: int = 2, exposure: float = 1.0) -> int",
    "description": "Imposta Dx12.",
    "search": "fdx12settonemapping renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetVignette",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, enabled: int = 1, intensity: float = 0.6, radius: float = 0.55, softness: float = 0.65, r: float = 0.0, g: float = 0.0, b: float = 0.0) -> int",
    "description": "Configura la vignettatura DX12 Dx12.",
    "search": "fdx12setvignette renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetVSync",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, enabled: int = 1) -> int",
    "description": "Attiva o disattiva VSync Dx12.",
    "search": "fdx12setvsync renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SetYSort",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, enabled: bool | int = True) -> int",
    "description": "Abilita o disabilita l'ordinamento nativo Y-Sort in C a parità di Z per Rect, Text, Sprite/GIF e Line.",
    "search": "fdx12setysort renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12ShadowBlocker",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, x: float, y: float, width: float, height: float) -> int",
    "description": "Aggiunge o aggiorna un occlusore rettangolare che blocca le Point Light.",
    "search": "fdx12shadowblocker renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12ShadowBlockerAlphaAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, target_id: int, threshold: int = 128) -> int",
    "description": "Estrae contorni e fori dal canale alpha dello Sprite con soglia configurabile.",
    "search": "fdx12shadowblockeralphaattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12ShadowBlockerAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, kind: int, target_id: int) -> int",
    "description": "Aggancia l'occlusore ai bounds di un Rect, Text, Sprite o GIF; per gli Sprite estrae la sagoma alpha.",
    "search": "fdx12shadowblockerattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12ShadowBlockerLineAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, target_id: int, threshold: int = 128) -> int",
    "description": "Collega un occlusore d'ombra ai contorni reali mondo di una Line nativa (PBE_WORLD_LINE).",
    "search": "fdx12shadowblockerlineattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12ShadowBlockerPolygon",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, vertices) -> int",
    "description": "Registra un occlusore d'ombra poligonale statico con numero dinamico di vertici in coordinate client.",
    "search": "fdx12shadowblockerpolygon renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12ShadowBlockerPolygonAttach",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, kind: int, target_id: int, vertices) -> int",
    "description": "Aggancia una sagoma poligonale d'ombra normalizzata ai bounds live di Rect, Text o Sprite.",
    "search": "fdx12shadowblockerpolygonattach renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12ShadowBlockerRemove",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int) -> int",
    "description": "Rimuove un occlusore registrato per le ombre.",
    "search": "fdx12shadowblockerremove renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SpotLight",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, x: float, y: float, radius: float = 240.0, falloff: float = 2.0, r: float = 1.0, g: float = 1.0, b: float = 1.0, intensity: float = 1.5, angle_deg: float = 0.0, inner_deg: float = 25.0, outer_deg: float = 45.0) -> int",
    "description": "Esegue SpotLight nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "fdx12spotlight renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SpotLightBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(dx: ctypes.c_void_p, ids, records) -> int",
    "description": "Crea o aggiorna un intervallo di Dx12 con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "fdx12spotlightbatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SpotLightBatchRange",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(dx: ctypes.c_void_p, first_id: int, records) -> int",
    "description": "Crea o aggiorna un intervallo di Dx12 con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "fdx12spotlightbatchrange renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SpotLightCone",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, inner_deg: float, outer_deg: float) -> int",
    "description": "Esegue SpotLightCone nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "fdx12spotlightcone renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12SpotLightDirection",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, id: int, angle_deg: float) -> int",
    "description": "Esegue SpotLightDirection nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "fdx12spotlightdirection renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12WaitIdle",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p) -> int",
    "description": "Attende che la GPU termini il lavoro Dx12.",
    "search": "fdx12waitidle renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12WorldToScreen",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx: ctypes.c_void_p, world_x: float, world_y: float)",
    "description": "Esegue WorldToScreen nella categoria Renderer DX12; la firma mostra i parametri accettati.",
    "search": "fdx12worldtoscreen renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FDx12WorldToScreenBatch",
    "category": "Renderer DX12",
    "module": "PBE_DX12",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(dx: ctypes.c_void_p, points)",
    "description": "Crea o aggiorna un intervallo di Dx12 con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "fdx12worldtoscreenbatch renderer dx12 render disegnare frame fps vsync schermata screenshot buffer rgba8 gpu luce illuminazione vignettatura materiale ombra riflesso occlusore poligono pannello inclinato superfici"
  },
  {
    "name": "FRect",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: float, y: float, w: float, h: float, r: float, g: float, b: float, a: float = 1.0) -> int",
    "description": "Crea un rettangolo colorato con posizione, dimensioni e colore RGBA.",
    "search": "frect rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, xy, wh, colors) -> int",
    "description": "Crea o aggiorna più elementi Rect con una sola chiamata. Gli array contengono ID, posizioni, dimensioni e proprietà visive nell'ordine della firma.",
    "search": "frectbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectBatchRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, xy, wh, colors) -> int",
    "description": "Crea o aggiorna un intervallo di Rect con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "frectbatchrange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectBatchRangeXYFast",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, x, y, size, colors) -> int",
    "description": "Crea o aggiorna un intervallo di Rect con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "frectbatchrangexyfast rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectBorder",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, width: float, color=(0.0, 0.0, 0.0, 1.0), filled: bool = True) -> int",
    "description": "Imposta il bordo di Rect.",
    "search": "frectborder rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectBorderBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, widths, colors, filled=True) -> int",
    "description": "Imposta in blocco bordi, spessore e colori di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectborderbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectBorderRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, widths, colors, filled=True) -> int",
    "description": "Imposta il bordo di Rect su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "frectborderrange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectBorrowRangeXYC",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, x, y, rgba8) -> int",
    "description": "Crea o aggiorna un intervallo contiguo di Rect usando buffer nativi presi in prestito; mantienili validi per tutta la chiamata.",
    "search": "frectborrowrangexyc rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectBounds",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int)",
    "description": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto del Rect (anche ruotato).",
    "search": "frectbounds rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectCollider",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id, callback, color=None)",
    "description": "Registra una collisione tra Rect.",
    "search": "frectcollider rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectColliderBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids, callback, color=None)",
    "description": "Registra in blocco le collisioni degli elementi Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectcolliderbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectColliderStatic",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id, callback, color=None)",
    "description": "Registra una collisione con bersaglio statico per Rect.",
    "search": "frectcolliderstatic rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectColliderStaticBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids, callback, color=None)",
    "description": "Registra in blocco collisioni statiche per Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectcolliderstaticbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectColliderStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id)",
    "description": "Ferma le animazioni di Rect.",
    "search": "frectcolliderstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectColliderStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids)",
    "description": "Ferma in blocco i collider di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectcolliderstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectColor",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, r: float | None = None, g: float | None = None, b: float | None = None, a: float | None = None) -> int",
    "description": "Imposta il colore di Rect.",
    "search": "frectcolor rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectColorBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, colors, mask: int = 15) -> int",
    "description": "Imposta in blocco il colore RGBA di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectcolorbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectColoring",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, interval: float, colors) -> int",
    "description": "Cambia ciclicamente il colore di Rect.",
    "search": "frectcoloring rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectColoringBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, interval, colors, stagger: bool = False) -> int",
    "description": "Avvia in blocco il cambio ciclico di colore per Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectcoloringbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectColoringStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Ferma il cambio ciclico di colore di Rect.",
    "search": "frectcoloringstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectColoringStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Ferma in blocco le animazioni di colore di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectcoloringstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectCornerRadius",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, radius: float) -> int",
    "description": "Imposta il raggio degli angoli di Rect.",
    "search": "frectcornerradius rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectDataBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, data, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna in blocco Rect identificati da ID espliciti usando record compatti e una maschera dei campi.",
    "search": "frectdatabatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectDataBatchRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, data, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna i campi di Rect con ID consecutivi usando record compatti e una maschera dei campi.",
    "search": "frectdatabatchrange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectDataBatchRangeSoA",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, xy=None, wh=None, colors=None, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna in blocco Rect esistenti con array separati per posizione, dimensione e colore; la maschera seleziona i campi da applicare.",
    "search": "frectdatabatchrangesoa rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectDataBatchRangeXYFast",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, x, y, colors) -> int",
    "description": "Aggiorna in blocco Rect con ID consecutivi usando array X, Y e colori separati.",
    "search": "frectdatabatchrangexyfast rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectExists",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> bool",
    "description": "Controlla se esiste Rect.",
    "search": "frectexists rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectExistsBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> list[bool] | int",
    "description": "Controlla in blocco quali ID Rect esistono; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectexistsbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectExtrude",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, height: float, lean_x: float = 0.0, shade_front: float = 0.62, shade_side: float = 0.45, bevel: float = 0.35) -> int",
    "description": "Imposta l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Rect.",
    "search": "frectextrude rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectExtrudeBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, extrudes) -> int",
    "description": "Imposta in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectextrudebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectExtrudeRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, extrudes) -> int",
    "description": "Imposta in blocco l'estrusione 2.5D consecutiva per Rect su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "frectextruderange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectFollow",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id1: int, id2: int, mask: int, speed: float) -> int",
    "description": "Fa seguire un altro oggetto a Rect.",
    "search": "frectfollow rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectFollowBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, targets, mask: int, speeds) -> int",
    "description": "Imposta in blocco gli oggetti da seguire per Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectfollowbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectGoTo",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id1: int, id2: int, mask: int, speed: float) -> int",
    "description": "Sposta verso una destinazione Rect.",
    "search": "frectgoto rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectGoToBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, targets, mask: int, speeds) -> int",
    "description": "Avvia in blocco il movimento di Rect verso le destinazioni indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectgotobatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectHide",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Nasconde Rect.",
    "search": "frecthide rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectHideBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Nasconde in blocco gli elementi Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frecthidebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectHitTest",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: int, y: int) -> bool",
    "description": "Restituisce True se il punto in pixel interi tocca il Rect; ID o coordinate non validi restituiscono False.",
    "search": "frecthittest rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectHitTestBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, x, y=None) -> list[bool] | int",
    "description": "Verifica in blocco quali elementi Rect contengono i punti indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frecthittestbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectMaterial",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, value)",
    "description": "Imposta il materiale di Rect.",
    "search": "frectmaterial rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectMaterialBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, values)",
    "description": "Imposta in blocco il materiale grafico di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectmaterialbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectMaterialRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id, count, values)",
    "description": "Imposta il materiale di Rect su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "frectmaterialrange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectMove",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: float | None = None, y: float | None = None) -> int",
    "description": "Imposta la posizione di Rect.",
    "search": "frectmove rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectMoveBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, xy, mask: int = 3) -> int",
    "description": "Imposta in blocco la posizione X/Y di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectmovebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectMoving",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int, speed: float) -> int",
    "description": "Avvia il movimento continuo di Rect.",
    "search": "frectmoving rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectMovingBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int, speeds) -> int",
    "description": "Avvia in blocco il movimento continuo di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectmovingbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectMovingStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int = 3) -> int",
    "description": "Ferma il movimento corrente di Rect.",
    "search": "frectmovingstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectMovingStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int = 3) -> int",
    "description": "Ferma in blocco il movimento continuo di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectmovingstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectPaletteBatchRangeXYFast",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, x, y, colors) -> int",
    "description": "Imposta in blocco il colore di Rect da una palette indicizzata, per ID espliciti o consecutivi.",
    "search": "frectpalettebatchrangexyfast rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectPaletteIsActive",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "() -> bool",
    "description": "Indica se è attiva la corsia GPU specializzata con palette Rect.",
    "search": "frectpaletteisactive rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectPathStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Ferma il percorso di movimento di Rect.",
    "search": "frectpathstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectPathStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Ferma in blocco i percorsi attivi di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectpathstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectRandomMove",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int, speed: float) -> int",
    "description": "Avvia un movimento casuale per Rect.",
    "search": "frectrandommove rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectRandomMoveBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int, speeds) -> int",
    "description": "Avvia in blocco un movimento casuale per Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectrandommovebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectRemove",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Rimuove Rect.",
    "search": "frectremove rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectRemoveBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Rimuove in blocco gli elementi Rect identificati dagli ID; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectremovebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectRotation",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, degrees: float) -> int",
    "description": "Imposta la rotazione di Rect.",
    "search": "frectrotation rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectRotationBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, degrees) -> int",
    "description": "Imposta in blocco la rotazione di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectrotationbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectRounded",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: float, y: float, w: float, h: float, radius: float, r: float, g: float, b: float, a: float = 1.0) -> int",
    "description": "Crea un rettangolo con angoli arrotondati e antialiasing.",
    "search": "frectrounded rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectRoundedBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, xy, wh, radii, colors) -> int",
    "description": "Crea o aggiorna in blocco Rect con raggio degli angoli e colori specifici.",
    "search": "frectroundedbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectScale",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, sx: float, sy: float | None = None) -> int",
    "description": "Applica fattori di scala X/Y al Rect mantenendone centro e rotazione.",
    "search": "frectscale rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectScaleBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, sxy) -> int",
    "description": "Imposta in blocco i fattori di scala X/Y di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectscalebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectShow",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Mostra Rect.",
    "search": "frectshow rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectShowBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Mostra in blocco gli elementi Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectshowbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectSize",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, w: float | None = None, h: float | None = None) -> int",
    "description": "Imposta le dimensioni di Rect.",
    "search": "frectsize rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectSizeBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, wh, mask: int = 3) -> int",
    "description": "Imposta in blocco larghezza e altezza di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectsizebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectSizing",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, w: float | None = None, h: float | None = None) -> int",
    "description": "Anima il ridimensionamento di Rect.",
    "search": "frectsizing rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectSizingBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, swsh, mask: int = 3) -> int",
    "description": "Anima in blocco le dimensioni di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectsizingbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectSizingStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int = 3) -> int",
    "description": "Ferma il ridimensionamento di Rect.",
    "search": "frectsizingstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectSizingStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int = 3) -> int",
    "description": "Ferma in blocco il ridimensionamento di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectsizingstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectSpace",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, value)",
    "description": "Esegue Space nella categoria Rettangoli; la firma mostra i parametri accettati.",
    "search": "frectspace rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectSpaceBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, values)",
    "description": "Crea o aggiorna un intervallo di Rect con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "frectspacebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectSpaceRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id, count, values)",
    "description": "Applica SpaceRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "frectspacerange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int = 3) -> int",
    "description": "Ferma le animazioni di Rect.",
    "search": "frectstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int = 3) -> int",
    "description": "Ferma in blocco animazioni o movimenti di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectTransparency",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, alpha: float) -> int",
    "description": "Imposta la trasparenza di Rect.",
    "search": "frecttransparency rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectTransparencyBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, alphas) -> int",
    "description": "Imposta in blocco l'alpha di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frecttransparencybatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectTransparencyTo",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, max_alpha: float, speed: float) -> int",
    "description": "Anima la trasparenza di Rect.",
    "search": "frecttransparencyto rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectTransparencyToBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, max_alpha_speed) -> int",
    "description": "Anima in blocco l'alpha di Rect verso il valore obiettivo; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frecttransparencytobatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectWindowCollider",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, window, callback)",
    "description": "Registra una collisione tra Rect.",
    "search": "frectwindowcollider rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectWindowColliderBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, window, callback)",
    "description": "Registra in blocco il contatto fra Rect e i bordi della finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectwindowcolliderbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectWindowColliderStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Ferma le animazioni di Rect.",
    "search": "frectwindowcolliderstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectWindowColliderStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Rimuove in blocco il controllo dei bordi finestra da Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectwindowcolliderstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectWindowEdgeContact",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Controlla quali bordi della finestra tocca Rect.",
    "search": "frectwindowedgecontact rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectWindowEdgeContactBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali bordi della finestra toccano gli elementi Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectwindowedgecontactbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectWindowOutOfBounds",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Legge il bounding box mondo di Rect.",
    "search": "frectwindowoutofbounds rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectWindowOutOfBoundsBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali elementi Rect escono dalla finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectwindowoutofboundsbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectZ",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, z: int) -> int",
    "description": "Imposta la profondità di disegno di Rect.",
    "search": "frectz rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FRectZBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, z_values) -> int",
    "description": "Imposta in blocco la profondità di disegno di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "frectzbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "Rect",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float)",
    "description": "Crea un rettangolo colorato con posizione, dimensioni e colore RGBA.",
    "search": "rect rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Crea o aggiorna più elementi Rect con una sola chiamata. Gli array contengono ID, posizioni, dimensioni e proprietà visive nell'ordine della firma.",
    "search": "rectbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectBatchRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Crea o aggiorna un intervallo di Rect con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "rectbatchrange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectBatchRangeXYFast",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: float, arg6: float, arg7: puntatore a float, arg8: intero senza segno)",
    "description": "Crea o aggiorna un intervallo di Rect con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "rectbatchrangexyfast rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectBorder",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float, arg6: float, arg7: intero con segno)",
    "description": "Imposta il bordo di Rect.",
    "search": "rectborder rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectBorderBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno, arg5: puntatore a float, arg6: intero senza segno, arg7: puntatore a intero con segno, arg8: intero senza segno)",
    "description": "Imposta in blocco bordi, spessore e colori di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectborderbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectBorderRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno, arg5: puntatore a float, arg6: intero senza segno, arg7: puntatore a intero con segno, arg8: intero senza segno)",
    "description": "Imposta il bordo di Rect su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "rectborderrange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectBorrowRangeXYC",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: puntatore a intero senza segno)",
    "description": "Crea o aggiorna un intervallo contiguo di Rect usando buffer nativi presi in prestito; mantienili validi per tutta la chiamata.",
    "search": "rectborrowrangexyc rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectBounds",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a float, arg3: puntatore a float, arg4: puntatore a float, arg5: puntatore a float)",
    "description": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto del Rect (anche ruotato).",
    "search": "rectbounds rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectCollider",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: puntatore)",
    "description": "Registra una collisione tra Rect.",
    "search": "rectcollider rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectColliderBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: puntatore, arg10: puntatore a intero senza segno)",
    "description": "Registra in blocco le collisioni degli elementi Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectcolliderbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectColliderStatic",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: puntatore)",
    "description": "Registra una collisione con bersaglio statico per Rect.",
    "search": "rectcolliderstatic rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectColliderStaticBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: puntatore, arg10: puntatore a intero senza segno)",
    "description": "Registra in blocco collisioni statiche per Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectcolliderstaticbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectColliderStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Ferma le animazioni di Rect.",
    "search": "rectcolliderstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectColliderStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno)",
    "description": "Ferma in blocco i collider di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectcolliderstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectColor",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta il colore di Rect.",
    "search": "rectcolor rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectColorBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco il colore RGBA di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectcolorbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectColoring",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Cambia ciclicamente il colore di Rect.",
    "search": "rectcoloring rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectColoringBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno, arg5: puntatore a float, arg6: intero senza segno, arg7: intero senza segno)",
    "description": "Avvia in blocco il cambio ciclico di colore per Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectcoloringbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectColoringStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma il cambio ciclico di colore di Rect.",
    "search": "rectcoloringstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectColoringStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco le animazioni di colore di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectcoloringstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectCornerRadius",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta il raggio degli angoli di Rect.",
    "search": "rectcornerradius rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectDataBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Aggiorna in blocco Rect identificati da ID espliciti usando record compatti e una maschera dei campi.",
    "search": "rectdatabatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectDataBatchRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Aggiorna i campi di Rect con ID consecutivi usando record compatti e una maschera dei campi.",
    "search": "rectdatabatchrange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectDataBatchRangeSoA",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno)",
    "description": "Aggiorna in blocco Rect esistenti con array separati per posizione, dimensione e colore; la maschera seleziona i campi da applicare.",
    "search": "rectdatabatchrangesoa rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectDataBatchRangeXYFast",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: puntatore a float, arg6: intero senza segno)",
    "description": "Aggiorna in blocco Rect con ID consecutivi usando array X, Y e colori separati.",
    "search": "rectdatabatchrangexyfast rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectExists",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Controlla se esiste Rect.",
    "search": "rectexists rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectExistsBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno)",
    "description": "Controlla in blocco quali ID Rect esistono; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectexistsbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectExtrude",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Rect.",
    "search": "rectextrude rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectExtrudeBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectextrudebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectExtrudeRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'estrusione 2.5D consecutiva per Rect su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "rectextruderange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectFollow",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float)",
    "description": "Fa seguire un altro oggetto a Rect.",
    "search": "rectfollow rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectFollowBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Imposta in blocco gli oggetti da seguire per Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectfollowbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectGoTo",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float)",
    "description": "Sposta verso una destinazione Rect.",
    "search": "rectgoto rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectGoToBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Avvia in blocco il movimento di Rect verso le destinazioni indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectgotobatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectHide",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Nasconde Rect.",
    "search": "recthide rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectHideBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Nasconde in blocco gli elementi Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "recthidebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectHitTest",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero con segno)",
    "description": "Restituisce True se il punto in pixel interi tocca il Rect; ID o coordinate non validi restituiscono False.",
    "search": "recthittest rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectHitTestBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: puntatore a intero senza segno)",
    "description": "Verifica in blocco quali elementi Rect contengono i punti indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "recthittestbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectMaterial",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Imposta il materiale di Rect.",
    "search": "rectmaterial rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectMaterialBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Imposta in blocco il materiale grafico di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectmaterialbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectMaterialRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Imposta il materiale di Rect su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "rectmaterialrange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectMove",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Imposta la posizione di Rect.",
    "search": "rectmove rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectMoveBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco la posizione X/Y di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectmovebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectMoving",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float)",
    "description": "Avvia il movimento continuo di Rect.",
    "search": "rectmoving rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectMovingBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Avvia in blocco il movimento continuo di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectmovingbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectMovingStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma il movimento corrente di Rect.",
    "search": "rectmovingstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectMovingStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco il movimento continuo di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectmovingstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectPaletteBatchRangeXYFast",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: puntatore a float, arg6: intero senza segno)",
    "description": "Imposta in blocco il colore di Rect da una palette indicizzata, per ID espliciti o consecutivi.",
    "search": "rectpalettebatchrangexyfast rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectPaletteIsActive",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "()",
    "description": "Indica se è attiva la corsia GPU specializzata con palette Rect.",
    "search": "rectpaletteisactive rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectPathStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma il percorso di movimento di Rect.",
    "search": "rectpathstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectPathStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco i percorsi attivi di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectpathstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectRandomMove",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float)",
    "description": "Avvia un movimento casuale per Rect.",
    "search": "rectrandommove rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectRandomMoveBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Avvia in blocco un movimento casuale per Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectrandommovebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectRemove",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Rimuove Rect.",
    "search": "rectremove rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectRemoveBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Rimuove in blocco gli elementi Rect identificati dagli ID; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectremovebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectRotation",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta la rotazione di Rect.",
    "search": "rectrotation rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectRotationBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco la rotazione di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectrotationbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectRounded",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float, arg10: float)",
    "description": "Crea un rettangolo con angoli arrotondati e antialiasing.",
    "search": "rectrounded rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectRoundedBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno)",
    "description": "Crea o aggiorna in blocco Rect con raggio degli angoli e colori specifici.",
    "search": "rectroundedbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectScale",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float)",
    "description": "Applica fattori di scala X/Y al Rect mantenendone centro e rotazione.",
    "search": "rectscale rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectScaleBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco i fattori di scala X/Y di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectscalebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectShow",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Mostra Rect.",
    "search": "rectshow rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectShowBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Mostra in blocco gli elementi Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectshowbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectSize",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Imposta le dimensioni di Rect.",
    "search": "rectsize rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectSizeBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco larghezza e altezza di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectsizebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectSizing",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Anima il ridimensionamento di Rect.",
    "search": "rectsizing rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectSizingBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Anima in blocco le dimensioni di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectsizingbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectSizingStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma il ridimensionamento di Rect.",
    "search": "rectsizingstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectSizingStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco il ridimensionamento di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectsizingstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectSpace",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Esegue Space nella categoria Rettangoli; la firma mostra i parametri accettati.",
    "search": "rectspace rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectSpaceBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Crea o aggiorna un intervallo di Rect con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "rectspacebatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectSpaceRange",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Applica SpaceRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "rectspacerange rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma le animazioni di Rect.",
    "search": "rectstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco animazioni o movimenti di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectTransparency",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta la trasparenza di Rect.",
    "search": "recttransparency rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectTransparencyBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'alpha di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "recttransparencybatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectTransparencyTo",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float)",
    "description": "Anima la trasparenza di Rect.",
    "search": "recttransparencyto rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectTransparencyToBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Anima in blocco l'alpha di Rect verso il valore obiettivo; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "recttransparencytobatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectWindowCollider",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore, arg3: puntatore)",
    "description": "Registra una collisione tra Rect.",
    "search": "rectwindowcollider rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectWindowColliderBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore, arg4: puntatore, arg5: puntatore a intero senza segno)",
    "description": "Registra in blocco il contatto fra Rect e i bordi della finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectwindowcolliderbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectWindowColliderStop",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma le animazioni di Rect.",
    "search": "rectwindowcolliderstop rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectWindowColliderStopBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Rimuove in blocco il controllo dei bordi finestra da Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectwindowcolliderstopbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectWindowEdgeContact",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Controlla quali bordi della finestra tocca Rect.",
    "search": "rectwindowedgecontact rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectWindowEdgeContactBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Controlla in blocco quali bordi della finestra toccano gli elementi Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectwindowedgecontactbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectWindowOutOfBounds",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Legge il bounding box mondo di Rect.",
    "search": "rectwindowoutofbounds rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectWindowOutOfBoundsBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Controlla in blocco quali elementi Rect escono dalla finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectwindowoutofboundsbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectZ",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Imposta la profondità di disegno di Rect.",
    "search": "rectz rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "RectZBatch",
    "category": "Rettangoli",
    "module": "PBE_RECT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno)",
    "description": "Imposta in blocco la profondità di disegno di Rect; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "rectzbatch rettangoli rettangolo quadrato forma hitbox collisione bounds scala raggruppare tanti creare movimento colore dimensione"
  },
  {
    "name": "FText",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: float, y: float, text: str, font: str, size: float, r: float, g: float, b: float, a: float = 1.0) -> int",
    "description": "Crea una scritta con testo, font, dimensione e colore. Il font viene rasterizzato dal backend nativo.",
    "search": "ftext testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, xy, texts, font, size, colors) -> int",
    "description": "Crea o aggiorna più elementi Text con una sola chiamata. Gli array contengono ID, posizioni, dimensioni e proprietà visive nell'ordine della firma.",
    "search": "ftextbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextBatchRange",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, xy, texts, font, size, colors) -> int",
    "description": "Crea o aggiorna un intervallo di Text con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "ftextbatchrange testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextBounds",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int)",
    "description": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto del Text.",
    "search": "ftextbounds testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextCollider",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id, callback, color=None)",
    "description": "Registra una collisione tra Text.",
    "search": "ftextcollider testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextColliderBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids, callback, color=None)",
    "description": "Registra in blocco le collisioni degli elementi Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextcolliderbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextColliderStatic",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id, callback, color=None)",
    "description": "Registra una collisione con bersaglio statico per Text.",
    "search": "ftextcolliderstatic testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextColliderStaticBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids, callback, color=None)",
    "description": "Registra in blocco collisioni statiche per Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextcolliderstaticbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextColliderStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id)",
    "description": "Ferma le animazioni di Text.",
    "search": "ftextcolliderstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextColliderStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids)",
    "description": "Ferma in blocco i collider di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextcolliderstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextColor",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, r: float | None = None, g: float | None = None, b: float | None = None, a: float | None = None) -> int",
    "description": "Imposta il colore di Text.",
    "search": "ftextcolor testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextColorBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, colors, mask: int = 15) -> int",
    "description": "Imposta in blocco il colore RGBA di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextcolorbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextColoring",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, interval: float, colors) -> int",
    "description": "Cambia ciclicamente il colore di Text.",
    "search": "ftextcoloring testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextColoringBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, interval, colors, stagger: bool = False) -> int",
    "description": "Avvia in blocco il cambio ciclico di colore per Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextcoloringbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextColoringStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Ferma il cambio ciclico di colore di Text.",
    "search": "ftextcoloringstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextColoringStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Ferma in blocco le animazioni di colore di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextcoloringstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextContent",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, text: str) -> int",
    "description": "Cambia o legge il contenuto di Text.",
    "search": "ftextcontent testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextContentBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, texts) -> int",
    "description": "Aggiorna in blocco il contenuto testuale degli elementi Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextcontentbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextCounter",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, format: str, value: int = 0) -> int",
    "description": "Imposta il contatore Text.",
    "search": "ftextcounter testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextCounterAdd",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, amount: int = 1) -> int",
    "description": "Incrementa il contatore Text.",
    "search": "ftextcounteradd testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextCounterAddBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, amount=1) -> int",
    "description": "Incrementa in blocco i contatori indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextcounteraddbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextCounterBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, format, value=0) -> int",
    "description": "Imposta in blocco i valori dei contatori indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextcounterbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextDataBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, data, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna in blocco Text identificati da ID espliciti usando record compatti e una maschera dei campi.",
    "search": "ftextdatabatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextDataBatchRange",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, data, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna i campi di Text con ID consecutivi usando record compatti e una maschera dei campi.",
    "search": "ftextdatabatchrange testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextDataBatchRangeSoA",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, xy=None, sizes=None, colors=None, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna in blocco Text esistenti con array separati per posizione, dimensione e colore; la maschera seleziona i campi da applicare.",
    "search": "ftextdatabatchrangesoa testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextDataBatchRangeXYFast",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, x, y, colors) -> int",
    "description": "Aggiorna in blocco Text con ID consecutivi usando array X, Y e colori separati.",
    "search": "ftextdatabatchrangexyfast testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextExists",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> bool",
    "description": "Controlla se esiste Text.",
    "search": "ftextexists testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextExistsBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> list[bool] | int",
    "description": "Controlla in blocco quali ID Text esistono; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextexistsbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextExtrude",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, height: float, lean_x: float = 0.0, shade_front: float = 0.62, shade_side: float = 0.45, bevel: float = 0.35) -> int",
    "description": "Imposta l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Text.",
    "search": "ftextextrude testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextExtrudeBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, extrudes) -> int",
    "description": "Imposta in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextextrudebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextExtrudeRange",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, extrudes) -> int",
    "description": "Imposta in blocco l'estrusione 2.5D consecutiva per Text su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "ftextextruderange testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextFollow",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id1: int, id2: int, mask: int, speed: float) -> int",
    "description": "Fa seguire un altro oggetto a Text.",
    "search": "ftextfollow testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextFollowBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, targets, mask: int, speeds) -> int",
    "description": "Imposta in blocco gli oggetti da seguire per Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextfollowbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextGoTo",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id1: int, id2: int, mask: int, speed: float) -> int",
    "description": "Sposta verso una destinazione Text.",
    "search": "ftextgoto testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextGoToBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, targets, mask: int, speeds) -> int",
    "description": "Avvia in blocco il movimento di Text verso le destinazioni indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextgotobatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextHide",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Nasconde Text.",
    "search": "ftexthide testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextHideBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Nasconde in blocco gli elementi Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftexthidebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextHitTest",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: int, y: int) -> bool",
    "description": "Restituisce True se il punto in pixel interi tocca i glifi visibili; ID o coordinate non validi restituiscono False.",
    "search": "ftexthittest testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextHitTestBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, x, y=None) -> list[bool] | int",
    "description": "Verifica in blocco quali elementi Text contengono i punti indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftexthittestbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextMaterial",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, value)",
    "description": "Imposta il materiale di Text.",
    "search": "ftextmaterial testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextMaterialBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, values)",
    "description": "Imposta in blocco il materiale grafico di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextmaterialbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextMaterialRange",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id, count, values)",
    "description": "Imposta il materiale di Text su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "ftextmaterialrange testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextMove",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: float | None = None, y: float | None = None) -> int",
    "description": "Imposta la posizione di Text.",
    "search": "ftextmove testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextMoveBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, xy, mask: int = 3) -> int",
    "description": "Imposta in blocco la posizione X/Y di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextmovebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextMoving",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int, speed: float) -> int",
    "description": "Avvia il movimento continuo di Text.",
    "search": "ftextmoving testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextMovingBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int, speeds) -> int",
    "description": "Avvia in blocco il movimento continuo di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextmovingbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextMovingStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int = 3) -> int",
    "description": "Ferma il movimento corrente di Text.",
    "search": "ftextmovingstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextMovingStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int = 3) -> int",
    "description": "Ferma in blocco il movimento continuo di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextmovingstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextPathStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Ferma il percorso di movimento di Text.",
    "search": "ftextpathstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextPathStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Ferma in blocco i percorsi attivi di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextpathstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextRandomMove",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int, speed: float) -> int",
    "description": "Avvia un movimento casuale per Text.",
    "search": "ftextrandommove testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextRandomMoveBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int, speeds) -> int",
    "description": "Avvia in blocco un movimento casuale per Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextrandommovebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextRemove",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Rimuove Text.",
    "search": "ftextremove testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextRemoveBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Rimuove in blocco gli elementi Text identificati dagli ID; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextremovebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextRotation",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, degrees: float) -> int",
    "description": "Imposta la rotazione di Text.",
    "search": "ftextrotation testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextRotationBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, degrees) -> int",
    "description": "Imposta in blocco la rotazione di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextrotationbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextScale",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, factor: float) -> int",
    "description": "Applica fattori di scala X/Y al Text.",
    "search": "ftextscale testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextScaleBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, factors) -> int",
    "description": "Imposta in blocco i fattori di scala X/Y di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextscalebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextShow",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Mostra Text.",
    "search": "ftextshow testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextShowBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Mostra in blocco gli elementi Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextshowbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextSize",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, size: float) -> int",
    "description": "Imposta le dimensioni di Text.",
    "search": "ftextsize testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextSizeBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, sizes) -> int",
    "description": "Imposta in blocco larghezza e altezza di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextsizebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextSizing",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, speed: float) -> int",
    "description": "Anima il ridimensionamento di Text.",
    "search": "ftextsizing testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextSizingBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, speeds) -> int",
    "description": "Anima in blocco le dimensioni di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextsizingbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextSizingStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Ferma il ridimensionamento di Text.",
    "search": "ftextsizingstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextSizingStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Ferma in blocco il ridimensionamento di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextsizingstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextSpace",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, value)",
    "description": "Esegue Space nella categoria Testo; la firma mostra i parametri accettati.",
    "search": "ftextspace testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextSpaceBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, values)",
    "description": "Crea o aggiorna un intervallo di Text con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "ftextspacebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextSpaceRange",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id, count, values)",
    "description": "Applica SpaceRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "ftextspacerange testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int = 3) -> int",
    "description": "Ferma le animazioni di Text.",
    "search": "ftextstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int = 3) -> int",
    "description": "Ferma in blocco animazioni o movimenti di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextTransparency",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, alpha: float) -> int",
    "description": "Imposta la trasparenza di Text.",
    "search": "ftexttransparency testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextTransparencyBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, alphas) -> int",
    "description": "Imposta in blocco l'alpha di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftexttransparencybatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextTransparencyTo",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, max_alpha: float, speed: float) -> int",
    "description": "Anima la trasparenza di Text.",
    "search": "ftexttransparencyto testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextTransparencyToBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, max_alpha_speed) -> int",
    "description": "Anima in blocco l'alpha di Text verso il valore obiettivo; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftexttransparencytobatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextWindowCollider",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, window, callback)",
    "description": "Registra una collisione tra Text.",
    "search": "ftextwindowcollider testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextWindowColliderBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, window, callback)",
    "description": "Registra in blocco il contatto fra Text e i bordi della finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextwindowcolliderbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextWindowColliderStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Ferma le animazioni di Text.",
    "search": "ftextwindowcolliderstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextWindowColliderStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Rimuove in blocco il controllo dei bordi finestra da Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextwindowcolliderstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextWindowEdgeContact",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Controlla quali bordi della finestra tocca Text.",
    "search": "ftextwindowedgecontact testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextWindowEdgeContactBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali bordi della finestra toccano gli elementi Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextwindowedgecontactbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextWindowOutOfBounds",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Legge il bounding box mondo di Text.",
    "search": "ftextwindowoutofbounds testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextWindowOutOfBoundsBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali elementi Text escono dalla finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextwindowoutofboundsbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextZ",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, z: int) -> int",
    "description": "Imposta la profondità di disegno di Text.",
    "search": "ftextz testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FTextZBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, z_values) -> int",
    "description": "Imposta in blocco la profondità di disegno di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "ftextzbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "Text",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: stringa wide, arg5: stringa wide, arg6: float, arg7: float, arg8: float, arg9: float, arg10: float)",
    "description": "Crea una scritta con testo, font, dimensione e colore. Il font viene rasterizzato dal backend nativo.",
    "search": "text testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a stringa wide, arg5: intero senza segno, arg6: puntatore a stringa wide, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno, arg10: puntatore a float, arg11: intero senza segno)",
    "description": "Crea o aggiorna più elementi Text con una sola chiamata. Gli array contengono ID, posizioni, dimensioni e proprietà visive nell'ordine della firma.",
    "search": "textbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextBatchRange",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a stringa wide, arg5: intero senza segno, arg6: puntatore a stringa wide, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno, arg10: puntatore a float, arg11: intero senza segno)",
    "description": "Crea o aggiorna un intervallo di Text con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "textbatchrange testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextBounds",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a float, arg3: puntatore a float, arg4: puntatore a float, arg5: puntatore a float)",
    "description": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto del Text.",
    "search": "textbounds testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextCollider",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: puntatore)",
    "description": "Registra una collisione tra Text.",
    "search": "textcollider testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextColliderBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: puntatore, arg10: puntatore a intero senza segno)",
    "description": "Registra in blocco le collisioni degli elementi Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textcolliderbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextColliderStatic",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: puntatore)",
    "description": "Registra una collisione con bersaglio statico per Text.",
    "search": "textcolliderstatic testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextColliderStaticBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: puntatore, arg10: puntatore a intero senza segno)",
    "description": "Registra in blocco collisioni statiche per Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textcolliderstaticbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextColliderStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Ferma le animazioni di Text.",
    "search": "textcolliderstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextColliderStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno)",
    "description": "Ferma in blocco i collider di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textcolliderstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextColor",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta il colore di Text.",
    "search": "textcolor testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextColorBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco il colore RGBA di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textcolorbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextColoring",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Cambia ciclicamente il colore di Text.",
    "search": "textcoloring testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextColoringBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno, arg5: puntatore a float, arg6: intero senza segno, arg7: intero senza segno)",
    "description": "Avvia in blocco il cambio ciclico di colore per Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textcoloringbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextColoringStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma il cambio ciclico di colore di Text.",
    "search": "textcoloringstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextColoringStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco le animazioni di colore di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textcoloringstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextContent",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: stringa wide)",
    "description": "Cambia o legge il contenuto di Text.",
    "search": "textcontent testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextContentBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a stringa wide, arg4: intero senza segno)",
    "description": "Aggiorna in blocco il contenuto testuale degli elementi Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textcontentbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextCounter",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: stringa wide, arg3: intero con segno)",
    "description": "Imposta il contatore Text.",
    "search": "textcounter testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextCounterAdd",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Incrementa il contatore Text.",
    "search": "textcounteradd testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextCounterAddBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno)",
    "description": "Incrementa in blocco i contatori indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textcounteraddbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextCounterBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a stringa wide, arg4: intero senza segno, arg5: puntatore a intero con segno, arg6: intero senza segno)",
    "description": "Imposta in blocco i valori dei contatori indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textcounterbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextDataBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Aggiorna in blocco Text identificati da ID espliciti usando record compatti e una maschera dei campi.",
    "search": "textdatabatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextDataBatchRange",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Aggiorna i campi di Text con ID consecutivi usando record compatti e una maschera dei campi.",
    "search": "textdatabatchrange testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextDataBatchRangeSoA",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno)",
    "description": "Aggiorna in blocco Text esistenti con array separati per posizione, dimensione e colore; la maschera seleziona i campi da applicare.",
    "search": "textdatabatchrangesoa testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextDataBatchRangeXYFast",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: puntatore a float, arg6: intero senza segno)",
    "description": "Aggiorna in blocco Text con ID consecutivi usando array X, Y e colori separati.",
    "search": "textdatabatchrangexyfast testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextExists",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Controlla se esiste Text.",
    "search": "textexists testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextExistsBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno)",
    "description": "Controlla in blocco quali ID Text esistono; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textexistsbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextExtrude",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Text.",
    "search": "textextrude testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextExtrudeBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textextrudebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextExtrudeRange",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'estrusione 2.5D consecutiva per Text su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "textextruderange testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextFollow",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float)",
    "description": "Fa seguire un altro oggetto a Text.",
    "search": "textfollow testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextFollowBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Imposta in blocco gli oggetti da seguire per Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textfollowbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextGoTo",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float)",
    "description": "Sposta verso una destinazione Text.",
    "search": "textgoto testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextGoToBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Avvia in blocco il movimento di Text verso le destinazioni indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textgotobatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextHide",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Nasconde Text.",
    "search": "texthide testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextHideBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Nasconde in blocco gli elementi Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "texthidebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextHitTest",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero con segno)",
    "description": "Restituisce True se il punto in pixel interi tocca i glifi visibili; ID o coordinate non validi restituiscono False.",
    "search": "texthittest testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextHitTestBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: puntatore a intero senza segno)",
    "description": "Verifica in blocco quali elementi Text contengono i punti indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "texthittestbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextMaterial",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Imposta il materiale di Text.",
    "search": "textmaterial testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextMaterialBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Imposta in blocco il materiale grafico di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textmaterialbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextMaterialRange",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Imposta il materiale di Text su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "textmaterialrange testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextMove",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Imposta la posizione di Text.",
    "search": "textmove testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextMoveBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco la posizione X/Y di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textmovebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextMoving",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float)",
    "description": "Avvia il movimento continuo di Text.",
    "search": "textmoving testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextMovingBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Avvia in blocco il movimento continuo di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textmovingbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextMovingStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma il movimento corrente di Text.",
    "search": "textmovingstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextMovingStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco il movimento continuo di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textmovingstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextPathStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma il percorso di movimento di Text.",
    "search": "textpathstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextPathStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco i percorsi attivi di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textpathstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextRandomMove",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float)",
    "description": "Avvia un movimento casuale per Text.",
    "search": "textrandommove testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextRandomMoveBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Avvia in blocco un movimento casuale per Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textrandommovebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextRemove",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Rimuove Text.",
    "search": "textremove testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextRemoveBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Rimuove in blocco gli elementi Text identificati dagli ID; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textremovebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextRotation",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta la rotazione di Text.",
    "search": "textrotation testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextRotationBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco la rotazione di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textrotationbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextScale",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Applica fattori di scala X/Y al Text.",
    "search": "textscale testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextScaleBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco i fattori di scala X/Y di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textscalebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextShow",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Mostra Text.",
    "search": "textshow testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextShowBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Mostra in blocco gli elementi Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textshowbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextSize",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta le dimensioni di Text.",
    "search": "textsize testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextSizeBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco larghezza e altezza di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textsizebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextSizing",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Anima il ridimensionamento di Text.",
    "search": "textsizing testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextSizingBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Anima in blocco le dimensioni di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textsizingbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextSizingStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma il ridimensionamento di Text.",
    "search": "textsizingstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextSizingStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco il ridimensionamento di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textsizingstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextSpace",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Esegue Space nella categoria Testo; la firma mostra i parametri accettati.",
    "search": "textspace testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextSpaceBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Crea o aggiorna un intervallo di Text con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "textspacebatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextSpaceRange",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Applica SpaceRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "textspacerange testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma le animazioni di Text.",
    "search": "textstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco animazioni o movimenti di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextTransparency",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta la trasparenza di Text.",
    "search": "texttransparency testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextTransparencyBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'alpha di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "texttransparencybatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextTransparencyTo",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float)",
    "description": "Anima la trasparenza di Text.",
    "search": "texttransparencyto testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextTransparencyToBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Anima in blocco l'alpha di Text verso il valore obiettivo; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "texttransparencytobatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextWindowCollider",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore, arg3: puntatore)",
    "description": "Registra una collisione tra Text.",
    "search": "textwindowcollider testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextWindowColliderBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore, arg4: puntatore, arg5: puntatore a intero senza segno)",
    "description": "Registra in blocco il contatto fra Text e i bordi della finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textwindowcolliderbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextWindowColliderStop",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma le animazioni di Text.",
    "search": "textwindowcolliderstop testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextWindowColliderStopBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Rimuove in blocco il controllo dei bordi finestra da Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textwindowcolliderstopbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextWindowEdgeContact",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Controlla quali bordi della finestra tocca Text.",
    "search": "textwindowedgecontact testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextWindowEdgeContactBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Controlla in blocco quali bordi della finestra toccano gli elementi Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textwindowedgecontactbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextWindowOutOfBounds",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Legge il bounding box mondo di Text.",
    "search": "textwindowoutofbounds testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextWindowOutOfBoundsBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Controlla in blocco quali elementi Text escono dalla finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textwindowoutofboundsbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextZ",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Imposta la profondità di disegno di Text.",
    "search": "textz testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "TextZBatch",
    "category": "Testo",
    "module": "PBE_TEXT",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno)",
    "description": "Imposta in blocco la profondità di disegno di Text; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "textzbatch testo scritta font glifi contatore bounds scala testo messaggio"
  },
  {
    "name": "FSprite",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: float, y: float, path, w: float = -1.0, h: float = -1.0, color=(1.0, 1.0, 1.0, 1.0)) -> int",
    "description": "Crea uno Sprite da un percorso immagine o da una texture già caricata.",
    "search": "fsprite sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, xy, wh, paths, colors) -> int",
    "description": "Crea o aggiorna più elementi Sprite con una sola chiamata. Gli array contengono ID, posizioni, dimensioni e proprietà visive nell'ordine della firma.",
    "search": "fspritebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteBatchRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, xy, wh, paths, colors) -> int",
    "description": "Crea o aggiorna un intervallo di Sprite con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "fspritebatchrange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteBatchRangeXYFast",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, x, y, size, tex_id: int, colors) -> int",
    "description": "Crea o aggiorna un intervallo di Sprite con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "fspritebatchrangexyfast sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteBorrowRangeXYC",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, x, y, rgba8) -> int",
    "description": "Crea o aggiorna un intervallo contiguo di Sprite usando buffer nativi presi in prestito; mantienili validi per tutta la chiamata.",
    "search": "fspriteborrowrangexyc sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteBounds",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int)",
    "description": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto dello Sprite.",
    "search": "fspritebounds sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteCollider",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id, callback, color=None)",
    "description": "Registra una collisione tra Sprite.",
    "search": "fspritecollider sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteColliderBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids, callback, color=None)",
    "description": "Registra in blocco le collisioni degli elementi Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritecolliderbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteColliderStatic",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id, callback, color=None)",
    "description": "Registra una collisione con bersaglio statico per Sprite.",
    "search": "fspritecolliderstatic sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteColliderStaticBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids, callback, color=None)",
    "description": "Registra in blocco collisioni statiche per Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritecolliderstaticbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteColliderStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id)",
    "description": "Ferma le animazioni di Sprite.",
    "search": "fspritecolliderstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteColliderStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids)",
    "description": "Ferma in blocco i collider di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritecolliderstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteColor",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, r: float | None = None, g: float | None = None, b: float | None = None, a: float | None = None) -> int",
    "description": "Imposta il colore di Sprite.",
    "search": "fspritecolor sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteColorBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, colors, mask: int = 15) -> int",
    "description": "Imposta in blocco il colore RGBA di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritecolorbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteColoring",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, interval: float, colors) -> int",
    "description": "Cambia ciclicamente il colore di Sprite.",
    "search": "fspritecoloring sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteColoringBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, interval, colors, stagger: bool = False) -> int",
    "description": "Avvia in blocco il cambio ciclico di colore per Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritecoloringbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteColoringStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Ferma il cambio ciclico di colore di Sprite.",
    "search": "fspritecoloringstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteColoringStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Ferma in blocco le animazioni di colore di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritecoloringstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteCrop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: float, y: float, w: float, h: float) -> int",
    "description": "Limita la porzione visibile dello Sprite usando coordinate (x, y, w, h) in pixel della texture.",
    "search": "fspritecrop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteCropBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, crops) -> int",
    "description": "Imposta in blocco le aree di ritaglio della texture (x, y, w, h in pixel) per Sprite.",
    "search": "fspritecropbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteDataBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, data, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna in blocco Sprite identificati da ID espliciti usando record compatti e una maschera dei campi.",
    "search": "fspritedatabatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteDataBatchRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, data, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna i campi di Sprite con ID consecutivi usando record compatti e una maschera dei campi.",
    "search": "fspritedatabatchrange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteDataBatchRangeSoA",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, xy=None, wh=None, colors=None, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna in blocco Sprite esistenti con array separati per posizione, dimensione e colore; la maschera seleziona i campi da applicare.",
    "search": "fspritedatabatchrangesoa sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteDataBatchRangeXYFast",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, x, y, colors) -> int",
    "description": "Aggiorna in blocco Sprite con ID consecutivi usando array X, Y e colori separati.",
    "search": "fspritedatabatchrangexyfast sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteExists",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> bool",
    "description": "Controlla se esiste Sprite.",
    "search": "fspriteexists sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteExistsBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali ID Sprite esistono; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspriteexistsbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteExtrude",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, height: float, lean_x: float = 0.0, shade_front: float = 0.62, shade_side: float = 0.45, bevel: float = 0.35) -> int",
    "description": "Imposta l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Sprite.",
    "search": "fspriteextrude sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteExtrudeBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, extrudes) -> int",
    "description": "Imposta in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspriteextrudebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteExtrudeRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, extrudes) -> int",
    "description": "Imposta in blocco l'estrusione 2.5D consecutiva per Sprite su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "fspriteextruderange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteFlags",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int, flags: int) -> int",
    "description": "Imposta i flag di rendering dello Sprite, come flip orizzontale o verticale.",
    "search": "fspriteflags sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteFlagsBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, flags, mask: int) -> int",
    "description": "Aggiorna in blocco i flag grafici di Sprite selezionati dalla maschera.",
    "search": "fspriteflagsbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteFollow",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, target_id: int, mask: int, speed: float) -> int",
    "description": "Fa seguire un altro oggetto a Sprite.",
    "search": "fspritefollow sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteFollowBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, targets, mask: int, speeds) -> int",
    "description": "Imposta in blocco gli oggetti da seguire per Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritefollowbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteGoTo",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, target_id: int, mask: int, speed: float) -> int",
    "description": "Sposta verso una destinazione Sprite.",
    "search": "fspritegoto sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteGoToBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, targets, mask: int, speeds) -> int",
    "description": "Avvia in blocco il movimento di Sprite verso le destinazioni indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritegotobatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteHide",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Nasconde Sprite.",
    "search": "fspritehide sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteHideBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Nasconde in blocco gli elementi Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritehidebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteHitTest",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: int, y: int) -> bool",
    "description": "Restituisce True se il punto in pixel interi tocca lo Sprite; ID o coordinate non validi restituiscono False.",
    "search": "fspritehittest sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteHitTestBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, x, y=None)",
    "description": "Verifica in blocco quali elementi Sprite contengono i punti indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritehittestbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteImage",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, path) -> int",
    "description": "Carica un'immagine da file e sostituisce la texture associata allo Sprite.",
    "search": "fspriteimage sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteImageBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, paths) -> int",
    "description": "Carica e sostituisce in blocco le texture degli Sprite dai percorsi file indicati.",
    "search": "fspriteimagebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteImageSize",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(tex_id: int)",
    "description": "Legge le dimensioni originali di Sprite.",
    "search": "fspriteimagesize sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteLoad",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(path) -> int",
    "description": "Carica una texture PNG o JPEG e restituisce il suo ID; l'asset può essere riutilizzato da più Sprite.",
    "search": "fspriteload sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteLoadMemory",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(data) -> int",
    "description": "Carica Sprite.",
    "search": "fspriteloadmemory sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteLoadRGBA",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(rgba, width: int, height: int, stride: int = 0) -> int",
    "description": "Carica Sprite.",
    "search": "fspriteloadrgba sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteMaterial",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, value)",
    "description": "Imposta il materiale di Sprite.",
    "search": "fspritematerial sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteMaterialBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, values)",
    "description": "Imposta in blocco il materiale grafico di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritematerialbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteMaterialRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id, count, values)",
    "description": "Imposta il materiale di Sprite su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "fspritematerialrange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteMove",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: float | None = None, y: float | None = None) -> int",
    "description": "Imposta la posizione di Sprite.",
    "search": "fspritemove sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteMoveBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, xy, mask: int = 3) -> int",
    "description": "Imposta in blocco la posizione X/Y di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritemovebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteMoving",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int, speed: float) -> int",
    "description": "Avvia il movimento continuo di Sprite.",
    "search": "fspritemoving sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteMovingBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int, speeds) -> int",
    "description": "Avvia in blocco il movimento continuo di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritemovingbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteMovingStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int = 3) -> int",
    "description": "Ferma il movimento corrente di Sprite.",
    "search": "fspritemovingstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteMovingStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int = 3) -> int",
    "description": "Ferma in blocco il movimento continuo di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritemovingstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteNormalMap",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, normal_tex_id: int = -1) -> int",
    "description": "Esegue NormalMap nella categoria Sprite e texture; la firma mostra i parametri accettati.",
    "search": "fspritenormalmap sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteNormalMapBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, normal_tex_ids) -> int",
    "description": "Crea o aggiorna un intervallo di Sprite con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "fspritenormalmapbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteNormalMapLoad",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(path) -> int",
    "description": "Carica Sprite.",
    "search": "fspritenormalmapload sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteNormalMapLoadMemory",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(data) -> int",
    "description": "Carica Sprite.",
    "search": "fspritenormalmaploadmemory sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteNormalMapLoadRGBA",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(rgba, width: int, height: int, stride: int = 0) -> int",
    "description": "Carica Sprite.",
    "search": "fspritenormalmaploadrgba sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteNormalMapRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, normal_tex_id: int = -1) -> int",
    "description": "Applica NormalMapRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "fspritenormalmaprange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpritePathStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Ferma il percorso di movimento di Sprite.",
    "search": "fspritepathstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpritePathStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Ferma in blocco i percorsi attivi di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritepathstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteRandomMove",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int, speed: float) -> int",
    "description": "Avvia un movimento casuale per Sprite.",
    "search": "fspriterandommove sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteRandomMoveBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int, speeds) -> int",
    "description": "Avvia in blocco un movimento casuale per Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspriterandommovebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteRemove",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Rimuove Sprite.",
    "search": "fspriteremove sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteRemoveBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Rimuove in blocco gli elementi Sprite identificati dagli ID; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspriteremovebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteRotation",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, degrees: float) -> int",
    "description": "Imposta la rotazione di Sprite.",
    "search": "fspriterotation sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteRotationBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, degrees) -> int",
    "description": "Imposta in blocco la rotazione di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspriterotationbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteScale",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, sx: float, sy: float | None = None) -> int",
    "description": "Applica fattori di scala X/Y allo Sprite.",
    "search": "fspritescale sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteScaleBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, sxy) -> int",
    "description": "Imposta in blocco i fattori di scala X/Y di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritescalebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteSetTex",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, tex_id: int) -> int",
    "description": "Sostituisce la texture di Sprite.",
    "search": "fspritesettex sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteSetTexBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, tex_ids) -> int",
    "description": "Crea o aggiorna in blocco Sprite associando a ciascun elemento la propria texture.",
    "search": "fspritesettexbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteShow",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Mostra Sprite.",
    "search": "fspriteshow sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteShowBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Mostra in blocco gli elementi Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspriteshowbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteSize",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, w: float | None = None, h: float | None = None) -> int",
    "description": "Imposta le dimensioni di Sprite.",
    "search": "fspritesize sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteSizeBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, wh, mask: int = 3) -> int",
    "description": "Imposta in blocco larghezza e altezza di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritesizebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteSizing",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, w: float | None = None, h: float | None = None) -> int",
    "description": "Anima il ridimensionamento di Sprite.",
    "search": "fspritesizing sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteSizingBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, swsh, mask: int = 3) -> int",
    "description": "Anima in blocco le dimensioni di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritesizingbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteSizingStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int = 3) -> int",
    "description": "Ferma il ridimensionamento di Sprite.",
    "search": "fspritesizingstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteSizingStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int = 3) -> int",
    "description": "Ferma in blocco il ridimensionamento di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritesizingstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteSpace",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, value)",
    "description": "Esegue Space nella categoria Sprite e texture; la firma mostra i parametri accettati.",
    "search": "fspritespace sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteSpaceBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, values)",
    "description": "Crea o aggiorna un intervallo di Sprite con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "fspritespacebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteSpaceRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id, count, values)",
    "description": "Applica SpaceRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "fspritespacerange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int = 3) -> int",
    "description": "Ferma le animazioni di Sprite.",
    "search": "fspritestop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int = 3) -> int",
    "description": "Ferma in blocco animazioni o movimenti di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritestopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteTex",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: float, y: float, tex_id: int, w: float = -1.0, h: float = -1.0, color=(1.0, 1.0, 1.0, 1.0)) -> int",
    "description": "Crea uno Sprite usando l'ID di una texture caricata in precedenza.",
    "search": "fspritetex sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteTexBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, xy, wh, tex_ids, colors) -> int",
    "description": "Crea o aggiorna in blocco Sprite associando a ciascun elemento la propria texture.",
    "search": "fspritetexbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteTexBatchRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, xy, wh, tex_ids, colors) -> int",
    "description": "Crea o aggiorna un intervallo di Sprite con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "fspritetexbatchrange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteTransparency",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, alpha: float) -> int",
    "description": "Imposta la trasparenza di Sprite.",
    "search": "fspritetransparency sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteTransparencyBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, alphas) -> int",
    "description": "Imposta in blocco l'alpha di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritetransparencybatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteTransparencyTo",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, alpha: float, speed: float) -> int",
    "description": "Anima la trasparenza di Sprite.",
    "search": "fspritetransparencyto sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteTransparencyToBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, alpha_speed) -> int",
    "description": "Anima in blocco l'alpha di Sprite verso il valore obiettivo; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritetransparencytobatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteUnload",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(tex_id: int) -> int",
    "description": "Libera Sprite.",
    "search": "fspriteunload sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteUv",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, u0: float, v0: float, u1: float, v1: float) -> int",
    "description": "Imposta il rettangolo UV della texture usato dallo Sprite.",
    "search": "fspriteuv sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteUV",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, u0: float, v0: float, u1: float, v1: float) -> int",
    "description": "Alias compatibile per impostare il rettangolo UV della texture dello Sprite.",
    "search": "fspriteuv sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteUvBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, uv) -> int",
    "description": "Imposta in blocco le coordinate UV delle texture per Sprite.",
    "search": "fspriteuvbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteWindowCollider",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, window, callback)",
    "description": "Registra una collisione tra Sprite.",
    "search": "fspritewindowcollider sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteWindowColliderBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, window, callback)",
    "description": "Registra in blocco il contatto fra Sprite e i bordi della finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritewindowcolliderbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteWindowColliderStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Ferma le animazioni di Sprite.",
    "search": "fspritewindowcolliderstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteWindowColliderStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Rimuove in blocco il controllo dei bordi finestra da Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritewindowcolliderstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteWindowEdgeContact",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Controlla quali bordi della finestra tocca Sprite.",
    "search": "fspritewindowedgecontact sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteWindowEdgeContactBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali bordi della finestra toccano gli elementi Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritewindowedgecontactbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteWindowOutOfBounds",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Legge il bounding box mondo di Sprite.",
    "search": "fspritewindowoutofbounds sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteWindowOutOfBoundsBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali elementi Sprite escono dalla finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritewindowoutofboundsbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteZ",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, z: int) -> int",
    "description": "Imposta la profondità di disegno di Sprite.",
    "search": "fspritez sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FSpriteZBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, z_values) -> int",
    "description": "Imposta in blocco la profondità di disegno di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fspritezbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "Sprite",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: stringa wide, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float, arg10: float)",
    "description": "Crea uno Sprite da un percorso immagine o da una texture già caricata.",
    "search": "sprite sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a stringa wide, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno)",
    "description": "Crea o aggiorna più elementi Sprite con una sola chiamata. Gli array contengono ID, posizioni, dimensioni e proprietà visive nell'ordine della firma.",
    "search": "spritebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteBatchRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a stringa wide, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno)",
    "description": "Crea o aggiorna un intervallo di Sprite con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "spritebatchrange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteBatchRangeXYFast",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: float, arg6: float, arg7: intero con segno, arg8: puntatore a float, arg9: intero senza segno)",
    "description": "Crea o aggiorna un intervallo di Sprite con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "spritebatchrangexyfast sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteBorrowRangeXYC",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: puntatore a intero senza segno)",
    "description": "Crea o aggiorna un intervallo contiguo di Sprite usando buffer nativi presi in prestito; mantienili validi per tutta la chiamata.",
    "search": "spriteborrowrangexyc sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteBounds",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a float, arg3: puntatore a float, arg4: puntatore a float, arg5: puntatore a float)",
    "description": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto dello Sprite.",
    "search": "spritebounds sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteCollider",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: puntatore)",
    "description": "Registra una collisione tra Sprite.",
    "search": "spritecollider sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteColliderBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: puntatore, arg10: puntatore a intero senza segno)",
    "description": "Registra in blocco le collisioni degli elementi Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritecolliderbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteColliderStatic",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: puntatore)",
    "description": "Registra una collisione con bersaglio statico per Sprite.",
    "search": "spritecolliderstatic sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteColliderStaticBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: puntatore, arg10: puntatore a intero senza segno)",
    "description": "Registra in blocco collisioni statiche per Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritecolliderstaticbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteColliderStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Ferma le animazioni di Sprite.",
    "search": "spritecolliderstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteColliderStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno)",
    "description": "Ferma in blocco i collider di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritecolliderstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteColor",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta il colore di Sprite.",
    "search": "spritecolor sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteColorBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco il colore RGBA di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritecolorbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteColoring",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Cambia ciclicamente il colore di Sprite.",
    "search": "spritecoloring sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteColoringBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno, arg5: puntatore a float, arg6: intero senza segno, arg7: intero senza segno)",
    "description": "Avvia in blocco il cambio ciclico di colore per Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritecoloringbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteColoringStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma il cambio ciclico di colore di Sprite.",
    "search": "spritecoloringstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteColoringStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco le animazioni di colore di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritecoloringstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteCrop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float)",
    "description": "Limita la porzione visibile dello Sprite usando coordinate (x, y, w, h) in pixel della texture (ABI nativa MAX).",
    "search": "spritecrop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteCropBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco le aree di ritaglio della texture (x, y, w, h in pixel) per Sprite.",
    "search": "spritecropbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteDataBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Aggiorna in blocco Sprite identificati da ID espliciti usando record compatti e una maschera dei campi.",
    "search": "spritedatabatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteDataBatchRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Aggiorna i campi di Sprite con ID consecutivi usando record compatti e una maschera dei campi.",
    "search": "spritedatabatchrange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteDataBatchRangeSoA",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno)",
    "description": "Aggiorna in blocco Sprite esistenti con array separati per posizione, dimensione e colore; la maschera seleziona i campi da applicare.",
    "search": "spritedatabatchrangesoa sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteDataBatchRangeXYFast",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: puntatore a float, arg6: intero senza segno)",
    "description": "Aggiorna in blocco Sprite con ID consecutivi usando array X, Y e colori separati.",
    "search": "spritedatabatchrangexyfast sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteExists",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Controlla se esiste Sprite.",
    "search": "spriteexists sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteExistsBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno)",
    "description": "Controlla in blocco quali ID Sprite esistono; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spriteexistsbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteExtrude",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Sprite.",
    "search": "spriteextrude sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteExtrudeBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spriteextrudebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteExtrudeRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'estrusione 2.5D consecutiva per Sprite su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "spriteextruderange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteFlags",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Imposta i flag di rendering dello Sprite, come flip orizzontale o verticale.",
    "search": "spriteflags sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteFlagsBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a intero senza segno, arg5: intero senza segno)",
    "description": "Aggiorna in blocco i flag grafici di Sprite selezionati dalla maschera.",
    "search": "spriteflagsbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteFollow",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float)",
    "description": "Fa seguire un altro oggetto a Sprite.",
    "search": "spritefollow sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteFollowBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Imposta in blocco gli oggetti da seguire per Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritefollowbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteGoTo",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float)",
    "description": "Sposta verso una destinazione Sprite.",
    "search": "spritegoto sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteGoToBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Avvia in blocco il movimento di Sprite verso le destinazioni indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritegotobatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteHide",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Nasconde Sprite.",
    "search": "spritehide sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteHideBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Nasconde in blocco gli elementi Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritehidebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteHitTest",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero con segno)",
    "description": "Restituisce True se il punto in pixel interi tocca lo Sprite; ID o coordinate non validi restituiscono False.",
    "search": "spritehittest sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteHitTestBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: puntatore a intero senza segno)",
    "description": "Verifica in blocco quali elementi Sprite contengono i punti indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritehittestbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteImage",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: stringa wide)",
    "description": "Carica e sostituisce la texture dello Sprite dal percorso file indicato (ABI nativa MAX).",
    "search": "spriteimage sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteImageBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a stringa wide, arg4: intero senza segno)",
    "description": "Carica e sostituisce in blocco le texture degli Sprite da percorsi file (ABI nativa MAX).",
    "search": "spriteimagebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteImageSize",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a intero senza segno, arg3: puntatore a intero senza segno)",
    "description": "Legge le dimensioni originali di Sprite.",
    "search": "spriteimagesize sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteLoad",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: stringa wide)",
    "description": "Carica una texture PNG o JPEG e restituisce il suo ID; l'asset può essere riutilizzato da più Sprite.",
    "search": "spriteload sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteLoadMemory",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a intero senza segno, arg2: intero senza segno)",
    "description": "Carica Sprite.",
    "search": "spriteloadmemory sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteLoadRGBA",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a intero senza segno, arg2: intero senza segno, arg3: intero senza segno, arg4: intero senza segno)",
    "description": "Carica Sprite.",
    "search": "spriteloadrgba sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteMaterial",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Imposta il materiale di Sprite.",
    "search": "spritematerial sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteMaterialBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Imposta in blocco il materiale grafico di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritematerialbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteMaterialRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Imposta il materiale di Sprite su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "spritematerialrange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteMove",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Imposta la posizione di Sprite.",
    "search": "spritemove sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteMoveBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco la posizione X/Y di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritemovebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteMoving",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float)",
    "description": "Avvia il movimento continuo di Sprite.",
    "search": "spritemoving sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteMovingBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Avvia in blocco il movimento continuo di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritemovingbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteMovingStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma il movimento corrente di Sprite.",
    "search": "spritemovingstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteMovingStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco il movimento continuo di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritemovingstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteNormalMap",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Esegue NormalMap nella categoria Sprite e texture; la firma mostra i parametri accettati.",
    "search": "spritenormalmap sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteNormalMapBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Crea o aggiorna un intervallo di Sprite con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "spritenormalmapbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteNormalMapLoad",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: stringa wide)",
    "description": "Carica Sprite.",
    "search": "spritenormalmapload sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteNormalMapLoadMemory",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a intero senza segno, arg2: intero senza segno)",
    "description": "Carica Sprite.",
    "search": "spritenormalmaploadmemory sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteNormalMapLoadRGBA",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a intero senza segno, arg2: intero senza segno, arg3: intero senza segno, arg4: intero senza segno)",
    "description": "Carica Sprite.",
    "search": "spritenormalmaploadrgba sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteNormalMapRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero con segno)",
    "description": "Applica NormalMapRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "spritenormalmaprange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpritePathStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma il percorso di movimento di Sprite.",
    "search": "spritepathstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpritePathStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco i percorsi attivi di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritepathstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteRandomMove",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float)",
    "description": "Avvia un movimento casuale per Sprite.",
    "search": "spriterandommove sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteRandomMoveBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Avvia in blocco un movimento casuale per Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spriterandommovebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteRemove",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Rimuove Sprite.",
    "search": "spriteremove sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteRemoveBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Rimuove in blocco gli elementi Sprite identificati dagli ID; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spriteremovebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteRotation",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta la rotazione di Sprite.",
    "search": "spriterotation sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteRotationBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco la rotazione di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spriterotationbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteScale",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float)",
    "description": "Applica fattori di scala X/Y allo Sprite.",
    "search": "spritescale sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteScaleBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco i fattori di scala X/Y di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritescalebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteSetTex",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Sostituisce la texture di Sprite.",
    "search": "spritesettex sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteSetTexBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno)",
    "description": "Crea o aggiorna in blocco Sprite associando a ciascun elemento la propria texture.",
    "search": "spritesettexbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteShow",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Mostra Sprite.",
    "search": "spriteshow sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteShowBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Mostra in blocco gli elementi Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spriteshowbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteSize",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Imposta le dimensioni di Sprite.",
    "search": "spritesize sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteSizeBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco larghezza e altezza di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritesizebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteSizing",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Anima il ridimensionamento di Sprite.",
    "search": "spritesizing sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteSizingBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Anima in blocco le dimensioni di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritesizingbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteSizingStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma il ridimensionamento di Sprite.",
    "search": "spritesizingstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteSizingStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco il ridimensionamento di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritesizingstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteSpace",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Esegue Space nella categoria Sprite e texture; la firma mostra i parametri accettati.",
    "search": "spritespace sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteSpaceBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Crea o aggiorna un intervallo di Sprite con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "spritespacebatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteSpaceRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Applica SpaceRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "spritespacerange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma le animazioni di Sprite.",
    "search": "spritestop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco animazioni o movimenti di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritestopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteTex",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: intero con segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float, arg10: float)",
    "description": "Crea uno Sprite usando l'ID di una texture caricata in precedenza.",
    "search": "spritetex sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteTexBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a intero con segno, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno)",
    "description": "Crea o aggiorna in blocco Sprite associando a ciascun elemento la propria texture.",
    "search": "spritetexbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteTexBatchRange",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a intero con segno, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno)",
    "description": "Crea o aggiorna un intervallo di Sprite con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "spritetexbatchrange sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteTransparency",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta la trasparenza di Sprite.",
    "search": "spritetransparency sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteTransparencyBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'alpha di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritetransparencybatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteTransparencyTo",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float)",
    "description": "Anima la trasparenza di Sprite.",
    "search": "spritetransparencyto sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteTransparencyToBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Anima in blocco l'alpha di Sprite verso il valore obiettivo; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritetransparencytobatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteUnload",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Libera Sprite.",
    "search": "spriteunload sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteUv",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float)",
    "description": "Imposta il rettangolo UV della texture usato dallo Sprite.",
    "search": "spriteuv sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteUV",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float)",
    "description": "Alias compatibile per impostare il rettangolo UV della texture dello Sprite.",
    "search": "spriteuv sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteUvBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco le coordinate UV delle texture per Sprite.",
    "search": "spriteuvbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteWindowCollider",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore, arg3: puntatore)",
    "description": "Registra una collisione tra Sprite.",
    "search": "spritewindowcollider sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteWindowColliderBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore, arg4: puntatore, arg5: puntatore a intero senza segno)",
    "description": "Registra in blocco il contatto fra Sprite e i bordi della finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritewindowcolliderbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteWindowColliderStop",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma le animazioni di Sprite.",
    "search": "spritewindowcolliderstop sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteWindowColliderStopBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Rimuove in blocco il controllo dei bordi finestra da Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritewindowcolliderstopbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteWindowEdgeContact",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Controlla quali bordi della finestra tocca Sprite.",
    "search": "spritewindowedgecontact sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteWindowEdgeContactBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Controlla in blocco quali bordi della finestra toccano gli elementi Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritewindowedgecontactbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteWindowOutOfBounds",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Legge il bounding box mondo di Sprite.",
    "search": "spritewindowoutofbounds sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteWindowOutOfBoundsBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Controlla in blocco quali elementi Sprite escono dalla finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritewindowoutofboundsbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteZ",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Imposta la profondità di disegno di Sprite.",
    "search": "spritez sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "SpriteZBatch",
    "category": "Sprite e texture",
    "module": "PBE_SPRITE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno)",
    "description": "Imposta in blocco la profondità di disegno di Sprite; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "spritezbatch sprite e texture immagine png jpeg texture personaggio animazione movimento flip crop pixel uv bounds scala"
  },
  {
    "name": "FDx12LineLightAttach",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx, light_id: 'int', line_id: 'int', offset=(0.0, 0.0)) -> 'int'",
    "description": "Aggancia una luce puntiforme alla linea tramite PBE_WORLD_LINE; segue spostamento, resize, percorso e rimozione.",
    "search": "fdx12linelightattach linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FDx12LineReflectionAttach",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx, reflection_id: 'int', line_id: 'int', opacity: 'float' = 0.42, fade_distance: 'float' = 240.0, blur: 'float' = 2.0, tint=(0.82, 0.9, 1.0)) -> 'int'",
    "description": "Aggancia una superficie riflettente orizzontale ai bounds live della linea.",
    "search": "fdx12linereflectionattach linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FDx12LineReflectionPanelAttach",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx, reflection_id: 'int', line_id: 'int', p0, p1, depth: 'float', opacity: 'float' = 0.42, fade_distance: 'float' = 240.0, blur: 'float' = 2.0, tint=(0.82, 0.9, 1.0)) -> 'int'",
    "description": "Aggancia un pannello riflettente locale a posizione, dimensioni e rotazione della linea.",
    "search": "fdx12linereflectionpanelattach linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FDx12LineShadowAttach",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx, line_id: 'int', blocker_id: 'int | None' = None, threshold: 'int' = 128) -> 'int'",
    "description": "Aggancia un occlusore d'ombra ai contorni reali mondo della linea (inclusi fori dei percorsi chiusi).",
    "search": "fdx12lineshadowattach linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FDx12LineShadowDetach",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(dx, line_id: 'int', blocker_id: 'int | None' = None) -> 'int'",
    "description": "Rimuove il blocker d'ombra associato alla linea.",
    "search": "fdx12lineshadowdetach linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLine",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', points, width: 'float' = 4.0, color=(1.0, 1.0, 1.0, 1.0), z: 'int' = 0, *, cap: 'int' = 1, join: 'int' = 1, miter_limit: 'float' = 4.0, tolerance: 'float' = 0.25, closed: 'bool' = False) -> 'int'",
    "description": "Crea una linea o curva nativa DX12 (2 punti segmento, 3 Bezier quadratica, 4 cubica, polilinea o sequenza comandi M/L/Q/C/Z) nel namespace PBE_WORLD_LINE.",
    "search": "fline linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, segments, widths=4.0, colors=(1.0, 1.0, 1.0, 1.0), zs=0) -> 'int'",
    "description": "Crea o aggiorna più elementi Line con una sola chiamata. Gli array contengono ID, posizioni, dimensioni e proprietà visive nell'ordine della firma.",
    "search": "flinebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineBatchRange",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: 'int', count: 'int', segments, widths=4.0, colors=(1.0, 1.0, 1.0, 1.0), zs=0) -> 'int'",
    "description": "Crea o aggiorna più Line con ID consecutivi e record di configurazione in una chiamata nativa.",
    "search": "flinebatchrange linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineBounds",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int')",
    "description": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto della linea.",
    "search": "flinebounds linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineCap",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', cap: 'int') -> 'int'",
    "description": "Imposta lo stile delle estremità (BUTT/FLAT, ROUND, SQUARE).",
    "search": "flinecap linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineCollider",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id, callback, color=None)",
    "description": "Registra un callback di collisione Line-Line con la semantica edge-triggered dei collider nativi.",
    "search": "flinecollider linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineColliderBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids, callback, color=None)",
    "description": "Registra in blocco le collisioni degli elementi Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinecolliderbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineColliderStatic",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id, callback, color=None)",
    "description": "Registra una collisione Line-Line con bersaglio statico.",
    "search": "flinecolliderstatic linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineColliderStaticBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids, callback, color=None)",
    "description": "Registra in blocco collisioni statiche per Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinecolliderstaticbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineColliderStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id)",
    "description": "Rimuove il callback collider associato a una coppia di Line.",
    "search": "flinecolliderstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineColliderStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids)",
    "description": "Ferma in blocco i collider di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinecolliderstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineColor",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', r=None, g=None, b=None, a=None) -> 'int'",
    "description": "Imposta colore e opacità RGBA della linea (rimuove l'eventuale gradiente).",
    "search": "flinecolor linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineColorBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, colors, mask: 'int' = 15) -> 'int'",
    "description": "Imposta in blocco il colore RGBA di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinecolorbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineColoring",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', interval: 'float', colors) -> 'int'",
    "description": "Cambia ciclicamente il colore di Line.",
    "search": "flinecoloring linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineColoringBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, interval, colors, stagger: 'bool' = False) -> 'int'",
    "description": "Avvia in blocco il cambio ciclico di colore per Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinecoloringbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineColoringStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int') -> 'int'",
    "description": "Ferma il cambio ciclico di colore di Line.",
    "search": "flinecoloringstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineColoringStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> 'int'",
    "description": "Ferma in blocco le animazioni di colore di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinecoloringstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineDash",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', pattern, offset: 'float' = 0.0) -> 'int'",
    "description": "Imposta un pattern di tratteggio (anche con lunghezza dispari) e un offset iniziale.",
    "search": "flinedash linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineDashClear",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int') -> 'int'",
    "description": "Rimuove il tratteggio rendendo nuovamente continuo lo stroke.",
    "search": "flinedashclear linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineDataBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: 'int', data, trusted: 'bool' = False) -> 'int'",
    "description": "Aggiorna in blocco Line identificati da ID espliciti usando record compatti e una maschera dei campi.",
    "search": "flinedatabatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineDataBatchRange",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: 'int', count: 'int', mask: 'int', data, trusted: 'bool' = False) -> 'int'",
    "description": "Aggiorna i campi di Line con ID consecutivi usando record compatti e una maschera dei campi.",
    "search": "flinedatabatchrange linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineDataBatchRangeSoA",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: 'int', count: 'int', xy=None, wh=None, colors=None, mask: 'int' = 7, trusted: 'bool' = False) -> 'int'",
    "description": "Aggiorna posizione, dimensione e colore di un intervallo Line da stream SoA contigui, con una sola chiamata nativa e senza array di ID temporaneo.",
    "search": "flinedatabatchrangesoa linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineExists",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int') -> 'bool'",
    "description": "Indica se la linea esiste nello spazio nativo Line (PBE_WORLD_LINE).",
    "search": "flineexists linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineExistsBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali ID Line esistono; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flineexistsbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineExtrude",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, height: float, lean_x: float = 0.0, shade_front: float = 0.62, shade_side: float = 0.45, bevel: float = 0.35) -> int",
    "description": "Imposta l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Line.",
    "search": "flineextrude linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineExtrudeBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, extrudes) -> int",
    "description": "Imposta in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flineextrudebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineExtrudeRange",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, extrudes) -> int",
    "description": "Imposta in blocco l'estrusione 2.5D consecutiva per Line su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "flineextruderange linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineFollow",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id1: 'int', id2: 'int', mask: 'int', speed: 'float') -> 'int'",
    "description": "Fa seguire un altro oggetto a Line.",
    "search": "flinefollow linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineFollowBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, targets, mask: 'int', speeds) -> 'int'",
    "description": "Imposta in blocco gli oggetti da seguire per Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinefollowbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineGoTo",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id1: 'int', id2: 'int', mask: 'int', speed: 'float') -> 'int'",
    "description": "Sposta verso una destinazione Line.",
    "search": "flinegoto linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineGoToBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, targets, mask: 'int', speeds) -> 'int'",
    "description": "Avvia in blocco il movimento di Line verso le destinazioni indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinegotobatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineGradient",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', stops) -> 'int'",
    "description": "Applica un gradiente multi-stop RGBA lungo la lunghezza normalizzata del percorso.",
    "search": "flinegradient linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineGradientClear",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int') -> 'int'",
    "description": "Rimuove il gradiente e ripristina il colore uniforme della linea.",
    "search": "flinegradientclear linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineHide",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int') -> 'int'",
    "description": "Nasconde la linea senza rimuoverla (spegne anche ombre, riflessi e luci agganciate).",
    "search": "flinehide linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineHideBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Nasconde in blocco gli elementi Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinehidebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineHitTest",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', x: 'float', y: 'float') -> 'bool'",
    "description": "Verifica il contatto esatto di un punto con lo stroke triangolato effettivo della linea (esclusi gli spazi del tratteggio).",
    "search": "flinehittest linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineHitTestBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, xy)",
    "description": "Verifica in blocco quali elementi Line contengono i punti indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinehittestbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineIntersectsLine",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id_a: 'int', id_b: 'int') -> 'bool'",
    "description": "Verifica l'intersezione geometrica esatta fra due stroke di linea.",
    "search": "flineintersectsline linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineIntersectsRect",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', x: 'float', y: 'float', w: 'float', h: 'float') -> 'bool'",
    "description": "Verifica l'intersezione geometrica esatta fra lo stroke della linea e un rettangolo.",
    "search": "flineintersectsrect linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineIntersectsWidget",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', kind: 'int', target_id: 'int', threshold: 'int' = 128) -> 'bool'",
    "description": "Verifica l'intersezione esatta fra lo stroke della linea e Rect (anche ruotati/arrotondati/cavi), Text (alpha glifi e fori), Sprite/GIF (alpha/fori/rotazione/scala/ritaglio/flip) o un'altra Line.",
    "search": "flineintersectswidget linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineJoin",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', join: 'int', miter_limit: 'float | None' = None) -> 'int'",
    "description": "Imposta lo stile delle giunzioni (MITER, ROUND, BEVEL) e l'eventuale miter_limit.",
    "search": "flinejoin linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineMaterial",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, value)",
    "description": "Imposta il materiale di rendering della linea (PBE_MATERIAL_LIT o PBE_MATERIAL_UNLIT).",
    "search": "flinematerial linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineMaterialBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, values)",
    "description": "Imposta in blocco il materiale grafico di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinematerialbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineMaterialRange",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id, count, values)",
    "description": "Imposta il materiale di Line su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "flinematerialrange linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineMove",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', x: 'float | None' = None, y: 'float | None' = None) -> 'int'",
    "description": "Sposta la linea aggiornando geometria DX12, bounds e collisioni.",
    "search": "flinemove linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineMoveBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, xy, mask: 'int' = 3) -> 'int'",
    "description": "Imposta in blocco la posizione X/Y di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinemovebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineMoving",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', mask: 'int', speed: 'float') -> 'int'",
    "description": "Avvia il movimento continuo di Line.",
    "search": "flinemoving linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineMovingBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: 'int', speeds) -> 'int'",
    "description": "Avvia in blocco il movimento continuo di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinemovingbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineMovingStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', mask: 'int' = 3) -> 'int'",
    "description": "Ferma il movimento corrente di Line.",
    "search": "flinemovingstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineMovingStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: 'int' = 3) -> 'int'",
    "description": "Ferma in blocco il movimento continuo di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinemovingstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLinePath",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', commands, width: 'float' = 4.0, color=(1.0, 1.0, 1.0, 1.0), *, cap: 'int' = 1, join: 'int' = 1, miter_limit: 'float' = 4.0, tolerance: 'float' = 0.25, closed: 'bool' = False, z: 'int' = 0) -> 'int'",
    "description": "Crea una linea da una sequenza eterogenea di comandi path ('M', 'L', 'Q', 'C', 'Z') con estremità, giunzioni e tolleranza configurabili.",
    "search": "flinepath linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLinePathStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int') -> 'int'",
    "description": "Ferma il percorso di movimento di Line.",
    "search": "flinepathstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLinePathStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> 'int'",
    "description": "Ferma in blocco i percorsi attivi di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinepathstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLinePolyline",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', points, width: 'float' = 4.0, color=(1.0, 1.0, 1.0, 1.0), *, closed: 'bool' = False, cap: 'int' = 1, join: 'int' = 1, miter_limit: 'float' = 4.0, tolerance: 'float' = 0.25, z: 'int' = 0) -> 'int'",
    "description": "Crea una polilinea aperta o chiusa nativa DX12 da una sequenza di punti.",
    "search": "flinepolyline linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineRandomMove",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', mask: 'int', speed: 'float') -> 'int'",
    "description": "Avvia un movimento casuale per Line.",
    "search": "flinerandommove linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineRandomMoveBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: 'int', speeds) -> 'int'",
    "description": "Avvia in blocco un movimento casuale per Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinerandommovebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineRemove",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int') -> 'int'",
    "description": "Rimuove la linea dallo spazio nativo Line e libera geometria, vertici GPU e callback.",
    "search": "flineremove linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineRemoveBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> 'int'",
    "description": "Rimuove in blocco gli elementi Line identificati dagli ID; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flineremovebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineRotation",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', degrees: 'float') -> 'int'",
    "description": "Ruota la linea in gradi attorno al centro geometrico.",
    "search": "flinerotation linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineRotationBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, degrees) -> 'int'",
    "description": "Imposta in blocco la rotazione di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinerotationbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineScale",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', sx: 'float | None' = None, sy: 'float | None' = None) -> 'int'",
    "description": "Applica fattori di scala orizzontale e verticale (anche non uniformi) aggiornando spessore trasformato, rendering e collisioni.",
    "search": "flinescale linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineScaleBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, sxy, mask: 'int' = 3) -> 'int'",
    "description": "Imposta in blocco i fattori di scala X/Y di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinescalebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSetPath",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', path_or_commands, closed: 'bool' = False) -> 'int'",
    "description": "Sostituisce in-place il percorso di una Line esistente mantenendone ID, luci, ombre, riflessi e collider.",
    "search": "flinesetpath linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSetPoints",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', points, closed: 'bool' = False) -> 'int'",
    "description": "Sostituisce in-place i punti di una Line esistente mantenendone l'ID.",
    "search": "flinesetpoints linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSetTolerance",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', tolerance: 'float') -> 'int'",
    "description": "Imposta la tolleranza adattiva di appiattimento delle curve Bezier in pixel schermo (predefinita 0.25 px).",
    "search": "flinesettolerance linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineShow",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int') -> 'int'",
    "description": "Mostra una linea precedentemente nascosta.",
    "search": "flineshow linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineShowBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Mostra in blocco gli elementi Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flineshowbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSize",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', w: 'float | None' = None, h: 'float | None' = None) -> 'int'",
    "description": "Ridimensiona i bounds della linea con scala indipendente X/Y senza deformare le proporzioni di spessore oltre gli assi trasformati.",
    "search": "flinesize linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSizeBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, wh, mask: 'int' = 3) -> 'int'",
    "description": "Imposta in blocco larghezza e altezza di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinesizebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSizing",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', w: 'float | None' = None, h: 'float | None' = None) -> 'int'",
    "description": "Anima il ridimensionamento di Line.",
    "search": "flinesizing linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSizingBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, swsh, mask: 'int' = 3) -> 'int'",
    "description": "Anima in blocco le dimensioni di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinesizingbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSizingStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', mask: 'int' = 3) -> 'int'",
    "description": "Ferma il ridimensionamento di Line.",
    "search": "flinesizingstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSizingStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: 'int' = 3) -> 'int'",
    "description": "Ferma in blocco il ridimensionamento di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinesizingstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSpace",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, value)",
    "description": "Esegue Space nella categoria Linee e curve; la firma mostra i parametri accettati.",
    "search": "flinespace linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSpaceBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, values)",
    "description": "Crea o aggiorna un intervallo di Line con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "flinespacebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineSpaceRange",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id, count, values)",
    "description": "Applica SpaceRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "flinespacerange linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', mask: 'int' = 3) -> 'int'",
    "description": "Ferma le animazioni di Line.",
    "search": "flinestop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: 'int' = 3) -> 'int'",
    "description": "Ferma in blocco animazioni o movimenti di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinestopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineStyle",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', cap: 'int' = 1, join: 'int' = 1, miter_limit: 'float' = 4.0) -> 'int'",
    "description": "Imposta stile di estremità (cap), giunzione (join) e miter_limit della linea.",
    "search": "flinestyle linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineStyleBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, caps, joins, miter_limits=4.0) -> 'int'",
    "description": "Imposta in blocco cap, join e miter_limit di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinestylebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineTransparency",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', alpha: 'float') -> 'int'",
    "description": "Imposta l'opacità complessiva della linea modulando colore uniforme o fermate del gradiente.",
    "search": "flinetransparency linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineTransparencyBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, alphas) -> 'int'",
    "description": "Imposta in blocco l'alpha di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinetransparencybatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineTransparencyTo",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', max_alpha: 'float', speed: 'float') -> 'int'",
    "description": "Anima la trasparenza di Line.",
    "search": "flinetransparencyto linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineTransparencyToBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, max_alpha_speed) -> 'int'",
    "description": "Anima in blocco l'alpha di Line verso il valore obiettivo; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinetransparencytobatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWidgetCollider",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(line_id: 'int', kind: 'int', target_id: 'int', callback, threshold: 'int' = 128) -> 'int'",
    "description": "Registra un callback nativo edge-triggered fra una Line e qualsiasi widget (Rect, Text, Sprite/GIF, Line).",
    "search": "flinewidgetcollider linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWidgetColliderStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(line_id: 'int', kind: 'int', target_id: 'int') -> 'int'",
    "description": "Rimuove un callback nativo registrato con FLineWidgetCollider.",
    "search": "flinewidgetcolliderstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWidth",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', width: 'float') -> 'int'",
    "description": "Cambia lo spessore locale dello stroke mantenendo fisso il centrolinea e l'eventuale rotazione.",
    "search": "flinewidth linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWidthBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, widths) -> 'int'",
    "description": "Imposta in blocco lo spessore dello stroke di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinewidthbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWindowCollider",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, window, callback)",
    "description": "Registra una collisione tra Line.",
    "search": "flinewindowcollider linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWindowColliderBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, window, callback)",
    "description": "Registra in blocco il contatto fra Line e i bordi della finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinewindowcolliderbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWindowColliderStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Ferma le animazioni di Line.",
    "search": "flinewindowcolliderstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWindowColliderStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Rimuove in blocco il controllo dei bordi finestra da Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinewindowcolliderstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWindowEdgeContact",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Controlla quali bordi della finestra tocca Line.",
    "search": "flinewindowedgecontact linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWindowEdgeContactBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali bordi della finestra toccano gli elementi Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinewindowedgecontactbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWindowOutOfBounds",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Legge il bounding box mondo di Line.",
    "search": "flinewindowoutofbounds linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineWindowOutOfBoundsBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali elementi Line escono dalla finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinewindowoutofboundsbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineZ",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: 'int', z: 'int') -> 'int'",
    "description": "Imposta il livello di profondità Z-order condiviso con Rect, Text e Sprite.",
    "search": "flinez linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FLineZBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, zs) -> 'int'",
    "description": "Imposta in blocco la profondità di disegno di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "flinezbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "Line",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a float, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float, arg9: intero con segno)",
    "description": "Crea una linea o curva nativa DX12 (2 punti segmento, 3 Bezier quadratica, 4 cubica, polilinea o sequenza comandi M/L/Q/C/Z) nel namespace PBE_WORLD_LINE.",
    "search": "line linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno, arg5: puntatore a float, arg6: intero senza segno, arg7: puntatore a float, arg8: intero senza segno, arg9: puntatore a intero con segno, arg10: intero senza segno)",
    "description": "Crea o aggiorna più elementi Line con una sola chiamata. Gli array contengono ID, posizioni, dimensioni e proprietà visive nell'ordine della firma.",
    "search": "linebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineBatchRange",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno, arg5: puntatore a float, arg6: intero senza segno, arg7: puntatore a float, arg8: intero senza segno, arg9: puntatore a intero con segno, arg10: intero senza segno)",
    "description": "Crea o aggiorna più Line con ID consecutivi e record di configurazione in una chiamata nativa.",
    "search": "linebatchrange linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineBounds",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a float)",
    "description": "Restituisce (rc, x, y, w, h) del bounding box mondo esatto della linea.",
    "search": "linebounds linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineCap",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Imposta lo stile delle estremità (BUTT/FLAT, ROUND, SQUARE).",
    "search": "linecap linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineCollider",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: puntatore)",
    "description": "Registra un callback di collisione Line-Line con la semantica edge-triggered dei collider nativi.",
    "search": "linecollider linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineColliderBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: puntatore, arg10: puntatore a intero senza segno)",
    "description": "Registra in blocco le collisioni degli elementi Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linecolliderbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineColliderStatic",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: puntatore)",
    "description": "Registra una collisione Line-Line con bersaglio statico.",
    "search": "linecolliderstatic linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineColliderStaticBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: puntatore, arg10: puntatore a intero senza segno)",
    "description": "Registra in blocco collisioni statiche per Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linecolliderstaticbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineColliderStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Rimuove il callback collider associato a una coppia di Line.",
    "search": "linecolliderstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineColliderStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno)",
    "description": "Ferma in blocco i collider di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linecolliderstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineColor",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta colore e opacità RGBA della linea (rimuove l'eventuale gradiente).",
    "search": "linecolor linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineColorBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco il colore RGBA di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linecolorbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineColoring",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Cambia ciclicamente il colore di Line.",
    "search": "linecoloring linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineColoringBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno, arg5: puntatore a float, arg6: intero senza segno, arg7: intero senza segno)",
    "description": "Avvia in blocco il cambio ciclico di colore per Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linecoloringbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineColoringStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma il cambio ciclico di colore di Line.",
    "search": "linecoloringstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineColoringStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco le animazioni di colore di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linecoloringstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineDash",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a float, arg3: intero senza segno, arg4: float)",
    "description": "Imposta un pattern di tratteggio (anche con lunghezza dispari) e un offset iniziale.",
    "search": "linedash linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineDashClear",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Rimuove il tratteggio rendendo nuovamente continuo lo stroke.",
    "search": "linedashclear linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineDataBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Aggiorna in blocco Line identificati da ID espliciti usando record compatti e una maschera dei campi.",
    "search": "linedatabatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineDataBatchRange",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Aggiorna i campi di Line con ID consecutivi usando record compatti e una maschera dei campi.",
    "search": "linedatabatchrange linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineDataBatchRangeSoA",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno)",
    "description": "Aggiorna posizione, dimensione e colore di un intervallo Line da stream SoA contigui, con una sola chiamata nativa e senza array di ID temporaneo.",
    "search": "linedatabatchrangesoa linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineExists",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Indica se la linea esiste nello spazio nativo Line (PBE_WORLD_LINE).",
    "search": "lineexists linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineExistsBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno)",
    "description": "Controlla in blocco quali ID Line esistono; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "lineexistsbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineExtrude",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Line.",
    "search": "lineextrude linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineExtrudeBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "lineextrudebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineExtrudeRange",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'estrusione 2.5D consecutiva per Line su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "lineextruderange linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineFollow",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float)",
    "description": "Fa seguire un altro oggetto a Line.",
    "search": "linefollow linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineFollowBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Imposta in blocco gli oggetti da seguire per Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linefollowbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineGetStyle",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a intero senza segno, arg3: puntatore a intero senza segno, arg4: puntatore a float)",
    "description": "Esegue GetStyle nella categoria Linee e curve; la firma mostra i parametri accettati.",
    "search": "linegetstyle linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineGoTo",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float)",
    "description": "Sposta verso una destinazione Line.",
    "search": "linegoto linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineGoToBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Avvia in blocco il movimento di Line verso le destinazioni indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linegotobatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineGradient",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a float, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Applica un gradiente multi-stop RGBA lungo la lunghezza normalizzata del percorso.",
    "search": "linegradient linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineGradientClear",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Rimuove il gradiente e ripristina il colore uniforme della linea.",
    "search": "linegradientclear linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineHide",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Nasconde la linea senza rimuoverla (spegne anche ombre, riflessi e luci agganciate).",
    "search": "linehide linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineHideBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Nasconde in blocco gli elementi Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linehidebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineHitTest",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float)",
    "description": "Verifica il contatto esatto di un punto con lo stroke triangolato effettivo della linea (esclusi gli spazi del tratteggio).",
    "search": "linehittest linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineHitTestBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno, arg5: puntatore a intero senza segno)",
    "description": "Verifica in blocco quali elementi Line contengono i punti indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linehittestbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineIntersectsLine",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Verifica l'intersezione geometrica esatta fra due stroke di linea.",
    "search": "lineintersectsline linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineIntersectsRect",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float)",
    "description": "Verifica l'intersezione geometrica esatta fra lo stroke della linea e un rettangolo.",
    "search": "lineintersectsrect linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineIntersectsWidget",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero con segno, arg4: intero senza segno)",
    "description": "Verifica l'intersezione esatta fra lo stroke della linea e Rect (anche ruotati/arrotondati/cavi), Text (alpha glifi e fori), Sprite/GIF (alpha/fori/rotazione/scala/ritaglio/flip) o un'altra Line.",
    "search": "lineintersectswidget linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineJoin",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float)",
    "description": "Imposta lo stile delle giunzioni (MITER, ROUND, BEVEL) e l'eventuale miter_limit.",
    "search": "linejoin linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineMaterial",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Imposta il materiale di rendering della linea (PBE_MATERIAL_LIT o PBE_MATERIAL_UNLIT).",
    "search": "linematerial linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineMaterialBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Imposta in blocco il materiale grafico di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linematerialbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineMaterialRange",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Imposta il materiale di Line su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "linematerialrange linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineMove",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Sposta la linea aggiornando geometria DX12, bounds e collisioni.",
    "search": "linemove linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineMoveBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco la posizione X/Y di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linemovebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineMoving",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float)",
    "description": "Avvia il movimento continuo di Line.",
    "search": "linemoving linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineMovingBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Avvia in blocco il movimento continuo di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linemovingbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineMovingStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma il movimento corrente di Line.",
    "search": "linemovingstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineMovingStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco il movimento continuo di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linemovingstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LinePath",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno, arg6: intero senza segno, arg7: float, arg8: float, arg9: float, arg10: float, arg11: float, arg12: intero senza segno, arg13: intero senza segno, arg14: float, arg15: float, arg16: intero con segno)",
    "description": "Crea una linea da una sequenza eterogenea di comandi path ('M', 'L', 'Q', 'C', 'Z') con estremità, giunzioni e tolleranza configurabili.",
    "search": "linepath linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LinePathStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma il percorso di movimento di Line.",
    "search": "linepathstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LinePathStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco i percorsi attivi di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linepathstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LinePolyline",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a float, arg3: intero senza segno, arg4: intero senza segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float, arg10: intero senza segno, arg11: intero senza segno, arg12: float, arg13: float, arg14: intero con segno)",
    "description": "Crea una polilinea aperta o chiusa nativa DX12 da una sequenza di punti.",
    "search": "linepolyline linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineRandomMove",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float)",
    "description": "Avvia un movimento casuale per Line.",
    "search": "linerandommove linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineRandomMoveBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Avvia in blocco un movimento casuale per Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linerandommovebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineRemove",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Rimuove la linea dallo spazio nativo Line e libera geometria, vertici GPU e callback.",
    "search": "lineremove linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineRemoveBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Rimuove in blocco gli elementi Line identificati dagli ID; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "lineremovebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineRotation",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Ruota la linea in gradi attorno al centro geometrico.",
    "search": "linerotation linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineRotationBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco la rotazione di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linerotationbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineScale",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Applica fattori di scala orizzontale e verticale (anche non uniformi) aggiornando spessore trasformato, rendering e collisioni.",
    "search": "linescale linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineScaleBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco i fattori di scala X/Y di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linescalebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSetPath",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno, arg6: intero senza segno)",
    "description": "Sostituisce in-place il percorso di una Line esistente mantenendone ID, luci, ombre, riflessi e collider.",
    "search": "linesetpath linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSetPoints",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a float, arg3: intero senza segno, arg4: intero senza segno)",
    "description": "Sostituisce in-place i punti di una Line esistente mantenendone l'ID.",
    "search": "linesetpoints linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSetTolerance",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta la tolleranza adattiva di appiattimento delle curve Bezier in pixel schermo (predefinita 0.25 px).",
    "search": "linesettolerance linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineShow",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Mostra una linea precedentemente nascosta.",
    "search": "lineshow linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineShowBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Mostra in blocco gli elementi Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "lineshowbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSize",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Ridimensiona i bounds della linea con scala indipendente X/Y senza deformare le proporzioni di spessore oltre gli assi trasformati.",
    "search": "linesize linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSizeBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco larghezza e altezza di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linesizebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSizing",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Anima il ridimensionamento di Line.",
    "search": "linesizing linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSizingBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Anima in blocco le dimensioni di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linesizingbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSizingStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma il ridimensionamento di Line.",
    "search": "linesizingstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSizingStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco il ridimensionamento di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linesizingstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSpace",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Esegue Space nella categoria Linee e curve; la firma mostra i parametri accettati.",
    "search": "linespace linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSpaceBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Crea o aggiorna un intervallo di Line con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "linespacebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineSpaceRange",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Applica SpaceRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "linespacerange linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma le animazioni di Line.",
    "search": "linestop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco animazioni o movimenti di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linestopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineStyle",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: float)",
    "description": "Imposta stile di estremità (cap), giunzione (join) e miter_limit della linea.",
    "search": "linestyle linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineStyleBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno, arg5: puntatore a intero senza segno, arg6: intero senza segno, arg7: puntatore a float, arg8: intero senza segno)",
    "description": "Imposta in blocco cap, join e miter_limit di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linestylebatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineTransparency",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta l'opacità complessiva della linea modulando colore uniforme o fermate del gradiente.",
    "search": "linetransparency linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineTransparencyBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'alpha di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linetransparencybatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineTransparencyTo",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float)",
    "description": "Anima la trasparenza di Line.",
    "search": "linetransparencyto linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineTransparencyToBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Anima in blocco l'alpha di Line verso il valore obiettivo; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linetransparencytobatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWidgetCollider",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero con segno, arg4: intero senza segno, arg5: puntatore)",
    "description": "Registra un callback nativo edge-triggered fra una Line e qualsiasi widget (Rect, Text, Sprite/GIF, Line).",
    "search": "linewidgetcollider linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWidgetColliderStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero con segno)",
    "description": "Rimuove un callback nativo registrato con FLineWidgetCollider.",
    "search": "linewidgetcolliderstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWidth",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Cambia lo spessore locale dello stroke mantenendo fisso il centrolinea e l'eventuale rotazione.",
    "search": "linewidth linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWidthBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco lo spessore dello stroke di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linewidthbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWindowCollider",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore, arg3: puntatore)",
    "description": "Registra una collisione tra Line.",
    "search": "linewindowcollider linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWindowColliderBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore, arg4: puntatore, arg5: puntatore a intero senza segno)",
    "description": "Registra in blocco il contatto fra Line e i bordi della finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linewindowcolliderbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWindowColliderStop",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma le animazioni di Line.",
    "search": "linewindowcolliderstop linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWindowColliderStopBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Rimuove in blocco il controllo dei bordi finestra da Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linewindowcolliderstopbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWindowEdgeContact",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Controlla quali bordi della finestra tocca Line.",
    "search": "linewindowedgecontact linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWindowEdgeContactBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Controlla in blocco quali bordi della finestra toccano gli elementi Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linewindowedgecontactbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWindowOutOfBounds",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Legge il bounding box mondo di Line.",
    "search": "linewindowoutofbounds linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineWindowOutOfBoundsBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Controlla in blocco quali elementi Line escono dalla finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linewindowoutofboundsbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineZ",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Imposta il livello di profondità Z-order condiviso con Rect, Text e Sprite.",
    "search": "linez linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "LineZBatch",
    "category": "Linee e curve",
    "module": "PBE_LINE",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno)",
    "description": "Imposta in blocco la profondità di disegno di Line; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "linezbatch linee e curve linea curva bezier polilinea percorso path tratteggio dash gradiente cap join spessore bounds scala animazione collisione stroke ombra riflesso"
  },
  {
    "name": "FMediaGifBounds",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int)",
    "description": "Legge il bounding box mondo di MediaGif.",
    "search": "fmediagifbounds gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifCollider",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id, callback, color=None)",
    "description": "Registra una collisione tra MediaGif.",
    "search": "fmediagifcollider gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifColliderBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids, callback, color=None)",
    "description": "Registra in blocco le collisioni degli elementi Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifcolliderbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifColliderStatic",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id, callback, color=None)",
    "description": "Registra una collisione con bersaglio statico per MediaGif.",
    "search": "fmediagifcolliderstatic gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifColliderStaticBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids, callback, color=None)",
    "description": "Registra in blocco collisioni statiche per Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifcolliderstaticbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifColliderStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, collider_id)",
    "description": "Ferma le animazioni di MediaGif.",
    "search": "fmediagifcolliderstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifColliderStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, collider_ids)",
    "description": "Ferma in blocco i collider di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifcolliderstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifColor",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, r: float | None = None, g: float | None = None, b: float | None = None, a: float | None = None) -> int",
    "description": "Imposta il colore di MediaGif.",
    "search": "fmediagifcolor gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifColorBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, colors, mask: int = 15) -> int",
    "description": "Imposta in blocco il colore RGBA di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifcolorbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifColoring",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, interval: float, colors) -> int",
    "description": "Cambia ciclicamente il colore di MediaGif.",
    "search": "fmediagifcoloring gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifColoringBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, interval, colors, stagger: bool = False) -> int",
    "description": "Avvia in blocco il cambio ciclico di colore per Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifcoloringbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifColoringStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Ferma il cambio ciclico di colore di MediaGif.",
    "search": "fmediagifcoloringstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifColoringStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Ferma in blocco le animazioni di colore di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifcoloringstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifCrop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: float, y: float, w: float, h: float) -> int",
    "description": "Esegue Crop nella categoria GIF e media; la firma mostra i parametri accettati.",
    "search": "fmediagifcrop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifCropBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, crops) -> int",
    "description": "Imposta in blocco le aree di ritaglio della texture (x, y, w, h in pixel) per MediaGif.",
    "search": "fmediagifcropbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifDataBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, data, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna in blocco MediaGif identificati da ID espliciti usando record compatti e una maschera dei campi.",
    "search": "fmediagifdatabatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifDataBatchRange",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, data, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna i campi di MediaGif con ID consecutivi usando record compatti e una maschera dei campi.",
    "search": "fmediagifdatabatchrange gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifDataBatchRangeSoA",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, xy=None, wh=None, colors=None, mask: int = 7, trusted: bool = False) -> int",
    "description": "Aggiorna in blocco MediaGif esistenti con array separati per posizione, dimensione e colore; la maschera seleziona i campi da applicare.",
    "search": "fmediagifdatabatchrangesoa gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifExists",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(sprite_id: int) -> bool",
    "description": "Controlla se esiste MediaGif.",
    "search": "fmediagifexists gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifExistsBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(sprite_ids)",
    "description": "Controlla in blocco quali ID Sprite GIF esistono; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifexistsbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifExtrude",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, height: float, lean_x: float = 0.0, shade_front: float = 0.62, shade_side: float = 0.45, bevel: float = 0.35) -> int",
    "description": "Imposta l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di MediaGif.",
    "search": "fmediagifextrude gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifExtrudeBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, extrudes) -> int",
    "description": "Imposta in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifextrudebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifExtrudeRange",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id: int, count: int, extrudes) -> int",
    "description": "Imposta in blocco l'estrusione 2.5D consecutiva per MediaGif su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "fmediagifextruderange gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifFlags",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int, flags: int) -> int",
    "description": "Esegue Flags nella categoria GIF e media; la firma mostra i parametri accettati.",
    "search": "fmediagifflags gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifFlagsBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, flags, mask: int) -> int",
    "description": "Aggiorna in blocco i flag grafici di MediaGif selezionati dalla maschera.",
    "search": "fmediagifflagsbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifFollow",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, target_id: int, mask: int, speed: float) -> int",
    "description": "Fa seguire un altro oggetto a MediaGif.",
    "search": "fmediagiffollow gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifFollowBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, targets, mask: int, speeds) -> int",
    "description": "Imposta in blocco gli oggetti da seguire per Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagiffollowbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifGoTo",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, target_id: int, mask: int, speed: float) -> int",
    "description": "Sposta verso una destinazione MediaGif.",
    "search": "fmediagifgoto gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifGoToBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, targets, mask: int, speeds) -> int",
    "description": "Avvia in blocco il movimento di Sprite GIF verso le destinazioni indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifgotobatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifHide",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Nasconde MediaGif.",
    "search": "fmediagifhide gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifHideBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Nasconde in blocco gli elementi Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifhidebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifHitTest",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: int, y: int) -> bool",
    "description": "Controlla se un punto tocca MediaGif.",
    "search": "fmediagifhittest gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifHitTestBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, x, y=None)",
    "description": "Verifica in blocco quali elementi Sprite GIF contengono i punti indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifhittestbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifImageSize",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(asset_id: int) -> tuple[int, int, int]",
    "description": "Legge le dimensioni originali di MediaGif.",
    "search": "fmediagifimagesize gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifLoad",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(path: str) -> int",
    "description": "Decodifica una GIF e restituisce l'ID dell'asset animato.",
    "search": "fmediagifload gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifMaterial",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, value)",
    "description": "Imposta il materiale LIT/UNLIT dello Sprite GIF animato.",
    "search": "fmediagifmaterial gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifMaterialBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, values)",
    "description": "Imposta in blocco il materiale LIT/UNLIT per un gruppo di Sprite GIF.",
    "search": "fmediagifmaterialbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifMaterialRange",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id, count, values)",
    "description": "Imposta il materiale LIT/UNLIT per un intervallo consecutivo di Sprite GIF.",
    "search": "fmediagifmaterialrange gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifMove",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, x: float | None = None, y: float | None = None) -> int",
    "description": "Imposta la posizione di MediaGif.",
    "search": "fmediagifmove gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifMoveBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, xy, mask: int = 3) -> int",
    "description": "Imposta in blocco la posizione X/Y di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifmovebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifMoving",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int, speed: float) -> int",
    "description": "Avvia il movimento continuo di MediaGif.",
    "search": "fmediagifmoving gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifMovingBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int, speeds) -> int",
    "description": "Avvia in blocco il movimento continuo di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifmovingbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifMovingStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int = 3) -> int",
    "description": "Ferma il movimento corrente di MediaGif.",
    "search": "fmediagifmovingstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifMovingStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int = 3) -> int",
    "description": "Ferma in blocco il movimento continuo di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifmovingstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifPathStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Ferma il percorso di movimento di MediaGif.",
    "search": "fmediagifpathstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifPathStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids) -> int",
    "description": "Ferma in blocco i percorsi attivi di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifpathstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifPause",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(sprite_id: int) -> int",
    "description": "Mette in pausa MediaGif.",
    "search": "fmediagifpause gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifPauseBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(sprite_ids) -> int",
    "description": "Mette in pausa in blocco le animazioni GIF indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifpausebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifRandomMove",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int, speed: float) -> int",
    "description": "Avvia un movimento casuale per MediaGif.",
    "search": "fmediagifrandommove gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifRandomMoveBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int, speeds) -> int",
    "description": "Avvia in blocco un movimento casuale per Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifrandommovebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifRemoveSprite",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(sprite_id: int) -> int",
    "description": "Rimuove MediaGif.",
    "search": "fmediagifremovesprite gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifRemoveSpriteBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(sprite_ids) -> int",
    "description": "Rimuove in blocco gli Sprite GIF indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifremovespritebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifResume",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(sprite_id: int) -> int",
    "description": "Riprende MediaGif.",
    "search": "fmediagifresume gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifResumeBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(sprite_ids) -> int",
    "description": "Riprende in blocco le animazioni GIF indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifresumebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifRotation",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, degrees: float) -> int",
    "description": "Imposta la rotazione di MediaGif.",
    "search": "fmediagifrotation gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifRotationBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, degrees) -> int",
    "description": "Imposta in blocco la rotazione di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifrotationbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifScale",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, sx: float, sy: float | None = None) -> int",
    "description": "Imposta i fattori di scala X/Y di MediaGif.",
    "search": "fmediagifscale gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifScaleBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, sxy) -> int",
    "description": "Imposta in blocco i fattori di scala X/Y di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifscalebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSetFrame",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(sprite_id: int, frame_index: int) -> int",
    "description": "Seleziona il fotogramma corrente di MediaGif.",
    "search": "fmediagifsetframe gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSetSpeed",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(sprite_id: int, speed: float) -> int",
    "description": "Imposta la velocità di animazione di MediaGif.",
    "search": "fmediagifsetspeed gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifShow",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int) -> int",
    "description": "Mostra MediaGif.",
    "search": "fmediagifshow gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifShowBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Mostra in blocco gli elementi Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifshowbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSize",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, w: float | None = None, h: float | None = None) -> int",
    "description": "Imposta le dimensioni di MediaGif.",
    "search": "fmediagifsize gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSizeBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, wh, mask: int = 3) -> int",
    "description": "Imposta in blocco larghezza e altezza di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifsizebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSizing",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, w: float | None = None, h: float | None = None) -> int",
    "description": "Anima il ridimensionamento di MediaGif.",
    "search": "fmediagifsizing gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSizingBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, swsh, mask: int = 3) -> int",
    "description": "Anima in blocco le dimensioni di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifsizingbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSizingStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int = 3) -> int",
    "description": "Ferma il ridimensionamento di MediaGif.",
    "search": "fmediagifsizingstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSizingStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int = 3) -> int",
    "description": "Ferma in blocco il ridimensionamento di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifsizingstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSpace",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, value)",
    "description": "Esegue Space nella categoria GIF e media; la firma mostra i parametri accettati.",
    "search": "fmediagifspace gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSpaceBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, values)",
    "description": "Crea o aggiorna un intervallo di MediaGif con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "fmediagifspacebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSpaceRange",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first_id, count, values)",
    "description": "Applica SpaceRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "fmediagifspacerange gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSprite",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(sprite_id: int, asset_id: int, x: float, y: float, w: float = -1.0, h: float = -1.0, color=(1.0, 1.0, 1.0, 1.0), speed: float = 1.0, loop_limit: int = 0) -> int",
    "description": "Crea un Sprite animato collegato all'asset GIF caricato.",
    "search": "fmediagifsprite gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifSpriteBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(sprite_ids, asset_ids, xy, wh, colors=(1.0, 1.0, 1.0, 1.0), speeds=1.0, loop_limits=0) -> int",
    "description": "Crea in blocco Sprite animati collegati ad asset GIF, con posizione, dimensione e velocità per elemento.",
    "search": "fmediagifspritebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(sprite_id: int) -> int",
    "description": "Ferma le animazioni di MediaGif.",
    "search": "fmediagifstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(sprite_ids) -> int",
    "description": "Ferma in blocco animazioni o movimenti di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifStopMovement",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, mask: int = 3) -> int",
    "description": "Ferma il movimento nativo dello Sprite GIF senza arrestare la riproduzione dei frame.",
    "search": "fmediagifstopmovement gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifStopMovementBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, mask: int = 3) -> int",
    "description": "Ferma il movimento nativo di più Sprite GIF senza arrestare la riproduzione dei frame.",
    "search": "fmediagifstopmovementbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifTransparency",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, alpha: float) -> int",
    "description": "Imposta la trasparenza di MediaGif.",
    "search": "fmediagiftransparency gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifTransparencyBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, alphas) -> int",
    "description": "Imposta in blocco l'alpha di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagiftransparencybatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifTransparencyTo",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, alpha: float, speed: float) -> int",
    "description": "Anima la trasparenza di MediaGif.",
    "search": "fmediagiftransparencyto gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifTransparencyToBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, alpha_speed) -> int",
    "description": "Anima in blocco l'alpha di Sprite GIF verso il valore obiettivo; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagiftransparencytobatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifUnload",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(asset_id: int) -> int",
    "description": "Libera MediaGif.",
    "search": "fmediagifunload gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifUv",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, u0: float, v0: float, u1: float, v1: float) -> int",
    "description": "Esegue Uv nella categoria GIF e media; la firma mostra i parametri accettati.",
    "search": "fmediagifuv gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifUvBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, uv) -> int",
    "description": "Imposta in blocco le coordinate UV delle texture per MediaGif.",
    "search": "fmediagifuvbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifWindowCollider",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id, window, callback)",
    "description": "Registra una collisione tra MediaGif.",
    "search": "fmediagifwindowcollider gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifWindowColliderBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, window, callback)",
    "description": "Registra in blocco il contatto fra Sprite GIF e i bordi della finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifwindowcolliderbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifWindowColliderStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Ferma le animazioni di MediaGif.",
    "search": "fmediagifwindowcolliderstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifWindowColliderStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Rimuove in blocco il controllo dei bordi finestra da Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifwindowcolliderstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifWindowEdgeContact",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Controlla quali bordi della finestra tocca MediaGif.",
    "search": "fmediagifwindowedgecontact gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifWindowEdgeContactBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali bordi della finestra toccano gli elementi Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifwindowedgecontactbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifWindowOutOfBounds",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id)",
    "description": "Legge il bounding box mondo di MediaGif.",
    "search": "fmediagifwindowoutofbounds gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifWindowOutOfBoundsBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids)",
    "description": "Controlla in blocco quali elementi Sprite GIF escono dalla finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifwindowoutofboundsbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifZ",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL"
    ],
    "signature": "(id: int, z: int) -> int",
    "description": "Imposta la profondità di disegno di MediaGif.",
    "search": "fmediagifz gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "FMediaGifZBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(ids, z_values) -> int",
    "description": "Imposta in blocco la profondità di disegno di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fmediagifzbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifBounds",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a float, arg3: puntatore a float, arg4: puntatore a float, arg5: puntatore a float)",
    "description": "Legge il bounding box mondo di MediaGif.",
    "search": "mediagifbounds gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifCollider",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: puntatore)",
    "description": "Registra una collisione tra MediaGif.",
    "search": "mediagifcollider gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifColliderBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: puntatore, arg10: puntatore a intero senza segno)",
    "description": "Registra in blocco le collisioni degli elementi Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifcolliderbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifColliderStatic",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: puntatore)",
    "description": "Registra una collisione con bersaglio statico per MediaGif.",
    "search": "mediagifcolliderstatic gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifColliderStaticBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno, arg4: intero senza segno, arg5: float, arg6: float, arg7: float, arg8: float, arg9: puntatore, arg10: puntatore a intero senza segno)",
    "description": "Registra in blocco collisioni statiche per Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifcolliderstaticbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifColliderStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Ferma le animazioni di MediaGif.",
    "search": "mediagifcolliderstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifColliderStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno)",
    "description": "Ferma in blocco i collider di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifcolliderstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifColor",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta il colore di MediaGif.",
    "search": "mediagifcolor gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifColorBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco il colore RGBA di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifcolorbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifColoring",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Cambia ciclicamente il colore di MediaGif.",
    "search": "mediagifcoloring gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifColoringBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno, arg5: puntatore a float, arg6: intero senza segno, arg7: intero senza segno)",
    "description": "Avvia in blocco il cambio ciclico di colore per Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifcoloringbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifColoringStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma il cambio ciclico di colore di MediaGif.",
    "search": "mediagifcoloringstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifColoringStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco le animazioni di colore di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifcoloringstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifCrop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float)",
    "description": "Esegue Crop nella categoria GIF e media; la firma mostra i parametri accettati.",
    "search": "mediagifcrop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifCropBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco le aree di ritaglio della texture (x, y, w, h in pixel) per MediaGif.",
    "search": "mediagifcropbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifDataBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Aggiorna in blocco MediaGif identificati da ID espliciti usando record compatti e una maschera dei campi.",
    "search": "mediagifdatabatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifDataBatchRange",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float)",
    "description": "Aggiorna i campi di MediaGif con ID consecutivi usando record compatti e una maschera dei campi.",
    "search": "mediagifdatabatchrange gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifDataBatchRangeSoA",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno, arg8: puntatore a float, arg9: intero senza segno)",
    "description": "Aggiorna in blocco MediaGif esistenti con array separati per posizione, dimensione e colore; la maschera seleziona i campi da applicare.",
    "search": "mediagifdatabatchrangesoa gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifExists",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Controlla se esiste MediaGif.",
    "search": "mediagifexists gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifExistsBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno)",
    "description": "Controlla in blocco quali ID Sprite GIF esistono; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifexistsbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifExtrude",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Imposta l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di MediaGif.",
    "search": "mediagifextrude gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifExtrudeBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'estrusione 2.5D (altezza, inclinazione, ombreggiatura, bevel) di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifextrudebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifExtrudeRange",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'estrusione 2.5D consecutiva per MediaGif su un gruppo con una sola chiamata nativa. Gli array di valori possono essere riutilizzati ciclicamente; controlla la firma per l'ordine dei dati.",
    "search": "mediagifextruderange gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifFlags",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Esegue Flags nella categoria GIF e media; la firma mostra i parametri accettati.",
    "search": "mediagifflags gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifFlagsBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a intero senza segno, arg5: intero senza segno)",
    "description": "Aggiorna in blocco i flag grafici di MediaGif selezionati dalla maschera.",
    "search": "mediagifflagsbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifFollow",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float)",
    "description": "Fa seguire un altro oggetto a MediaGif.",
    "search": "mediagiffollow gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifFollowBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Imposta in blocco gli oggetti da seguire per Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagiffollowbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifGoTo",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero senza segno, arg4: float)",
    "description": "Sposta verso una destinazione MediaGif.",
    "search": "mediagifgoto gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifGoToBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Avvia in blocco il movimento di Sprite GIF verso le destinazioni indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifgotobatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifHide",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Nasconde MediaGif.",
    "search": "mediagifhide gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifHideBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Nasconde in blocco gli elementi Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifhidebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifHitTest",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: intero con segno)",
    "description": "Controlla se un punto tocca MediaGif.",
    "search": "mediagifhittest gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifHitTestBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: puntatore a intero senza segno)",
    "description": "Verifica in blocco quali elementi Sprite GIF contengono i punti indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifhittestbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifImageSize",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a intero senza segno, arg3: puntatore a intero senza segno)",
    "description": "Legge le dimensioni originali di MediaGif.",
    "search": "mediagifimagesize gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifLoad",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: stringa wide)",
    "description": "Decodifica una GIF e restituisce l'ID dell'asset animato.",
    "search": "mediagifload gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifMaterial",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Imposta il materiale LIT/UNLIT dello Sprite GIF animato.",
    "search": "mediagifmaterial gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifMaterialBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Imposta in blocco il materiale LIT/UNLIT per un gruppo di Sprite GIF.",
    "search": "mediagifmaterialbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifMaterialRange",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Imposta il materiale LIT/UNLIT per un intervallo consecutivo di Sprite GIF.",
    "search": "mediagifmaterialrange gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifMove",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Imposta la posizione di MediaGif.",
    "search": "mediagifmove gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifMoveBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco la posizione X/Y di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifmovebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifMoving",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float)",
    "description": "Avvia il movimento continuo di MediaGif.",
    "search": "mediagifmoving gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifMovingBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Avvia in blocco il movimento continuo di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifmovingbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifMovingStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma il movimento corrente di MediaGif.",
    "search": "mediagifmovingstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifMovingStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco il movimento continuo di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifmovingstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifPathStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma il percorso di movimento di MediaGif.",
    "search": "mediagifpathstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifPathStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco i percorsi attivi di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifpathstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifPause",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Mette in pausa MediaGif.",
    "search": "mediagifpause gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifPauseBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Mette in pausa in blocco le animazioni GIF indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifpausebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifRandomMove",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float)",
    "description": "Avvia un movimento casuale per MediaGif.",
    "search": "mediagifrandommove gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifRandomMoveBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Avvia in blocco un movimento casuale per Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifrandommovebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifRemoveSprite",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Rimuove MediaGif.",
    "search": "mediagifremovesprite gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifRemoveSpriteBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Rimuove in blocco gli Sprite GIF indicati; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifremovespritebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifResume",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Riprende MediaGif.",
    "search": "mediagifresume gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifResumeBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Riprende in blocco le animazioni GIF indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifresumebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifRotation",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta la rotazione di MediaGif.",
    "search": "mediagifrotation gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifRotationBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco la rotazione di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifrotationbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifScale",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float)",
    "description": "Imposta i fattori di scala X/Y di MediaGif.",
    "search": "mediagifscale gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifScaleBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco i fattori di scala X/Y di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifscalebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSetFrame",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Seleziona il fotogramma corrente di MediaGif.",
    "search": "mediagifsetframe gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSetSpeed",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta la velocità di animazione di MediaGif.",
    "search": "mediagifsetspeed gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifShow",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Mostra MediaGif.",
    "search": "mediagifshow gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifShowBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Mostra in blocco gli elementi Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifshowbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSize",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Imposta le dimensioni di MediaGif.",
    "search": "mediagifsize gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSizeBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Imposta in blocco larghezza e altezza di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifsizebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSizing",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Anima il ridimensionamento di MediaGif.",
    "search": "mediagifsizing gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSizingBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Anima in blocco le dimensioni di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifsizingbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSizingStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma il ridimensionamento di MediaGif.",
    "search": "mediagifsizingstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSizingStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma in blocco il ridimensionamento di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifsizingstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSpace",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Esegue Space nella categoria GIF e media; la firma mostra i parametri accettati.",
    "search": "mediagifspace gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSpaceBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Crea o aggiorna un intervallo di MediaGif con ID consecutivi e una sola chiamata nativa; la variante XYFast usa array separati di coordinate.",
    "search": "mediagifspacebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSpaceRange",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: puntatore a intero senza segno, arg4: intero senza segno)",
    "description": "Applica SpaceRange a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "mediagifspacerange gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSprite",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno, arg3: float, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float, arg10: float, arg11: float, arg12: intero senza segno)",
    "description": "Crea un Sprite animato collegato all'asset GIF caricato.",
    "search": "mediagifsprite gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifSpriteBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno, arg5: puntatore a float, arg6: intero senza segno, arg7: puntatore a float, arg8: intero senza segno, arg9: puntatore a float, arg10: intero senza segno, arg11: puntatore a float, arg12: intero senza segno, arg13: puntatore a intero senza segno, arg14: intero senza segno)",
    "description": "Crea in blocco Sprite animati collegati ad asset GIF, con posizione, dimensione e velocità per elemento.",
    "search": "mediagifspritebatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma le animazioni di MediaGif.",
    "search": "mediagifstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Ferma in blocco animazioni o movimenti di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifStopMovement",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Ferma il movimento nativo dello Sprite GIF senza arrestare la riproduzione dei frame.",
    "search": "mediagifstopmovement gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifStopMovementBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Ferma il movimento nativo di più Sprite GIF senza arrestare la riproduzione dei frame.",
    "search": "mediagifstopmovementbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifTransparency",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta la trasparenza di MediaGif.",
    "search": "mediagiftransparency gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifTransparencyBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco l'alpha di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagiftransparencybatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifTransparencyTo",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float)",
    "description": "Anima la trasparenza di MediaGif.",
    "search": "mediagiftransparencyto gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifTransparencyToBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Anima in blocco l'alpha di Sprite GIF verso il valore obiettivo; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagiftransparencytobatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifUnload",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Libera MediaGif.",
    "search": "mediagifunload gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifUv",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float, arg4: float, arg5: float)",
    "description": "Esegue Uv nella categoria GIF e media; la firma mostra i parametri accettati.",
    "search": "mediagifuv gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifUvBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Imposta in blocco le coordinate UV delle texture per MediaGif.",
    "search": "mediagifuvbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifWindowCollider",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore, arg3: puntatore)",
    "description": "Registra una collisione tra MediaGif.",
    "search": "mediagifwindowcollider gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifWindowColliderBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore, arg4: puntatore, arg5: puntatore a intero senza segno)",
    "description": "Registra in blocco il contatto fra Sprite GIF e i bordi della finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifwindowcolliderbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifWindowColliderStop",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma le animazioni di MediaGif.",
    "search": "mediagifwindowcolliderstop gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifWindowColliderStopBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno)",
    "description": "Rimuove in blocco il controllo dei bordi finestra da Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifwindowcolliderstopbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifWindowEdgeContact",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Controlla quali bordi della finestra tocca MediaGif.",
    "search": "mediagifwindowedgecontact gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifWindowEdgeContactBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Controlla in blocco quali bordi della finestra toccano gli elementi Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifwindowedgecontactbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifWindowOutOfBounds",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Legge il bounding box mondo di MediaGif.",
    "search": "mediagifwindowoutofbounds gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifWindowOutOfBoundsBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Controlla in blocco quali elementi Sprite GIF escono dalla finestra; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifwindowoutofboundsbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifZ",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Imposta la profondità di disegno di MediaGif.",
    "search": "mediagifz gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "MediaGifZBatch",
    "category": "GIF e media",
    "module": "PBE_MEDIA",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: puntatore a intero con segno, arg4: intero senza segno)",
    "description": "Imposta in blocco la profondità di disegno di Sprite GIF; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "mediagifzbatch gif e media gif animazione frame velocità pausa riprendi materiale lit unlit immagine animata"
  },
  {
    "name": "AudioInit",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "()",
    "description": "Avvia il backend audio Windows (Media Foundation e XAudio2). Va chiamata prima di caricare o riprodurre tracce.",
    "search": "audioinit audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioIsPlaying",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Controlla in nativo se la traccia audio specificata è in riproduzione.",
    "search": "audioisplaying audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioLoadMp3",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: stringa wide)",
    "description": "Decodifica un MP3 e restituisce l'ID della traccia pronta per la riproduzione.",
    "search": "audioloadmp3 audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioLoadWav",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: stringa wide)",
    "description": "Decodifica un WAV e restituisce l'ID della traccia pronta per la riproduzione.",
    "search": "audioloadwav audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioPause",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Mette in pausa Audio.",
    "search": "audiopause audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioPlayOneShot",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float, arg3: float)",
    "description": "Avvia una riproduzione audio one-shot sovrapposta tramite ABI nativa MAX.",
    "search": "audioplayoneshot audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioResume",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Riprende Audio.",
    "search": "audioresume audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioSetPan",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Sposta la voce attiva a sinistra o a destra: -1 sinistra, 0 centro, 1 destra. Richiede uscita stereo.",
    "search": "audiosetpan audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioSetVolume",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: float)",
    "description": "Imposta il volume della voce attiva tra 0 (muto) e 1 (volume pieno).",
    "search": "audiosetvolume audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioShutdown",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "()",
    "description": "Arresta il backend audio Audio.",
    "search": "audioshutdown audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioStart",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno)",
    "description": "Avvia la traccia indicata. Puoi scegliere se ripeterla in loop.",
    "search": "audiostart audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioStop",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Ferma le animazioni di Audio.",
    "search": "audiostop audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "AudioUnload",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Libera Audio.",
    "search": "audiounload audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioInit",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "() -> int",
    "description": "Avvia il backend audio Windows (Media Foundation e XAudio2). Va chiamata prima di caricare o riprodurre tracce.",
    "search": "faudioinit audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioIsPlaying",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "(track_id: int) -> bool",
    "description": "Indica se la traccia audio specificata è attualmente in riproduzione (1 sì, 0 no).",
    "search": "faudioisplaying audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioLoadMp3",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "(path: str) -> int",
    "description": "Decodifica un MP3 e restituisce l'ID della traccia pronta per la riproduzione.",
    "search": "faudioloadmp3 audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioLoadWav",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "(path: str) -> int",
    "description": "Decodifica un WAV e restituisce l'ID della traccia pronta per la riproduzione.",
    "search": "faudioloadwav audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioPause",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "(track_id: int) -> int",
    "description": "Mette in pausa Audio.",
    "search": "faudiopause audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioPlayOneShot",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "(track_id: int, volume: float = 1.0, pan: float = 0.0) -> int",
    "description": "Carica o riusa e riproduce una traccia audio one-shot sovrapposta senza fermare le voci precedenti.",
    "search": "faudioplayoneshot audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioResume",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "(track_id: int) -> int",
    "description": "Riprende Audio.",
    "search": "faudioresume audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioSetPan",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "(track_id: int, pan: float) -> int",
    "description": "Sposta la voce attiva a sinistra o a destra: -1 sinistra, 0 centro, 1 destra. Richiede uscita stereo.",
    "search": "faudiosetpan audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioSetVolume",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "(track_id: int, volume: float) -> int",
    "description": "Imposta il volume della voce attiva tra 0 (muto) e 1 (volume pieno).",
    "search": "faudiosetvolume audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioShutdown",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "() -> int",
    "description": "Arresta il backend audio Audio.",
    "search": "faudioshutdown audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioStart",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "(track_id: int, loop: bool = False) -> int",
    "description": "Avvia la traccia indicata. Puoi scegliere se ripeterla in loop.",
    "search": "faudiostart audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioStop",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "(track_id: int) -> int",
    "description": "Ferma le animazioni di Audio.",
    "search": "faudiostop audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FAudioUnload",
    "category": "Audio",
    "module": "PBE_AUDIO",
    "modes": [
      "NORMAL"
    ],
    "signature": "(track_id: int) -> int",
    "description": "Libera Audio.",
    "search": "faudiounload audio suono musica wav mp3 one-shot stato playing volume stereo pan riprodurre"
  },
  {
    "name": "FWorldChainAppend",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "NORMAL"
    ],
    "signature": "(chain_id: int, segment_id: int) -> int",
    "description": "Aggiunge un oggetto esistente alla fine di una catena di inseguimento.",
    "search": "fworldchainappend orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "FWorldChainAppendBatch",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(chain_id: int, segment_ids) -> int",
    "description": "Aggiunge in blocco oggetti esistenti alle catene indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fworldchainappendbatch orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "FWorldChainCreate",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "NORMAL"
    ],
    "signature": "(chain_id: int, object_type: int, head_id: int, segment_ids, spacing: float) -> int",
    "description": "Crea una catena di oggetti esistenti, ad esempio un serpente o una scia che segue la testa.",
    "search": "fworldchaincreate orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "FWorldChainRemove",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "NORMAL"
    ],
    "signature": "(chain_id: int) -> int",
    "description": "Rimuove una catena di inseguimento e libera i suoi collegamenti.",
    "search": "fworldchainremove orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "FWorldChainRemoveBatch",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(chain_ids) -> int",
    "description": "Rimuove in blocco gli oggetti dalle catene indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fworldchainremovebatch orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "FWorldIntersects",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "NORMAL"
    ],
    "signature": "(kind_a: int, id_a: int, kind_b: int, id_b: int, threshold: int = 128) -> bool",
    "description": "Verifica l'intersezione geometrica esatta fra due oggetti di tipo qualsiasi (Rect, Text, Sprite/GIF o Line).",
    "search": "fworldintersects orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "FWorldOrbit",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "NORMAL"
    ],
    "signature": "(object_type: int, object_id: int, target_type: int, target_id: int, radius: float, speed: float, phase: float = 0.0) -> int",
    "description": "Fa orbitare un oggetto attorno a un altro, anche se appartengono a tipi diversi (Rect, Text o Sprite).",
    "search": "fworldorbit orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "FWorldOrbitBatch",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(objects, targets, radii, speeds, phases=None) -> int",
    "description": "Configura in blocco orbite tra oggetti della scena; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fworldorbitbatch orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "FWorldOrbitStop",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "NORMAL"
    ],
    "signature": "(object_type: int, object_id: int) -> int",
    "description": "Ferma l'orbita attiva identificata dall'ID indicato.",
    "search": "fworldorbitstop orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "FWorldOrbitStopBatch",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(objects) -> int",
    "description": "Ferma in blocco le orbite identificate dagli ID; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "fworldorbitstopbatch orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "WorldChainAppend",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero con segno)",
    "description": "Aggiunge un oggetto esistente alla fine di una catena (ABI nativa MAX).",
    "search": "worldchainappend orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "WorldChainAppendBatch",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero con segno, arg2: puntatore a intero con segno, arg3: intero senza segno)",
    "description": "Aggiunge in blocco oggetti esistenti alle catene indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "worldchainappendbatch orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "WorldChainCreate",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno, arg2: intero senza segno, arg3: intero con segno, arg4: puntatore a intero con segno, arg5: intero senza segno, arg6: float)",
    "description": "Crea una catena di oggetti esistenti, ad esempio un serpente o una scia che segue la testa.",
    "search": "worldchaincreate orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "WorldChainRemove",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero con segno)",
    "description": "Rimuove una catena di inseguimento (ABI nativa MAX).",
    "search": "worldchainremove orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "WorldChainRemoveBatch",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero senza segno, arg2: puntatore a intero con segno)",
    "description": "Rimuove in blocco gli oggetti dalle catene indicate; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "worldchainremovebatch orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "WorldIntersects",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero senza segno, arg2: intero con segno, arg3: intero senza segno, arg4: intero con segno, arg5: intero senza segno)",
    "description": "Verifica l'intersezione geometrica esatta fra due oggetti (ABI nativa MAX).",
    "search": "worldintersects orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "WorldOrbit",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero senza segno, arg2: intero con segno, arg3: intero senza segno, arg4: intero con segno, arg5: float, arg6: float, arg7: float)",
    "description": "Fa orbitare un oggetto attorno a un altro, anche se appartengono a tipi diversi (Rect, Text o Sprite).",
    "search": "worldorbit orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "WorldOrbitBatch",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero senza segno, arg2: puntatore a intero senza segno, arg3: puntatore a intero con segno, arg4: puntatore a intero senza segno, arg5: puntatore a intero con segno, arg6: puntatore a float, arg7: puntatore a float, arg8: puntatore a float)",
    "description": "Configura in blocco orbite tra oggetti della scena; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "worldorbitbatch orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "WorldOrbitStop",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: intero senza segno, arg2: intero con segno)",
    "description": "Ferma un'orbita attiva (ABI nativa MAX).",
    "search": "worldorbitstop orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "WorldOrbitStopBatch",
    "category": "Orbite e catene",
    "module": "PBE_WORLD",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: intero senza segno, arg2: puntatore a intero senza segno, arg3: puntatore a intero con segno)",
    "description": "Ferma in blocco le orbite identificate dagli ID; elabora gli ID forniti con una singola chiamata nativa.",
    "search": "worldorbitstopbatch orbite e catene orbita seguire scia serpente catena segmenti intersezione collisione"
  },
  {
    "name": "FPackAffine",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(data, scale: float = 1.0, offset: float = 0.0)",
    "description": "Applica una trasformazione affine ai dati Pack.",
    "search": "fpackaffine dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackCircle",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, cx: float, cy: float, rx: float, ry: float = None, start: float = 0.0, span: float = 1.0)",
    "description": "Genera posizioni su un cerchio Pack.",
    "search": "fpackcircle dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackCircleXY",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, cx: float, cy: float, rx: float, ry: float = None, start: float = 0.0, span: float = 1.0)",
    "description": "Genera posizioni su un cerchio Pack.",
    "search": "fpackcirclexy dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackGradient",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, *stops)",
    "description": "Interpola una palette di colori Pack.",
    "search": "fpackgradient dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackGrid",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, x0: float, y0: float, dx: float, dy: float, cols: int)",
    "description": "Genera in C le posizioni di una griglia e restituisce un buffer riutilizzabile per le API batch.",
    "search": "fpackgrid dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackGridXY",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, x0: float, y0: float, dx: float, dy: float, cols: int)",
    "description": "Genera in C due buffer separati X e Y: utili per creare rapidamente molti elementi.",
    "search": "fpackgridxy dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackI64Range",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first: int, count: int, step: int = 1)",
    "description": "Applica I64Range a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "fpacki64range dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackIdRange",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL",
      "BATCH"
    ],
    "signature": "(first: int, count: int, step: int = 1)",
    "description": "Genera una sequenza di ID contigui senza un ciclo Python.",
    "search": "fpackidrange dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackIdShuffle",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(ids, seed: int = 0)",
    "description": "Mescola in modo nativo gli ID di un buffer usando il seed specificato.",
    "search": "fpackidshuffle dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackLine",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, x0: float, y0: float, x1: float, y1: float)",
    "description": "Genera in C posizioni equidistanti lungo una linea tra due punti.",
    "search": "fpackline dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackLineData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(xy, wh, colors)",
    "description": "Prepara record di posizione, dimensione e colore Line per un batch nativo.",
    "search": "fpacklinedata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackLinspace",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, start: float, stop: float)",
    "description": "Genera valori equidistanti Pack.",
    "search": "fpacklinspace dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackOffsetXY",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(base_x, base_y, offset_x: float = 0.0, offset_y: float = 0.0)",
    "description": "Applica uno spostamento scalare X/Y a due array SoA float32 separati in una chiamata nativa.",
    "search": "fpackoffsetxy dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackRainbow",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, sat: float = 1.0, val: float = 1.0, alpha: float = 1.0, hue0: float = 0.0, hue_span: float = 1.0)",
    "description": "Genera una palette arcobaleno Pack.",
    "search": "fpackrainbow dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackRamp",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, start: float, step: float)",
    "description": "Genera una rampa di valori Pack.",
    "search": "fpackramp dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackRandomColors",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, lo=(0.0, 0.0, 0.0, 1.0), hi=(1.0, 1.0, 1.0, 1.0), seed: int = 0)",
    "description": "Riempie un buffer con colori casuali RGBA.",
    "search": "fpackrandomcolors dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackRandomFloats",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, lo: float, hi: float, seed: int = 0)",
    "description": "Genera valori casuali Pack.",
    "search": "fpackrandomfloats dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackRandomXY",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(count: int, x0: float, y0: float, x1: float, y1: float, seed: int = 0)",
    "description": "Genera valori casuali Pack.",
    "search": "fpackrandomxy dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackRectData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(xy, wh, colors)",
    "description": "Prepara record di posizione, dimensione e colore Rect per un batch nativo.",
    "search": "fpackrectdata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackSpriteData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(xy, wh, colors)",
    "description": "Prepara record di posizione, dimensione e colore Sprite per un batch nativo.",
    "search": "fpackspritedata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackTextData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(xy, sizes, colors)",
    "description": "Prepara record di posizione, dimensione e colore Text per un batch nativo.",
    "search": "fpacktextdata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackTile",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(src, count: int, group: int = 1)",
    "description": "Ripete un pattern nel buffer Pack.",
    "search": "fpacktile dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackTileDirect",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(src, count: int, group: int = 1)",
    "description": "Copia ciclicamente un pattern in un buffer di destinazione write-only senza leggerlo.",
    "search": "fpacktiledirect dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "FPackToInt32",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "NORMAL"
    ],
    "signature": "(values)",
    "description": "Esegue ToInt32 nella categoria Dati e batch; la firma mostra i parametri accettati.",
    "search": "fpacktoint32 dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "NewBytes",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(count: int)",
    "description": "Alloca un buffer uint8 per risultati e maschere native.",
    "search": "newbytes dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "NewColors",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(count: int)",
    "description": "Alloca un buffer float32 RGBA per palette e batch MAX.",
    "search": "newcolors dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "NewFloats",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(count: int)",
    "description": "Alloca una volta un buffer float32 riutilizzabile per i dati MAX.",
    "search": "newfloats dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "NewI64",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(count: int)",
    "description": "Alloca un buffer int64 riutilizzabile per i generatori MAX.",
    "search": "newi64 dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "NewIds",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(count: int)",
    "description": "Alloca una volta un buffer int32 per gli ID; riempilo con PackIdRange e riusalo in MAX.",
    "search": "newids dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "NewLineData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(count: int)",
    "description": "Alloca un buffer riutilizzabile per dati e batch.",
    "search": "newlinedata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "NewRectData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(count: int)",
    "description": "Alloca un buffer di record Rect da riempire e riutilizzare nelle chiamate batch MAX.",
    "search": "newrectdata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "NewSpriteData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(count: int)",
    "description": "Alloca un buffer di record Sprite da riempire e riutilizzare nelle chiamate batch MAX.",
    "search": "newspritedata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "NewTextData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(count: int)",
    "description": "Alloca un buffer di record Text da riempire e riutilizzare nelle chiamate batch MAX.",
    "search": "newtextdata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "NewU32",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(count: int)",
    "description": "Alloca un buffer uint32 riutilizzabile, utile anche per colori RGBA8 impacchettati.",
    "search": "newu32 dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "NewXY",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(count: int)",
    "description": "Alloca un buffer di coppie X/Y float32 per i generatori nativi MAX.",
    "search": "newxy dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackAffine",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Applica una trasformazione affine ai dati Pack.",
    "search": "packaffine dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackCircle",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: float, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float)",
    "description": "Genera posizioni su un cerchio Pack.",
    "search": "packcircle dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackCircleXY",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: puntatore a float, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: float, arg9: float)",
    "description": "Genera posizioni su un cerchio Pack.",
    "search": "packcirclexy dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackGradient",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: puntatore a float, arg4: intero senza segno)",
    "description": "Interpola una palette di colori Pack.",
    "search": "packgradient dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackGrid",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: float, arg4: float, arg5: float, arg6: float, arg7: intero senza segno)",
    "description": "Genera in C le posizioni di una griglia e restituisce un buffer riutilizzabile per le API batch.",
    "search": "packgrid dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackGridXY",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: puntatore a float, arg3: intero senza segno, arg4: float, arg5: float, arg6: float, arg7: float, arg8: intero senza segno)",
    "description": "Genera in C due buffer separati X e Y: utili per creare rapidamente molti elementi.",
    "search": "packgridxy dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackI64Range",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero con segno, arg4: intero con segno)",
    "description": "Applica I64Range a più elementi o a un intervallo contiguo, in una sola chiamata nativa.",
    "search": "packi64range dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackIdRange",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX",
      "BATCH"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero con segno, arg4: intero con segno)",
    "description": "Genera una sequenza di ID contigui senza un ciclo Python.",
    "search": "packidrange dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackIdShuffle",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: intero senza segno, arg3: intero senza segno)",
    "description": "Mescola in modo nativo gli ID di un buffer usando il seed specificato.",
    "search": "packidshuffle dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackLine",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: float, arg4: float, arg5: float, arg6: float)",
    "description": "Genera in C posizioni equidistanti lungo una linea tra due punti.",
    "search": "packline dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackLineData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Prepara record di posizione, dimensione e colore Line per un batch nativo.",
    "search": "packlinedata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackLinspace",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Genera valori equidistanti Pack.",
    "search": "packlinspace dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackOffsetXY",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: puntatore a float, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: float, arg7: float)",
    "description": "Applica uno spostamento a coordinate X/Y separate in una singola operazione nativa.",
    "search": "packoffsetxy dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackRainbow",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: float, arg4: float, arg5: float, arg6: float, arg7: float)",
    "description": "Genera una palette arcobaleno Pack.",
    "search": "packrainbow dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackRamp",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: float, arg4: float)",
    "description": "Genera una rampa di valori Pack.",
    "search": "packramp dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackRandomF",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: float, arg4: float, arg5: intero senza segno)",
    "description": "Riempie un buffer con float casuali nell'intervallo specificato.",
    "search": "packrandomf dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackRandomRGBA",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno)",
    "description": "Riempie un buffer con colori casuali RGBA usando la firma nativa MAX.",
    "search": "packrandomrgba dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackRandomXY",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: float, arg4: float, arg5: float, arg6: float, arg7: intero senza segno)",
    "description": "Genera valori casuali Pack.",
    "search": "packrandomxy dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackRectData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Prepara record di posizione, dimensione e colore Rect per un batch nativo.",
    "search": "packrectdata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackSpriteData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Prepara record di posizione, dimensione e colore Sprite per un batch nativo.",
    "search": "packspritedata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackTextData",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a float, arg2: intero senza segno, arg3: puntatore a float, arg4: puntatore a float, arg5: intero senza segno, arg6: puntatore a float, arg7: intero senza segno)",
    "description": "Prepara record di posizione, dimensione e colore Text per un batch nativo.",
    "search": "packtextdata dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackTile",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno, arg3: puntatore, arg4: intero senza segno, arg5: intero senza segno)",
    "description": "Ripete un pattern nel buffer Pack.",
    "search": "packtile dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackTileDirect",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore, arg2: intero senza segno, arg3: puntatore, arg4: intero senza segno, arg5: intero senza segno)",
    "description": "Copia ciclicamente un pattern in memoria upload write-combined senza leggerla.",
    "search": "packtiledirect dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  },
  {
    "name": "PackToInt32",
    "category": "Dati e batch",
    "module": "PBE_PACK",
    "modes": [
      "MAX"
    ],
    "signature": "(arg1: puntatore a intero con segno, arg2: puntatore a float, arg3: intero senza segno)",
    "description": "Esegue ToInt32 nella categoria Dati e batch; la firma mostra i parametri accettati.",
    "search": "packtoint32 dati e batch molti tanti raggruppare gruppo batch migliaia buffer array griglia dati casuale colori rainbow"
  }
];
