/**
 * 结果匹配器 ResultMatcher
 *
 * 按 results[] 顺序遍历，对每个 result 的 match 条件求值，返回首个匹配的 result。
 * 无匹配返回 null。
 *
 * 支持的 match DSL（递归联合类型）：
 * - 单条件：{ dim, op, val }
 * - AND：    { all: [<condition>, ...] }
 * - OR：     { any: [<condition>, ...] }
 *
 * 操作符：>= / > / <= / < / == / !=
 *
 * dim 字段含义：
 * - "score"：simple-sum 的总分
 * - 维度 ID：multi-dimension 的某维度分数
 * - 类别 ID：weighted-match 的某类别分数
 * - "topCategory"：weighted-match 的 top 类别 ID（字符串值比较）
 */
import type {
  MatchCondition,
  Result,
  ScorerOutput,
  SingleCondition,
} from '../types'

/**
 * 匹配上下文：把 ScorerOutput 转换为 ResultMatcher 可用的扁平结构。
 * - scores：含 'score' / 维度 ID / 类别 ID → 数值
 * - topCategory：weighted-match 时存在，其他策略为 undefined
 */
export interface MatchContext {
  scores: Record<string, number>
  topCategory?: string
}

/**
 * 把 ScorerOutput 转换为 MatchContext。
 * - simple-sum：scores = { score: <total> }
 * - multi-dimension：scores = { <dim>: <score>, ... }
 * - weighted-match：scores = { <cat>: <score>, ... } + topCategory
 */
export function buildMatchContext(output: ScorerOutput): MatchContext {
  switch (output.type) {
    case 'simple-sum':
      return { scores: { score: output.score } }
    case 'multi-dimension':
      return { scores: { ...output.scores } }
    case 'weighted-match':
      return {
        scores: { ...output.scores },
        topCategory: output.topCategory,
      }
  }
}

/**
 * 从上下文中查找 dim 对应的值。
 * - "topCategory" → ctx.topCategory（字符串）
 * - 其他 → ctx.scores[dim]（数值，未定义时返回 undefined）
 */
function lookupValue(
  dim: string,
  ctx: MatchContext,
): number | string | undefined {
  if (dim === 'topCategory') {
    return ctx.topCategory
  }
  return ctx.scores[dim]
}

/**
 * 对单条件求值。
 * 类型规则：
 * - 比较运算符（>= > <= <）要求左右均为 number，否则返回 false
 * - 等值运算符（== !=）支持 number 与 string
 *
 * 这样可避免 JS 隐式类型转换的坑（如 "5" >= 5 为 true）。
 */
function evaluateSingle(cond: SingleCondition, ctx: MatchContext): boolean {
  const left = lookupValue(cond.dim, ctx)
  if (left === undefined) return false // dim 在上下文中不存在
  const right = cond.val

  switch (cond.op) {
    case '>=':
      return typeof left === 'number' && typeof right === 'number' && left >= right
    case '>':
      return typeof left === 'number' && typeof right === 'number' && left > right
    case '<=':
      return typeof left === 'number' && typeof right === 'number' && left <= right
    case '<':
      return typeof left === 'number' && typeof right === 'number' && left < right
    case '==':
      return left === right
    case '!=':
      return left !== right
  }
}

/**
 * 递归求值 match DSL。
 * - 单条件 → evaluateSingle
 * - { all: [...] } → 所有子条件都满足
 * - { any: [...] } → 任一子条件满足
 */
export function evaluateCondition(cond: MatchCondition, ctx: MatchContext): boolean {
  if ('all' in cond) {
    return cond.all.every((c) => evaluateCondition(c, ctx))
  }
  if ('any' in cond) {
    return cond.any.some((c) => evaluateCondition(c, ctx))
  }
  return evaluateSingle(cond, ctx)
}

/**
 * 在 results[] 中查找首个匹配的 result。
 * 无匹配返回 null。
 */
export function matchResult(results: Result[], output: ScorerOutput): Result | null {
  const ctx = buildMatchContext(output)
  for (const r of results) {
    if (evaluateCondition(r.match, ctx)) {
      return r
    }
  }
  return null
}
