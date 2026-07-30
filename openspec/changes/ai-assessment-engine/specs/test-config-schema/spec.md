## ADDED Requirements

### Requirement: 测试配置文件结构

每个测试必须由一个独立的 JSON 文件定义，文件位于 `web/public/tests/<test-id>.json`。配置文件 SHALL 包含以下顶层字段：

- `id`: 测试唯一标识（kebab-case，与文件名一致）
- `version`: 配置版本号（语义化版本）
- `meta`: 测试元信息（title / subtitle / description / cover / tags / duration）
- `theme`: 可选主题配置（primaryColor / layout / resultLayout / background）
- `questions`: 题目数组
- `scoring`: 评分配置
- `results`: 结果数组
- `ai`: AI 调用配置

#### Scenario: 加载合法配置

- **WHEN** ConfigLoader fetch `/tests/talent.json` 返回包含所有必填字段的 JSON
- **THEN** 配置通过 schema 校验，引擎继续执行

#### Scenario: 加载非法配置

- **WHEN** ConfigLoader fetch 返回的 JSON 缺失必填字段（如 `questions` 为空）
- **THEN** schema 校验失败，引擎向用户展示"配置错误"提示且不进入答题流程

### Requirement: 题目结构（仅单选题）

MVP 阶段每个 `questions[]` 元素 SHALL 包含：

- `id`: 题目唯一标识（如 `q1`）
- `type`: 固定为 `"single"`
- `text`: 题干文本
- `options`: 选项数组，每项含 `id` / `text` / `scores`

`scores` 字段为对象，键为维度或类别 ID，值为该选项对该维度的加分。

#### Scenario: 单选题答题

- **WHEN** 用户在某道 `type: "single"` 题目中选择选项 `a`
- **THEN** 引擎记录答案 `{ [questionId]: "a" }`，并准备将该选项的 `scores` 用于评分

#### Scenario: 不支持的题目类型

- **WHEN** 配置中某题 `type` 字段为 `"multiple"` 或其他非 `"single"` 值
- **THEN** schema 校验失败，引擎拒绝加载该测试

### Requirement: 评分配置结构

`scoring` 字段 SHALL 包含：

- `type`: 评分策略类型，枚举值为 `"simple-sum"` / `"multi-dimension"` / `"weighted-match"`
- 其他字段依 `type` 而定（如 `multi-dimension` 需 `dimensions[]`）

#### Scenario: 声明评分策略

- **WHEN** 配置中 `scoring.type` 为 `"multi-dimension"`
- **THEN** 引擎使用多维度评分策略，并要求 `scoring.dimensions` 字段存在

### Requirement: 结果结构

`results[]` 每项 SHALL 包含：

- `id`: 结果唯一标识
- `match`: 匹配条件（JSON DSL）
- `title`: 结果标题
- `summary`: 模板摘要（AI 失败时兜底）
- `aiPrompt`: AI 提示词模板

#### Scenario: 结果匹配成功

- **WHEN** Scorer 输出分数满足某个 result 的 `match` 条件
- **THEN** ResultMatcher 返回该 result，引擎渲染对应结果页

#### Scenario: 无结果匹配

- **WHEN** Scorer 输出分数不满足任何 result 的 `match` 条件
- **THEN** 引擎展示"未匹配到结果"错误页，不调用 AI

### Requirement: AI 配置结构

`ai` 字段 SHALL 包含可选字段：

- `provider`: 覆盖全局默认 provider
- `model`: 指定模型
- `temperature`: 0-1 之间
- `maxTokens`: 最大输出 token 数
- `fallbackSummary`: 布尔值，默认 `true`，控制 AI 失败时是否兜底

#### Scenario: 测试级 provider 覆盖

- **WHEN** 某测试配置 `ai.provider` 为 `"claude"`
- **THEN** AI 网关对该测试使用 Claude，而非全局默认的 Qwen

#### Scenario: AI 配置缺省

- **WHEN** 测试配置未提供 `ai` 字段
- **THEN** AI 网关使用全局默认 provider 与默认参数

### Requirement: 主题配置结构

`theme` 字段为可选，SHALL 支持以下字段：

- `primaryColor`: 主色（CSS 颜色值）
- `layout`: 答题页布局，枚举 `"card"` / `"swiper"` / `"list"`
- `resultLayout`: 结果页布局，枚举 `"radar"` / `"bar"` / `"card"` / `"text"`
- `background`: 背景色或背景图 URL

#### Scenario: 应用主题

- **WHEN** 测试配置提供 `theme.primaryColor`
- **THEN** 答题页与结果页使用该主色渲染

#### Scenario: 主题缺省

- **WHEN** 测试配置未提供 `theme` 字段
- **THEN** 引擎使用站点默认主题

### Requirement: i18n 字段预留

`meta` 中的文本字段（title / subtitle / description）SHALL 支持两种写法：

- 字符串：`"title": "职场天赋测评"`
- 多语言对象：`"title": { "zh": "职场天赋测评", "en": "Talent Assessment" }`

#### Scenario: 多语言字段

- **WHEN** 配置中 `meta.title` 为对象 `{ "zh": "...", "en": "..." }`
- **THEN** 引擎按浏览器语言选择对应文案，第一版仅实现 zh 选取逻辑
