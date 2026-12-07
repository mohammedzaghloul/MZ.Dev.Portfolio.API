@echo off
setlocal

rem ------------------------------------------------------------
rem Build publish artifacts for MZ Portfolio (ASP.NET API + Angular)
rem Optional FTP upload uses the FTP_PASSWORD environment variable.
rem ------------------------------------------------------------

set "ROOT_DIR=%~dp0"
set "BACKEND_PROJECT=%ROOT_DIR%backend\Link.Dev.Portfolio.Api\Link.Dev.Portfolio.Api.csproj"
set "FRONTEND_DIR=%ROOT_DIR%Frontend"
set "PUBLISH_DIR=%ROOT_DIR%deploy"
set "BACKEND_PUBLISH=%PUBLISH_DIR%\Backend"
set "FRONTEND_PUBLISH=%PUBLISH_DIR%\Frontend"
set "FRONTEND_BROWSER=%FRONTEND_DIR%\dist\Frontend\browser"

if not defined FTP_HOST set "FTP_HOST=your-ftp-host"
if not defined FTP_USER set "FTP_USER=your-ftp-username"
set "FTP_BACKEND_URI=ftp://%FTP_HOST%/wwwroot"

echo Cleaning previous publish folders...
if exist "%BACKEND_PUBLISH%" rd /s /q "%BACKEND_PUBLISH%"
if exist "%FRONTEND_PUBLISH%" rd /s /q "%FRONTEND_PUBLISH%"
mkdir "%PUBLISH_DIR%" >nul 2>nul

echo Publishing .NET backend...
dotnet publish "%BACKEND_PROJECT%" -c Release -o "%BACKEND_PUBLISH%" --self-contained false
if errorlevel 1 (
  echo [ERROR] .NET publish failed.
  exit /b 1
)

echo Building Angular frontend...
pushd "%FRONTEND_DIR%"
call npm install
if errorlevel 1 (
  popd
  echo [ERROR] npm install failed.
  exit /b 1
)

call npm run build
if errorlevel 1 (
  popd
  echo [ERROR] Angular build failed.
  exit /b 1
)
popd

echo Copying frontend browser build...
if not exist "%FRONTEND_BROWSER%" (
  echo [ERROR] Angular browser output was not found: "%FRONTEND_BROWSER%"
  exit /b 1
)
robocopy "%FRONTEND_BROWSER%" "%FRONTEND_PUBLISH%" /MIR /NFL /NDL /NJH /NJS /NP
if %ERRORLEVEL% GEQ 8 (
  echo [ERROR] Frontend copy failed.
  exit /b 1
)

if exist "%FRONTEND_PUBLISH%\index.csr.html" copy /Y "%FRONTEND_PUBLISH%\index.csr.html" "%FRONTEND_PUBLISH%\index.html" >nul

echo Copying frontend into backend wwwroot...
if not exist "%BACKEND_PUBLISH%\wwwroot" mkdir "%BACKEND_PUBLISH%\wwwroot" >nul 2>nul
robocopy "%FRONTEND_PUBLISH%" "%BACKEND_PUBLISH%\wwwroot" /E /NFL /NDL /NJH /NJS /NP
if %ERRORLEVEL% GEQ 8 (
  echo [ERROR] Frontend wwwroot copy failed.
  exit /b 1
)

echo Patching production appsettings.json...
powershell -NoProfile -ExecutionPolicy Bypass -File "%ROOT_DIR%scripts\patch-prod-appsettings.ps1" -PublishDir "%BACKEND_PUBLISH%"
if errorlevel 1 (
  echo [ERROR] appsettings patch failed.
  exit /b 1
)

echo.
echo Deployment files are ready:
echo   Backend:  "%BACKEND_PUBLISH%"
echo   Frontend: "%FRONTEND_PUBLISH%"

if "%FTP_PASSWORD%"=="" (
  echo.
  echo FTP_PASSWORD is not set, so upload was skipped.
  echo Set it first, then run deploy.bat again to upload with your MonsterASP FTP account.
  exit /b 0
)

echo.
echo Uploading backend to MonsterASP FTP...
powershell -NoProfile -ExecutionPolicy Bypass -File "%PUBLISH_DIR%\ftp-upload.ps1" -LocalPath "%BACKEND_PUBLISH%" -RemoteUri "%FTP_BACKEND_URI%" -Username "%FTP_USER%" -Password "%FTP_PASSWORD%"
if errorlevel 1 (
  echo [ERROR] FTP upload failed.
  exit /b 1
)

echo Upload completed.
exit /b 0
