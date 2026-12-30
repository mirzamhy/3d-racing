@echo off
cd /d "%~dp0"
powershell -NoProfile -Command "if (-not (Get-NetTCPConnection -LocalPort 8095 -State Listen -ErrorAction SilentlyContinue)) { Start-Process python -ArgumentList '-m','http.server','8095','--bind','127.0.0.1' -WorkingDirectory '%~dp0' -WindowStyle Minimized; Start-Sleep -Seconds 1 }; Start-Process 'http://127.0.0.1:8095/'"
