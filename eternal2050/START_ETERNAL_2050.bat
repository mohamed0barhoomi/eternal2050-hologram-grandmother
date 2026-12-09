@echo off
title ETERNAL 2050
cd /d "%~dp0"

if not exist node_modules (
  echo Installing dependencies, one moment...
  call npm install
)

rem Start the local server if it is not already running on port 2050
netstat -ano | findstr /R /C:"127.0.0.1:2050 .*LISTENING" >nul
if errorlevel 1 (
  echo Starting the ETERNAL 2050 server...
  start "ETERNAL 2050 server" /min cmd /c "node server.js > data\server.log 2>&1"
  timeout /t 3 /nobreak >nul
)

rem Open Chrome full screen in its own window/profile (falls back to Edge)
set URL=http://localhost:2050/
set FLAGS=--app=%URL% --start-fullscreen --autoplay-policy=no-user-gesture-required --user-data-dir="%~dp0data\browser-profile" --no-first-run --disable-features=Translate
set CHROME=C:\Program Files\Google\Chrome\Application\chrome.exe
set EDGE=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe
if exist "%CHROME%" (
  start "" "%CHROME%" %FLAGS%
) else (
  start "" "%EDGE%" %FLAGS%
)
echo.
echo ETERNAL 2050 is running at %URL%
echo Allow the microphone when the browser asks. Close this window when you are done
echo (the server keeps running in the minimised "ETERNAL 2050 server" window).
timeout /t 8 >nul
