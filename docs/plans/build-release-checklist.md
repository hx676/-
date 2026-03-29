# 构建与发布验证清单

> 目的：在发布前统一执行构建验证，确保产物可用且无高优先级问题。

## 构建验证

- [x] 运行 `scripts/build-verify.ps1` 或 `scripts/build-verify.sh`
- [x] 运行 `scripts/ci-check.ps1` 或 `scripts/ci-check.sh`（含 lint/test/build/E2E）
- [x] 确认 `dist/` 生成且包含静态资源
- [ ] 如有 Storybook，确认 `npm run storybook:build` 通过（可选）

## 关键检查

- [x] 主页可打开，控制台无关键错误
- [x] 核心流程（生成/轮询/回填/导入/分镜）无阻断
- [x] E2E 回归通过（`npm run e2e`）
- [x] 资源路径与本地连接器端口配置正常

## 最近构建记录

- 2026-01-31：`npm run build` 成功（存在单个 bundle > 500kB 警告）
- 2026-02-02：`scripts/build-verify.ps1` ✅，`npm run lint` ✅，`npm test -- --run` ✅，`npm run e2e` ✅（存在单个 bundle > 500kB 警告）
  - `scripts/ci-check.ps1` 执行超时（已分项执行通过）
- 2026-02-02：`scripts/ci-check.ps1` ✅（lint/test/build/e2e 通过，存在单个 bundle > 500kB 警告）
- 2026-02-02：本地连接器默认端口 9527 启动失败（WinError 10013）
  - 解决方式：使用 `-p <端口>` 启动本地连接器，并设置 `VITE_LOCAL_SERVER_URL` 与端口一致
