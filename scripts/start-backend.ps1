$ErrorActionPreference = "Stop"

$backendDir = Join-Path $PSScriptRoot "..\tools\local-connector\server"
$backendDir = [System.IO.Path]::GetFullPath($backendDir)
$backendFile = Join-Path $backendDir "paicanvas-local-server.py"

if (-not (Test-Path -LiteralPath $backendFile)) {
    Write-Host "backend file not found"
    Write-Host $backendFile
    exit 1
}

Set-Location -LiteralPath $backendDir

if (Get-Command py -ErrorAction SilentlyContinue) {
    py .\paicanvas-local-server.py
    exit $LASTEXITCODE
}

if (Get-Command python -ErrorAction SilentlyContinue) {
    python .\paicanvas-local-server.py
    exit $LASTEXITCODE
}

Write-Host "python not found"
exit 1
