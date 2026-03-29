$ErrorActionPreference = "Stop"

$apiDir = Join-Path $PSScriptRoot "..\apps\backend"
$apiDir = [System.IO.Path]::GetFullPath($apiDir)
$requirements = Join-Path $apiDir "requirements.txt"

if (-not (Test-Path -LiteralPath $requirements)) {
    Write-Host "backend requirements not found"
    Write-Host $requirements
    exit 1
}

Set-Location -LiteralPath $apiDir

if (Get-Command py -ErrorAction SilentlyContinue) {
    py -m pip install -r requirements.txt
    py -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
    exit $LASTEXITCODE
}

if (Get-Command python -ErrorAction SilentlyContinue) {
    python -m pip install -r requirements.txt
    python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
    exit $LASTEXITCODE
}

Write-Host "python not found"
exit 1
