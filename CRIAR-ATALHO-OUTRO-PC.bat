@echo off
title Atalho para outro PC
echo.
echo Este atalho e para o OUTRO PC, que NAO roda o INICIAR.
echo Ele abre o sistema pelo IP do PC servidor.
echo.
set /p IP=Digite o IP do PC servidor (ex.: 192.168.0.10): 
if "%IP%"=="" (
    echo IP nao informado. Nada foi criado.
    pause
    exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Mercadinho Dois Irmaos.url'); $s.TargetPath='http://%IP%:3001'; $s.Save()"
echo Atalho criado: http://%IP%:3001
echo Nao rode o INICIAR neste PC, para nao criar outro banco de dados.
pause
