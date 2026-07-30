# AI 在线测评引擎

> Configuration-driven AI assessment engine — 添加新测试只需 JSON 配置，无需改代码。
>
> 基于 Vue 3 + Vite + TypeScript（前端）+ Serverless AI Gateway（后端）构建。

## 项目简介

AI 在线测评引擎是一个**配置驱动**的测评平台，支持心理测评、职场天赋、城市匹配、历史人物等多种测评类型。新增一个测评**只需要添加一份 JSON 配置文件**，无需修改任何业务代码。

### 核心特性

- **配置驱动**：题库、评分规则、结果模板、AI prompt 全部由 JSON 定义
- **三种评分策略**：simple-sum（简单累加）/ multi-dimension（多维度）/ weighted-match（加权类别匹配）
- **递归 match DSL**：支持 `all` / `any` / 单条件的嵌套组合，灵活定义结果匹配规则
- **多 AI Provider 支持**：通义千问 / DeepSeek / OpenAI / Claude 四种 provider，可全局切换或测试级覆盖
- **静默兜底**：AI 调用失败时自动降级为 summary 展示，用户无感知
- **多平台部署**：Vercel / Cloudflare Workers / 腾讯云 SCF / 阿里云 FC 四套适配层
- **MVP 友好**：日均 1 用户规模，零成本启动，无用户系统、无管理后台、无历史记录

## 目录结构

```
.
├── web/                      # 前端工程（Vue 3 + Vite + TypeScript）
│   ├── public/
│   │   ├── tests/            # 测试配置 JSON（核心！新增测试只改这里）
│   │   │   ├── index.json    # 测试清单
│   │   │   ├── talent.json   # 职场天赋测评
│   │   │   └── city.json     # 城市气质匹配测试
│   │   └── assets/covers/    # 封面图（SVG/PNG）
│   └── src/
│       ├── api/              # 前端 AI 调用封装
│       ├── components/       # Vue 组件（QuestionCard、RadarChart 等）
│       ├── composables/      # Vue Composables（useTest、useResult）
│       ├── engine/           # 测评引擎核心（纯 TypeScript，与 Vue 解耦）
│       │   ├── schema.ts     # zod 配置校验器
│       │   ├── scorer/       # 三种评分策略
│       │   └── resultMatcher.ts  # 递归 match DSL 求值
│       └── views/            # 页面组件（Home、Test、Result）
├── api/                      # Serverless AI Gateway
│   ├── src/
│   │   ├── adapters/         # 平台适配层（Vercel/CF/SCF/FC）
│   │   ├── providers/        # AI Provider 实现（qwen/deepseek/openai/claude）
│   │   ├── generate.ts       # 主入口：handleRequest
│   │   ├── promptBuilder.ts  # 模板变量替换
│   │   └── schema.ts         # 服务端独立 schema（与前端镜像）
│   └── tests/                # 单元测试
├── config/                   # 站点级配置
│   ├── site.json             # 标题、默认主题、默认 provider
│   └── providers.json        # 四个 provider 的 model 与 endpoint
├── docs/                     # 文档
│   ├── 新增测试指南.md
│   └── 部署指南.md
└── openspec/                 # OpenSpec 规格变更记录
```

## 本地开发

### 环境要求

- Node.js ≥ 20
- npm ≥ 10

### 启动前端

```bash
cd web
npm install
npm run dev
# 访问 http://localhost:5173/
```

### 启动 AI 网关（可选，仅在测试 AI 生成时需要）

参见 [部署指南](docs/部署指南.md) 选择对应平台。

最简方案（Vercel）：

```bash
cd api
cp .env.example .env
# 编辑 .env，填入 QWEN_API_KEY=你的-key
npm install -g vercel
vercel dev
```

### 运行测试

```bash
# 前端测试
cd web
npm test

# 后端测试
cd api
npm test
```

### 类型检查

```bash
cd web && npm run typecheck
cd api && npm run typecheck
```

## 新增测试工作流检查清单

> 详细步骤见 [新增测试指南](docs/新增测试指南.md)。

- [ ] 1. 在 `web/public/tests/` 新增 `<id>.json` 测试配置文件
- [ ] 2. 在 `web/public/tests/index.json` 的 `tests` 数组追加一条记录
- [ ] 3. （可选）在 `web/public/assets/covers/` 放置封面图 `<id>.svg`
- [ ] 4. 本地 `npm run dev` 验证首页出现新卡片
- [ ] 5. 进入 `/test/<id>` 完成答题，验证结果页正常渲染
- [ ] 6. 运行 `npm test` 确认无回归
- [ ] 7. `npm run build` 并部署

**整个过程不需要修改任何 `web/src/` 或 `api/src/` 代码。**

## 未来扩展路径

当前 MVP 设计目标是日均 1 用户的极低成本场景。当用户量增长到 **1000+/天** 时，建议考虑以下扩展项：

### 性能与成本

- **CDN 缓存测试配置**：将 `/tests/*.json` 与封面图托管到 CDN，减少 Serverless 函数 fetch 开销
- **AI 响应缓存**：对相同 `testId + resultId + scores` 的请求做短期缓存（5-15 分钟），降低重复 AI 调用成本
- **Provider 智能路由**：根据用户地域选择最近/最便宜的 provider（如国内用户走 qwen，海外走 openai）

### 功能扩展

- **用户系统**：登录注册、答题历史、跨设备同步
- **管理后台**：可视化编辑测试配置、实时预览、版本回滚
- **A/B 测试**：同一测试配置多个版本的题目顺序或评分规则
- **付费会员**：免费用户仅看 summary，会员看 AI 个性化分析
- **分享卡片**：生成结果分享图，支持社交平台一键分享
- **多语言**：前端 i18n，配置文件支持多语言 LocalizedString（schema 已预留）

### 工程化

- **CI/CD**：GitHub Actions 自动构建部署，PR 自动跑测试
- **监控告警**：Sentry 接入前端错误监控，CloudWatch/阿里云日志服务监控 AI 调用失败率
- **限流防护**：IP 维度限流，防恶意刷 AI 接口
- **配置 Schema 版本演进**：支持 `version` 字段升级时的配置兼容

## 国际化计划

当前文档与 UI 均为中文。当拓展海外市场时：

- 前端 i18n：抽取所有中文文案到 `web/src/i18n/zh-CN.json`，新增 `en-US.json`
- 配置文件多语言：schema 已支持 `LocalizedString` 类型（`string` 或 `Record<lang, string>`），新增测试时可直接配置双语
- 文档翻译：本 README 与 `docs/` 下文档将同步提供英文版本

## License

[MIT](LICENSE)
