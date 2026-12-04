@echo off
setlocal
cd /d "%~dp0..\frontend"
if not exist "node_modules\.bin\vite.cmd" (echo ERROR: Frontend dependencies are missing. Run start_project.bat first.& exit /b 1)
where npm >nul 2>nul
if not errorlevel 1 (call npm run dev -- --host 127.0.0.1) else (node node_modules/vite/bin/vite.js --host 127.0.0.1)
endlocal
