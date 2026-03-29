$ErrorActionPreference = 'Stop'

Write-Host "== Build Verify: npm run build ==" -ForegroundColor Cyan
npm run build

Write-Host "== Build Verify: done ==" -ForegroundColor Green
