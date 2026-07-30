/**
 * schema.ts 单元测试
 *
 * 覆盖：
 * - 合法配置（三种 scoring 策略 + i18n + 递归 match）
 * - 缺字段
 * - 错类型
 * - 未知枚举值（task 2.3 / 2.4 重点）
 * - 边界（空数组）
 * - 格式约束（kebab-case / semver）
 * - 数值范围（temperature / duration）
 * - TestIndex 校验
 */
import { describe, it, expect } from 'vitest'
import {
  parseTestConfig,
  parseTestIndex,
  TestConfigValidationError,
} from '../schema'
import type { TestConfig } from '../types'

/* ============================================================
 * 测试夹具：合法的测试配置
 * ============================================================ */

/** 一个最小合法的 simple-sum 测试配置 */
function makeValidSimpleSum(): TestConfig {
  return {
    id: 'talent',
    version: '1.0.0',
    meta: {
      title: '职场天赋测评',
      subtitle: '快速发现你的职场优势',
      description: '10 题测出你的职场天赋',
      cover: '/assets/covers/talent.png',
      tags: ['职场', '天赋'],
      duration: 5,
    },
    questions: [
      {
        id: 'q1',
        type: 'single',
        text: '遇到新项目时，你更倾向？',
        options: [
          { id: 'a', text: '立刻动手', scores: { action: 2 } },
          { id: 'b', text: '先做计划', scores: { plan: 2 } },
        ],
      },
      {
        id: 'q2',
        type: 'single',
        text: '团队冲突时你会？',
        options: [
          { id: 'a', text: '直接沟通', scores: { action: 1, plan: 1 } },
          { id: 'b', text: '分析原因', scores: { plan: 2 } },
        ],
      },
    ],
    scoring: { type: 'simple-sum' },
    results: [
      {
        id: 'r1',
        match: { dim: 'score', op: '>=', val: 5 },
        title: '行动派',
        summary: '你倾向于立刻行动',
        aiPrompt: '用户总分 {total_score}，请生成行动派的分析段落',
      },
      {
        id: 'r2',
        match: { dim: 'score', op: '<', val: 5 },
        title: '规划派',
        summary: '你倾向于先规划',
        aiPrompt: '用户总分 {total_score}，请生成规划派的分析段落',
      },
    ],
  }
}

/** 一个最小合法的 multi-dimension 测试配置 */
function makeValidMultiDimension(): TestConfig {
  return {
    id: 'logic-creative',
    version: '1.0.0',
    meta: { title: '逻辑创意测评' },
    questions: [
      {
        id: 'q1',
        type: 'single',
        text: 'q1',
        options: [
          { id: 'a', text: 'a', scores: { logic: 2, creative: 0 } },
          { id: 'b', text: 'b', scores: { logic: 0, creative: 2 } },
        ],
      },
    ],
    scoring: {
      type: 'multi-dimension',
      dimensions: [
        { id: 'logic', label: '逻辑', weight: 1.5 },
        { id: 'creative', label: '创意' },
      ],
    },
    results: [
      {
        id: 'r1',
        match: {
          all: [
            { dim: 'logic', op: '>=', val: 3 },
            { dim: 'creative', op: '<', val: 3 },
          ],
        },
        title: '逻辑型',
        summary: '逻辑能力强',
        aiPrompt: '维度分数 {dimension_scores}',
      },
    ],
  }
}

/** 一个最小合法的 weighted-match 测试配置 */
function makeValidWeightedMatch(): TestConfig {
  return {
    id: 'role-match',
    version: '1.0.0',
    meta: { title: '角色匹配测评' },
    questions: [
      {
        id: 'q1',
        type: 'single',
        text: 'q1',
        options: [
          { id: 'a', text: 'a', scores: { strategist: 2, executor: 0 } },
          { id: 'b', text: 'b', scores: { strategist: 0, executor: 2 } },
        ],
      },
    ],
    scoring: {
      type: 'weighted-match',
      categories: [
        { id: 'strategist', label: '策略家' },
        { id: 'executor', label: '执行者' },
      ],
    },
    results: [
      {
        id: 'r1',
        match: { dim: 'topCategory', op: '==', val: 'strategist' },
        title: '策略家',
        summary: '你是策略型',
        aiPrompt: 'top 类别 {top_category}',
      },
      {
        id: 'r2',
        match: { any: [{ dim: 'topCategory', op: '==', val: 'executor' }] },
        title: '执行者',
        summary: '你是执行型',
        aiPrompt: 'top 类别 {top_category}',
      },
    ],
  }
}

