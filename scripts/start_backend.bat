@echo off
setlocal
cd /d "%~dp0..\backend"
if not exist ".venv\Scripts\python.exe" (echo ERROR: Run start_project.bat first to create the backend environment.& exit /b 1)
if not exist ".env" copy ".env.example" ".env" >nul
".venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
endlocal
