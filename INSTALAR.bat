@echo off
setlocal
cd /d "%~dp0"
title Instalando o MiraCoach
echo Instalando o MiraCoach. Deixe esta janela aberta ate o fim.
echo.

rem Node.js 20 ou mais novo
call :temnode
if errorlevel 1 (
  echo Instalando o Node.js. O Windows pode pedir permissao: clique em Sim.
  call :winget OpenJS.NodeJS.LTS || goto :falhou
  call :caminhos
  call :temnode || goto :reabrir
)

rem Git
where git >nul 2>nul
if errorlevel 1 (
  echo Instalando o Git. O Windows pode pedir permissao: clique em Sim.
  call :winget Git.Git || goto :falhou
  call :caminhos
  where git >nul 2>nul || goto :reabrir
)

node instalar.mjs
if errorlevel 1 (echo. & echo A instalacao parou. Leia a mensagem acima e rode o INSTALAR.bat de novo. & pause & exit /b 1)
pause
exit /b 0

:temnode
where node >nul 2>nul || exit /b 1
node -e "process.exit(+process.versions.node.split('.')[0] < 20 ? 1 : 0)" || exit /b 1
exit /b 0

:winget
where winget >nul 2>nul || exit /b 1
winget install --id %1 -e --silent --accept-package-agreements --accept-source-agreements
rem O resultado e conferido depois, procurando o programa
exit /b 0

:caminhos
rem Pega o PATH novo sem precisar fechar a janela
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
if exist "%ProgramFiles%\Git\cmd\git.exe" set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
if exist "%LOCALAPPDATA%\Programs\Git\cmd\git.exe" set "PATH=%LOCALAPPDATA%\Programs\Git\cmd;%PATH%"
exit /b 0

:reabrir
echo.
echo Feche esta janela e abra o INSTALAR.bat de novo para continuar.
echo Se a mensagem voltar, instale manualmente: Node.js LTS em https://nodejs.org e Git em https://git-scm.com
pause
exit /b 1

:falhou
echo.
echo Nao consegui instalar sozinho. Instale manualmente e rode de novo:
echo   Node.js LTS: https://nodejs.org
echo   Git: https://git-scm.com
pause
exit /b 1