/** 多语言 title 写法 */
function makeValidI18n(): TestConfig {
  const cfg = makeValidSimpleSum()
  cfg.meta = {
    ...cfg.meta,
    title: { zh: '职场天赋测评', en: 'Talent Assessment' },
  }
  return cfg
}

/* ============================================================
 * 辅助：断言校验失败
 * ============================================================ */

/**
 * 断言 parseTestConfig(raw) 抛出 TestConfigValidationError，
 * 且错误信息（合并 issues）含 expectedSubstrings 中的每个子串。
 */
function expectConfigError(
  raw: unknown,
  expectedSubstrings: string[] = [],
): TestConfigValidationError {
  try {
    parseTestConfig(raw)
    throw new Error('期望抛出 TestConfigValidationError，但校验通过')
  } catch (e) {
    if (!(e instanceof TestConfigValidationError)) {
      throw e
    }
    for (const sub of expectedSubstrings) {
      const fullText = e.issues.map((i) => `${i.path}: ${i.message}`).join('\n')
      if (!fullText.includes(sub)) {
        throw new Error(
          `错误信息未含期望子串 "${sub}"。\n实际错误：\n${fullText}\n原始 message：\n${e.message}`,
        )
      }
    }
    return e
  }
}

/* ============================================================
 * 测试套件
 * ============================================================ */

describe('parseTestConfig - 合法配置', () => {
  it('simple-sum 合法配置通过校验', () => {
    const cfg = parseTestConfig(makeValidSimpleSum())
    expect(cfg.id).toBe('talent')
    expect(cfg.scoring.type).toBe('simple-sum')
  })

  it('multi-dimension 合法配置通过校验', () => {
    const cfg = parseTestConfig(makeValidMultiDimension())
    expect(cfg.scoring.type).toBe('multi-dimension')
  })

  it('weighted-match 合法配置通过校验', () => {
    const cfg = parseTestConfig(makeValidWeightedMatch())
    expect(cfg.scoring.type).toBe('weighted-match')
  })

  it('i18n 对象写法的 title 通过校验', () => {
    const cfg = parseTestConfig(makeValidI18n())
    expect(cfg.meta.title).toEqual({ zh: '职场天赋测评', en: 'Talent Assessment' })
  })

  it('可选字段（theme / ai）缺省时通过校验', () => {
    const raw = makeValidSimpleSum()
    expect(() => parseTestConfig(raw)).not.toThrow()
  })

  it('可选字段（theme / ai）提供时通过校验', () => {
    const raw = makeValidSimpleSum()
    raw.theme = {
      primaryColor: '#1890ff',
      layout: 'card',
      resultLayout: 'radar',
      background: '#f5f7fa',
    }
    raw.ai = {
      provider: 'qwen',
      model: 'qwen-max',
      temperature: 0.7,
      maxTokens: 1500,
      fallbackSummary: true,
    }
    expect(() => parseTestConfig(raw)).not.toThrow()
  })

  it('递归 all/any 嵌套 match 通过校验', () => {
    const raw = makeValidMultiDimension()
    raw.results = [
      {
        id: 'r1',
        match: {
          all: [
            { dim: 'logic', op: '>=', val: 3 },
            { any: [{ dim: 'creative', op: '>', val: 1 }, { dim: 'creative', op: '==', val: 0 }] },
          ],
        },
        title: 'r1',
        summary: 's1',
        aiPrompt: 'p1',
      },
    ]
    expect(() => parseTestConfig(raw)).not.toThrow()
  })
})

