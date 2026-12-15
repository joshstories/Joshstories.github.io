@echo off
cd /d "%~dp0"
py fernbedienung.py %*
if errorlevel 1 python fernbedienung.py %*
pause
