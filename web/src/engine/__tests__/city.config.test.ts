/**
 * 临时验证 city.json 配置通过 schema 校验（Group 9 验证用例）
 * 验证完成后可删除
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseTestConfig, parseTestIndex } from '../schema'
import { score } from '../scorer'
import { matchResult } from '../resultMatcher'
import type { Answers } from '../types'

describe('city.json 配置校验（Group 9）', () => {
  const configPath = resolve(process.cwd(), 'public/tests/city.json')
  const rawConfig = JSON.parse(readFileSync(configPath, 'utf-8'))
  const config = parseTestConfig(rawConfig)

  it('应通过 TestConfig schema 校验', () => {
    expect(config.id).toBe('city')
    expect(config.questions).toHaveLength(8)
    expect(config.scoring.type).toBe('simple-sum')
    expect(config.results).toHaveLength(4)
    expect(config.results.map((r) => r.id)).toEqual([
      'chengdu',
      'hangzhou',
      'shanghai',
      'beijing',
    ])
  })

  it('simple-sum 评分应正确累加分数', () => {
    // 全选 A（每题 1 分），总分应为 8
    const answers: Answers = {}
    for (const q of config.questions) {
      answers[q.id] = 'a'
    }
    const output = score(config.questions, answers, config.scoring)
    expect(output.type).toBe('simple-sum')
    if (output.type === 'simple-sum') {
      expect(output.score).toBe(8)
    }
  })

  it('全选 D（每题 4 分），总分应为 32', () => {
    const answers: Answers = {}
    for (const q of config.questions) {
      answers[q.id] = 'd'
    }
    const output = score(config.questions, answers, config.scoring)
    if (output.type === 'simple-sum') {
      expect(output.score).toBe(32)
    }
  })

  it('全选 A 应匹配到 chengdu（成都）', () => {
    const answers: Answers = {}
    for (const q of config.questions) {
      answers[q.id] = 'a'
    }
    const output = score(config.questions, answers, config.scoring)
    const result = matchResult(config.results, output)
    expect(result?.id).toBe('chengdu')
  })

  it('全选 B 应匹配到 hangzhou（杭州）', () => {
    const answers: Answers = {}
    for (const q of config.questions) {
      answers[q.id] = 'b'
    }
    const output = score(config.questions, answers, config.scoring)
    const result = matchResult(config.results, output)
    expect(result?.id).toBe('hangzhou')
  })

  it('全选 C 应匹配到 shanghai（上海）', () => {
    const answers: Answers = {}
    for (const q of config.questions) {
      answers[q.id] = 'c'
    }
    const output = score(config.questions, answers, config.scoring)
    const result = matchResult(config.results, output)
    expect(result?.id).toBe('shanghai')
  })

  it('全选 D 应匹配到 beijing（北京）', () => {
    const answers: Answers = {}
    for (const q of config.questions) {
      answers[q.id] = 'd'
    }
    const output = score(config.questions, answers, config.scoring)
    const result = matchResult(config.results, output)
    expect(result?.id).toBe('beijing')
  })

  it('index.json 应包含 talent 与 city 两条记录', () => {
    const indexPath = resolve(process.cwd(), 'public/tests/index.json')
    const rawIndex = JSON.parse(readFileSync(indexPath, 'utf-8'))
    const index = parseTestIndex(rawIndex)
    expect(index.tests).toHaveLength(2)
    expect(index.tests.map((t) => t.id)).toEqual(['talent', 'city'])
  })
})
