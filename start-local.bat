@echo off
setlocal
cd /d "%~dp0"

echo ================================================
echo          CAMPUSCRAVINGS - LOCAL DEMO
echo ================================================
echo.

if not exist node_modules (
  echo Dependencies are not installed yet.
  echo Run: npm install
  pause
  exit /b 1
)

where py >nul 2>nul
if not errorlevel 1 (
  echo Starting local SQLite API on port 4000...
  start "CampusCravings Backend API" cmd /k "cd /d ""%~dp0"" && py -3 backend\server.py"
) else (
  where python >nul 2>nul
  if errorlevel 1 (
    echo Python 3 was not found. Install Python 3.10+ and try again.
    pause
    exit /b 1
  )
  echo Starting local SQLite API on port 4000...
  start "CampusCravings Backend API" cmd /k "cd /d ""%~dp0"" && python backend\server.py"
)

timeout /t 2 /nobreak >nul

echo Starting frontend on port 5173...
start "CampusCravings Frontend" cmd /k "cd /d ""%~dp0"" && npm run dev:lan"

echo.
echo Local browser: http://localhost:5173
echo Evaluators on the same Wi-Fi: http://YOUR-LAPTOP-IP:5173
echo Find your laptop IP with: ipconfig
echo Keep both terminal windows open during the demo.
echo.
pause
