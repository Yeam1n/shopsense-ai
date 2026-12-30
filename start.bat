@echo off
setlocal
cd /d "%~dp0"

echo ==============================================
echo   ShopSense AI - Luminae Marketplace Launcher
echo ==============================================

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 20+ and reopen this window.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Reinstall Node.js with npm enabled.
  pause
  exit /b 1
)
where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found. Install Python 3.11+ and add it to PATH.
  pause
  exit /b 1
)

if not exist "apps\api\.env" copy "apps\api\.env.example" "apps\api\.env" >nul
if not exist "apps\web\.env" copy "apps\web\.env.example" "apps\web\.env" >nul

if not exist "apps\api\node_modules" (
  echo Installing Express API dependencies...
  pushd "apps\api"
  call npm install
  if errorlevel 1 (popd & echo API dependency installation failed. & pause & exit /b 1)
  popd
)
if not exist "apps\web\node_modules" (
  echo Installing React frontend dependencies...
  pushd "apps\web"
  call npm install
  if errorlevel 1 (popd & echo Frontend dependency installation failed. & pause & exit /b 1)
  popd
)
if not exist "ai-service\.venv\Scripts\python.exe" (
  echo Creating Python virtual environment...
  pushd "ai-service"
  call python -m venv .venv
  if errorlevel 1 (popd & echo Could not create Python virtual environment. & pause & exit /b 1)
  call .venv\Scripts\python.exe -m pip install --upgrade pip
  call .venv\Scripts\python.exe -m pip install -r requirements.txt
  if errorlevel 1 (popd & echo AI dependencies could not be installed. & pause & exit /b 1)
  echo installed> .venv\shopsense-installed.flag
  popd
) else (
  if not exist "ai-service\.venv\shopsense-installed.flag" (
    pushd "ai-service"
    call .venv\Scripts\python.exe -m pip install -r requirements.txt
    if errorlevel 1 (popd & echo AI dependencies could not be installed. & pause & exit /b 1)
    echo installed> .venv\shopsense-installed.flag
    popd
  )
)

echo.
echo Make sure MySQL is STARTED in XAMPP Control Panel.
echo The API will create the shopsense_ai database automatically.
echo.
start "ShopSense API - Express" cmd /k "cd /d ""%~dp0apps\api"" && npm run dev"
start "ShopSense AI - FastAPI" cmd /k "cd /d ""%~dp0ai-service"" && .venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8001"
start "ShopSense Web - React" cmd /k "cd /d ""%~dp0apps\web"" && npm run dev"

echo Services are opening in separate windows.
echo Frontend: http://localhost:5173
echo API:      http://localhost:3000/api/health
echo AI:       http://localhost:8001/health
echo.
pause
endlocal
