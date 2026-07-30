/**
 * AI 在线测评引擎 - 配置加载器
 *
 * 负责从静态资源 URL 加载测试配置 JSON：
 * - loadTestIndex(): fetch /tests/index.json
 * - loadTest(id):    fetch /tests/<id>.json
 *
 * 加载完成后调用 zod schema 校验，校验失败抛 TestConfigValidationError。
 * fetch 失败（网络错误 / HTTP 非 2xx / JSON 解析失败）抛 ConfigLoaderError，
 * 错误信息含 testId 以便定位。
 *
 * 引擎核心为纯 TypeScript，仅依赖 Web 标准 fetch API，不依赖 Vue 或任何 UI 框架。
 */
import type { TestConfig, TestIndex } from './types'
import { parseTestConfig, parseTestIndex, TestConfigValidationError } from './schema'

/**
 * ConfigLoader 错误类型。
 * 与 TestConfigValidationError 区分：
 * - ConfigLoaderError：网络 / HTTP / JSON 解析层面错误
 * - TestConfigValidationError：schema 校验错误（zod）
 */
export class ConfigLoaderError extends Error {
  /** 出错的 testId；index.json 出错时为 'index' */
  readonly testId: string
  /** 原始错误对象（如有） */
  readonly cause?: unknown

  constructor(testId: string, message: string, cause?: unknown) {
    super(`[testId=${testId}] ${message}`)
    this.name = 'ConfigLoaderError'
    this.testId = testId
    this.cause = cause
  }
}

/**
 * testId 安全校验：仅允许 kebab-case，防止路径穿越攻击。
 * 例如 "talent" / "city-match" 合法；".." / "a/b" / "Talent" 非法。
 */
function assertValidTestId(testId: string): void {
  if (!/^[a-z][a-z0-9-]*$/.test(testId)) {
    throw new ConfigLoaderError(
      testId,
      `非法 testId（必须为 kebab-case：小写字母开头，仅含小写字母/数字/连字符）`,
    )
  }
}

/**
 * 加载测试清单 index.json。
 *
 * @param baseUrl 站点根路径，默认空串（同源部署）。子路径部署时传 "/my-app"
 * @throws ConfigLoaderError fetch / HTTP / JSON 解析失败
 * @throws TestConfigValidationError schema 校验失败
 */
export async function loadTestIndex(baseUrl = ''): Promise<TestIndex> {
  const url = `${baseUrl}/tests/index.json`
  const json = await fetchJson('index', url)
  return parseTestIndex(json)
}

/**
 * 加载单个测试配置。
 *
 * @param testId 测试 id（kebab-case，与文件名一致）
 * @param baseUrl 站点根路径，默认空串
 * @throws ConfigLoaderError 非法 testId / fetch / HTTP / JSON 解析失败
 * @throws TestConfigValidationError schema 校验失败
 */
export async function loadTest(testId: string, baseUrl = ''): Promise<TestConfig> {
  assertValidTestId(testId)
  const url = `${baseUrl}/tests/${testId}.json`
  const json = await fetchJson(testId, url)
  return parseTestConfig(json)
}

/**
 * 内部：fetch URL 并解析 JSON。
 * 失败时抛 ConfigLoaderError，含 testId 与具体失败原因。
 */
async function fetchJson(testId: string, url: string): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(url)
  } catch (e) {
    throw new ConfigLoaderError(testId, `网络请求失败：${url}`, e)
  }

  if (!res.ok) {
    throw new ConfigLoaderError(
      testId,
      `HTTP ${res.status} ${res.statusText}：${url}`,
    )
  }

  try {
    return await res.json()
  } catch (e) {
    throw new ConfigLoaderError(testId, `JSON 解析失败：${url}`, e)
  }
}

/**
 * 类型守卫：判断未知错误是否为 ConfigLoaderError。
 * 便于上层 UI 区分错误类型并展示对应提示。
 */
export function isConfigLoaderError(e: unknown): e is ConfigLoaderError {
  return e instanceof ConfigLoaderError
}

/**
 * 类型守卫：判断未知错误是否为 TestConfigValidationError。
 * 重新导出便于上层从 configLoader 一个入口获取所有错误类型工具。
 */
export function isTestConfigValidationError(
  e: unknown,
): e is TestConfigValidationError {
  return e instanceof TestConfigValidationError
}
