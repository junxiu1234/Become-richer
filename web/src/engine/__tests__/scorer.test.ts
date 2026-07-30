/**
 * Scorer 评分策略单元测试
 *
 * 覆盖：
 * - SimpleSumStrategy：累加 / 跳过题 / 未答某题 / 多维度 scores 键名忽略
 * - MultiDimensionStrategy：累加 / 应用 weight / 忽略未声明维度 / 跳过题
 * - WeightedMatchStrategy：选出 top / 平局取靠前 / 空答案
 * - 策略分发器：三种 type 路由正确
 */
import { describe, it, expect } from 'vitest'
import { score, ScorerError, isScorerError } from '../scorer'
import { simpleSum } from '../scorer/simpleSum'
import { multiDimension } from '../scorer/multiDimension'
import { weightedMatch } from '../scorer/weightedMatch'
import type {
  Question,
  Answers,
  SimpleSumScoring,
  MultiDimensionScoring,
  WeightedMatchScoring,
} from '../types'

/* ============================================================
 * 测试夹具
 * ============================================================ */

function makeQuestion(
  id: string,
  options: Array<{ id: string; scores: Record<string, number> }>,
): Question {
  return {
    id,
    type: 'single',
    text: `题干 ${id}`,
    options: options.map((o) => ({ id: o.id, text: `选项 ${o.id}`, scores: o.scores })),
  }
}

/* ============================================================
 * SimpleSumStrategy
 * ============================================================ */

describe('SimpleSumStrategy', () => {
  it('spec 示例：{a:2} + {b:3} + {a:1,b:2} = 8', () => {
    const questions: Question[] = [
      makeQuestion('q1', [{ id: 'a', scores: { a: 2 } }]),
      makeQuestion('q2', [{ id: 'b', scores: { b: 3 } }]),
      makeQuestion('q3', [{ id: 'c', scores: { a: 1, b: 2 } }]),
    ]
    const answers: Answers = { q1: 'a', q2: 'b', q3: 'c' }
    expect(simpleSum(questions, answers)).toEqual({ type: 'simple-sum', score: 8 })
  })

  it('用户未答某题，该题记为 0', () => {
    const questions: Question[] = [
      makeQuestion('q1', [{ id: 'a', scores: { x: 5 } }]),
      makeQuestion('q2', [{ id: 'b', scores: { x: 3 } }]),
    ]
    const answers: Answers = { q1: 'a' } // q2 未答
    expect(simpleSum(questions, answers)).toEqual({ type: 'simple-sum', score: 5 })
  })

  it('答案 optionId 在选项中不存在时忽略', () => {
    const questions: Question[] = [
      makeQuestion('q1', [{ id: 'a', scores: { x: 5 } }]),
      makeQuestion('q2', [{ id: 'b', scores: { x: 3 } }]),
    ]
    const answers: Answers = { q1: 'a', q2: 'not-exist' }
    expect(simpleSum(questions, answers)).toEqual({ type: 'simple-sum', score: 5 })
  })

  it('空 answers 得 0 分', () => {
    const questions: Question[] = [makeQuestion('q1', [{ id: 'a', scores: { x: 5 } }])]
    expect(simpleSum(questions, {})).toEqual({ type: 'simple-sum', score: 0 })
  })

  it('scores 为空对象时得 0 分', () => {
    const questions: Question[] = [makeQuestion('q1', [{ id: 'a', scores: {} }])]
    expect(simpleSum(questions, { q1: 'a' })).toEqual({ type: 'simple-sum', score: 0 })
  })

  it('负数 scores 正确累加', () => {
    const questions: Question[] = [
      makeQuestion('q1', [{ id: 'a', scores: { x: -3 } }]),
      makeQuestion('q2', [{ id: 'b', scores: { y: 5 } }]),
    ]
    expect(simpleSum(questions, { q1: 'a', q2: 'b' })).toEqual({
      type: 'simple-sum',
      score: 2,
    })
  })
})

/* ============================================================
 * MultiDimensionStrategy
 * ============================================================ */

