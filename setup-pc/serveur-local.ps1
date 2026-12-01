param(
  [string]$RootDir = (Join-Path $PSScriptRoot "..\dist"),
  [int]$Port = 4173
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $RootDir)) {
  Write-Host "Dossier dist introuvable. Lancez d'abord Installer-Tesbih-Windows.bat." -ForegroundColor Red
  exit 1
}

$url = "http://127.0.0.1:$Port/"

function Open-TesbihWindow {
  param([string]$TargetUrl)
  $candidates = @(
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
  )
  foreach ($exe in $candidates) {
    if (Test-Path $exe) {
      Start-Process $exe "--app=$TargetUrl"
      return
    }
  }
  Start-Process $TargetUrl
}

# Si le serveur local tourne deja, ouvrir simplement la fenetre et quitter
$alreadyRunning = $false
try {
  $tcp = New-Object System.Net.Sockets.TcpClient
  $tcp.Connect("127.0.0.1", $Port)
  $tcp.Close()
  $alreadyRunning = $true
} catch {
  $alreadyRunning = $false
}

if ($alreadyRunning) {
  Open-TesbihWindow -TargetUrl $url
  exit 0
}

$mimeTypes = @{
  ".html"        = "text/html; charset=utf-8"
  ".js"          = "application/javascript; charset=utf-8"
  ".mjs"         = "application/javascript; charset=utf-8"
  ".css"         = "text/css; charset=utf-8"
  ".json"        = "application/json; charset=utf-8"
  ".webmanifest" = "application/manifest+json; charset=utf-8"
  ".svg"         = "image/svg+xml"
  ".png"         = "image/png"
  ".jpg"         = "image/jpeg"
  ".ico"         = "image/x-icon"
  ".mp3"         = "audio/mpeg"
  ".woff2"       = "font/woff2"
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)
$listener.Start()

Open-TesbihWindow -TargetUrl $url

Write-Host "Tesbih est actif sur $url (fermez cette fenetre pour arreter)." -ForegroundColor Green

try {
  while ($listener.IsListening) {
    $context = $listener.GetContext()
    $requestPath = $context.Request.Url.AbsolutePath
    if ($requestPath -eq "/" -or [string]::IsNullOrEmpty($requestPath)) {
      $requestPath = "/index.html"
    }

    $relative = $requestPath.TrimStart("/").Replace("/", "\")
    $filePath = Join-Path $RootDir $relative

    if (-not (Test-Path $filePath -PathType Leaf)) {
      $filePath = Join-Path $RootDir "index.html"
    }

    $ext = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
    $contentType = $mimeTypes[$ext]
    if (-not $contentType) { $contentType = "application/octet-stream" }

    $bytes = [System.IO.File]::ReadAllBytes($filePath)
    $context.Response.ContentType = $contentType
    $context.Response.ContentLength64 = $bytes.Length
    $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $context.Response.OutputStream.Close()
  }
} finally {
  $listener.Stop()
}
