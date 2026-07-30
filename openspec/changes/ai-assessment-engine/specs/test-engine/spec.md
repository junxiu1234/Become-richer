## ADDED Requirements

### Requirement: 配置加载器 ConfigLoader

系统 SHALL 提供 ConfigLoader 模块，负责从静态资源 URL 加载测试配置。ConfigLoader SHALL：

- 通过 `fetch('/tests/index.json')` 获取测试清单
- 通过 `fetch('/tests/<id>.json')` 获取单个测试配置
- 使用 schema 校验配置合法性
- 校验失败时抛出明确错误

#### Scenario: 加载测试清单

- **WHEN** 用户访问首页
- **THEN** ConfigLoader fetch `/tests/index.json`，返回测试卡片列表供渲染

#### Scenario: 加载单个测试

- **WHEN** 用户访问 `/test/talent`
- **THEN** ConfigLoader fetch `/tests/talent.json`，返回完整测试配置

#### Scenario: 配置 fetch 失败

- **WHEN** fetch 请求返回 404 或网络错误
- **THEN** ConfigLoader 抛出错误，UI 展示"测试不存在"提示

### Requirement: 答题流程

引擎 SHALL 提供答题流程，按 `questions[]` 顺序渲染题目并收集用户答案。引擎 SHALL：

- 按 `theme.layout` 选择布局组件
- 记录每题用户选择到 `answers` 对象
- 允许用户回退修改答案
- 全部答完后触发评分流程

#### Scenario: 完成答题

- **WHEN** 用户回答所有题目并点击"查看结果"
- **THEN** 引擎收集到完整 `answers` 对象，进入评分阶段

#### Scenario: 中途修改答案

- **WHEN** 用户回退到第 3 题并修改选择
- **THEN** 引擎更新 `answers[q3]`，后续题目答案保留

### Requirement: 评分流程

引擎 SHALL 在答题完成后调用 Scorer 模块计算分数。Scorer 接收 `questions` / `answers` / `scoring` 配置，输出与 `scoring.type` 对应的分数结构。

#### Scenario: 触发评分

- **WHEN** 答题完成
- **THEN** 引擎调用 Scorer，传入配置与答案，等待分数输出

### Requirement: 结果匹配 ResultMatcher

引擎 SHALL 提供 ResultMatcher 模块，按 `results[]` 顺序遍历，对每个 result 的 `match` 条件求值，返回首个匹配的 result。

#### Scenario: 首个匹配优先

- **WHEN** 两个 result 的 match 条件都满足
- **THEN** ResultMatcher 返回 `results` 数组中靠前的那个

#### Scenario: 无匹配兜底

- **WHEN** 所有 result 的 match 条件都不满足
- **THEN** ResultMatcher 返回 null，UI 展示"未匹配到结果"

### Requirement: 匹配条件 DSL 求值

ResultMatcher SHALL 支持以下匹配条件结构：

- 单条件：`{ "dim": "<dimension>", "op": "<operator>", "val": <number> }`
- AND：`{ "all": [<condition>, ...] }`
- OR：`{ "any": [<condition>, ...] }`

操作符枚举：`>=` / `>` / `<=` / `<` / `==` / `!=`

#### Scenario: 单条件匹配

- **WHEN** match 为 `{ "dim": "score", "op": ">=", "val": 15 }` 且 score=18
- **THEN** 条件求值为 true

#### Scenario: AND 条件匹配

- **WHEN** match 为 `{ "all": [{ "dim": "logic", "op": ">=", "val": 7 }, { "dim": "creative", "op": ">=", "val": 5 }] }` 且 logic=8 / creative=6
- **THEN** 条件求值为 true

#### Scenario: AND 条件不匹配

- **WHEN** 同上条件但 creative=4
- **THEN** 条件求值为 false

### Requirement: 渲染器 Renderer

引擎 SHALL 根据 `theme.resultLayout` 选择结果渲染组件：

- `radar`: 多维度雷达图 + 标题 + 摘要 + AI 内容
- `bar`: 分数条形图 + 标题 + 摘要 + AI 内容
- `card`: 纯卡片展示标题 + 摘要 + AI 内容
- `text`: 纯文本展示

#### Scenario: 渲染雷达图结果

- **WHEN** 测试 `theme.resultLayout` 为 `"radar"` 且评分为多维度
- **THEN** 结果页渲染雷达图组件，展示各维度分数

#### Scenario: 渲染兜底结果

- **WHEN** `theme.resultLayout` 为 `"radar"` 但评分为 simple-sum（单分数）
- **THEN** 引擎降级为 `bar` 布局，展示分数条

### Requirement: 引擎与 UI 解耦

引擎核心 SHALL 为纯 TypeScript 模块，不依赖 Vue 或任何 UI 框架。引擎通过事件或回调与 UI 层通信。

#### Scenario: 独立测试引擎

- **WHEN** 开发者在 Node 环境下 import 引擎模块
- **THEN** 引擎可被独立调用（加载配置、评分、匹配），不报 Vue 相关错误
