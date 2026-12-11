# Flex+ updater helper (native messaging host com.flexplus.updater). Chrome starts it when Flex+ asks.
# It only ever does two things: answer "ping", and on "update" download Flex+ from the fixed GitHub address,
# check it is Flex+, and copy it over the folder Chrome loads Flex+ from. Nothing it receives changes where it
# downloads from or where it writes.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$URL = 'https://github.com/rayyanasd/flex-plus/archive/refs/heads/main.zip'
$stdin = [Console]::OpenStandardInput(); $stdout = [Console]::OpenStandardOutput()

function Read-Msg {
  $lb = New-Object byte[] 4; $n = 0
  while ($n -lt 4) { $k = $stdin.Read($lb, $n, 4 - $n); if ($k -le 0) { return $null }; $n += $k }
  $len = [BitConverter]::ToInt32($lb, 0); if ($len -le 0 -or $len -gt 65536) { return $null }
  $buf = New-Object byte[] $len; $r = 0
  while ($r -lt $len) { $k = $stdin.Read($buf, $r, $len - $r); if ($k -le 0) { return $null }; $r += $k }
  return ([Text.Encoding]::UTF8.GetString($buf) | ConvertFrom-Json)
}
function Send-Msg($obj) {
  $b = [Text.Encoding]::UTF8.GetBytes(($obj | ConvertTo-Json -Compress))
  $stdout.Write([BitConverter]::GetBytes([int]$b.Length), 0, 4); $stdout.Write($b, 0, $b.Length); $stdout.Flush()
}

$msg = Read-Msg
if ($null -eq $msg) { exit 0 }
try {
  $cfg = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'config.json') -Raw | ConvertFrom-Json
  $dest = $cfg.path
  if (-not (Test-Path -LiteralPath (Join-Path $dest 'manifest.json'))) { throw "Flex+ folder not found: $dest" }
  if ($msg.cmd -eq 'ping') { Send-Msg @{ ok = $true; v = 1 }; exit 0 }
  if ($msg.cmd -ne 'update') { Send-Msg @{ ok = $false; error = 'unknown command' }; exit 0 }

  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $tmp = Join-Path $env:TEMP ('flexplus-' + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $tmp | Out-Null
  try {
    $zip = Join-Path $tmp 'main.zip'
    Invoke-WebRequest -UseBasicParsing -Uri $URL -OutFile $zip | Out-Null
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($zip, (Join-Path $tmp 'x'))
    $src = Get-ChildItem -LiteralPath (Join-Path $tmp 'x') -Directory | Select-Object -First 1
    $man = Get-Content -LiteralPath (Join-Path $src.FullName 'manifest.json') -Raw | ConvertFrom-Json
    if ($man.name -ne 'Flex+' -or -not $man.version) { throw 'The download is not Flex+' }
    robocopy $src.FullName $dest /E /XD .git /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Copying the files failed (robocopy $LASTEXITCODE)" }
    Send-Msg @{ ok = $true; version = [string]$man.version }
  } finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
} catch {
  Send-Msg @{ ok = $false; error = $_.Exception.Message }
}
