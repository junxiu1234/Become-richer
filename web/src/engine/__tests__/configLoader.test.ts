/**
 * ConfigLoader 单元测试
 *
 * 覆盖：
 * - 合法加载 index / test
 * - fetch 失败（网络错误 / HTTP 404 / JSON 解析失败）
 * - 非法 testId（路径穿越防御）
 * - schema 校验失败透传
 * - baseUrl 拼接
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  loadTestIndex,
  loadTest,
  ConfigLoaderError,
  isConfigLoaderError,
  isTestConfigValidationError,
} from '../configLoader'
import { TestConfigValidationError } from '../schema'
import type { TestConfig, TestIndex } from '../types'

/* ============================================================
 * 测试夹具
 * ============================================================ */

const validIndex: TestIndex = {
  tests: [
    { id: 'talent', title: '职场天赋测评' },
    { id: 'city', title: '城市匹配' },
  ],
}

const validTest: TestConfig = {
  id: 'talent',
  version: '1.0.0',
  meta: { title: '职场天赋测评' },
  questions: [
    {
      id: 'q1',
      type: 'single',
      text: 'q1',
      options: [
        { id: 'a', text: 'a', scores: { s: 1 } },
        { id: 'b', text: 'b', scores: { s: 2 } },
      ],
    },
  ],
  scoring: { type: 'simple-sum' },
  results: [
    {
      id: 'r1',
      match: { dim: 'score', op: '>=', val: 0 },
      title: 'r1',
      summary: 's1',
      aiPrompt: 'p1',
    },
  ],
}

function makeFetchResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    statusText: ok ? 'OK' : 'Not Found',
    json: () => Promise.resolve(body),
  } as Response
}

/* ============================================================
 * 测试套件
 * ============================================================ */

