/**
 * Group 8.3 集成测试：模拟 talent.json 完整评分 + 匹配流程
 *
 * 验证 ResultMatcher 能在 talent.json 的 5 个 result 中正确匹配到某个 result（非 null）。
 * 测试覆盖多种答题模式（偏逻辑/偏创意/偏沟通/偏执行/均衡），确保每种合理答案组合
 * 都能匹配到对应的结果。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseTestConfig } from '../schema'
import { score } from '../scorer'
import { matchResult } from '../resultMatcher'
import type { Answers, TestConfig } from '../types'

const configPath = resolve(process.cwd(), 'public/tests/talent.json')
const rawConfig = JSON.parse(readFileSync(configPath, 'utf-8'))
const config: TestConfig = parseTestConfig(rawConfig)

/**
 * 构造一组答案：每题都选指定 optionId。
 */
function buildAnswers(optionId: 'a' | 'b' | 'c' | 'd'): Answers {
  const answers: Answers = {}
  for (const q of config.questions) {
    answers[q.id] = optionId
  }
  return answers
}

/**
 * 构造混合答案：按指定模式给每题分配选项。
 */
function buildMixedAnswers(pattern: Array<'a' | 'b' | 'c' | 'd'>): Answers {
  const answers: Answers = {}
  config.questions.forEach((q, idx) => {
    answers[q.id] = pattern[idx % pattern.length]
  })
  return answers
}

describe('Group 8.3: talent.json 评分 + 匹配集成', () => {
  it('全选 A（偏逻辑）应匹配到 strategist（战略型思考者）', () => {
    const answers = buildAnswers('a')
    const output = score(config.questions, answers, config.scoring)
    const result = matchResult(config.results, output)

    expect(result).not.toBeNull()
    expect(result?.id).toBe('strategist')
  })

  it('全选 B（偏创意）应匹配到 innovator（创新型开拓者）', () => {
    const answers = buildAnswers('b')
    const output = score(config.questions, answers, config.scoring)
    const result = matchResult(config.results, output)

    expect(result).not.toBeNull()
    expect(result?.id).toBe('innovator')
  })

  it('全选 C（偏沟通）应匹配到 collaborator（协作型连接者）', () => {
    const answers = buildAnswers('c')
    const output = score(config.questions, answers, config.scoring)
    const result = matchResult(config.results, output)

    expect(result).not.toBeNull()
    expect(result?.id).toBe('collaborator')
  })

  it('全选 D（偏执行）应匹配到 executor（执行型实干家）', () => {
    const answers = buildAnswers('d')
    const output = score(config.questions, answers, config.scoring)
    const result = matchResult(config.results, output)

    expect(result).not.toBeNull()
    expect(result?.id).toBe('executor')
  })

  it('均衡混合答案应匹配到 generalist（均衡型多面手）', () => {
    // 轮流选 A/B/C/D，使各维度都有得分
    const answers = buildMixedAnswers(['a', 'b', 'c', 'd'])
    const output = score(config.questions, answers, config.scoring)
    const result = matchResult(config.results, output)

    expect(result).not.toBeNull()
    // 均衡模式下应匹配 generalist（各维度都 >=6）
    expect(result?.id).toBe('generalist')
  })

  it('任何合理答案组合 ResultMatcher 都不应返回 null', () => {
    // 测试 4^4 = 256 种组合的子集（每题选 a/b/c/d 轮换起始位）
    const options: Array<'a' | 'b' | 'c' | 'd'> = ['a', 'b', 'c', 'd']
    for (let start = 0; start < 4; start++) {
      const pattern = Array(10)
        .fill(0)
        .map((_, idx) => options[(start + idx) % 4])
      const answers = buildMixedAnswers(pattern)
      const output = score(config.questions, answers, config.scoring)
      const result = matchResult(config.results, output)
      expect(result).not.toBeNull()
    }
  })
})
