@echo off
setlocal

cd /d "%~dp0"

echo [FitForge] Starting setup and server...

where py >nul 2>nul
if %errorlevel%==0 (
    py -3.12 -m pip install -r requirements.txt
    if errorlevel 1 py -m pip install -r requirements.txt

    echo.
    echo [FitForge] Launching app on http://127.0.0.1:5000
    py -3.12 app.py
    if errorlevel 1 py app.py
) else (
    python -m pip install -r requirements.txt

    echo.
    echo [FitForge] Launching app on http://127.0.0.1:5000
    python app.py
)

echo.
echo [FitForge] Server stopped.
pause
