$ErrorActionPreference = 'Stop'

Write-Host "== CI Check: format ==" -ForegroundColor Cyan
npm run format:check

Write-Host "== CI Check: lint ==" -ForegroundColor Cyan
npm run lint

Write-Host "== CI Check: typecheck ==" -ForegroundColor Cyan
npx tsc --noEmit

Write-Host "== CI Check: test ==" -ForegroundColor Cyan
$env:CI = '1'
npm test -- --run

Write-Host "== CI Check: build ==" -ForegroundColor Cyan
npm run build

Write-Host "== CI Check: e2e ==" -ForegroundColor Cyan
npm run e2e

Write-Host "== CI Check: done ==" -ForegroundColor Green
