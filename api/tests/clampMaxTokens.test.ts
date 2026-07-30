/**
 * 验证 maxTokens 截断逻辑（task 8.9）
 *
 * spec 要求：网关 SHALL 强制 maxTokens 上限为 2000，
 * 超过此值的配置 SHALL 被截断为 2000。
 */
import { describe, it, expect } from 'vitest'
import { clampMaxTokens } from '../src/generate'

describe('clampMaxTokens（task 8.9）', () => {
  it('超过 2000 的 maxTokens 应被截断为 2000', () => {
    expect(clampMaxTokens(5000)).toBe(2000)
    expect(clampMaxTokens(3000)).toBe(2000)
    expect(clampMaxTokens(2001)).toBe(2000)
  })

  it('等于 2000 的 maxTokens 应保持不变', () => {
    expect(clampMaxTokens(2000)).toBe(2000)
  })

  it('小于 2000 的 maxTokens 应保持不变', () => {
    expect(clampMaxTokens(800)).toBe(800)
    expect(clampMaxTokens(100)).toBe(100)
    expect(clampMaxTokens(1)).toBe(1)
  })

  it('未配置 maxTokens（undefined）应默认为 2000', () => {
    expect(clampMaxTokens(undefined)).toBe(2000)
  })

  it('非正数 maxTokens 应默认为 2000', () => {
    expect(clampMaxTokens(0)).toBe(2000)
    expect(clampMaxTokens(-1)).toBe(2000)
    expect(clampMaxTokens(-100)).toBe(2000)
  })
})
