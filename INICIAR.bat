@echo off
cd /d "%~dp0trainer\app" 2>nul || (echo Rode o INSTALAR.bat primeiro. & pause & exit /b 1)
call npm start
if errorlevel 1 pause
