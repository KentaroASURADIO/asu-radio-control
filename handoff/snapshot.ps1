$ErrorActionPreference = "SilentlyContinue"

$proj = "C:\Users\coppe\asu-radio-control"
$rt   = Join-Path $env:APPDATA "asu-radio-control\runtime"
$ng   = Join-Path $rt "nginx"
$ngConf = Join-Path $ng "nginx.conf"

function OneLine([string]$s){
  if ([string]::IsNullOrEmpty($s)) { return "" }
  $t = ($s -replace "\s+", " ").Trim()
  if ($t.Length -gt 200) { return $t.Substring(0,200) + "..." }
  return $t
}

# --- processes ---
$elec = Get-CimInstance Win32_Process -Filter "Name='electron.exe'" | Select-Object -First 1
$ngx  = Get-CimInstance Win32_Process -Filter "Name='nginx.exe'" | Sort-Object CreationDate | Select-Object -First 1
$cf   = Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" | Select-Object -First 1
$ice  = Get-CimInstance Win32_Process -Filter "Name='icecast.exe'" | Select-Object -First 1

# --- ports ---
$ports = (netstat -ano | findstr ":8000 :8080 :8443" | Select-Object -First 60) -join "`n"

# --- health ---
$h8080 = "FAIL"
$h8443 = "FAIL"
try { $h8080 = (Invoke-WebRequest "http://127.0.0.1:8080/healthz" -UseBasicParsing -TimeoutSec 2).StatusCode } catch {}

try {
  $cmd = Get-Command Invoke-WebRequest -ErrorAction SilentlyContinue
  if ($cmd -and ($cmd.Parameters.Keys -contains "SkipCertificateCheck")) {
    $h8443 = (Invoke-WebRequest "https://127.0.0.1:8443/healthz" -UseBasicParsing -TimeoutSec 2 -SkipCertificateCheck).StatusCode
  } else {
    $h8443 = "FAIL(cert?)"
  }
} catch {}

# --- nginx head ---
$ngHead = ""
if (Test-Path $ngConf) { $ngHead = (Get-Content $ngConf -TotalCount 16) -join "`n" }

$time = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

# --- markdown lines (NO backticks) ---
$lines = @()
$lines += "## 1) 現在の起動状態（自動スナップショット）"
$lines += "- time: $time"
$lines += "- project: $proj"
$lines += "- runtime: $rt"
$lines += ("- electron: pid={0} cmd={1}" -f $elec.ProcessId, (OneLine $elec.CommandLine))
$lines += ("- nginx: pid={0} cmd={1}" -f $ngx.ProcessId, (OneLine $ngx.CommandLine))
$lines += ("- icecast: pid={0} cmd={1}" -f $ice.ProcessId, (OneLine $ice.CommandLine))
$lines += ("- cloudflared: pid={0} cmd={1}" -f $cf.ProcessId, (OneLine $cf.CommandLine))
$lines += "- ports: 8000/8080/8443"
$lines += "- healthz: http(8080)=$h8080 / https(8443)=$h8443"
$lines += ""
$lines += "~~~"
$lines += $ports
$lines += "~~~"
$lines += ""
$lines += "### nginx.conf head"
$lines += "~~~nginx"
$lines += $ngHead
$lines += "~~~"
$lines += ""

Write-Output ($lines -join "`n")
