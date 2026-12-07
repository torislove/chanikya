param(
    [switch]$Update,
    [switch]$NoOpen
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

function Test-PortOpen {
    param([int]$Port)
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $iar = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        $ok = $iar.AsyncWaitHandle.WaitOne(300, $false)
        if ($ok) {
            $client.EndConnect($iar)
            return $true
        }
        return $false
    } catch {
        return $false
    } finally {
        $client.Dispose()
    }
}

function Test-IsChanikyaApi {
    param([int]$Port)
    try {
        $spec = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/openapi.json" -TimeoutSec 2
        return ($spec.info.title -eq "Chanikya API")
    } catch {
        return $false
    }
}

function Test-IsChanikyaWeb {
    param([int]$Port)
    try {
        $res = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$Port/" -TimeoutSec 2
        return ($res.Content -match "Chanikya")
    } catch {
        return $false
    }
}

Write-Host ""
Write-Host "  ====================================================" -ForegroundColor Yellow
Write-Host "    CHANIKYA BROWSER  |  Live Workspace Launcher" -ForegroundColor Yellow
Write-Host "  ====================================================" -ForegroundColor Yellow
Write-Host ""

if ($Update) {
    Write-Host "[1/4] Pulling latest updates from GitHub..." -ForegroundColor Cyan
    git pull --ff-only
    Write-Host "[2/4] Syncing Python & Web dependencies..." -ForegroundColor Cyan
    uv sync
    npm --prefix "apps/web" install
}

if (-not (Test-Path "apps\web\node_modules")) {
    Write-Host "[Setup] Installing frontend dependencies..." -ForegroundColor Cyan
    npm --prefix "apps/web" install
}

if (Get-Command docker -ErrorAction SilentlyContinue) {
    Write-Host "[Infra] Ensuring PostGIS, Meilisearch & Redis are running..." -ForegroundColor Cyan
    try {
        docker compose up -d | Out-Null
    } catch {
        Write-Warning "Docker Desktop not ready or skipped; continuing if services already run."
    }
}

Write-Host "[Migrate] Checking database schema..." -ForegroundColor Cyan
try {
    uv run python -m shared_schemas.cli migrate | Out-Null
} catch {
    Write-Warning "Database migration check skipped (database may still be starting)."
}

# Pick conflict-free API port (8000 if free or already Chanikya, else 8420)
$apiPort = 8000
$apiRunning = $false
if (Test-PortOpen -Port 8000) {
    if (Test-IsChanikyaApi -Port 8000) {
        $apiRunning = $true
    } else {
        $apiPort = 8420
        if ((Test-PortOpen -Port $apiPort) -and (Test-IsChanikyaApi -Port $apiPort)) {
            $apiRunning = $true
        }
    }
}

if (-not $apiRunning) {
    Write-Host "[Backend] Starting Chanikya API on 127.0.0.1:$apiPort (live --reload)..." -ForegroundColor Green
    Start-Process -FilePath "uv" -ArgumentList @("run", "uvicorn", "api.main:app", "--host", "127.0.0.1", "--port", "$apiPort", "--reload") -WorkingDirectory $RepoRoot -WindowStyle Minimized
} else {
    Write-Host "[Backend] Chanikya API already running on 127.0.0.1:$apiPort." -ForegroundColor DarkGreen
}

# Pick conflict-free Web port (5173 if free or already Chanikya, else 5174)
$webPort = 5173
$webRunning = $false
if (Test-PortOpen -Port 5173) {
    if (Test-IsChanikyaWeb -Port 5173) {
        $webRunning = $true
    } else {
        $webPort = 5174
        if ((Test-PortOpen -Port $webPort) -and (Test-IsChanikyaWeb -Port $webPort)) {
            $webRunning = $true
        }
    }
}

if (-not $webRunning) {
    Write-Host "[Frontend] Starting Vite Live HMR server on 127.0.0.1:$webPort (API -> :$apiPort)..." -ForegroundColor Green
    $env:CHANIKYA_API_URL = "http://127.0.0.1:$apiPort"
    $env:CHANIKYA_WEB_PORT = "$webPort"
    Start-Process -FilePath "npm.cmd" -ArgumentList @("--prefix", "apps/web", "run", "dev", "--", "--host", "127.0.0.1", "--port", "$webPort") -WorkingDirectory $RepoRoot -WindowStyle Minimized
} else {
    Write-Host "[Frontend] Chanikya Live UI already running on 127.0.0.1:$webPort." -ForegroundColor DarkGreen
}

Write-Host "[Wait] Waiting for live UI & API readiness..." -ForegroundColor Cyan
$deadline = (Get-Date).AddSeconds(35)
while ((Get-Date) -lt $deadline) {
    if ((Test-PortOpen -Port $apiPort) -and (Test-PortOpen -Port $webPort)) {
        break
    }
    Start-Sleep -Milliseconds 400
}

$url = "http://127.0.0.1:$webPort"
if (-not (Test-PortOpen -Port $webPort)) {
    $url = "http://127.0.0.1:$apiPort"
}

if (-not $NoOpen) {
    Write-Host "[Launch] Opening Chanikya Browser at $url ..." -ForegroundColor Yellow
    $edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
    $edge64 = "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
    $chrome = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
    $chrome86 = "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"

    $appBrowser = @($edge, $edge64, $chrome, $chrome86) | Where-Object { Test-Path $_ } | Select-Object -First 1
    if ($appBrowser) {
        Start-Process -FilePath $appBrowser -ArgumentList @("--app=$url", "--window-size=1380,880")
    } else {
        Start-Process $url
    }
}

Write-Host ""
Write-Host "  Chanikya is LIVE at $url (API: http://127.0.0.1:$apiPort)" -ForegroundColor Green
Write-Host "  Any backend (.py) or UI (.tsx/.css) update reloads live automatically." -ForegroundColor Gray
Write-Host "  Tip: Run 'Launch-Chanikya.bat -Update' to pull latest GitHub updates." -ForegroundColor Gray
Write-Host ""
