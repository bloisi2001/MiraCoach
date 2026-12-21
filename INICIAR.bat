@echo off
cd /d "%~dp0"
if not exist "trainer\app\node_modules\electron\path.txt" (
  echo O MiraCoach ainda nao esta instalado neste computador. Abrindo o instalador.
  call INSTALAR.bat || exit /b 1
)
node aplicar.mjs || (pause & exit /b 1)
cd trainer\app
call npm start
if errorlevel 1 pause
