@echo off
title Criar atalho do Mercadinho
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Mercadinho Dois Irmaos.lnk'); $s.TargetPath='%~dp0INICIAR.bat'; $s.WorkingDirectory='%~dp0'; $s.IconLocation='%~dp0icone.ico'; $s.Description='Mercadinho Dois Irmaos - PC servidor'; $s.Save()"
echo Atalho criado na Area de Trabalho com icone de carrinho.
pause
