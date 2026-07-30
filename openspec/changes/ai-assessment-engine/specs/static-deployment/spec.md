## ADDED Requirements

### Requirement: 工程目录结构

系统 SHALL 采用以下顶层目录结构：

```
ai-assessment-engine/
├── web/                    # Vue3 + Vite 前端工程
│   ├── public/tests/       # 测试配置 JSON 单一真相源
│   ├── src/                # 前端源码（含 engine/）
│   └── ...
├── api/                    # Serverless 函数工程
│   ├── providers/          # AI provider 实现
│   ├── generate.ts         # /api/generate 入口
│   └── ...
├── config/                 # 全局配置（站点/provider 默认）
└── openspec/               # OpenSpec 工作流文件
```

#### Scenario: 目录存在

- **WHEN** 开发者克隆仓库
- **THEN** 仓库根目录包含 `web/` / `api/` / `config/` / `openspec/` 四个目录

### Requirement: 测试配置存放位置

测试配置 JSON 文件 SHALL 存放在 `web/public/tests/` 目录下，文件名 `<test-id>.json`。

#### Scenario: 新增测试

- **WHEN** 开发者创建 `web/public/tests/history.json`
- **THEN** `vite build` 后该文件出现在 `dist/tests/history.json`，可被 `/tests/history.json` 访问

### Requirement: 测试清单 index.json

`web/public/tests/index.json` SHALL 列出所有可用测试，每项含 `id` / `title` / `cover` / `tags` / `duration` / `path` 字段。

#### Scenario: 首页读取清单

- **WHEN** 用户访问首页
- **THEN** 前端 fetch `/tests/index.json`，渲染测试卡片列表

#### Scenario: 清单与配置不一致

- **WHEN** index.json 列出 `talent` 但 `talent.json` 不存在
- **THEN** 用户点击该卡片时 ConfigLoader 报 404，UI 展示"测试不存在"

### Requirement: 新增测试工作流

新增一个测试 SHALL 仅需以下步骤，无需修改任何业务代码：

1. 在 `web/public/tests/` 创建 `<test-id>.json` 配置文件
2. 在 `web/public/tests/index.json` 的 `tests[]` 数组追加一条记录
3. 执行 `vite build` 并部署 `dist/` 到静态托管

#### Scenario: 零代码新增测试

- **WHEN** 开发者按上述工作流新增 `history.json` 测试
- **THEN** 部署后访问 `/test/history` 可正常答题，无需修改 `web/src/` 下任何文件

### Requirement: 站点配置

`config/site.json` SHALL 包含站点级配置：

- `title`: 站点标题
- `logo`: Logo 路径
- `defaultTheme`: 默认主题（被测试级 `theme` 覆盖）
- `defaultAiProvider`: 默认 AI provider（被测试级 `ai.provider` 覆盖）

#### Scenario: 应用站点默认主题

- **WHEN** 测试配置未提供 `theme` 字段
- **THEN** 引擎使用 `config/site.json` 的 `defaultTheme`

### Requirement: 全局 Provider 配置

`config/providers.json` SHALL 声明各 provider 的默认参数（model / endpoint）。

API Key MUST 通过环境变量注入，MUST NOT 写入此文件。

#### Scenario: 切换默认 provider

- **WHEN** 修改 `config/site.json` 的 `defaultAiProvider` 为 `"deepseek"`
- **THEN** 所有未声明 `ai.provider` 的测试使用 DeepSeek

### Requirement: 多平台部署适配

Serverless 入口 SHALL 通过适配层兼容多个平台（Vercel / Cloudflare Workers / 腾讯云 SCF / 阿里云 FC），核心逻辑与平台无关。

#### Scenario: 部署到 Vercel

- **WHEN** 开发者运行 `vercel deploy`
- **THEN** 静态资源部署到 Vercel CDN，`/api/generate` 部署为 Vercel Function

#### Scenario: 部署到 Cloudflare

- **WHEN** 开发者运行 `wrangler deploy`
- **THEN** 静态资源部署到 Cloudflare Pages，`/api/generate` 部署为 Cloudflare Worker

### Requirement: 资源相对路径

前端 SHALL 使用相对路径 `/tests/<id>.json` 访问配置，MUST NOT 硬编码完整域名。

#### Scenario: 跨域名部署

- **WHEN** 站点从 `example-a.com` 迁移到 `example-b.com`
- **THEN** 前端无需修改任何代码即可正常工作

### Requirement: 封面图本地资源

测试封面图 SHALL 存放在 `web/public/assets/covers/` 下，`meta.cover` 字段使用相对路径 `/assets/covers/<file>.png`。

#### Scenario: 加载封面

- **WHEN** 测试配置 `meta.cover` 为 `/assets/covers/talent.png`
- **THEN** 首页卡片展示该图片，从同站静态资源加载
