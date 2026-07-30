/**
 * AI 在线测评引擎 - 核心类型定义
 *
 * 本文件定义测试配置（TestConfig）及其所有子结构的 TypeScript 类型。
 * 类型与 specs/test-config-schema/spec.md 中的 schema 一一对应，
 * 与 specs/scoring-strategies/spec.md 中的评分输出结构对齐。
 *
 * 引擎核心为纯 TypeScript，不依赖 Vue 或任何 UI 框架，
 * 可在 Node 环境下独立 import 与测试。
 */

/* ============================================================
 * 通用：多语言字段
 * ============================================================ */

/**
 * 多语言字段。
 * - 简单写法：直接传字符串（默认视为 zh）
 * - 多语言写法：`{ zh: "...", en: "..." }`
 *
 * 第一版引擎仅实现 zh 选取逻辑，但类型层面已预留任意语言键。
 */
export type LocalizedString = string | Partial<Record<string, string>>

/* ============================================================
 * 顶层：测试配置
 * ============================================================ */

/**
 * 一份完整的测试配置。
 * 与文件 `web/public/tests/<id>.json` 一一对应。
 */
export interface TestConfig {
  /** 测试唯一标识，kebab-case，需与文件名一致 */
  id: string
  /** 配置版本号，语义化版本（如 "1.0.0"） */
  version: string
  /** 测试元信息 */
  meta: Meta
  /** 可选主题配置；缺省时使用站点默认主题 */
  theme?: Theme
  /** 题目数组；MVP 阶段至少 1 题 */
  questions: Question[]
  /** 评分配置；按 type 分发到不同策略 */
  scoring: Scoring
  /** 结果数组；按顺序遍历，首个 match 命中的返回 */
  results: Result[]
  /** AI 调用配置；缺省时使用全局默认 provider 与默认参数 */
  ai?: AiConfig
}

/* ============================================================
 * Meta：测试元信息
 * ============================================================ */

export interface Meta {
  title: LocalizedString
  subtitle?: LocalizedString
  description?: LocalizedString
  /** 封面图 URL，相对于站点根路径（如 "/assets/covers/talent.png"） */
  cover?: string
  /** 标签数组，用于首页展示与未来筛选 */
  tags?: string[]
  /** 预计答题时长（分钟） */
  duration?: number
}

/* ============================================================
 * Theme：主题配置
 * ============================================================ */

export interface Theme {
  /** 主色，CSS 颜色值（如 "#1890ff"） */
  primaryColor?: string
  /** 答题页布局 */
  layout?: 'card' | 'swiper' | 'list'
  /** 结果页布局 */
  resultLayout?: 'radar' | 'bar' | 'card' | 'text'
  /** 背景色或背景图 URL */
  background?: string
}

/* ============================================================
 * Question / Option：题目结构（仅单选题）
 * ============================================================ */

export interface Question {
  /** 题目唯一标识（如 "q1"） */
  id: string
  /** 题目类型；MVP 阶段固定为 "single"，预留未来扩展多选/量表 */
  type: 'single'
  /** 题干文本 */
  text: LocalizedString
  /** 选项数组 */
  options: Option[]
}

export interface Option {
  /** 选项唯一标识（如 "a"） */
  id: string
  /** 选项文本 */
  text: LocalizedString
  /**
   * 该选项对各维度/类别的加分。
   * 键名 = 维度 ID（multi-dimension）或类别 ID（weighted-match），
   * 值 = 该维度/类别的加分。
   *
   * simple-sum 策略下，所有数值都会被累加，键名被忽略。
   */
  scores: Record<string, number>
}

/* ============================================================
 * Scoring：评分配置（联合类型，按 type 分发）
 * ============================================================ */

export type Scoring = SimpleSumScoring | MultiDimensionScoring | WeightedMatchScoring

/** 简单累加策略：把所有选项的 scores 数值累加成单分数 */
export interface SimpleSumScoring {
  type: 'simple-sum'
}

/** 多维度策略：按 dimensions[] 累加各维度分数，可选应用权重 */
export interface MultiDimensionScoring {
  type: 'multi-dimension'
  dimensions: Dimension[]
}

export interface Dimension {
  /** 维度 ID（如 "logic"） */
  id: string
  /** 维度展示名 */
  label: LocalizedString
  /** 权重，默认 1.0 */
  weight?: number
}

