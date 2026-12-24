@echo off
SETLOCAL
SET "PATH=C:\Program Files\nodejs;%PATH%"
cd /d "%~dp0"
echo ==============================================================
echo   [BAA - Osorio] Iniciando Painel Web do Corpo de Alunos (BAA_Admin)
echo   Acesse: http://localhost:3000
echo ==============================================================
start http://localhost:3000
"C:\Program Files\nodejs\node.exe" server.mjs
