/**
 * 评分策略分发器
 *
 * 根据 scoring.type 字段分发到对应策略实现：
 * - "simple-sum"      → simpleSum
 * - "multi-dimension" → multiDimension
 * - "weighted-match"  → weightedMatch
 *
 * 未知 type 值抛出明确错误（由 schema 层保证不会到这一层，但这里仍做防御）。
 *
 * 引擎核心为纯 TypeScript，不依赖 Vue 或任何 UI 框架。
 */
import type {
  Question,
  Answers,
  Scoring,
  ScorerOutput,
} from '../types'
import { simpleSum } from './simpleSum'
import { multiDimension } from './multiDimension'
import { weightedMatch } from './weightedMatch'

export { simpleSum } from './simpleSum'
export { multiDimension } from './multiDimension'
export { weightedMatch } from './weightedMatch'

/**
 * 评分错误：scoring.type 未知时抛出。
 * schema 层已保证不会到这一层，此为运行时防御。
 */
export class ScorerError extends Error {
  readonly scoringType: string

  constructor(scoringType: string) {
    super(
      `未知的评分策略类型 "${scoringType}"，合法值：simple-sum / multi-dimension / weighted-match`,
    )
    this.name = 'ScorerError'
    this.scoringType = scoringType
  }
}

/**
 * 评分入口：按 scoring.type 分发到对应策略。
 *
 * @param questions 题目数组
 * @param answers   用户答案（键=questionId，值=optionId）
 * @param scoring   评分配置
 * @returns 与 scoring.type 对应的 ScorerOutput
 * @throws ScorerError 未知 scoring.type
 */
export function score(
  questions: Question[],
  answers: Answers,
  scoring: Scoring,
): ScorerOutput {
  switch (scoring.type) {
    case 'simple-sum':
      return simpleSum(questions, answers)
    case 'multi-dimension':
      return multiDimension(questions, answers, scoring)
    case 'weighted-match':
      return weightedMatch(questions, answers, scoring)
  }
  // TypeScript 穷尽性检查：如果 Scoring 联合类型新增成员，这里会编译错误
  // 运行时防御：未知 type 抛错
  return ((): never => {
    throw new ScorerError((scoring as { type: string }).type)
  })()
}

/**
 * 类型守卫：判断未知错误是否为 ScorerError。
 */
export function isScorerError(e: unknown): e is ScorerError {
  return e instanceof ScorerError
}
