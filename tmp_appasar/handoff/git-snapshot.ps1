$ErrorActionPreference = "SilentlyContinue"

$proj = "C:\Users\coppe\asu-radio-control"
Set-Location $proj

if (!(Test-Path ".git")) {
  Write-Output "## Git Snapshot`n(no .git found)"
  exit 0
}

function SafeRun([string]$cmd){
  try { return (Invoke-Expression $cmd | Out-String).TrimEnd() } catch { return "" }
}

$branch   = SafeRun 'git rev-parse --abbrev-ref HEAD'
$head     = SafeRun 'git log -1 --oneline'
$status   = SafeRun 'git status --porcelain'
$diffStat = SafeRun 'git diff --stat'

$lines = @()
$lines += "## Git Snapshot"
$lines += "- branch: $branch"
$lines += "- head: $head"
$lines += ""
$lines += "### Changed Files (git status --porcelain)"
$lines += "~~~"
$lines += ($status  | ForEach-Object { $_ })
$lines += "~~~"
$lines += ""
$lines += "### Diff Summary (git diff --stat)"
$lines += "~~~"
$lines += ($diffStat | ForEach-Object { $_ })
$lines += "~~~"
$lines += ""

Write-Output ($lines -join "`n")
