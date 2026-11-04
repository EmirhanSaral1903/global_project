@echo off
title Interactive Globe
cd /d "%~dp0backend"

echo Sunucu baslatiliyor...
start "" http://localhost:8000
py -m uvicorn main:app --host 127.0.0.1 --port 8000

echo.
echo Sunucu durdu. Kapatmak icin bir tusa bas.
pause >nul
