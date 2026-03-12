$ROOT = "C:\Users\coppe\asu-radio-control"
$FILE = Join-Path $ROOT "handoff\ARC_HANDOFF.md"

if(Test-Path $FILE){
 $ts = Get-Date -Format "yyyyMMdd-HHmmss"
 Copy-Item $FILE "$FILE.bak.$ts"
}

$new = @"
# ARC / asu-radio-control Handoff

<!-- DESIGN_START -->

ARC プロダクト憲章（具体版・β前確定）

ARCは配信ソフトではない。
ARCは小規模ラジオ局のための公開インフラである。

目的は「配信できること」ではない。
目的は「局が安心して放送を続けられること」である。

ARCの理想状態
ARCを使っていることを忘れられること

URLは局の信用資産。
ARCは世界最大999局限定。

<!-- DESIGN_END -->

## Snapshots (append-only)
"@

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($FILE,$new,$utf8NoBom)

Write-Host "handoff overwritten"
