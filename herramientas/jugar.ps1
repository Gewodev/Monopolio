# Prepara el juego la primera vez, enciende el servidor y abre el tablero. Se usa con doble clic en JUGAR.cmd
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$puerto = 8080

function Fallo($texto) { Write-Host "`n  $texto`n" -ForegroundColor Red; exit 1 }

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Fallo 'Falta Node. Instala con: winget install OpenJS.NodeJS.LTS' }
if ([int]((node -v) -replace '^v(\d+).*', '$1') -lt 22) { Fallo 'Hace falta Node 22 o superior.' }

# Si ya esta encendido, solo abre la pagina.
if (Get-NetTCPConnection -LocalPort $puerto -State Listen -ErrorAction SilentlyContinue) {
  Write-Host '  El juego ya estaba encendido. Abro el tablero.'
  Start-Process "http://localhost:$puerto/"
  exit 0
}

if (-not (Test-Path 'node_modules')) {
  if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) { Fallo 'Falta pnpm. Instala con: winget install pnpm.pnpm' }
  Write-Host '  Primera vez: preparo el juego...'
  pnpm install --frozen-lockfile
  if ($LASTEXITCODE -ne 0) { Fallo 'No se pudo preparar. Revisa la conexion a internet; solo hace falta esta vez.' }
}

# Recompila solo si algo cambio desde la ultima vez.
$lista = 'web\dist\index.html'
$fuentes = Get-ChildItem 'web\src', 'web\public', 'motor\src', 'datos', 'web\index.html' -Recurse -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not (Test-Path $lista) -or $fuentes.LastWriteTime -gt (Get-Item $lista).LastWriteTime) {
  Write-Host '  Armo la ultima version...'
  pnpm --filter '@soles/web' build
  if ($LASTEXITCODE -ne 0) { Fallo 'No se pudo compilar.' }
}

Write-Host "`n  Si Windows pregunta por el firewall, permite el acceso en la red que estan usando."
Write-Host '  Sin ese permiso, los celulares no podran entrar.' -ForegroundColor Yellow
$null = Start-Job { param($u) Start-Sleep -Seconds 2; Start-Process $u } -ArgumentList "http://localhost:$puerto/"
node relevo/src/servidor.ts
