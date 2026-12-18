@echo off
cd /d "%~dp0"
if not exist "trainer\app\package.json" (echo Rode o INSTALAR.bat primeiro. & pause & exit /b 1)
node aplicar.mjs || (pause & exit /b 1)
cd trainer\app
call npm start
if errorlevel 1 pause
