# Mogul auf einem Windows-PC installieren (Windows 10/11).
#
#   1. Startmenü öffnen, »PowerShell« eintippen, Rechtsklick → »Als Administrator ausführen«
#   2. Diese Zeile einfügen und Enter drücken:
#        irm https://raw.githubusercontent.com/Justui-Codes/mogul/main/scripts/windows-install.ps1 | iex
#
# Installiert Node.js (falls nötig) und Mogul nach C:\Mogul, startet das Spiel automatisch mit Windows
# und holt sich alle 5 Minuten neue Updates von GitHub. Ein zweiter Aufruf aktualisiert nur.
& {
  $ErrorActionPreference = 'Stop'
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $Root = 'C:\Mogul'; $App = "$Root\app"; $Data = "$Root\data"; $Port = 3000

  function Say($t) { Write-Host ""; Write-Host ">> $t" -ForegroundColor Yellow }
  function Bad($t) { Write-Host ""; Write-Host "FEHLER: $t" -ForegroundColor Red }

  $me = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
  if (-not $me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Bad 'Bitte PowerShell als Administrator öffnen: Startmenü -> »PowerShell« eintippen -> Rechtsklick -> »Als Administrator ausführen«. Dann den Befehl noch einmal einfügen.'
    return
  }

  # ── Node.js ──
  function Find-Node {
    $c = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($c) { return $c.Source }
    $p = Join-Path $env:ProgramFiles 'nodejs\node.exe'
    if (Test-Path $p) { return $p }
    return $null
  }
  $node = Find-Node
  if (-not $node) {
    Say 'Installiere Node.js (1-3 Minuten) ...'
    $idx = Invoke-RestMethod 'https://nodejs.org/dist/index.json'
    $v = ($idx | Where-Object { $_.lts -and $_.version -like 'v22.*' } | Select-Object -First 1).version
    if (-not $v) { $v = ($idx | Where-Object { $_.lts } | Select-Object -First 1).version }
    $msi = Join-Path $env:TEMP "node-$v-x64.msi"
    Invoke-WebRequest "https://nodejs.org/dist/$v/node-$v-x64.msi" -OutFile $msi -UseBasicParsing
    Start-Process msiexec.exe -ArgumentList "/i `"$msi`" /qn /norestart" -Wait
    $node = Find-Node
    if (-not $node) { Bad 'Node.js konnte nicht installiert werden. Bitte von https://nodejs.org (LTS) installieren und diesen Befehl erneut ausführen.'; return }
  }
  $npm = Join-Path (Split-Path $node) 'npm.cmd'
  Say "Node.js gefunden: $(& $node --version)"

  # ── Ordner und Einstellungen ──
  New-Item -ItemType Directory -Force -Path $Root, $App, $Data | Out-Null
  $cfgFile = "$Root\mogul.json"
  if (Test-Path $cfgFile) { $cfg = Get-Content $cfgFile -Raw | ConvertFrom-Json }
  else { $cfg = [pscustomobject]@{ port = $Port; secret = ([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')) } }
  $cfg | Add-Member -Force -NotePropertyName node -NotePropertyValue $node
  $cfg | Add-Member -Force -NotePropertyName npm -NotePropertyValue $npm
  $cfg | ConvertTo-Json | Set-Content $cfgFile -Encoding UTF8
  $Port = [int]$cfg.port
  # Nur Administratoren und das System dürfen die Einstellungen lesen (enthält den Sicherungsschlüssel)
  icacls $cfgFile /inheritance:r /grant:r '*S-1-5-32-544:F' '*S-1-5-18:F' | Out-Null

  # ── Update-Skript (holt die neueste Version von GitHub) ──
  Set-Content "$Root\update.ps1" -Encoding UTF8 -Value @'
param([switch]$Force)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Root = 'C:\Mogul'; $App = "$Root\app"
$cfg = Get-Content "$Root\mogul.json" -Raw | ConvertFrom-Json
$sha = (Invoke-RestMethod 'https://api.github.com/repos/Justui-Codes/mogul/commits/main' -Headers @{ 'User-Agent' = 'mogul-updater' }).sha
$cur = ''; if (Test-Path "$Root\version.txt") { $cur = (Get-Content "$Root\version.txt" -Raw).Trim() }
if (-not $Force -and $sha -eq $cur) { return }
$zip = Join-Path $env:TEMP 'mogul-update.zip'; $tmp = Join-Path $env:TEMP 'mogul-update'
Invoke-WebRequest "https://github.com/Justui-Codes/mogul/archive/$sha.zip" -OutFile $zip -UseBasicParsing
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
Expand-Archive $zip $tmp -Force
$src = (Get-ChildItem $tmp -Directory | Select-Object -First 1).FullName
robocopy $src $App /MIR /XD node_modules /NFL /NDL /NJH /NJS /NP | Out-Null
Push-Location $App
& $cfg.npm install --omit=dev --no-audit --no-fund --loglevel=error | Out-Null
Pop-Location
Set-Content "$Root\version.txt" $sha
Remove-Item $zip -Force
# Laufenden Server beenden – die Start-Schleife startet sofort die neue Version
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -like '*C:\Mogul\app\server.js*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
"$(Get-Date -Format s)  Mogul aktualisiert auf $($sha.Substring(0,7))" | Add-Content "$Root\update.log"
'@

  # ── Start-Skript (startet den Server und nach einem Absturz sofort neu) ──
  Set-Content "$Root\run.ps1" -Encoding UTF8 -Value @'
$Root = 'C:\Mogul'
$cfg = Get-Content "$Root\mogul.json" -Raw | ConvertFrom-Json
$env:PORT = "$($cfg.port)"; $env:DATA_DIR = "$Root\data"; $env:RESTORE_SECRET = $cfg.secret
Set-Location "$Root\app"
while ($true) {
  if ((Test-Path "$Root\mogul.log") -and (Get-Item "$Root\mogul.log").Length -gt 5MB) { Move-Item "$Root\mogul.log" "$Root\mogul.old.log" -Force }
  & $cfg.node "$Root\app\server.js" *>> "$Root\mogul.log"
  Start-Sleep -Seconds 3
}
'@

  Say 'Lade Mogul von GitHub ...'
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$Root\update.ps1" -Force
  if (-not (Test-Path "$App\server.js")) { Bad 'Download fehlgeschlagen. Internetverbindung prüfen und erneut versuchen.'; return }

  # ── Automatisch mit Windows starten + alle 5 Minuten Updates ──
  Say 'Richte Autostart und automatische Updates ein ...'
  $ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
  $act = New-ScheduledTaskAction -Execute $ps -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Root\run.ps1`""
  Register-ScheduledTask -TaskName 'Mogul' -Action $act -Trigger (New-ScheduledTaskTrigger -AtStartup) -Principal $principal -Settings $settings -Force | Out-Null
  schtasks.exe /Create /F /TN 'Mogul-Update' /SC MINUTE /MO 5 /RU SYSTEM /RL HIGHEST /TR "$ps -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File $Root\update.ps1" | Out-Null

  # ── Firewall: im Heimnetz erreichbar ──
  if (-not (Get-NetFirewallRule -DisplayName 'Mogul' -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName 'Mogul' -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow -Profile Any | Out-Null
  }

  Say 'Starte Mogul ...'
  Start-ScheduledTask -TaskName 'Mogul'
  $ok = $false
  for ($i = 0; $i -lt 40; $i++) {
    try { Invoke-RestMethod "http://localhost:$Port/api/ping" -TimeoutSec 2 | Out-Null; $ok = $true; break } catch { Start-Sleep -Milliseconds 750 }
  }
  $ip = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.IPAddress -notlike '100.*' -and $_.InterfaceAlias -notlike '*Tailscale*' -and $_.InterfaceAlias -notlike '*vEthernet*' } | Select-Object -First 1).IPAddress

  Write-Host ""
  if ($ok) {
    Write-Host "==============================================================" -ForegroundColor Green
    Write-Host "  FERTIG! Mogul läuft." -ForegroundColor Green
    Write-Host ""
    Write-Host "  Auf diesem PC:        http://localhost:$Port" -ForegroundColor Green
    if ($ip) { Write-Host "  Im WLAN (iPad usw.):  http://${ip}:$Port" -ForegroundColor Green }
    Write-Host "==============================================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "  Mogul startet ab jetzt automatisch mit Windows und holt sich Updates selbst."
    Write-Host "  Wichtig: Der PC darf nicht in den Energiesparmodus gehen (Einstellungen -> System -> Energie)."
    Write-Host ""
    Write-Host "  Nächster Schritt: Adresse öffnen und SOFORT als Erstes mit deiner E-Mail registrieren."
    Write-Host "  Danach Admin -> Umzug -> Importieren."
  } else {
    Bad "Mogul antwortet noch nicht. Schau in die Datei C:\Mogul\mogul.log oder führe den Befehl noch einmal aus."
  }
}
