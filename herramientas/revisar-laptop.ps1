# Revisa si esta laptop tiene lo necesario. Solo lee, no instala nada.
# Uso: powershell -ExecutionPolicy Bypass -File herramientas\revisar-laptop.ps1
$raiz = Split-Path -Parent $PSScriptRoot
$script:faltan = 0

function Show-Check($nombre, $valor, $obligatorio, $ayuda) {
  if ($valor) { Write-Host ("[OK]     {0}: {1}" -f $nombre, $valor) -ForegroundColor Green }
  elseif ($obligatorio) { $script:faltan++; Write-Host ("[FALTA]  {0}. {1}" -f $nombre, $ayuda) -ForegroundColor Red }
  else { Write-Host ("[LUEGO]  {0}. {1}" -f $nombre, $ayuda) -ForegroundColor Yellow }
}

function Find-Blender {
  $cmd = Get-Command blender -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $rutas = @("$env:ProgramFiles\Blender Foundation\*\blender.exe",
             "$env:LOCALAPPDATA\Programs\Blender Foundation\*\blender.exe",
             "${env:ProgramFiles(x86)}\Steam\steamapps\common\Blender\blender.exe")
  Get-ChildItem $rutas -ErrorAction SilentlyContinue |
    Sort-Object { $_.VersionInfo.FileVersionRaw } -Descending |
    Select-Object -First 1 -ExpandProperty FullName
}

$nodeVersion = $null
if (Get-Command node -ErrorAction SilentlyContinue) {
  $v = (node -v)
  if ([int]($v -replace '^v(\d+).*', '$1') -ge 22) { $nodeVersion = $v }
}
Show-Check 'Node 22 o superior' $nodeVersion $true 'Instalar con: winget install OpenJS.NodeJS.LTS'

$gitVersion = $null
if (Get-Command git -ErrorAction SilentlyContinue) { $gitVersion = (git --version) }
Show-Check 'Git' $gitVersion $true 'Instalar con: winget install Git.Git'

$blender = Find-Blender
if ($blender) { $blender = "$blender ($((Get-Item $blender).VersionInfo.ProductVersion))" }
Show-Check 'Blender' $blender $true 'No esta en las rutas habituales. Si es portable, indica a Claude donde esta blender.exe'

$sdk = @($env:ANDROID_HOME, $env:ANDROID_SDK_ROOT, "$env:LOCALAPPDATA\Android\Sdk") | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
Show-Check 'Android SDK' $sdk $false 'Solo hace falta para el hito 7 (app Android)'

$libre = [math]::Round((Get-PSDrive ((Get-Item $raiz).PSDrive.Name)).Free / 1GB, 1)
if ($libre -ge 5) { Show-Check 'Espacio libre' "$libre GB" $true '' } else { Show-Check 'Espacio libre' $null $true "Quedan $libre GB; se recomiendan 5 o mas" }

if ($nodeVersion) {
  $salida = node (Join-Path $raiz 'datos\verificar.mjs')
  if ($LASTEXITCODE -eq 0) { Show-Check 'Datos del juego' $salida $true '' } else { Show-Check 'Datos del juego' $null $true 'La copia puede estar incompleta: vuelve a pasar la carpeta' }
}

if ($script:faltan -eq 0) { Write-Host "`nTodo listo para empezar." } else { Write-Host "`nFaltan $($script:faltan) cosas obligatorias."; exit 1 }
