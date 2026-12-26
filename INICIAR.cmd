@echo off
setlocal
cd /d "%~dp0"
title DEFIENDETE - Portal local 20
set PYTHONUTF8=1
set PYTHONPATH=
set PYTHONHOME=
set PIP_DISABLE_PIP_VERSION_CHECK=1
if exist ".git" if exist "scripts\lina_git.py" (
    py -3.12 -c "import struct; assert struct.calcsize('P')==8" >nul 2>&1
    if errorlevel 1 (
        python -c "import sys, struct; assert sys.version_info[:2]==(3,12) and struct.calcsize('P')==8" >nul 2>&1
        if errorlevel 1 goto falta
        python -u scripts\lina_git.py %1
    ) else (
        py -3.12 -u scripts\lina_git.py %1
    )
    if errorlevel 1 (
        echo No se completo el inicio. Revisa el mensaje anterior.
        pause
        exit /b 1
    )
    exit /b 0
)
set "PY=.venv-lina\Scripts\python.exe"
if exist "%PY%" goto instalar
echo Preparando el entorno privado de Lina...
py -3.12 -c "import struct; assert struct.calcsize('P')==8" >nul 2>&1
if errorlevel 1 goto porpath
py -3.12 -m venv .venv-lina
if errorlevel 1 goto fallo
goto instalar
:porpath
python -c "import sys, struct; assert sys.version_info[:2]==(3,12) and struct.calcsize('P')==8" >nul 2>&1
if errorlevel 1 goto falta
python -m venv .venv-lina
if errorlevel 1 goto fallo
:instalar
if exist ".venv-lina\listo02" goto interfaz
if not exist "wheels\*.whl" goto enlinea
"%PY%" -m pip install --no-index --find-links=wheels --require-hashes -r backend\windows.lock
if errorlevel 1 goto fallo
goto revisar
:enlinea
"%PY%" -m pip install --require-hashes -r backend\windows.lock
if errorlevel 1 goto fallo
:revisar
"%PY%" -m pip check
if errorlevel 1 goto fallo
echo OK> ".venv-lina\listo02"
:interfaz
if exist "frontend\dist\index.html" goto arrancar
pushd frontend
call npm.cmd ci --no-audit --no-fund
if errorlevel 1 goto fallo
call npm.cmd run build
if errorlevel 1 goto fallo
popd
:arrancar
"%PY%" -u backend\run_local.py %1
if errorlevel 1 goto fallo
exit /b 0
:falta
echo Se requiere Python 3.12 de 64 bits.
:fallo
echo No se completo el inicio o la prueba. Conserva el mensaje de error.
pause
exit /b 1
