@echo off
title Mercadinho Dois Irmaos
echo.
echo ========================================
echo    MERCADINHO DOIS IRMAOS
echo ========================================
echo.

echo Verificando porta 3001...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3001 ^| findstr LISTENING') do (
    taskkill /PID %%a /F >nul 2>&1
)

cd /d "%~dp0backend"
set NODE_ENV=production

echo Iniciando servidor...
start /B node src/server.js
timeout /t 4 /nobreak >nul
start "" "http://localhost:3001"

echo.
echo ========================================
echo    SISTEMA RODANDO!
echo    Neste PC: http://localhost:3001
for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -ExpandProperty IPAddress"`) do echo    Na rede:  http://%%i:3001
echo    NAO FECHE ESTA JANELA!
echo ========================================
echo.
cmd /k