describe('MultiDimensionStrategy', () => {
  const scoring: MultiDimensionScoring = {
    type: 'multi-dimension',
    dimensions: [
      { id: 'logic', label: '逻辑' },
      { id: 'creative', label: '创意' },
    ],
  }

  it('spec 示例：累加 logic=8 / creative=5', () => {
    const questions: Question[] = [
      makeQuestion('q1', [{ id: 'a', scores: { logic: 3, creative: 1 } }]),
      makeQuestion('q2', [{ id: 'b', scores: { logic: 5, creative: 4 } }]),
    ]
    const answers: Answers = { q1: 'a', q2: 'b' }
    expect(multiDimension(questions, answers, scoring)).toEqual({
      type: 'multi-dimension',
      scores: { logic: 8, creative: 5 },
    })
  })

  it('未声明维度被忽略', () => {
    const questions: Question[] = [
      makeQuestion('q1', [
        { id: 'a', scores: { logic: 2, leadership: 10 } },
      ]),
    ]
    const answers: Answers = { q1: 'a' }
    const out = multiDimension(questions, answers, scoring)
    expect(out.scores).toEqual({ logic: 2, creative: 0 })
    expect(out.scores).not.toHaveProperty('leadership')
  })

  it('应用 weight：logic 原始 8，weight 1.5 → 12', () => {
    const scoringWithWeight: MultiDimensionScoring = {
      type: 'multi-dimension',
      dimensions: [
        { id: 'logic', label: '逻辑', weight: 1.5 },
        { id: 'creative', label: '创意' }, // weight 默认 1.0
      ],
    }
    const questions: Question[] = [
      makeQuestion('q1', [{ id: 'a', scores: { logic: 8, creative: 5 } }]),
    ]
    const out = multiDimension(questions, { q1: 'a' }, scoringWithWeight)
    expect(out.scores.logic).toBe(12)
    expect(out.scores.creative).toBe(5)
  })

  it('用户未答某题不影响其他维度', () => {
    const questions: Question[] = [
      makeQuestion('q1', [{ id: 'a', scores: { logic: 3 } }]),
      makeQuestion('q2', [{ id: 'b', scores: { logic: 5, creative: 4 } }]),
    ]
    const answers: Answers = { q1: 'a' } // q2 未答
    expect(multiDimension(questions, answers, scoring)).toEqual({
      type: 'multi-dimension',
      scores: { logic: 3, creative: 0 },
    })
  })

  it('空 answers 所有维度为 0', () => {
    const questions: Question[] = [makeQuestion('q1', [{ id: 'a', scores: { logic: 5 } }])]
    expect(multiDimension(questions, {}, scoring)).toEqual({
      type: 'multi-dimension',
      scores: { logic: 0, creative: 0 },
    })
  })

  it('weight 为 0 时该维度归零', () => {
    const scoring0: MultiDimensionScoring = {
      type: 'multi-dimension',
      dimensions: [{ id: 'logic', label: '逻辑', weight: 0 }],
    }
    const questions: Question[] = [makeQuestion('q1', [{ id: 'a', scores: { logic: 10 } }])]
    expect(multiDimension(questions, { q1: 'a' }, scoring0).scores.logic).toBe(0)
  })
})

/* ============================================================
 * WeightedMatchStrategy
 * ============================================================ */