describe('parseTestConfig - 缺必填字段', () => {
  it('缺 id 抛错', () => {
    const raw = makeValidSimpleSum() as Record<string, unknown>
    delete raw.id
    expectConfigError(raw, ['id'])
  })

  it('缺 version 抛错', () => {
    const raw = makeValidSimpleSum() as Record<string, unknown>
    delete raw.version
    expectConfigError(raw, ['version'])
  })

  it('缺 meta 抛错', () => {
    const raw = makeValidSimpleSum() as Record<string, unknown>
    delete raw.meta
    expectConfigError(raw, ['meta'])
  })

  it('缺 questions 抛错', () => {
    const raw = makeValidSimpleSum() as Record<string, unknown>
    delete raw.questions
    expectConfigError(raw, ['questions'])
  })

  it('缺 scoring 抛错', () => {
    const raw = makeValidSimpleSum() as Record<string, unknown>
    delete raw.scoring
    expectConfigError(raw, ['scoring'])
  })

  it('缺 results 抛错', () => {
    const raw = makeValidSimpleSum() as Record<string, unknown>
    delete raw.results
    expectConfigError(raw, ['results'])
  })

  it('meta 缺 title 抛错', () => {
    const raw = makeValidSimpleSum()
    delete (raw.meta as Record<string, unknown>).title
    expectConfigError(raw, ['title'])
  })

  it('question 缺 options 抛错', () => {
    const raw = makeValidSimpleSum()
    delete (raw.questions[0] as Record<string, unknown>).options
    expectConfigError(raw, ['options'])
  })

  it('result 缺 aiPrompt 抛错', () => {
    const raw = makeValidSimpleSum()
    delete (raw.results[0] as Record<string, unknown>).aiPrompt
    expectConfigError(raw, ['aiPrompt'])
  })
})

describe('parseTestConfig - 错误类型', () => {
  it('id 为数字抛错', () => {
    const raw = makeValidSimpleSum()
    ;(raw as unknown as Record<string, unknown>).id = 123
    expectConfigError(raw)
  })

  it('questions 为字符串抛错', () => {
    const raw = makeValidSimpleSum() as Record<string, unknown>
    raw.questions = 'not an array'
    expectConfigError(raw)
  })

  it('option.scores 为字符串数组抛错', () => {
    const raw = makeValidSimpleSum()
    ;(raw.questions[0].options[0] as Record<string, unknown>).scores = ['a', 'b']
    expectConfigError(raw)
  })

  it('match.val 为布尔抛错', () => {
    const raw = makeValidSimpleSum()
    ;(raw.results[0].match as Record<string, unknown>).val = true
    expectConfigError(raw)
  })
})

describe('parseTestConfig - task 2.3 未知 scoring.type', () => {
  it('scoring.type 为 "unknown" 抛错且错误信息含合法值', () => {
    const raw = makeValidSimpleSum()
    ;(raw.scoring as Record<string, unknown>).type = 'unknown'
    const err = expectConfigError(raw, ['simple-sum', 'multi-dimension', 'weighted-match'])
    expect(err.issues.some((i) => i.path.includes('scoring'))).toBe(true)
  })

  it('scoring.type 为 "MULTI-DIMENSION"（大小写错）抛错', () => {
    const raw = makeValidSimpleSum()
    ;(raw.scoring as Record<string, unknown>).type = 'MULTI-DIMENSION'
    expectConfigError(raw)
  })

  it('scoring.type 缺省抛错', () => {
    const raw = makeValidSimpleSum()
    delete (raw.scoring as Record<string, unknown>).type
    expectConfigError(raw)
  })

  it('multi-dimension 缺 dimensions 抛错', () => {
    const raw = makeValidMultiDimension()
    delete (raw.scoring as Record<string, unknown>).dimensions
    expectConfigError(raw, ['dimensions'])
  })

  it('weighted-match 缺 categories 抛错', () => {
    const raw = makeValidWeightedMatch()
    delete (raw.scoring as Record<string, unknown>).categories
    expectConfigError(raw, ['categories'])
  })
})

describe('parseTestConfig - task 2.4 非 single 的 question.type', () => {
  it('question.type 为 "multiple" 抛错且错误信息含 "single"', () => {
    const raw = makeValidSimpleSum()
    ;(raw.questions[0] as Record<string, unknown>).type = 'multiple'
    const err = expectConfigError(raw, ['single'])
    expect(err.issues.some((i) => i.path.includes('questions'))).toBe(true)
  })

  it('question.type 为 "SINGLE"（大小写错）抛错', () => {
    const raw = makeValidSimpleSum()
    ;(raw.questions[0] as Record<string, unknown>).type = 'SINGLE'
    expectConfigError(raw, ['single'])
  })

  it('question.type 缺省抛错', () => {
    const raw = makeValidSimpleSum()
    delete (raw.questions[0] as Record<string, unknown>).type
    expectConfigError(raw)
  })

  it('question.type 为数字抛错', () => {
    const raw = makeValidSimpleSum()
    ;(raw.questions[0] as Record<string, unknown>).type = 1
    expectConfigError(raw)
  })
})

