@echo off
setlocal
cd /d "%~dp0" || exit /b 1

rem Record which dependency files and Node platform npm ci installed.
set "DEPS_KEY="
for /f "delims=" %%H in ('node -p "const fs = require('node:fs'); require('node:crypto').createHash('sha256').update(fs.readFileSync('package.json')).update(fs.readFileSync('package-lock.json')).update(process.platform + ':' + process.arch + ':' + process.versions.modules).digest('hex')"') do set "DEPS_KEY=%%H"
if not defined DEPS_KEY exit /b 1

set "DEPS_STAMP=node_modules\.serve-dependencies"
if exist "%DEPS_STAMP%" (
    findstr /X /L /C:"%DEPS_KEY%" "%DEPS_STAMP%" >nul
    if not errorlevel 1 (
        call npm ls --all --silent >nul 2>&1
        if not errorlevel 1 goto dependencies_ready
    )
)

echo Installing dependencies...
if exist "%DEPS_STAMP%" del "%DEPS_STAMP%"
call npm ci || exit /b 1
> "%DEPS_STAMP%" echo %DEPS_KEY%
goto build

:dependencies_ready
echo Dependencies are up to date. Skipping npm ci.

:build
call npm run build -- --mode local-preview || exit /b 1

rem A server from an earlier launch reads the rebuilt files from disk.
powershell -NoProfile -Command "try { Invoke-WebRequest -Uri 'http://localhost:18765' -UseBasicParsing -TimeoutSec 1 -ErrorAction Stop | Out-Null; exit 0 } catch { exit 1 }"
if not errorlevel 1 goto open_preview

python3 --version >nul 2>&1
if not errorlevel 1 (
    start "Times Tables local server" python3 -m http.server 18765 --bind localhost --directory dist
) else (
    py -3 --version >nul 2>&1 || (
        echo Python 3 was not found. Install Python 3 or add it to PATH.
        exit /b 1
    )
    start "Times Tables local server" py -3 -m http.server 18765 --bind localhost --directory dist
)

:open_preview
powershell -NoProfile -Command "$url = 'http://localhost:18765'; $index = (Get-Content -LiteralPath 'dist/index.html' -Raw -Encoding UTF8).Trim(); for ($i = 0; $i -lt 20; $i++) { try { $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 1 -ErrorAction Stop; if ($response.Content.Trim() -eq $index) { Start-Process $url; exit 0 } } catch {}; Start-Sleep -Milliseconds 250 }; Write-Error 'Port 18765 is not serving this build. Check whether another local server is using it.'; exit 1"
exit /b %errorlevel%
