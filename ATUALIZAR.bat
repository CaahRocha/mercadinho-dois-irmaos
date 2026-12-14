@echo off
title Atualizando Sistema Mercadinho
cd /d "%~dp0"
echo.
echo ========================================
echo    ATUALIZANDO SISTEMA MERCADINHO
echo ========================================
echo.

REM Backup obrigatorio antes de atualizar. Se falhar, nao atualiza.
if exist "database\mercado.db" (
    if not exist "database\backups" mkdir "database\backups"
    for /f "usebackq delims=" %%t in (`powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH-mm-ss"`) do set "STAMP=%%t"
    copy /Y "database\mercado.db" "database\backups\mercado-%STAMP%-antes-atualizar.bat.db" >nul
    if errorlevel 1 (
        echo ERRO no backup. Atualizacao cancelada para proteger os dados.
        pause
        exit /b 1
    )
    echo Backup criado em database\backups\
)

echo Baixando atualizacoes do GitHub...
git pull origin main
if errorlevel 1 (
    echo ERRO ao baixar atualizacao. Nada foi trocado alem do backup.
    pause
    exit /b 1
)

echo Atualizando dependencias do backend...
cd backend
call npm install
cd ..\frontend
echo Atualizando dependencias do frontend...
call npm install
echo Reconstruindo a tela...
call npm run build
cd ..

echo.
echo ========================================
echo    ATUALIZADO COM SUCESSO!
echo    Dados preservados em database\
echo ========================================
echo Agora execute INICIAR.bat para rodar o sistema.
pause