describe('parseTestConfig - 其他未知枚举值', () => {
  it('ai.provider 为 "gemini" 抛错', () => {
    const raw = makeValidSimpleSum()
    raw.ai = { provider: 'gemini' as never }
    expectConfigError(raw, ['qwen', 'deepseek', 'openai', 'claude'])
  })

  it('match.op 为 ">>" 抛错', () => {
    const raw = makeValidSimpleSum()
    ;(raw.results[0].match as Record<string, unknown>).op = '>>'
    expectConfigError(raw)
  })

  it('theme.layout 为 "grid" 抛错', () => {
    const raw = makeValidSimpleSum()
    raw.theme = { layout: 'grid' as never }
    expectConfigError(raw)
  })

  it('theme.resultLayout 为 "pie" 抛错', () => {
    const raw = makeValidSimpleSum()
    raw.theme = { resultLayout: 'pie' as never }
    expectConfigError(raw)
  })
})

describe('parseTestConfig - 空数组边界', () => {
  it('questions 为空数组抛错', () => {
    const raw = makeValidSimpleSum()
    raw.questions = []
    expectConfigError(raw, ['至少需要 1 道题'])
  })

  it('options 为空数组抛错', () => {
    const raw = makeValidSimpleSum()
    raw.questions[0].options = []
    expectConfigError(raw, ['至少需要一个选项'])
  })

  it('results 为空数组抛错', () => {
    const raw = makeValidSimpleSum()
    raw.results = []
    expectConfigError(raw, ['至少需要 1 个结果'])
  })

  it('multi-dimension dimensions 为空数组抛错', () => {
    const raw = makeValidMultiDimension()
    ;(raw.scoring as { dimensions: unknown[] }).dimensions = []
    expectConfigError(raw, ['至少需要一个维度'])
  })

  it('weighted-match categories 为空数组抛错', () => {
    const raw = makeValidWeightedMatch()
    ;(raw.scoring as { categories: unknown[] }).categories = []
    expectConfigError(raw, ['至少需要一个类别'])
  })
})

describe('parseTestConfig - 格式约束', () => {
  it('id 含大写字母抛错', () => {
    const raw = makeValidSimpleSum()
    raw.id = 'Talent'
    expectConfigError(raw, ['kebab-case'])
  })

  it('id 含下划线抛错', () => {
    const raw = makeValidSimpleSum()
    raw.id = 'talent_test'
    expectConfigError(raw, ['kebab-case'])
  })

  it('id 以数字开头抛错', () => {
    const raw = makeValidSimpleSum()
    raw.id = '1talent'
    expectConfigError(raw, ['kebab-case'])
  })

  it('version 非 semver 抛错', () => {
    const raw = makeValidSimpleSum()
    raw.version = '1.0'
    expectConfigError(raw, ['语义化版本'])
  })

  it('version 含字母抛错', () => {
    const raw = makeValidSimpleSum()
    raw.version = 'v1.0.0'
    expectConfigError(raw, ['语义化版本'])
  })
})

describe('parseTestConfig - 数值范围', () => {
  it('temperature < 0 抛错', () => {
    const raw = makeValidSimpleSum()
    raw.ai = { temperature: -0.1 }
    expectConfigError(raw)
  })

  it('temperature > 1 抛错', () => {
    const raw = makeValidSimpleSum()
    raw.ai = { temperature: 1.5 }
    expectConfigError(raw)
  })

  it('duration 为 0 抛错', () => {
    const raw = makeValidSimpleSum()
    raw.meta = { ...raw.meta, duration: 0 }
    expectConfigError(raw)
  })

  it('duration 为负数抛错', () => {
    const raw = makeValidSimpleSum()
    raw.meta = { ...raw.meta, duration: -5 }
    expectConfigError(raw)
  })

  it('maxTokens 为 0 抛错', () => {
    const raw = makeValidSimpleSum()
    raw.ai = { maxTokens: 0 }
    expectConfigError(raw)
  })

  it('maxTokens 为负数抛错', () => {
    const raw = makeValidSimpleSum()
    raw.ai = { maxTokens: -100 }
    expectConfigError(raw)
  })
})

