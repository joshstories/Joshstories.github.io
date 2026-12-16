@echo off
cd /d "%~dp0"

rem Pruefen, ob Python wirklich installiert ist
py -c "import sys" >nul 2>&1
if errorlevel 1 (
  echo Python ist noch nicht eingerichtet. Wird jetzt installiert ...
  py install default
)

py -c "import sys" >nul 2>&1
if errorlevel 1 (
  python fernbedienung.py %*
) else (
  py fernbedienung.py %*
)
pause
