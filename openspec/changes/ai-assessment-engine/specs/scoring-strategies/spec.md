## ADDED Requirements

### Requirement: 评分策略分发

Scorer SHALL 根据 `scoring.type` 字段分发到对应策略实现：

- `"simple-sum"` → SimpleSumStrategy
- `"multi-dimension"` → MultiDimensionStrategy
- `"weighted-match"` → WeightedMatchStrategy

未知 `type` 值 SHALL 导致评分失败并抛出错误。

#### Scenario: 分发到正确策略

- **WHEN** 配置 `scoring.type` 为 `"multi-dimension"`
- **THEN** Scorer 调用 MultiDimensionStrategy 处理答案

#### Scenario: 未知策略类型

- **WHEN** 配置 `scoring.type` 为 `"unknown-type"`
- **THEN** Scorer 抛出错误，UI 展示"评分配置错误"

### Requirement: SimpleSumStrategy 简单累加策略

SimpleSumStrategy SHALL 遍历所有题目，累加用户所选选项的 `scores` 字段中所有数值，输出单分数：

```
输出: { "type": "simple-sum", "score": <number> }
```

该策略 SHALL 忽略 `scores` 对象中的键名，仅累加数值。

#### Scenario: 累加所有选项分数

- **WHEN** 用户三道题分别选了 scores 为 `{ "a": 2 }` / `{ "b": 3 }` / `{ "a": 1, "b": 2 }` 的选项
- **THEN** 输出 score = 2 + 3 + 1 + 2 = 8

#### Scenario: 用户未答某题

- **WHEN** 用户跳过某题（答案未记录）
- **THEN** 该题分数记为 0，不影响其他题累加

### Requirement: MultiDimensionStrategy 多维度策略

MultiDimensionStrategy SHALL 按 `scoring.dimensions[]` 声明的维度，累加各维度分数，输出维度分数字典：

```
输出: { "type": "multi-dimension", "scores": { "<dim>": <number>, ... } }
```

`scoring.dimensions[]` 每项 SHALL 包含 `id` / `label`，可选 `weight`（默认 1.0）。

#### Scenario: 多维度累加

- **WHEN** 配置 dimensions 为 `[logic, creative]`，用户答题累加后 logic 共得 8 分、creative 共得 5 分
- **THEN** 输出 scores = `{ "logic": 8, "creative": 5 }`

#### Scenario: 选项含未声明维度

- **WHEN** 某选项 scores 含 `leadership: 2`，但 `scoring.dimensions` 未声明 `leadership`
- **THEN** 该分数被忽略，不进入输出

#### Scenario: 维度权重

- **WHEN** 配置 `dimensions` 中 `logic` 的 `weight` 为 1.5，原始累加 logic=8
- **THEN** 输出 scores.logic = 12（8 × 1.5）

### Requirement: WeightedMatchStrategy 加权分类匹配策略

WeightedMatchStrategy SHALL 按 `scoring.categories[]` 声明的类别，累加各选项对该类别的加权分数，输出 top 类别：

```
输出: { "type": "weighted-match", "scores": { "<cat>": <number>, ... }, "topCategory": "<cat-id>" }
```

`scoring.categories[]` 每项 SHALL 包含 `id` / `label`。选项 `scores` 字段为 `{ "<cat>": <weight>, ... }`。

#### Scenario: 选出 top 类别

- **WHEN** 累加后类别分数为 `{ "strategist": 10, "executor": 7, "creative": 5 }`
- **THEN** 输出 topCategory = `"strategist"`

#### Scenario: 平局处理

- **WHEN** 两个类别分数相同且为最高
- **THEN** 输出 `scoring.categories[]` 中靠前的类别作为 topCategory

### Requirement: 策略与结果匹配的协作

各策略输出的分数结构 SHALL 能被 ResultMatcher 的 DSL 正确求值：

- SimpleSumStrategy 输出 → DSL 中 `dim` 用 `"score"`
- MultiDimensionStrategy 输出 → DSL 中 `dim` 用维度 ID
- WeightedMatchStrategy 输出 → DSL 中 `dim` 用类别 ID 或 `"topCategory"`（特殊键，匹配 topCategory 字符串值）

#### Scenario: weighted-match 匹配 topCategory

- **WHEN** WeightedMatchStrategy 输出 `topCategory: "strategist"` 且 result.match 为 `{ "dim": "topCategory", "op": "==", "val": "strategist" }`
- **THEN** 条件求值为 true

#### Scenario: multi-dimension 匹配维度

- **WHEN** MultiDimensionStrategy 输出 `scores.logic: 8` 且 result.match 为 `{ "dim": "logic", "op": ">=", "val": 7 }`
- **THEN** 条件求值为 true
