@echo off
rem Memasang Wirely, menyambungkannya ke Claude, lalu membukanya.
"%~dp0wirely.exe" setup
if errorlevel 1 (
  echo Pemasangan gagal.
  pause
  exit /b 1
)
echo.
"%~dp0wirely.exe"
pause
