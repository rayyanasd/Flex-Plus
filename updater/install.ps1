# Flex+ automatic updates: one-time setup, for this Windows user only (no admin rights).
# Finds the folder Chrome loads Flex+ from, puts the helper in %LOCALAPPDATA%\FlexPlus and registers it
# with Chrome, Edge and Brave so only this Flex+ (by its extension id) can start it.
$ErrorActionPreference = 'Stop'
$id = $env:FX_ID
if ($id -notmatch '^[a-p]{32}$') { Write-Host 'Missing the Flex+ extension id. Download the setup again from Flex+ Settings.'; exit 1 }
Write-Host "Setting up automatic updates for Flex+ ($id)..."

# The folder: Chrome records where each unpacked extension is loaded from in its Preferences files.
$found = @()
$roots = @("$env:LOCALAPPDATA\Google\Chrome\User Data", "$env:LOCALAPPDATA\Microsoft\Edge\User Data", "$env:LOCALAPPDATA\BraveSoftware\Brave-Browser\User Data")
foreach ($root in $roots) {
  if (-not (Test-Path -LiteralPath $root)) { continue }
  foreach ($f in Get-ChildItem -LiteralPath $root -Recurse -Depth 1 -File -Include 'Preferences', 'Secure Preferences' -ErrorAction SilentlyContinue) {
    $t = [IO.File]::ReadAllText($f.FullName); $i = $t.IndexOf('"' + $id + '":{')
    if ($i -lt 0) { continue }
    $m = [regex]::Match($t.Substring($i, [Math]::Min(60000, $t.Length - $i)), '"path":"([A-Za-z]:\\\\[^"]+)"')
    if ($m.Success) { $found += ($m.Groups[1].Value -replace '\\\\', '\') }
  }
}
$path = $found | Where-Object { Test-Path -LiteralPath (Join-Path $_ 'manifest.json') } | Select-Object -First 1
if (-not $path) {
  Write-Host "Couldn't find the Flex+ folder automatically."
  $path = (Read-Host 'Paste the folder you loaded Flex+ from (the one with manifest.json)').Trim('" ')
}
if (-not (Test-Path -LiteralPath (Join-Path $path 'manifest.json'))) { Write-Host "No manifest.json in $path. Nothing was changed."; exit 1 }
$man = Get-Content -LiteralPath (Join-Path $path 'manifest.json') -Raw | ConvertFrom-Json
if ($man.name -ne 'Flex+') { Write-Host "$path isn't Flex+. Nothing was changed."; exit 1 }

$dir = Join-Path $env:LOCALAPPDATA 'FlexPlus'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
[IO.File]::WriteAllText((Join-Path $dir 'host.ps1'), $env:FX_HOST.TrimStart("`r", "`n"))
[IO.File]::WriteAllText((Join-Path $dir 'host.cmd'), "@echo off`r`npowershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"%~dp0host.ps1`" %*`r`n")
[IO.File]::WriteAllText((Join-Path $dir 'config.json'), (@{ path = $path } | ConvertTo-Json))
$hostJson = Join-Path $dir 'com.flexplus.updater.json'
# Chrome reads this file as plain UTF-8 (no byte-order mark).
[IO.File]::WriteAllText($hostJson, (@{ name = 'com.flexplus.updater'; description = 'Flex+ updater'; path = (Join-Path $dir 'host.cmd'); type = 'stdio'; allowed_origins = @("chrome-extension://$id/") } | ConvertTo-Json))
foreach ($k in 'HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.flexplus.updater', 'HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\com.flexplus.updater', 'HKCU:\Software\BraveSoftware\Brave-Browser\NativeMessagingHosts\com.flexplus.updater') {
  New-Item -Path $k -Force | Out-Null
  Set-ItemProperty -Path $k -Name '(default)' -Value $hostJson
}
Write-Host ''
Write-Host "Done. Flex+ in $path now updates itself. Go back to Flex and it will take it from here."
