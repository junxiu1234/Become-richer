/**
 * AI 在线测评引擎 - Serverless 网关端类型定义
 *
 * 本文件定义 api 端需要的最小类型集，用于：
 * - 校验从 /tests/<id>.json fetch 回来的 TestConfig
 * - 类型化 GenerateRequest / GenerateResponse
 *
 * 与 web/src/engine/types.ts 保持结构一致，但删除了 api 端不需要的字段
 * （如 Scorer 输出类型，因为客户端已经计算好 scores 传过来）。
 */

/** 多语言字段（与 web 端定义一致） */
export type LocalizedString = string | Partial<Record<string, string>>

/** 一份完整的测试配置 */
export interface TestConfig {
  id: string
  version: string
  meta: Meta
  theme?: Theme
  questions: Question[]
  scoring: Scoring
  results: Result[]
  ai?: AiConfig
}

export interface Meta {
  title: LocalizedString
  subtitle?: LocalizedString
  description?: LocalizedString
  cover?: string
  tags?: string[]
  duration?: number
}

export interface Theme {
  primaryColor?: string
  layout?: 'card' | 'swiper' | 'list'
  resultLayout?: 'radar' | 'bar' | 'card' | 'text'
  background?: string
}

export interface Question {
  id: string
  type: 'single'
  text: LocalizedString
  options: Option[]
}

export interface Option {
  id: string
  text: LocalizedString
  scores: Record<string, number>
}

export type Scoring =
  | SimpleSumScoring
  | MultiDimensionScoring
  | WeightedMatchScoring

export interface SimpleSumScoring {
  type: 'simple-sum'
}

export interface MultiDimensionScoring {
  type: 'multi-dimension'
  dimensions: Dimension[]
}

export interface Dimension {
  id: string
  label: LocalizedString
  weight?: number
}

export interface WeightedMatchScoring {
  type: 'weighted-match'
  categories: Category[]
}

export interface Category {
  id: string
  label: LocalizedString
}

export interface Result {
  id: string
  match: MatchCondition
  title: LocalizedString
  summary: LocalizedString
  aiPrompt: string
}

export type MatchCondition = SingleCondition | AllCondition | AnyCondition

export interface SingleCondition {
  dim: string
  op: '>=' | '>' | '<=' | '<' | '==' | '!='
  val: number | string
}

export interface AllCondition {
  all: MatchCondition[]
}

export interface AnyCondition {
  any: MatchCondition[]
}

export interface AiConfig {
  provider?: AiProviderName
  model?: string
  temperature?: number
  maxTokens?: number
  fallbackSummary?: boolean
}

export type AiProviderName = 'qwen' | 'deepseek' | 'openai' | 'claude'

/** 用户答案（键=questionId，值=optionId） */
export type Answers = Record<string, string>

/* ============================================================
 * API 接口契约类型
 * ============================================================ */

/** POST /api/generate 请求体 */
export interface GenerateRequest {
  testId: string
  resultId: string
  scores: Record<string, number>
  answers?: Answers
}

/** POST /api/generate 响应体 */
export interface GenerateResponse {
  resultId: string
  title: string
  summary: string
  aiContent: string
  provider: string
  model: string
  durationMs: number
  fallback: boolean
}
