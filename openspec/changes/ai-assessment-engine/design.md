## Context

本项目从零构建一个**配置驱动的 AI 测评引擎**。核心约束：

- **MVP 阶段用户量**：约 1 用户/天，无需考虑并发、用户系统、后台、历史记录
- **核心不变量**：新增测试 = 新增 JSON 配置文件，零业务代码改动
- **已有偏好**：用户技术栈偏好 Spring MVC + Tomcat，但本项目明确改用 Vue3 + Vite + Serverless，因为配置驱动 + 静态托管 + 极低流量场景下，这套组合在成本、开发效率、扩展性上更平衡
- **AI Provider**：默认 Qwen（国内可直连、中文好、便宜），但必须可切换 DeepSeek/OpenAI/Claude 而不改代码
- **结果生成模式**：混合模式（规则评分 → 结果桶 → AI 个性化段落），避免每次纯 AI 生成的成本与延迟
- **当前状态**：`openspec/specs/` 为空，无既有 spec 受影响

## Goals / Non-Goals

**Goals:**

- 配置驱动：新增测试仅需投入 JSON 配置文件 + 在 `index.json` 加一行
- 测试引擎与 UI 解耦：引擎核心是纯 TypeScript，无 Vue 依赖，可独立测试
- 三种评分策略可配置切换：simple-sum / multi-dimension / weighted-match
- AI Provider 可通过环境变量切换，零代码改动
- AI 失败时静默兜底为 summary，用户体验不中断
- 静态资源 + Serverless 函数分离部署，平台不绑定
- 预留 i18n 能力（配置字段支持 zh/en，第一版只填 zh）
- 未来扩展（缓存/限流/用户系统/后台）不破坏配置驱动核心

**Non-Goals:**

- 不做用户系统、登录、会员
- 不做后台管理界面（未来后台本质是 JSON 编辑器，不影响核心架构）
- 不做历史记录、结果持久化
- 第一版仅支持单选题（多选、量表、排序后续扩展）
- 结果页不可分享、不可刷新（仅会话内）
- 不做限流、缓存、CDN 优化
- 不做高可用、高并发
- 不绑定具体部署平台

## Decisions

### D1: 浏览器端 vs 服务端执行业务逻辑

**决策**：业务逻辑（配置加载、评分、结果匹配、UI 渲染）全部在浏览器端执行，Serverless 仅负责 AI 调用。

**理由**：
- 1 用户/天场景下，把逻辑放后端是过度设计
- 浏览器端执行 = 静态资源 CDN 分发，零服务器成本
- Serverless 函数冷启动延迟可接受（仅 AI 调用需要）
- 配置 JSON 直接作为静态资源分发，避免后端读文件

**备选方案**：
- 全后端（Spring MVC + Tomcat）：用户偏好栈，但需服务器常驻，成本与运维负担高
- BFF + 服务端渲染：MVP 阶段复杂度过高

**权衡**：
- 评分逻辑暴露在客户端 → 用户可篡改分数直接调 AI（MVP 可接受，未来可加签名/后端化）
- 配置 JSON 可被爬取 → 测试题目本身就是要给用户看的，不算泄露

---

### D2: Vue3 + Vite 作为前端框架

**决策**：使用 Vue3 + Vite + Vue Router 构建静态 SPA。

**理由**：
- 单页应用适合答题 + 雷达图 + 结果展示等交互
- Vite 构建产物是纯静态文件，可部署到任意 CDN/Pages
- Vue3 Composition API + TypeScript 适合写引擎核心
- 生态成熟，Chart 库（如 ECharts/vue-chartjs）可绘雷达图

**备选方案**：
- React：生态同样成熟，但用户偏好 Vue
- 原生 JS：开发效率低，雷达图需手写
- SSR（Nuxt/Next）：MVP 不需要 SEO 优化到这种程度，且需服务端

---

### D3: 配置文件采用单一 JSON 而非目录式

**决策**：每个测试 = 一个 JSON 文件（如 `talent.json`），包含 meta / theme / questions / scoring / results / ai 六大区块。

**理由**：
- 用户明确示例为 `tests/talent.json` 形式
- 单文件便于复制、分享、版本管理
- 测试规模通常在 10-30 题，单文件可控
- 若未来某测试过大，可在 JSON 内 `questions` 字段引用外部文件（向后兼容）