describe('WeightedMatchStrategy', () => {
  const scoring: WeightedMatchScoring = {
    type: 'weighted-match',
    categories: [
      { id: 'strategist', label: '策略家' },
      { id: 'executor', label: '执行者' },
      { id: 'creative', label: '创意者' },
    ],
  }

  it('spec 示例：选出 strategist（10 > 7 > 5）', () => {
    const questions: Question[] = [
      makeQuestion('q1', [
        { id: 'a', scores: { strategist: 10, executor: 0, creative: 0 } },
      ]),
      makeQuestion('q2', [
        { id: 'b', scores: { strategist: 0, executor: 7, creative: 5 } },
      ]),
    ]
    const answers: Answers = { q1: 'a', q2: 'b' }
    expect(weightedMatch(questions, answers, scoring)).toEqual({
      type: 'weighted-match',
      scores: { strategist: 10, executor: 7, creative: 5 },
      topCategory: 'strategist',
    })
  })

  it('平局取 categories[] 中靠前的', () => {
    const questions: Question[] = [
      makeQuestion('q1', [
        { id: 'a', scores: { strategist: 5, executor: 5 } },
      ]),
    ]
    const out = weightedMatch(questions, { q1: 'a' }, scoring)
    expect(out.topCategory).toBe('strategist') // strategist 在 executor 之前
  })

  it('第二个类别胜出', () => {
    const questions: Question[] = [
      makeQuestion('q1', [
        { id: 'a', scores: { strategist: 1, executor: 10 } },
      ]),
    ]
    expect(weightedMatch(questions, { q1: 'a' }, scoring).topCategory).toBe('executor')
  })

  it('第三个类别胜出', () => {
    const questions: Question[] = [
      makeQuestion('q1', [
        { id: 'a', scores: { strategist: 1, executor: 2, creative: 10 } },
      ]),
    ]
    expect(weightedMatch(questions, { q1: 'a' }, scoring).topCategory).toBe('creative')
  })

  it('空 answers 所有类别为 0，topCategory 为第一个', () => {
    const questions: Question[] = [makeQuestion('q1', [{ id: 'a', scores: { strategist: 5 } }])]
    expect(weightedMatch(questions, {}, scoring)).toEqual({
      type: 'weighted-match',
      scores: { strategist: 0, executor: 0, creative: 0 },
      topCategory: 'strategist',
    })
  })

  it('未声明类别的分数被忽略', () => {
    const questions: Question[] = [
      makeQuestion('q1', [
        { id: 'a', scores: { strategist: 5, unknown: 100 } },
      ]),
    ]
    const out = weightedMatch(questions, { q1: 'a' }, scoring)
    expect(out.scores).toEqual({ strategist: 5, executor: 0, creative: 0 })
    expect(out.scores).not.toHaveProperty('unknown')
  })
})

/* ============================================================
 * 策略分发器
 * ============================================================ */

describe('score 分发器', () => {
  it('simple-sum 路由正确', () => {
    const questions: Question[] = [makeQuestion('q1', [{ id: 'a', scores: { x: 3 } }])]
    const scoring: SimpleSumScoring = { type: 'simple-sum' }
    expect(score(questions, { q1: 'a' }, scoring)).toEqual({
      type: 'simple-sum',
      score: 3,
    })
  })

  it('multi-dimension 路由正确', () => {
    const questions: Question[] = [makeQuestion('q1', [{ id: 'a', scores: { logic: 3 } }])]
    const scoring: MultiDimensionScoring = {
      type: 'multi-dimension',
      dimensions: [{ id: 'logic', label: '逻辑' }],
    }
    expect(score(questions, { q1: 'a' }, scoring)).toEqual({
      type: 'multi-dimension',
      scores: { logic: 3 },
    })
  })

  it('weighted-match 路由正确', () => {
    const questions: Question[] = [
      makeQuestion('q1', [{ id: 'a', scores: { strategist: 5 } }]),
    ]
    const scoring: WeightedMatchScoring = {
      type: 'weighted-match',
      categories: [{ id: 'strategist', label: '策略家' }],
    }
    expect(score(questions, { q1: 'a' }, scoring)).toEqual({
      type: 'weighted-match',
      scores: { strategist: 5 },
      topCategory: 'strategist',
    })
  })
})

describe('ScorerError - 类型守卫', () => {
  it('isScorerError 识别自身实例', () => {
    const e = new ScorerError('unknown')
    expect(isScorerError(e)).toBe(true)
    expect(e.scoringType).toBe('unknown')
    expect(e.message).toContain('unknown')
    expect(e.message).toContain('simple-sum')
  })

  it('isScorerError 拒绝普通 Error', () => {
    expect(isScorerError(new Error('xx'))).toBe(false)
  })
})
