@echo off
chcp 65001 >nul
title Lloguer WhatsApp
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  No trobo Node.js en aquest ordinador.
  echo  Instal.la'l des de https://nodejs.org ^(versio LTS^) i torna a obrir aquest fitxer.
  echo.
  start https://nodejs.org
  pause
  exit /b 1
)

if not exist node_modules (
  echo  Primer cop: instal.lant les llibreries ^(1-2 minuts^)...
  set PUPPETEER_SKIP_DOWNLOAD=true
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo  Error instal.lant les llibreries.
    pause
    exit /b 1
  )
)

start "" http://localhost:3029
node server.js
pause
