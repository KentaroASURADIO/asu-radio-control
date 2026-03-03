$ErrorActionPreference = "Stop"

$proj = "C:\Users\coppe\asu-radio-control"
$handoffDir = Join-Path $proj "handoff"

$readme = Join-Path $handoffDir "ARC_HANDOFF.md"
$design = Join-Path $handoffDir "design-conditions.md"
$decision = Join-Path $handoffDir "decision-log.md"
$snapScript = Join-Path $handoffDir "snapshot.ps1"

foreach ($f in @($design, $decision, $snapScript)) {
    if (!(Test-Path $f)) { throw "Missing file: $f" }
}

# --- load fixed content ---
$designText = Get-Content $design -Raw -Encoding UTF8
$decisionText = Get-Content $decision -Raw -Encoding UTF8

# --- get snapshot ---
$snap = & powershell -ExecutionPolicy Bypass -File $snapScript
if ([string]::IsNullOrWhiteSpace($snap)) { throw "snapshot.ps1 returned empty" }

# --- ensure base file exists ---
if (!(Test-Path $readme)) {
@"
# ARC / asu-radio-control Handoff

<!-- DESIGN_START -->
<!-- DESIGN_END -->

<!-- DECISION_START -->
<!-- DECISION_END -->

## Snapshots (append-only)

"@ | Set-Content -Encoding UTF8 $readme
}

$doc = Get-Content $readme -Raw -Encoding UTF8

# --- replace DESIGN block ---
$doc = [regex]::Replace(
    $doc,
    "<!-- DESIGN_START -->.*?<!-- DESIGN_END -->",
    "<!-- DESIGN_START -->`r`n`r`n$designText`r`n`r`n<!-- DESIGN_END -->",
    "Singleline"
)

# --- replace DECISION block ---
$doc = [regex]::Replace(
    $doc,
    "<!-- DECISION_START -->.*?<!-- DECISION_END -->",
    "<!-- DECISION_START -->`r`n`r`n$decisionText`r`n`r`n<!-- DECISION_END -->",
    "Singleline"
)

# --- append snapshot ---
$ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

$append = @"

---

### Snapshot $ts
$snap
"@

$doc = $doc + $append

Set-Content -Encoding UTF8 $readme -Value $doc

Write-Host "STRUCTURE UPDATED: $readme"
