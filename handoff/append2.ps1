$ErrorActionPreference = "SilentlyContinue"

$proj = "C:\Users\coppe\asu-radio-control"
$handoffDir = Join-Path $proj "handoff"
$mdPath = Join-Path $handoffDir "ARC_HANDOFF.md"

# 既存の append を実行（これが本体）
powershell -ExecutionPolicy Bypass -File (Join-Path $handoffDir "append.ps1") | Out-Null

# Git snapshot を取って、Handoffに追記
$git = ""
$gitScript = Join-Path $handoffDir "git-snapshot.ps1"
if (Test-Path $gitScript) {
  $git = & powershell -ExecutionPolicy Bypass -File $gitScript
} else {
  $git = "## Git Snapshot`n(git-snapshot.ps1 not found)"
}

$ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
$block = @"

### Git Snapshot $ts

$git

"@

if (Test-Path $mdPath) {
  Add-Content -Encoding UTF8 -Path $mdPath -Value $block
  Write-Host "OK: appended git snapshot -> $mdPath"
} else {
  Write-Host "NG: ARC_HANDOFF.md not found: $mdPath"
}
