@echo off
cd /d %~dp0
echo Abriendo 2DTODAY en http://localhost:8000 ...
start http://localhost:8000
python server.py
pause