**备选方案**：
- 目录式（`tests/talent/{questions.json, scoring.json, prompt.md, theme.json}`）：分离更彻底，但 MVP 增加心智负担
- YAML：可写注释，但需额外解析器，且与浏览器端 fetch + JSON.parse 流程不符

---

### D4: 评分策略用策略模式分发

**决策**：Scorer 模块按 `scoring.type` 字段分发到三个具体策略实现。

**理由**：
- 三种算法互斥（一个测试只用一种），策略模式天然契合
- 新增策略 = 加一个文件 + 在分发器注册，不破坏现有测试
- 配置侧只改 `scoring.type` 字段

**备选方案**：
- 单一评分器内嵌所有逻辑：分支多，难维护
- 配置里写 JS 表达式（eval）：安全风险高

---

### D5: 结果匹配用 JSON DSL 而非表达式字符串

**决策**：匹配条件用 JSON 结构表达：
```jsonc
{ "all": [ { "dim": "logic", "op": ">=", "val": 7 } ] }
{ "any": [ ... ] }
{ "dim": "score", "op": ">=", "val": 15 }
```

**理由**：
- 避免 eval/new Function 安全风险
- 解析器约 30 行，简单可控
- 配置可读性好

**备选方案**：
- 字符串表达式（`"logic >= 7 && creative >= 5"`）：需 eval，不安全
- JSONLogic 标准：功能强大但学习成本高，MVP 过重

---

### D6: Serverless 唯一接口 `/api/generate`

**决策**：后端只暴露一个 POST 接口，接收 testId/resultId/scores/answers，返回 AI 生成内容 + 模板 summary。

**理由**：
- 单接口 = 单一职责 = 部署/限流/缓存未来都简单
- Serverless 函数冷启动只影响这一个端点
- API Key 隐藏在后端 env，前端只传 testId

**接口契约**：
```
POST /api/generate
请求: { testId, resultId, scores, answers? }
响应: { resultId, title, summary, aiContent, provider, model, durationMs }
```

**备选方案**：
- 多接口（/api/tests, /api/score, /api/generate）：MVP 阶段过度拆分
- GraphQL：学习与运维成本高

---

### D7: AI Provider 抽象层 + 环境变量切换

**决策**：定义 `AIProvider` 接口，各 provider 独立实现。通过 `AI_PROVIDER` 环境变量 + `<PROVIDER>_API_KEY` 切换。

**理由**：
- 用户明确要求可切换，零代码改动
- 环境变量是 Serverless 平台标准能力
- 测试配置里 `ai.provider` 字段可覆盖全局默认（如某测试指定用 Claude）

**备选方案**：
- 编译时切换：每次切换需重新构建，不灵活
- 配置文件切换：API Key 不能进仓库，必须 env

---

### D8: AI 失败静默兜底

**决策**：AI 调用失败时，返回 result 配置里的 `summary` 字段作为 `aiContent`，不报错。

**理由**：
- 用户体验优先，宁可看到模板文案也不能白做测试
- 1 用户/天阶段，AI 失败概率低，兜底足以
- 配置侧可通过 `ai.fallbackSummary: false` 关闭（如严格要求 AI 内容）

**备选方案**：
- 报错重试：用户等待时间长，体验差
- 多 provider fallback：MVP 阶段复杂度过高

---

### D9: 测试清单手动维护 `index.json`

**决策**：`tests/index.json` 由开发者手动维护，列出所有可用测试。

**理由**：
- 静态托管无服务端目录列举能力
- 手动维护成本极低（一年加几个测试）
- 显式清单更可控，避免误传测试文件被自动上线

**备选方案**：
- 构建脚本扫描生成：增加构建依赖，且新增测试仍需重新构建
- Serverless 接口返回列表：引入后端依赖，违反"Serverless 只做 AI 调用"

**权衡**：开发者新增测试后忘记更新 index.json 是已知风险，通过 README 提示缓解。

---

### D10: 测试配置作为静态资源与前端同源部署

**决策**：测试 JSON 放在 `web/public/tests/`，构建时随 Vite 一起复制到 `dist/tests/`，与前端同源。

