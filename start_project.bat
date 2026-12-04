@echo off
setlocal
cd /d "%~dp0"
set "ROOT=%CD%"
echo ==============================================
echo   AI Live Subtitle Generator - Windows setup
echo ==============================================
where python >nul 2>nul || (echo ERROR: Python 3.10+ is required. Install Python and retry.& exit /b 1)
where node >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul || (echo ERROR: Node.js 20+ is required. Install Node.js and retry.& exit /b 1)
where npm >nul 2>nul
if not errorlevel 1 (set "PKG=npm") else (
  where pnpm >nul 2>nul
  if errorlevel 1 (echo ERROR: Install npm or pnpm to install frontend packages.& exit /b 1)
  set "PKG=pnpm"
)
python -c "import sys; raise SystemExit(0 if sys.version_info >= (3,10) else 1)"
if errorlevel 1 (echo ERROR: Python 3.10 or newer is required.& exit /b 1)
if not exist "backend\.venv\Scripts\python.exe" (
  echo Creating backend virtual environment...
  python -m venv "backend\.venv" || (echo ERROR: Could not create the Python virtual environment.& exit /b 1)
)
echo Installing backend dependencies...
"backend\.venv\Scripts\python.exe" -m pip install -r "backend\requirements.txt" || (echo ERROR: Backend dependency installation failed.& exit /b 1)
if not exist "backend\.env" copy "backend\.env.example" "backend\.env" >nul
if not exist "frontend\node_modules\.bin\vite.cmd" (
  echo Installing frontend dependencies with %PKG%...
  pushd frontend
  if "%PKG%"=="npm" (call npm install) else (call pnpm install)
  if errorlevel 1 (popd& echo ERROR: Frontend dependency installation failed.& exit /b 1)
  popd
)
if not exist logs mkdir logs
echo Starting FastAPI and Vite in separate terminal windows...
start "AI Subtitle Backend" /D "%ROOT%\backend" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000"
if "%PKG%"=="npm" (start "AI Subtitle Frontend" /D "%ROOT%\frontend" cmd /k "npm run dev -- --host 127.0.0.1") else (start "AI Subtitle Frontend" /D "%ROOT%\frontend" cmd /k "node node_modules/vite/bin/vite.js --host 127.0.0.1")
echo.
echo Frontend: use the Local URL shown in the AI Subtitle Frontend window.
echo Backend:  http://127.0.0.1:8000/health
echo Wait for the backend model to load and confirm its health URL before starting captions.
echo Grant camera and microphone access in your browser when prompted.
endlocal
