/**
 * 评分策略 - MultiDimensionStrategy 多维度策略
 *
 * 按 scoring.dimensions[] 声明的维度，累加各维度分数，输出维度分数字典：
 *   { type: 'multi-dimension', scores: { <dim>: <number>, ... } }
 *
 * 规则：
 * - 仅累加 dimensions 中声明的维度，未声明维度的分数被忽略
 * - 累加完成后应用 weight（默认 1.0）
 * - 用户跳过的题记为 0
 */
import type {
  Question,
  Answers,
  MultiDimensionScoring,
  MultiDimensionOutput,
} from '../types'

export function multiDimension(
  questions: Question[],
  answers: Answers,
  scoring: MultiDimensionScoring,
): MultiDimensionOutput {
  // 初始化各维度分数为 0
  const scores: Record<string, number> = {}
  const dimIds = new Set<string>()
  for (const dim of scoring.dimensions) {
    scores[dim.id] = 0
    dimIds.add(dim.id)
  }

  // 累加各题选项对该维度的加分
  for (const q of questions) {
    const answer = answers[q.id]
    if (!answer) continue
    const opt = q.options.find((o) => o.id === answer)
    if (!opt) continue
    for (const [key, val] of Object.entries(opt.scores)) {
      if (dimIds.has(key)) {
        scores[key] += val
      }
      // 未声明维度的分数被忽略
    }
  }

  // 应用权重
  for (const dim of scoring.dimensions) {
    const weight = dim.weight ?? 1.0
    scores[dim.id] = scores[dim.id] * weight
  }

  return { type: 'multi-dimension', scores }
}
