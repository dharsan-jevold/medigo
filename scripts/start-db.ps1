$binDir = "$env:LOCALAPPDATA\Programs\PostgreSQL\16\pgsql\bin"
$dataDir = "$env:LOCALAPPDATA\Programs\PostgreSQL\16\data"
$logFile = "$env:LOCALAPPDATA\Programs\PostgreSQL\16\postgres.log"

if (-not (Test-Path "$binDir\pg_ctl.exe")) {
    $fallbackBins = @(
        "C:\Program Files\PostgreSQL\16\bin",
        "C:\Program Files\PostgreSQL\17\bin",
        "C:\Program Files\PostgreSQL\15\bin"
    )
    foreach ($fb in $fallbackBins) {
        if (Test-Path "$fb\pg_ctl.exe") {
            $binDir = $fb
            break
        }
    }
}

if (-not (Test-Path "$binDir\pg_ctl.exe")) {
    Write-Error "PostgreSQL not found at $binDir"
    exit 1
}

if (-not (Test-Path "$dataDir")) {
    $fallbackData = "C:\Program Files\PostgreSQL\16\data"
    if (Test-Path $fallbackData) {
        $dataDir = $fallbackData
    }
}

# Clean up stale postmaster.pid if process is not actually running
$pidFile = Join-Path $dataDir "postmaster.pid"
if (Test-Path $pidFile) {
    try {
        $firstLine = (Get-Content $pidFile -TotalCount 1)
        if ($firstLine) {
            $pidVal = [int]$firstLine.Trim()
            $proc = Get-Process -Id $pidVal -ErrorAction SilentlyContinue
            if (-not $proc) {
                Write-Host "Removing stale postmaster.pid (PID $pidVal is not running)..."
                Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
            }
        }
    } catch {}
}

$status = & "$binDir\pg_ctl.exe" status -D "$dataDir" 2>&1
if ($status -like "*server is running*") {
    Write-Host "PostgreSQL is already running."
} else {
    $orphans = Get-Process -Name "postgres" -ErrorAction SilentlyContinue
    if ($orphans) {
        Write-Host "Cleaning up orphaned PostgreSQL processes..."
        $orphans | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 500
    }
    Write-Host "Starting PostgreSQL..."
    & "$binDir\pg_ctl.exe" start -D "$dataDir" -l "$logFile" -w
}
