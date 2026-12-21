@echo off
setlocal
cd /d "%~dp0"
title PyBitEngine - Documentazione

where node >nul 2>nul
if errorlevel 1 (
  echo ERRORE: Node.js non e' installato o non e' presente nel PATH.
  echo Installa una versione LTS recente di Node.js da https://nodejs.org/ e riapri questo file.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo ERRORE: npm non e' disponibile. Reinstalla Node.js includendo npm.
  pause
  exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
  echo.
  echo Prima configurazione: installazione delle dipendenze...
  call npm install
  if errorlevel 1 (
    echo.
    echo ERRORE durante npm install. Controlla la connessione Internet e riprova.
    pause
    exit /b 1
  )
)

echo.
echo Avvio della documentazione PyBitEngine su http://localhost:3000
 echo Premi CTRL+C in questa finestra per arrestare il server.
echo.
call npm run dev -- --open
if errorlevel 1 (
  echo.
  echo L'app non si e' avviata. Controlla il messaggio di errore qui sopra.
  pause
)
endlocal
