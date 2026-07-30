## Why

当前没有一种低成本的方式可以快速上线多种 AI 测评产品（心理测试、职业测试、城市测试、历史人物测试等）。如果每做一个测试都写一遍业务代码，开发成本和迭代周期都无法接受。

本 change 建立**配置驱动的 AI 测评引擎**：新增一个测试只需投入一个 JSON 配置文件（题库 + 评分规则 + AI Prompt + 可选主题），系统自动生成对应的测试页面和 AI 个性化结果，**零业务代码改动**。

MVP 阶段（约 1 用户/天）优先简单与成本，剔除用户系统、后台管理、会员、历史记录等非核心能力；当用户量增长到 1000+/天 时再行重构。架构在保持简单的同时，预留清晰的扩展路径。

## What Changes

### 新增能力

- **配置驱动的测试定义**：通过 JSON 文件声明一个完整测试（meta / questions / scoring / results / ai / theme）
- **浏览器端测试引擎**：纯 TypeScript 实现，负责加载配置、收集答案、评分、匹配结果、渲染 UI，全部在 Vue3 SPA 内运行
- **三种评分策略**：简单累加（simple-sum）、多维度（multi-dimension）、加权分类匹配（weighted-match），由配置声明选用
- **Serverless AI 网关**：唯一后端入口，封装 Provider 抽象层，默认 Qwen，可通过环境变量切换 DeepSeek / OpenAI / Claude
- **混合模式结果生成**：规则评分 → 匹配预定义结果桶 → AI 生成个性化段落；AI 失败时静默兜底为 summary
- **静态托管与测试清单**：测试配置作为静态资源与前端一起分发；首页通过手动维护的 `tests/index.json` 渲染测试列表

### 明确不做（MVP 范围外）

- 用户系统、登录、会员
- 后台管理界面
- 历史记录、结果持久化
- 多选题、量表题、排序题（第一版仅单选题）
- 结果页可分享 / 可刷新（仅会话内可见）
- 限流、缓存、CDN 优化（用户量起来后再加）
- 高并发、高可用

### 非破坏性说明

本项目为从零创建，无既有 spec 受影响。

## Capabilities

### New Capabilities

- `test-config-schema`: 测试配置 JSON 的结构与字段约定，包括 meta / theme / questions / scoring / results / ai 六大区块的 schema 与校验规则
- `test-engine`: 浏览器端测试引擎，包含 ConfigLoader、Scorer（策略分发）、ResultMatcher、Renderer 的协作契约
- `scoring-strategies`: 三种评分策略（simple-sum / multi-dimension / weighted-match）的算法契约与配置声明方式
- `ai-gateway`: Serverless AI 调用模块，包含 `/api/generate` 接口、Provider 抽象层、Prompt 模板变量替换、失败兜底策略
- `static-deployment`: 静态托管部署模型，包含目录约定、测试清单 `index.json` 维护方式、新增测试工作流

### Modified Capabilities

无（本项目为从零创建，`openspec/specs/` 当前为空）。

## Impact

### 代码影响

- 新建 `web/` 目录：Vue3 + Vite 静态前端工程
- 新建 `api/` 目录：Serverless 函数工程
- 新建 `web/public/tests/`：测试配置 JSON 的单一真相源
- 新建 `config/`：站点与 Provider 全局配置

### 依赖

- 前端：Vue 3、Vite、Vue Router、（可选）Chart 库用于雷达图
- Serverless：平台无关（Vercel / Cloudflare Workers / 腾讯云 SCF / 阿里云 FC 任一），通过适配层兼容
- 外部 API：Qwen（默认）、DeepSeek / OpenAI / Claude（可切换）

### 部署

- 静态资源：CDN / Pages 服务
- Serverless：Functions 服务
- 部署平台第一版不绑定，提供多平台适配示例

### 成本

- AI 调用：约 1 用户/天 → 月成本可忽略（个位数元）
- 静态托管：免费额度内
- Serverless：免费额度内

### 未来扩展路径（非本 change 范围）

1000+/天 时依次加入：IP 限流、Redis 缓存 AI 输出、CDN、评分逻辑后端化、用户系统、历史记录、异步生成、后台管理。所有扩展均不破坏"新增测试 = 加 JSON"的配置驱动核心。
