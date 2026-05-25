@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"

echo [OA] Checking Node.js...
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Please install Node.js 18+.
  exit /b 1
)

echo [OA] Freeing ports 3001 (api) and 5174-5180 (web)...
for %%P in (3001 5174 5175 5176 5177 5178 5179 5180) do (
  for /f "tokens=5" %%A in ('netstat -aon ^| findstr /r /c:":%%P .*LISTENING"') do (
    echo Killing PID %%A on port %%P
    taskkill /f /pid %%A >nul 2>nul
  )
)

echo [OA] Starting API...
start "OA API" cmd /c "cd /d %~dp0 && npm --workspace apps/api run dev"

echo [OA] Starting WEB...
start "OA WEB" cmd /c "cd /d %~dp0 && npm --workspace apps/web run dev -- --port 5174 --strictPort"

echo [OA] Done. If this is the first run, please run: npm install
endlocal
