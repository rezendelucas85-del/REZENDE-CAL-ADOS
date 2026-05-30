@echo off
title Rezende Calcados - Servidor
cd /d "%~dp0"
echo.
echo  ================================
echo   Rezende Calcados - Iniciando...
echo  ================================
echo.
echo  Loja:  http://localhost:3000
echo  Admin: http://localhost:3000/admin
echo.
echo  Nao feche esta janela!
echo.
node server.js
pause
