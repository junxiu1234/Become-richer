/**
 * 评分策略 - WeightedMatchStrategy 加权分类匹配策略
 *
 * 按 scoring.categories[] 声明的类别，累加各选项对该类别的加权分数，
 * 输出 top 类别：
 *   { type: 'weighted-match', scores: { <cat>: <number>, ... }, topCategory: <cat-id> }
 *
 * 规则：
 * - 仅累加 categories 中声明的类别，未声明类别的分数被忽略
 * - 平局处理：取 categories[] 中靠前的类别作为 topCategory
 * - 用户跳过的题记为 0
 */
import type {
  Question,
  Answers,
  WeightedMatchScoring,
  WeightedMatchOutput,
} from '../types'

export function weightedMatch(
  questions: Question[],
  answers: Answers,
  scoring: WeightedMatchScoring,
): WeightedMatchOutput {
  // 初始化各类别分数为 0
  const scores: Record<string, number> = {}
  const catIds = new Set<string>()
  for (const cat of scoring.categories) {
    scores[cat.id] = 0
    catIds.add(cat.id)
  }

  // 累加各题选项对该类别的加权分数
  for (const q of questions) {
    const answer = answers[q.id]
    if (!answer) continue
    const opt = q.options.find((o) => o.id === answer)
    if (!opt) continue
    for (const [key, val] of Object.entries(opt.scores)) {
      if (catIds.has(key)) {
        scores[key] += val
      }
    }
  }

  // 选出 topCategory：平局取 categories[] 中靠前的
  // 用严格 > 比较，相等不替换 → 自然保留靠前的
  let topCategory = scoring.categories[0]?.id
  let topScore = topCategory !== undefined ? scores[topCategory] : Number.NEGATIVE_INFINITY
  for (const cat of scoring.categories) {
    if (scores[cat.id] > topScore) {
      topScore = scores[cat.id]
      topCategory = cat.id
    }
  }

  // topCategory 此时一定有值（categories 至少 1 个，由 schema 保证）
  return {
    type: 'weighted-match',
    scores,
    topCategory: topCategory as string,
  }
}