describe('parseTestConfig - i18n 字段', () => {
  it('title 为空字符串抛错', () => {
    const raw = makeValidSimpleSum()
    raw.meta = { ...raw.meta, title: '' }
    expectConfigError(raw)
  })

  it('title 为空对象抛错', () => {
    const raw = makeValidSimpleSum()
    raw.meta = { ...raw.meta, title: {} }
    expectConfigError(raw, ['至少需要一个语言条目'])
  })

  it('title 为数字抛错', () => {
    const raw = makeValidSimpleSum()
    ;(raw.meta as Record<string, unknown>).title = 123
    expectConfigError(raw)
  })
})

describe('parseTestConfig - 错误信息可读性', () => {
  it('错误信息含字段路径', () => {
    const raw = makeValidSimpleSum()
    raw.questions[0].options[0] = {
      id: '',
      text: 'a',
      scores: { a: 1 },
    }
    const err = expectConfigError(raw)
    expect(err.issues.some((i) => i.path.includes('questions'))).toBe(true)
    expect(err.issues.some((i) => i.path.includes('options'))).toBe(true)
  })

  it('错误对象含 kind 与 zodError 字段', () => {
    const raw = makeValidSimpleSum()
    delete (raw as Record<string, unknown>).id
    try {
      parseTestConfig(raw)
      throw new Error('期望抛错')
    } catch (e) {
      expect(e).toBeInstanceOf(TestConfigValidationError)
      const err = e as TestConfigValidationError
      expect(err.kind).toBe('testConfig')
      expect(err.zodError).toBeDefined()
      expect(err.issues.length).toBeGreaterThan(0)
    }
  })

  it('错误 message 含 "测试配置校验失败"', () => {
    const raw = makeValidSimpleSum()
    delete (raw as Record<string, unknown>).id
    try {
      parseTestConfig(raw)
      throw new Error('期望抛错')
    } catch (e) {
      expect(e).toBeInstanceOf(TestConfigValidationError)
      expect((e as Error).message).toContain('测试配置校验失败')
    }
  })
})

/* ============================================================
 * parseTestIndex 测试
 * ============================================================ */

describe('parseTestIndex - 合法配置', () => {
  it('合法 index.json 通过校验', () => {
    const raw = {
      tests: [
        {
          id: 'talent',
          title: '职场天赋测评',
          cover: '/assets/covers/talent.png',
          tags: ['职场'],
          duration: 5,
        },
        {
          id: 'city',
          title: { zh: '城市匹配', en: 'City Match' },
        },
      ],
    }
    const idx = parseTestIndex(raw)
    expect(idx.tests).toHaveLength(2)
    expect(idx.tests[0].id).toBe('talent')
  })
})

describe('parseTestIndex - 非法配置', () => {
  it('tests 为空数组抛错', () => {
    expect(() => parseTestIndex({ tests: [] })).toThrow(TestConfigValidationError)
  })

  it('缺 tests 字段抛错', () => {
    expect(() => parseTestIndex({})).toThrow(TestConfigValidationError)
  })

  it('条目 id 非 kebab-case 抛错', () => {
    expect(() =>
      parseTestIndex({
        tests: [{ id: 'Talent', title: 't' }],
      }),
    ).toThrow(TestConfigValidationError)
  })

  it('条目缺 title 抛错', () => {
    expect(() =>
      parseTestIndex({
        tests: [{ id: 'talent' }],
      }),
    ).toThrow(TestConfigValidationError)
  })

  it('kind 字段为 testIndex', () => {
    try {
      parseTestIndex({ tests: [] })
      throw new Error('期望抛错')
    } catch (e) {
      expect(e).toBeInstanceOf(TestConfigValidationError)
      expect((e as TestConfigValidationError).kind).toBe('testIndex')
    }
  })
})
