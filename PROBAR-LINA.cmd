@echo off
cd /d "%~dp0"
call INICIAR.cmd --test
if not errorlevel 1 pause
