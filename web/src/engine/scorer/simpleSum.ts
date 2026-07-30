/**
 * 评分策略 - SimpleSumStrategy 简单累加策略
 *
 * 遍历所有题目，累加用户所选选项的 scores 字段中所有数值，输出单分数：
 *   { type: 'simple-sum', score: <number> }
 *
 * 该策略忽略 scores 对象中的键名，仅累加数值。
 * 跳过的题目（answers 中无记录）记为 0，不影响其他题累加。
 */
import type { Question, Answers, SimpleSumOutput } from '../types'

export function simpleSum(questions: Question[], answers: Answers): SimpleSumOutput {
  let total = 0
  for (const q of questions) {
    const answer = answers[q.id]
    if (!answer) continue // 用户跳过该题
    const opt = q.options.find((o) => o.id === answer)
    if (!opt) continue // 配置异常：答案不在选项中，忽略
    for (const val of Object.values(opt.scores)) {
      total += val
    }
  }
  return { type: 'simple-sum', score: total }
}
