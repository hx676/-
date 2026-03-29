# Validation Checklist

## Latest CI Run (2026-02-03)

- lint: pass
- test: pass (vitest --run)
- build: pass
- e2e: pass (6 tests)
- note: chunk size warning (> 500 kB) remains

## Parity Contract (React Flow migration)

- [x] Canvas pan/zoom (0.2 - 3.0 range, pointer-anchored zoom)
- [x] Ctrl/Meta box selection and background pan
- [x] Node single select / multi-select / drag
- [x] Node resize handles
- [x] Connect/disconnect with explicit handle ids
- [x] Delete connections via node list + Delete/Backspace
- [x] LOD/perf-mode behavior at zoom < 0.4

## Golden Projects

Use the latest regression set and results recorded in:

- `docs/plans/2026-01-30-architecture-refactoring-checklist.md`

## Performance Baseline

Baseline data and comparisons live in:

- `docs/plans/2026-01-30-architecture-refactoring-baseline.md`

## CI / Release Verification

Run the full gate:

```bash
scripts/ci-check.ps1
```

Expected: lint + test + build + e2e all pass.

## Latest Build Notes

- Built with Vite 6.4.1
- `dist/index.html` 1.29 kB (gzip 0.48 kB)
- `dist/assets/index-*.css` 93.87 kB (gzip 15.73 kB)
- `dist/assets/index-*.js` 964.30 kB (gzip 280.07 kB)
- Warning: chunk size > 500 kB after minification
