@echo off
cd /d "%~dp0"
if not exist vendor mkdir vendor
curl.exe -fL --connect-timeout 10 --max-time 60 "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js" -o vendor\three.tmp
if errorlevel 1 curl.exe -fL --connect-timeout 10 --max-time 60 "https://unpkg.com/three@0.160.0/build/three.min.js" -o vendor\three.tmp
if errorlevel 1 (echo Download failed. Check internet and try again. & pause & exit /b 1)
move /y vendor\three.tmp vendor\three.min.js
 echo Engine installed. Restart GMX Studio.
pause
