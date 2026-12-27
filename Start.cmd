@echo off
setlocal
set "page=%~dp0index.html"
for %%E in ("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Google\Chrome\Application\chrome.exe") do (
  if exist "%%~E" (
    start "" "%%~E" --app="file:///%page:\=/%"
    exit /b
  )
)
start "" "%page%"
