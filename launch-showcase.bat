@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   Particle Mirror  --  Showcase Launcher
echo ============================================
echo.

echo [1/3] Building production bundle...
call npm run build
if errorlevel 1 (
  echo.
  echo *** Build failed. Aborting. ***
  pause
  exit /b 1
)

echo.
echo [2/3] Starting preview server on http://localhost:4173 ...
start "Particle Mirror Server" cmd /c "npm run preview -- --port 4173 --strictPort"

echo [3/3] Waiting for the server to come up...
timeout /t 5 /nobreak >nul

set "URL=http://localhost:4173"
REM Persistent profile so the camera permission is granted once and remembered.
set "PROFILE=%~dp0.chrome-showcase"

set "CHROME="
for %%P in (
  "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
  "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
  "%LocalAppData%\Google\Chrome\Application\chrome.exe"
) do if not defined CHROME if exist "%%~P" set "CHROME=%%~P"

echo Launching Chrome...
if defined CHROME (
  start "" "%CHROME%" --user-data-dir="%PROFILE%" --app=%URL% --start-fullscreen --autoplay-policy=no-user-gesture-required
) else (
  echo   (chrome.exe not found in the usual places - trying the default handler)
  start "" chrome --user-data-dir="%PROFILE%" --app=%URL% --start-fullscreen --autoplay-policy=no-user-gesture-required
)

echo.
echo ============================================
echo   Running. Press H in the window for controls.
echo   Close the "Particle Mirror Server" window to stop.
echo ============================================
endlocal