**理由**：
- 同源 = 无 CORS 问题，浏览器直接 fetch
- 静态资源 = CDN 加速免费
- Serverless 函数也能 fetch 同一 URL，保证配置一致性

**备选方案**：
- 独立配置服务：引入后端依赖
- 配置内嵌到 JS bundle：新增测试需重新构建，违反"零代码改动"原则（虽不算代码，但需重 build）

**权衡**：新增测试仍需 `vite build` 重新部署（因为 index.json 在 dist 里），但**无需改业务代码**，符合核心约束。

---

### D11: 结果页 URL 不可分享

**决策**：结果页状态保存在 Vue 组件内（Pinia 或 composable），URL 不含可重建状态的信息。刷新或分享 URL 会回到测试入口。

**理由**：
- 可分享需要存储 AI 输出（KV/Redis），MVP 不引入存储
- 1 用户/天阶段分享需求弱
- 减少接口设计复杂度

**备选方案**：
- URL 含 scores 参数可重算：AI 内容会重新生成（成本×2），且匹配结果可能因 AI 随机性不同
- Serverless KV 存 AI 输出 id：引入存储依赖

---

### D12: 部署平台不绑定

**决策**：架构设计不依赖特定 Serverless 平台 API，提供多平台适配示例（Vercel / Cloudflare Workers / 腾讯云 SCF / 阿里云 FC）。

**理由**：
- 用户明确要求不绑定
- 各平台 Functions API 差异主要在入口函数签名，Provider 抽象层可隔离
- 静态资源部分完全平台无关

**权衡**：多平台适配示例增加少量代码，但核心逻辑共享。

## Risks / Trade-offs

| 风险 | 影响 | 缓解 |
|------|------|------|
| 评分逻辑在客户端，可被篡改直接调 AI | 用户可伪造分数骗取 AI 输出，但 MVP 阶段无商业损失 | 文档记录；未来可加签名或后端化评分 |
| API Key 必须放在 Serverless env | 配置不当可能泄露 | 文档强调不入仓库；使用平台密钥管理服务 |
| AI 调用延迟 3-10 秒 | 用户等待体验差 | 结果页先展示 title + summary + 雷达图，AI 段落异步加载 + loading 动画 |
| AI 输出质量不稳定 | 个性化段落偶尔跑题 | Prompt 模板约束 + temperature 控制；fallback 兜底 |
| 手动维护 index.json 易遗忘 | 新增测试未上线 | README 检查清单；未来可加构建脚本校验 |
| 单选题限制 | 无法做量表类心理测评 | 引擎已预留 type 字段，未来扩展仅加组件不改架构 |
| Serverless 冷启动 | 首次请求慢 1-3 秒 | 选择冷启动快的平台（Cloudflare Workers 几乎无冷启动） |
| 配置 JSON 无 schema 校验时报错难定位 | 开发体验差 | ConfigLoader 用 zod 校验，启动时即报错 |
| 国内访问海外 AI 延迟高 | OpenAI/Claude 不可用或慢 | 默认 Qwen 国内直连；其他 provider 仅为备选 |
| 结果不可分享影响传播 | 增长受限 | MVP 接受；用户量起来后优先加此能力 |

## Migration Plan

本项目为从零创建，无迁移需求。

**部署步骤**：
1. 开发 `web/` 前端工程，本地 `vite dev` 调试
2. 开发 `api/` Serverless 函数，本地用 `vercel dev` 或类似工具调试
3. 准备至少一个示例测试配置（如 `talent.json`）
4. 配置 AI Provider 环境变量（`AI_PROVIDER=qwen`, `QWEN_API_KEY=xxx`）
5. 部署静态资源到 CDN/Pages
6. 部署 Serverless 函数到 Functions 平台
7. 配置自定义域名（可选）

**回滚策略**：
- 静态资源版本化（Git tag + CDN 缓存）
- Serverless 函数保留历史版本（平台能力）
- 配置 JSON 异常时，删除该文件 + 从 index.json 移除即可回滚单个测试

## Open Questions

无未决项。所有架构层面决策已在 explore 阶段与用户对齐。实施阶段如遇细节问题，需回到 explore 模式讨论。
