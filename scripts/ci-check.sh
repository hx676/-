#!/usr/bin/env bash
set -euo pipefail

echo "== CI Check: format =="
npm run format:check

echo "== CI Check: lint =="
npm run lint

echo "== CI Check: test =="
npm test

echo "== CI Check: build =="
npm run build

echo "== CI Check: e2e =="
npm run e2e

echo "== CI Check: done =="
