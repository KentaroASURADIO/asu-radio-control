# ARC / asu-radio-control status (Windows)
# usage:
#   powershell -ExecutionPolicy Bypass -File .\handoff\status.ps1

$ErrorActionPreference = "SilentlyContinue"

Write-Host "=== ARC STATUS ==="
Write-Host ("Time: " + (Get-Date))

# ---- paths ----
$proj = "C:\Users\coppe\asu-radio-control"
$rt   = Join-Path $env:APPDATA "asu-radio-control\runtime"
$ng   = Join-Path $rt "nginx"
$ngExe= Join-Path $ng "nginx.exe"
$ngConf = Join-Path $ng "nginx.conf"

Write-Host "`n[Paths]"
"{0,-12} {1}" -f "Project:", $proj
"{0,-12} {1}" -f "Runtime:",  $rt
"{0,-12} {1}" -f "NginxExe:", $ngExe
"{0,-12} {1}" -f "NginxConf:",$ngConf

# ---- processes ----
Write-Host "`n[Processes]"
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Select-Object ProcessId,CommandLine |
  Format-List

Get-CimInstance Win32_Process -Filter "Name='electron.exe'" |
  Select-Object ProcessId,CommandLine |
  Format-List

Get-CimInstance Win32_Process -Filter "Name='nginx.exe'" |
  Select-Object ProcessId,ParentProcessId,CreationDate,CommandLine |
  Sort-Object CreationDate |
  Format-Table -Auto

Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" |
  Select-Object ProcessId,CommandLine |
  Format-List

Get-CimInstance Win32_Process -Filter "Name='icecast.exe'" |
  Select-Object ProcessId,CommandLine |
  Format-List

# ---- ports ----
Write-Host "`n[Ports]"
netstat -ano | findstr ":8000"
netstat -ano | findstr ":8080"
netstat -ano | findstr ":8443"

# ---- nginx conf header ----
if (Test-Path $ngConf) {
  Write-Host "`n[Nginx conf head]"
  Get-Content $ngConf -TotalCount 40
}

# ---- quick health ----
Write-Host "`n[Health]"
try { (Invoke-WebRequest "http://127.0.0.1:8080/healthz" -UseBasicParsing -TimeoutSec 2).StatusCode } catch { "http 8080 healthz: FAIL" }
try { (Invoke-WebRequest "https://127.0.0.1:8443/healthz" -UseBasicParsing -TimeoutSec 2).StatusCode } catch { "https 8443 healthz: FAIL" }

Write-Host "`n=== END ==="
