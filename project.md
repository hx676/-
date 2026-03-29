# Project Context

## Purpose

PAI Canvas 是一个基于浏览器的 AI 画布/设计工具，提供可视化的节点式工作流界面，用于 AI 图像/视频生成、处理和管理，并支持本地文件保存与缓存。

## Tech Stack

- **前端框架**: React 19 + Vite
- **画布引擎**: React Flow (@xyflow/react)
- **样式**: Tailwind CSS 4 (本地构建)
- **状态管理**: Zustand
- **组件**: shadcn/ui
- **图标**: lucide-react
- **Markdown**: marked
- **语言**: 简体中文 (zh-CN)
- **本地服务**: Python HTTP Server (本地连接器)

## Project Conventions

### Code Style

- 使用 JSX 语法编写 React 组件
- 组件采用函数式组件 + Hooks 模式
- CSS 使用 Tailwind 工具类，避免自定义 CSS（除必要动画外）
- 变量命名：camelCase（JavaScript）、kebab-case（CSS 类）
- 注释语言：中文

### Architecture Patterns

- **模块化架构**: 组件/服务/工具函数分目录维护
- **React Flow 为图状态真实来源**: nodes/edges/viewport/selection 统一由 React Flow 管理
- **Node Registry**: 节点类型、默认尺寸/数据、handles 与策略集中定义
- **组件化**: `src/components/` 下按域分类（Common/Canvas/Nodes/Panels/Modals）
- **本地服务分离**: Python 本地接收器独立运行，通过 HTTP API 与浏览器通信
- **CORS 跨域**: 本地服务支持跨域请求，允许浏览器直接调用

### Testing Strategy

- 单元测试：Vitest
- 手动测试：见 `docs/validation.md`

### Git Workflow

- 提交信息格式: `类型(范围): 简述`
- 类型: feat, fix, refactor, docs, style, test, chore
- 提交信息使用中文

## Domain Context

- **节点式工作流**: 用户通过连接不同功能节点构建图像处理流程
- **AI 图像生成**: 集成多种 AI 服务
- **本地文件管理**: 通过本地 Python 服务实现文件保存、删除、格式转换
- **缓存系统**: 支持缩略图缓存、历史记录、角色库等功能

## Important Constraints

- **浏览器安全限制**: 浏览器无法直接访问本地文件系统，需通过本地服务中转
- **端口固定**: 本地服务默认使用 9527 端口
- **跨平台兼容**: 本地服务需支持 Windows、macOS、Linux

## External Dependencies

- **AI 服务**: Midjourney、Comfly 等
- **本地服务**: Python 3.x
- **本地服务端口**: http://127.0.0.1:9527
