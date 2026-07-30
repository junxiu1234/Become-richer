/**
 * 临时验证 talent.json 配置通过 schema 校验
 * Group 7 验证用例，验证完成后可删除
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseTestConfig, parseTestIndex } from '../schema'

describe('talent.json 配置校验', () => {
  it('应通过 TestConfig schema 校验', () => {
    const configPath = resolve(process.cwd(), 'public/tests/talent.json')
    const raw = JSON.parse(readFileSync(configPath, 'utf-8'))
    const config = parseTestConfig(raw)

    expect(config.id).toBe('talent')
    expect(config.questions).toHaveLength(10)
    expect(config.scoring.type).toBe('multi-dimension')
    if (config.scoring.type === 'multi-dimension') {
      expect(config.scoring.dimensions).toHaveLength(5)
    }
    expect(config.results).toHaveLength(5)
    expect(config.ai?.provider).toBe('qwen')
    expect(config.ai?.model).toBe('qwen-turbo')
    expect(config.ai?.fallbackSummary).toBe(true)
  })

  it('应通过 TestIndex schema 校验', () => {
    const indexPath = resolve(process.cwd(), 'public/tests/index.json')
    const raw = JSON.parse(readFileSync(indexPath, 'utf-8'))
    const index = parseTestIndex(raw)

    expect(index.tests).toHaveLength(1)
    expect(index.tests[0].id).toBe('talent')
  })
})