/** 加权分类匹配策略：按 categories[] 累加各类别加权分数，输出 top 类别 */
export interface WeightedMatchScoring {
  type: 'weighted-match'
  categories: Category[]
}

export interface Category {
  /** 类别 ID（如 "strategist"） */
  id: string
  /** 类别展示名 */
  label: LocalizedString
}

/* ============================================================
 * Result：结果配置
 * ============================================================ */

export interface Result {
  /** 结果唯一标识 */
  id: string
  /** 匹配条件（JSON DSL），Scorer 输出满足此条件则命中此结果 */
  match: MatchCondition
  /** 结果标题 */
  title: LocalizedString
  /** 模板摘要；AI 失败时作为兜底内容 */
  summary: LocalizedString
  /** AI 提示词模板；支持 {test_title} 等变量占位符 */
  aiPrompt: string
}

/* ============================================================
 * MatchCondition：结果匹配 DSL（递归联合类型）
 * ============================================================ */

export type MatchCondition = SingleCondition | AllCondition | AnyCondition

/** 单条件：对某个维度/分数值进行比较 */
export interface SingleCondition {
  /**
   * 比较的维度键：
   * - "score"：simple-sum 的总分
   * - 维度 ID：multi-dimension 的某维度分数
   * - 类别 ID：weighted-match 的某类别分数
   * - "topCategory"：weighted-match 的 top 类别 ID（字符串值比较）
   */
  dim: string
  /** 比较操作符 */
  op: '>=' | '>' | '<=' | '<' | '==' | '!='
  /** 比较值；number 用于分数，string 用于 topCategory */
  val: number | string
}

/** AND 条件：所有子条件都满足 */
export interface AllCondition {
  all: MatchCondition[]
}

/** OR 条件：任一子条件满足 */
export interface AnyCondition {
  any: MatchCondition[]
}

/* ============================================================
 * AiConfig：AI 调用配置
 * ============================================================ */

export interface AiConfig {
  /** 覆盖全局默认 provider */
  provider?: AiProviderName
  /** 指定模型；覆盖 provider 默认模型 */
  model?: string
  /** 采样温度，0-1 之间 */
  temperature?: number
  /**
   * 最大输出 token 数。
   * 网关侧强制上限 2000，超过会被截断为 2000。
   */
  maxTokens?: number
  /** AI 失败时是否兜底为 summary；默认 true */
  fallbackSummary?: boolean
}

/** 支持的 AI Provider 名枚举 */
export type AiProviderName = 'qwen' | 'deepseek' | 'openai' | 'claude'

/* ============================================================
 * 引擎输出：Scorer 评分结果（联合类型）
 * ============================================================ */

export type ScorerOutput =
  | SimpleSumOutput
  | MultiDimensionOutput
  | WeightedMatchOutput

export interface SimpleSumOutput {
  type: 'simple-sum'
  /** 累加后的总分 */
  score: number
}

export interface MultiDimensionOutput {
  type: 'multi-dimension'
  /** 各维度加权后的分数 */
  scores: Record<string, number>
}

export interface WeightedMatchOutput {
  type: 'weighted-match'
  /** 各类别加权累加分数 */
  scores: Record<string, number>
  /** 得分最高的类别 ID；平局取 categories[] 中靠前的 */
  topCategory: string
}

/* ============================================================
 * 测试清单：index.json
 * ============================================================ */

/**
 * 测试清单文件 `web/public/tests/index.json` 的结构。
 * 由开发者手动维护，首页据此渲染测试卡片列表。
 */
export interface TestIndex {
  tests: TestIndexEntry[]
}

/**
 * 清单中的单条测试摘要。
 * 字段与 Meta 部分重叠，但单独声明以便未来加入首页专用字段
 * （如卡片排序权重、是否上线等）。
 */
export interface TestIndexEntry {
  id: string
  title: LocalizedString
  subtitle?: LocalizedString
  description?: LocalizedString
  cover?: string
  tags?: string[]
  duration?: number
}

/* ============================================================
 * 用户答题状态
 * ============================================================ */

/**
 * 用户答题记录。
 * 键 = questionId，值 = 选项 id。
 * 跳过的题目不会出现在此对象中。
 */
export type Answers = Record<string, string>
