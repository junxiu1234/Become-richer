/**
 * ResultMatcher 单元测试
 *
 * 覆盖：
 * - 单条件 6 个操作符（>= > <= < == !=）
 * - all / any 嵌套
 * - topCategory 特殊键
 * - 首个匹配优先
 * - 无匹配返回 null
 * - 类型不匹配时返回 false（避免 JS 隐式转换）
 */
import { describe, it, expect } from 'vitest'
import {
  buildMatchContext,
  evaluateCondition,
  matchResult,
} from '../resultMatcher'
import type { Result, ScorerOutput, MatchCondition } from '../types'

/* ============================================================
 * 辅助
 * ============================================================ */

function makeResult(id: string, match: MatchCondition): Result {
  return {
    id,
    match,
    title: `title-${id}`,
    summary: `summary-${id}`,
    aiPrompt: `prompt-${id}`,
  }
}

/* ============================================================
 * buildMatchContext
 * ============================================================ */

describe('buildMatchContext', () => {
  it('simple-sum 输出转为 { score }', () => {
    const out: ScorerOutput = { type: 'simple-sum', score: 18 }
    expect(buildMatchContext(out)).toEqual({ scores: { score: 18 } })
  })

  it('multi-dimension 输出转为维度字典', () => {
    const out: ScorerOutput = {
      type: 'multi-dimension',
      scores: { logic: 8, creative: 5 },
    }
    expect(buildMatchContext(out)).toEqual({
      scores: { logic: 8, creative: 5 },
    })
  })

  it('weighted-match 输出含 topCategory', () => {
    const out: ScorerOutput = {
      type: 'weighted-match',
      scores: { strategist: 10 },
      topCategory: 'strategist',
    }
    expect(buildMatchContext(out)).toEqual({
      scores: { strategist: 10 },
      topCategory: 'strategist',
    })
  })
})

/* ============================================================
 * 单条件操作符
 * ============================================================ */

describe('单条件操作符', () => {
  const ctx = { scores: { score: 18, logic: 8 } }

  it('>= 匹配', () => {
    expect(evaluateCondition({ dim: 'score', op: '>=', val: 15 }, ctx)).toBe(true)
    expect(evaluateCondition({ dim: 'score', op: '>=', val: 18 }, ctx)).toBe(true)
    expect(evaluateCondition({ dim: 'score', op: '>=', val: 19 }, ctx)).toBe(false)
  })

  it('> 匹配', () => {
    expect(evaluateCondition({ dim: 'score', op: '>', val: 17 }, ctx)).toBe(true)
    expect(evaluateCondition({ dim: 'score', op: '>', val: 18 }, ctx)).toBe(false)
  })

  it('<= 匹配', () => {
    expect(evaluateCondition({ dim: 'score', op: '<=', val: 18 }, ctx)).toBe(true)
    expect(evaluateCondition({ dim: 'score', op: '<=', val: 17 }, ctx)).toBe(false)
  })

  it('< 匹配', () => {
    expect(evaluateCondition({ dim: 'logic', op: '<', val: 10 }, ctx)).toBe(true)
    expect(evaluateCondition({ dim: 'logic', op: '<', val: 8 }, ctx)).toBe(false)
  })

  it('== 匹配（数值）', () => {
    expect(evaluateCondition({ dim: 'logic', op: '==', val: 8 }, ctx)).toBe(true)
    expect(evaluateCondition({ dim: 'logic', op: '==', val: 9 }, ctx)).toBe(false)
  })

  it('!= 匹配', () => {
    expect(evaluateCondition({ dim: 'logic', op: '!=', val: 9 }, ctx)).toBe(true)
    expect(evaluateCondition({ dim: 'logic', op: '!=', val: 8 }, ctx)).toBe(false)
  })

  it('dim 不存在时返回 false', () => {
    expect(evaluateCondition({ dim: 'not-exist', op: '>=', val: 0 }, ctx)).toBe(false)
  })
})

/* ============================================================
 * 类型安全：避免 JS 隐式转换
 * ============================================================ */

describe('类型安全', () => {
  it('比较运算符左右类型不匹配返回 false', () => {
    // topCategory 是字符串，不能参与 >= 比较
    const ctx = { scores: { score: 10 }, topCategory: 'strategist' }
    expect(
      evaluateCondition({ dim: 'topCategory', op: '>=', val: 5 }, ctx),
    ).toBe(false)
  })

  it('== 支持字符串比较', () => {
    const ctx = { scores: { score: 10 }, topCategory: 'strategist' }
    expect(
      evaluateCondition({ dim: 'topCategory', op: '==', val: 'strategist' }, ctx),
    ).toBe(true)
    expect(
      evaluateCondition({ dim: 'topCategory', op: '==', val: 'executor' }, ctx),
    ).toBe(false)
  })

  it('!= 支持字符串比较', () => {
    const ctx = { scores: { score: 10 }, topCategory: 'strategist' }
    expect(
      evaluateCondition({ dim: 'topCategory', op: '!=', val: 'executor' }, ctx),
    ).toBe(true)
  })

  it('topCategory 未定义时 == 返回 false', () => {
    const ctx = { scores: { score: 10 } } // 无 topCategory
    expect(
      evaluateCondition({ dim: 'topCategory', op: '==', val: 'strategist' }, ctx),
    ).toBe(false)
  })

  it('数值 == 字符串返回 false（不隐式转换）', () => {
    const ctx = { scores: { score: 10 } }
    expect(
      evaluateCondition({ dim: 'score', op: '==', val: '10' as unknown as number }, ctx),
    ).toBe(false)
  })
})

