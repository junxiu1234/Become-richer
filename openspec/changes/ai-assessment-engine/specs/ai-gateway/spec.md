## ADDED Requirements

### Requirement: AI 网关接口

系统 SHALL 提供唯一 Serverless 端点 `POST /api/generate`，接收以下请求体：

```
{
  "testId": string,         // 必填
  "resultId": string,       // 必填
  "scores": object,         // 必填，Scorer 输出的分数结构
  "answers": object         // 可选，原始答案，用于 prompt 上下文
}
```

返回以下响应体：

```
{
  "resultId": string,
  "title": string,          // 来自 result.title
  "summary": string,        // 来自 result.summary
  "aiContent": string,      // AI 生成内容或兜底 summary
  "provider": string,       // 实际使用的 provider 名
  "model": string,          // 实际使用的模型名
  "durationMs": number,     // AI 调用耗时
  "fallback": boolean       // 是否触发了兜底
}
```

#### Scenario: 正常调用

- **WHEN** 客户端 POST 合法请求体到 `/api/generate`
- **THEN** 网关返回 200 + 完整响应体，`fallback: false`

#### Scenario: 缺失必填字段

- **WHEN** 请求体缺少 `testId` 或 `resultId` 或 `scores`
- **THEN** 网关返回 400 错误，body 含字段缺失提示

### Requirement: Provider 抽象层

系统 SHALL 定义 `AIProvider` 接口，各 provider 独立实现。接口 SHALL 包含：

```
interface AIProvider {
  name: string
  generate(prompt: string, options: GenerateOptions): Promise<string>
}
```

系统 SHALL 提供至少 4 个 provider 实现：`qwen` / `deepseek` / `openai` / `claude`。

#### Scenario: 切换 provider

- **WHEN** 环境变量 `AI_PROVIDER` 设置为 `"deepseek"` 且 `DEEPSEEK_API_KEY` 已配置
- **THEN** 网关使用 DeepSeekProvider 处理请求，不修改任何业务代码

#### Scenario: provider 未配置 API Key

- **WHEN** `AI_PROVIDER=qwen` 但 `QWEN_API_KEY` 未设置
- **THEN** 网关启动时抛出明确错误"QWEN_API_KEY not set"

### Requirement: 测试级 provider 覆盖

测试配置 `ai.provider` 字段 SHALL 覆盖全局默认。`ai.model` 字段 SHALL 覆盖 provider 默认模型。

#### Scenario: 测试指定 provider

- **WHEN** 全局 `AI_PROVIDER=qwen`，但测试配置 `ai.provider=claude`
- **THEN** 网关对该测试使用 ClaudeProvider，需 `CLAUDE_API_KEY` 已配置

#### Scenario: 测试指定模型

- **WHEN** 测试配置 `ai.model=qwen-max`，全局默认 `qwen-turbo`
- **THEN** 网关使用 `qwen-max` 调用 Qwen

### Requirement: Prompt 模板变量替换

PromptBuilder SHALL 支持在 `result.aiPrompt` 模板中使用以下变量占位符：

- `{test_title}`: 测试标题
- `{result_title}`: 匹配结果标题
- `{result_summary}`: 模板摘要
- `{dimension_scores}`: JSON 序列化的分数对象
- `{total_score}`: 总分（simple-sum 时存在）
- `{top_category}`: top 类别 ID（weighted-match 时存在）
- `{user_answers}`: JSON 序列化的用户答案

未知占位符 SHALL 保留原样不替换。

#### Scenario: 替换变量

- **WHEN** aiPrompt 为 `"用户分数: {dimension_scores}"` 且 scores=`{logic:8, creative:5}`
- **THEN** 替换后 prompt 为 `"用户分数: {\"logic\":8,\"creative\":5}"`

#### Scenario: 未知占位符

- **WHEN** aiPrompt 含 `{unknown_var}`
- **THEN** 输出 prompt 保留 `{unknown_var}` 原样

### Requirement: AI 失败兜底

当 AI 调用失败（网络错误、超时、API 返回错误）时，网关 SHALL：

- 若 `ai.fallbackSummary` 为 `true`（默认），返回 `aiContent = result.summary`，`fallback: true`，HTTP 200
- 若 `ai.fallbackSummary` 为 `false`，返回 HTTP 502 错误

#### Scenario: AI 超时兜底

- **WHEN** AI 调用 30 秒未返回且 `fallbackSummary: true`
- **THEN** 网关返回 200，`aiContent` 为 summary，`fallback: true`

#### Scenario: 关闭兜底

- **WHEN** AI 调用失败且 `fallbackSummary: false`
- **THEN** 网关返回 502，body 含错误详情

### Requirement: 配置一致性

Serverless 函数 SHALL 通过 fetch 同站 `/tests/<testId>.json` 获取测试配置，确保与浏览器端使用同一份配置源。

#### Scenario: 服务端读配置

- **WHEN** 网关收到 `testId: "talent"` 的请求
- **THEN** 网关 fetch `https://<site-origin>/tests/talent.json` 获取配置

#### Scenario: 配置缺失

- **WHEN** 网关 fetch 测试配置返回 404
- **THEN** 网关返回 404 错误"test not found"

### Requirement: 安全约束

API Key SHALL 通过 Serverless 平台环境变量注入，MUST NOT 出现在仓库代码或配置 JSON 中。网关 SHALL 不记录完整 prompt 与 API Key 到日志。

#### Scenario: API Key 不入仓

- **WHEN** 开发者提交代码
- **THEN** 仓库内 grep 不到任何 API Key 字面量

#### Scenario: 日志脱敏

- **WHEN** 网关记录请求日志
- **THEN** 日志仅含 testId / resultId / provider / durationMs，不含 prompt 内容与 API Key

### Requirement: 成本控制

网关 SHALL 强制 `maxTokens` 上限为 2000，超过此值的配置 SHALL 被截断为 2000。

#### Scenario: 配置超限

- **WHEN** 测试配置 `ai.maxTokens: 5000`
- **THEN** 网关实际使用 2000 调用 AI
