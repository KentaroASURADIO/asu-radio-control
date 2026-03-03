$ErrorActionPreference = "SilentlyContinue"

$proj = "C:\Users\coppe\asu-radio-control"
$handoffDir = Join-Path $proj "handoff"
$readme = Join-Path $handoffDir "ARC_HANDOFF.md"

Write-Host "=== ARC START (handoff) ==="
Write-Host "Project: $proj"
Write-Host ""

# 1) Handoff更新（design/decision/snapshot + git追記）
powershell -ExecutionPolicy Bypass -File (Join-Path $handoffDir "append2.ps1") | Out-Null

# 2) 今の状態を画面にも表示
powershell -ExecutionPolicy Bypass -File (Join-Path $handoffDir "snapshot.ps1")

Write-Host ""
Write-Host "Handoff file:"
Write-Host $readme
Write-Host "=== END ==="