/* ============================================================
 * all / any 嵌套
 * ============================================================ */

describe('all / any 嵌套', () => {
  const ctx = { scores: { logic: 8, creative: 6 } }

  it('all 全满足返回 true', () => {
    const cond: MatchCondition = {
      all: [
        { dim: 'logic', op: '>=', val: 7 },
        { dim: 'creative', op: '>=', val: 5 },
      ],
    }
    expect(evaluateCondition(cond, ctx)).toBe(true)
  })

  it('all 部分不满足返回 false', () => {
    const cond: MatchCondition = {
      all: [
        { dim: 'logic', op: '>=', val: 7 },
        { dim: 'creative', op: '>=', val: 10 }, // 不满足
      ],
    }
    expect(evaluateCondition(cond, ctx)).toBe(false)
  })

  it('any 任一满足返回 true', () => {
    const cond: MatchCondition = {
      any: [
        { dim: 'logic', op: '>=', val: 100 }, // 不满足
        { dim: 'creative', op: '>=', val: 5 }, // 满足
      ],
    }
    expect(evaluateCondition(cond, ctx)).toBe(true)
  })

  it('any 全不满足返回 false', () => {
    const cond: MatchCondition = {
      any: [
        { dim: 'logic', op: '>=', val: 100 },
        { dim: 'creative', op: '>=', val: 100 },
      ],
    }
    expect(evaluateCondition(cond, ctx)).toBe(false)
  })

  it('all 空数组返回 true（every 的语义）', () => {
    expect(evaluateCondition({ all: [] }, ctx)).toBe(true)
  })

  it('any 空数组返回 false（some 的语义）', () => {
    expect(evaluateCondition({ any: [] }, ctx)).toBe(false)
  })

  it('递归嵌套 all 内含 any', () => {
    const cond: MatchCondition = {
      all: [
        { dim: 'logic', op: '>=', val: 7 },
        {
          any: [
            { dim: 'creative', op: '>', val: 10 }, // 不满足
            { dim: 'creative', op: '==', val: 6 }, // 满足
          ],
        },
      ],
    }
    expect(evaluateCondition(cond, ctx)).toBe(true)
  })

  it('递归嵌套 any 内含 all', () => {
    const cond: MatchCondition = {
      any: [
        {
          all: [
            { dim: 'logic', op: '==', val: 100 }, // 不满足
            { dim: 'creative', op: '==', val: 100 },
          ],
        },
        {
          all: [
            { dim: 'logic', op: '>=', val: 7 }, // 满足
            { dim: 'creative', op: '>=', val: 5 },
          ],
        },
      ],
    }
    expect(evaluateCondition(cond, ctx)).toBe(true)
  })
})

/* ============================================================
 * matchResult
 * ============================================================ */

describe('matchResult', () => {
  const output: ScorerOutput = {
    type: 'multi-dimension',
    scores: { logic: 8, creative: 5 },
  }

  it('返回首个匹配的 result', () => {
    const results: Result[] = [
      makeResult('r1', { dim: 'logic', op: '>=', val: 100 }), // 不匹配
      makeResult('r2', { dim: 'logic', op: '>=', val: 7 }), // 匹配
      makeResult('r3', { dim: 'logic', op: '>=', val: 7 }), // 也匹配但靠后
    ]
    expect(matchResult(results, output)?.id).toBe('r2')
  })

  it('无匹配返回 null', () => {
    const results: Result[] = [
      makeResult('r1', { dim: 'logic', op: '>=', val: 100 }),
    ]
    expect(matchResult(results, output)).toBeNull()
  })

  it('空 results 数组返回 null', () => {
    expect(matchResult([], output)).toBeNull()
  })

  it('spec 示例：weighted-match 匹配 topCategory', () => {
    const weightedOutput: ScorerOutput = {
      type: 'weighted-match',
      scores: { strategist: 10, executor: 7 },
      topCategory: 'strategist',
    }
    const results: Result[] = [
      makeResult('r1', {
        dim: 'topCategory',
        op: '==',
        val: 'strategist',
      }),
      makeResult('r2', {
        dim: 'topCategory',
        op: '==',
        val: 'executor',
      }),
    ]
    expect(matchResult(results, weightedOutput)?.id).toBe('r1')
  })

  it('simple-sum 匹配 score', () => {
    const simpleOutput: ScorerOutput = {
      type: 'simple-sum',
      score: 18,
    }
    const results: Result[] = [
      makeResult('r1', { dim: 'score', op: '>=', val: 15 }),
      makeResult('r2', { dim: 'score', op: '<', val: 15 }),
    ]
    expect(matchResult(results, simpleOutput)?.id).toBe('r1')
  })

  it('复杂嵌套 match 也能正确匹配', () => {
    const results: Result[] = [
      makeResult('r1', {
        all: [
          { dim: 'logic', op: '>=', val: 7 },
          {
            any: [
              { dim: 'creative', op: '>=', val: 10 },
              { dim: 'creative', op: '<=', val: 6 },
            ],
          },
        ],
      }),
    ]
    // output: logic=8, creative=5 → all 满足（8>=7, 5<=6）
    expect(matchResult(results, output)?.id).toBe('r1')
  })
})
