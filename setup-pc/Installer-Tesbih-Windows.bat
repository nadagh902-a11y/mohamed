@echo off
setlocal
cd /d "%~dp0\.."

echo ==================================================
echo   Installation de Tesbih sur Windows (Sans Netlify)
echo ==================================================
echo.

if not exist "dist\index.html" (
  where npm >nul 2>nul
  if errorlevel 1 (
    echo [Erreur] Node.js / npm introuvable pour compiler l'application.
    echo Installez Node.js LTS depuis https://nodejs.org puis relancez ce fichier.
    echo Ou utilisez l'installation directe via GitHub Pages dans Chrome/Edge.
    pause
    exit /b 1
  )
  echo Preparation des fichiers de l'application...
  call npm install --legacy-peer-deps
  if errorlevel 1 (
    echo [Erreur] Echec de l'installation des dependances.
    pause
    exit /b 1
  )
  call npm run build
  if errorlevel 1 (
    echo [Erreur] Echec de la compilation.
    pause
    exit /b 1
  )
)

echo Creation du raccourci Tesbih sur le Bureau Windows...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; ^
   $desktop = [Environment]::GetFolderPath('Desktop'); ^
   $script = (Resolve-Path 'setup-pc\serveur-local.ps1').Path; ^
   $q = [char]34; ^
   $shortcut = $ws.CreateShortcut((Join-Path $desktop 'Tesbih.lnk')); ^
   $shortcut.TargetPath = 'powershell.exe'; ^
   $shortcut.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ' + $q + $script + $q; ^
   $shortcut.WorkingDirectory = (Get-Location).Path; ^
   if (Test-Path 'public\favicon.ico') { $shortcut.IconLocation = (Resolve-Path 'public\favicon.ico').Path } ^
   $shortcut.Save()"

echo.
echo Raccourci cree sur votre Bureau ! Lancement de Tesbih...
start "" powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0serveur-local.ps1"
exit /b 0
