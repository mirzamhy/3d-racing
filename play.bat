@echo off
cd /d "%~dp0"
powershell -NoProfile -Command "if (-not (Get-NetTCPConnection -LocalPort 8097 -State Listen -ErrorAction SilentlyContinue)) { Start-Process python -ArgumentList 'server.py','8097' -WorkingDirectory '%~dp0' -WindowStyle Minimized; Start-Sleep -Seconds 1 }; Start-Process 'http://127.0.0.1:8097/'"
