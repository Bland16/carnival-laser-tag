@echo off
cd /d "%~dp0"
python laptop\play.py %*
if errorlevel 1 pause