describe('ConfigLoader - mock fetch 设置', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('loadTestIndex', () => {
    it('合法 index.json 通过', async () => {
      fetchMock.mockResolvedValueOnce(makeFetchResponse(validIndex))
      const idx = await loadTestIndex()
      expect(idx.tests).toHaveLength(2)
      expect(fetchMock).toHaveBeenCalledWith('/tests/index.json')
    })

    it('baseUrl 拼接到 URL 前面', async () => {
      fetchMock.mockResolvedValueOnce(makeFetchResponse(validIndex))
      await loadTestIndex('/my-app')
      expect(fetchMock).toHaveBeenCalledWith('/my-app/tests/index.json')
    })

    it('fetch 网络错误抛 ConfigLoaderError 含 testId=index', async () => {
      fetchMock.mockRejectedValueOnce(new Error('network down'))
      await expect(loadTestIndex()).rejects.toMatchObject({
        name: 'ConfigLoaderError',
        testId: 'index',
        message: expect.stringContaining('网络请求失败'),
      })
    })

    it('HTTP 404 抛 ConfigLoaderError', async () => {
      fetchMock.mockResolvedValueOnce(makeFetchResponse(null, false, 404))
      await expect(loadTestIndex()).rejects.toMatchObject({
        name: 'ConfigLoaderError',
        testId: 'index',
        message: expect.stringContaining('HTTP 404'),
      })
    })

    it('JSON 解析失败抛 ConfigLoaderError', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.reject(new Error('invalid json')),
      } as Response)
      await expect(loadTestIndex()).rejects.toMatchObject({
        name: 'ConfigLoaderError',
        testId: 'index',
        message: expect.stringContaining('JSON 解析失败'),
      })
    })

    it('schema 校验失败抛 TestConfigValidationError', async () => {
      fetchMock.mockResolvedValueOnce(makeFetchResponse({ tests: [] }))
      await expect(loadTestIndex()).rejects.toBeInstanceOf(TestConfigValidationError)
    })

    it('isConfigLoaderError 正确识别', async () => {
      fetchMock.mockRejectedValueOnce(new Error('network down'))
      try {
        await loadTestIndex()
      } catch (e) {
        expect(isConfigLoaderError(e)).toBe(true)
        expect(isTestConfigValidationError(e)).toBe(false)
      }
    })
  })

  describe('loadTest', () => {
    it('合法 test 配置通过', async () => {
      fetchMock.mockResolvedValueOnce(makeFetchResponse(validTest))
      const cfg = await loadTest('talent')
      expect(cfg.id).toBe('talent')
      expect(fetchMock).toHaveBeenCalledWith('/tests/talent.json')
    })

    it('baseUrl 拼接', async () => {
      fetchMock.mockResolvedValueOnce(makeFetchResponse(validTest))
      await loadTest('talent', '/app')
      expect(fetchMock).toHaveBeenCalledWith('/app/tests/talent.json')
    })

    it('fetch 失败抛含 testId 的错误', async () => {
      fetchMock.mockRejectedValueOnce(new Error('network down'))
      await expect(loadTest('talent')).rejects.toMatchObject({
        name: 'ConfigLoaderError',
        testId: 'talent',
      })
    })

    it('HTTP 404 抛含 testId 的错误', async () => {
      fetchMock.mockResolvedValueOnce(makeFetchResponse(null, false, 404))
      await expect(loadTest('talent')).rejects.toMatchObject({
        name: 'ConfigLoaderError',
        testId: 'talent',
        message: expect.stringContaining('HTTP 404'),
      })
    })

    it('JSON 解析失败抛含 testId 的错误', async () => {
      fetchMock.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.reject(new Error('bad json')),
      } as Response)
      await expect(loadTest('talent')).rejects.toMatchObject({
        name: 'ConfigLoaderError',
        testId: 'talent',
        message: expect.stringContaining('JSON 解析失败'),
      })
    })

    it('schema 校验失败抛 TestConfigValidationError', async () => {
      const bad = { ...validTest, questions: [] } as unknown
      fetchMock.mockResolvedValueOnce(makeFetchResponse(bad))
      await expect(loadTest('talent')).rejects.toBeInstanceOf(TestConfigValidationError)
    })
  })

  describe('loadTest - testId 安全校验', () => {
    it('含路径穿越 ".." 抛错且不发起 fetch', async () => {
      await expect(loadTest('..')).rejects.toMatchObject({
        name: 'ConfigLoaderError',
        testId: '..',
        message: expect.stringContaining('非法 testId'),
      })
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('含斜杠 "a/b" 抛错', async () => {
      await expect(loadTest('a/b')).rejects.toMatchObject({
        name: 'ConfigLoaderError',
      })
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('大写字母 "Talent" 抛错', async () => {
      await expect(loadTest('Talent')).rejects.toMatchObject({
        name: 'ConfigLoaderError',
      })
    })

    it('数字开头 "1talent" 抛错', async () => {
      await expect(loadTest('1talent')).rejects.toMatchObject({
        name: 'ConfigLoaderError',
      })
    })

    it('含下划线 "talent_test" 抛错', async () => {
      await expect(loadTest('talent_test')).rejects.toMatchObject({
        name: 'ConfigLoaderError',
      })
    })

    it('合法 kebab-case "talent-match" 通过', async () => {
      fetchMock.mockResolvedValueOnce(makeFetchResponse(validTest))
      await expect(loadTest('talent-match')).resolves.toBeDefined()
    })
  })
})

describe('ConfigLoaderError - 类型守卫', () => {
  it('isConfigLoaderError 识别自身实例', () => {
    const e = new ConfigLoaderError('talent', 'test msg')
    expect(isConfigLoaderError(e)).toBe(true)
  })

  it('isConfigLoaderError 拒绝普通 Error', () => {
    expect(isConfigLoaderError(new Error('xx'))).toBe(false)
  })

  it('isConfigLoaderError 拒绝 null / undefined', () => {
    expect(isConfigLoaderError(null)).toBe(false)
    expect(isConfigLoaderError(undefined)).toBe(false)
  })

  it('ConfigLoaderError 含 testId 与 cause', () => {
    const cause = new Error('original')
    const e = new ConfigLoaderError('talent', 'wrapper', cause)
    expect(e.testId).toBe('talent')
    expect(e.cause).toBe(cause)
    expect(e.message).toContain('talent')
  })
})
