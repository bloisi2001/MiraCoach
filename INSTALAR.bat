@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta o Node.js. Instale a versao LTS em https://nodejs.org e rode de novo. & pause & exit /b 1)
node instalar.mjs
pause
