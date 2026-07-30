/**
 * /api/generate 主入口
 *
 * 处理流程：
 * 1. 解析并校验请求体（testId / resultId / scores 必填）
 * 2. fetch 测试配置 /tests/<testId>.json（同源）
 * 3. zod schema 校验配置
 * 4. 在 results[] 中查找 resultId 对应的 result
 * 5. 拼 prompt（替换变量）
 * 6. 选择 provider（测试级 ai.provider 覆盖全局默认）
 * 7. 强制 maxTokens ≤ 2000
 * 8. 调用 AI provider.generate()
 * 9. 失败兜底：fallbackSummary=true 返回 summary+fallback:true+200；false 返回 502
 * 10. 脱敏日志
 *
 * 平台适配层（adapters/）将平台原生 Request 转为 web Request 后调用此函数。
 */
import type {
  AiConfig,
  AiProviderName,
  Answers,
  GenerateRequest,
  GenerateResponse,
  LocalizedString,
  Result,
  TestConfig,
} from './types'
import { parseTestConfig } from './schema'
import { createProvider } from './providers'
import type { GenerateOptions } from './providers/types'
import { assertApiKeyExists, getApiKey, getGatewayConfig } from './config'
import { buildPrompt, type PromptVariables } from './promptBuilder'
import { logError, logRequest } from './logger'

/** maxTokens 强制上限（spec 要求） */
const MAX_TOKENS_LIMIT = 2000

/** AI 调用超时（毫秒），spec 要求 30 秒兜底 */
const AI_TIMEOUT_MS = 30_000

/**
 * 自定义错误类型，含 HTTP 状态码。
 * 平台适配层据此构造 HTTP 响应。
 */
export class GatewayError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(code: string, message: string, statusCode: number) {
    super(message)
    this.name = 'GatewayError'
    this.code = code
    this.statusCode = statusCode
  }
}

/* ============================================================
 * 1. 请求体校验
 * ============================================================ */

/**
 * 校验请求体，返回强类型 GenerateRequest 或抛 GatewayError(400)。
 */
function parseRequestBody(body: unknown): GenerateRequest {
  if (!body || typeof body !== 'object') {
    throw new GatewayError('INVALID_BODY', '请求体必须是 JSON 对象', 400)
  }
  const obj = body as Record<string, unknown>

  const { testId, resultId, scores, answers } = obj

  if (typeof testId !== 'string' || !testId.trim()) {
    throw new GatewayError('MISSING_FIELD', 'testId 必填且必须为非空字符串', 400)
  }
  if (typeof resultId !== 'string' || !resultId.trim()) {
    throw new GatewayError('MISSING_FIELD', 'resultId 必填且必须为非空字符串', 400)
  }
  if (!scores || typeof scores !== 'object' || Array.isArray(scores)) {
    throw new GatewayError('MISSING_FIELD', 'scores 必填且必须为对象', 400)
  }

  // 防御性 kebab-case 校验，避免路径穿越
  if (!/^[a-z][a-z0-9-]*$/.test(testId)) {
    throw new GatewayError(
      'INVALID_TEST_ID',
      'testId 必须为 kebab-case 格式（小写字母、数字、连字符，且以字母开头）',
      400,
    )
  }

  const result: GenerateRequest = {
    testId: testId.trim(),
    resultId: resultId.trim(),
    scores: scores as Record<string, number>,
  }

  if (answers !== undefined && answers !== null) {
    if (typeof answers !== 'object' || Array.isArray(answers)) {
      throw new GatewayError('INVALID_BODY', 'answers 必须为对象', 400)
    }
    result.answers = answers as Answers
  }

  return result
}

/* ============================================================
 * 2. fetch 测试配置（同源）
 * ============================================================ */

/**
 * 从站点 fetch 测试配置 JSON。
 * URL 拼接：${siteOrigin}/tests/<testId>.json
 *
 * 失败场景：
 * - 网络错误 → GatewayError(502)
 * - HTTP 404 → GatewayError(404) "test not found"
 * - 其他 HTTP 错误 → GatewayError(502)
 * - JSON 解析失败 → GatewayError(502)
 * - schema 校验失败 → GatewayError(502)
 */
async function fetchTestConfig(
  testId: string,
  siteOrigin: string,
): Promise<TestConfig> {
  const url = `${siteOrigin.replace(/\/$/, '')}/tests/${testId}.json`

  let response: Response
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
    })
  } catch (e) {
    throw new GatewayError(
      'FETCH_FAILED',
      `fetch 测试配置失败: ${e instanceof Error ? e.message : '网络错误'}`,
      502,
    )
  }

  if (response.status === 404) {
    throw new GatewayError('TEST_NOT_FOUND', 'test not found', 404)
  }
  if (!response.ok) {
    throw new GatewayError(
      'FETCH_FAILED',
      `fetch 测试配置失败: HTTP ${response.status}`,
      502,
    )
  }

  let raw: unknown
  try {
    raw = await response.json()
  } catch (e) {
    throw new GatewayError(
      'PARSE_FAILED',
      `测试配置 JSON 解析失败: ${e instanceof Error ? e.message : '未知错误'}`,
      502,
    )
  }

  try {
    return parseTestConfig(raw)
  } catch (e) {
    throw new GatewayError(
      'SCHEMA_INVALID',
      `测试配置 schema 校验失败: ${e instanceof Error ? e.message : '未知错误'}`,
      502,
    )
  }
}

/* ============================================================
 * 3. 查找 result
 * ============================================================ */

/**
 * 在 testConfig.results 中查找 resultId 对应的 result。
 * 找不到抛 GatewayError(404)。
 */
function findResult(testConfig: TestConfig, resultId: string): Result {
  const result = testConfig.results.find((r) => r.id === resultId)
  if (!result) {
    throw new GatewayError(
      'RESULT_NOT_FOUND',
      `result "${resultId}" not found in test "${testConfig.id}"`,
      404,
    )
  }
  return result
}

/* ============================================================
 * 4. provider 选择（测试级覆盖全局默认）
 * ============================================================ */

/**
 * 解析最终使用的 provider 名与 model。
 *
 * 优先级：
 * 1. 测试配置 ai.provider 覆盖全局默认
 * 2. 测试配置 ai.model 覆盖 provider 默认 model
 *
 * 若测试指定了 provider，校验对应 API Key 存在。
 */
function resolveProvider(
  aiConfig: AiConfig | undefined,
  defaultProvider: AiProviderName,
): { providerName: AiProviderName; model?: string } {
  const providerName = aiConfig?.provider || defaultProvider

  // 校验 API Key 存在（spec 要求："QWEN_API_KEY not set"）
  assertApiKeyExists(providerName)

  return {
    providerName,
    model: aiConfig?.model,
  }
}

/* ============================================================
 * 5. maxTokens 截断
 * ============================================================ */

/**
 * 强制 maxTokens ≤ 2000（spec 要求）。
 * 超过则截断为 2000；未配置时默认 2000。
 *
 * 导出供单元测试验证（task 8.9）。
 */
export function clampMaxTokens(maxTokens?: number): number {
  if (maxTokens === undefined || maxTokens <= 0) {
    return MAX_TOKENS_LIMIT
  }
  return Math.min(maxTokens, MAX_TOKENS_LIMIT)
}

/* ============================================================
 * 6. AI 调用（含超时）
 * ============================================================ */

/**
 * 调用 AI provider，带 30 秒超时。
 * 超时抛错由调用方兜底处理。
 */
async function callAI(
  providerName: AiProviderName,
  model: string | undefined,
  prompt: string,
  options: GenerateOptions,
): Promise<{ content: string; usedModel: string }> {
  const gatewayConfig = getGatewayConfig()
  const providerConfig = gatewayConfig.providers[providerName]
  const apiKey = getApiKey(providerName)

  const provider = createProvider(providerName, providerConfig, apiKey)
  const usedModel = model || provider.defaultModel

  // 30 秒超时
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('AI 调用超时（30s）')), AI_TIMEOUT_MS)
  })

  const content = await Promise.race([
    provider.generate(prompt, { ...options, model }),
    timeoutPromise,
  ])

  return { content, usedModel }
}

/* ============================================================
 * 7. LocalizedString 取值
 * ============================================================ */

/**
 * 从 LocalizedString 取 zh 值（或第一个值）。
 * 用于 prompt 变量替换与响应体返回。
 */
function pickLocalized(value: LocalizedString | undefined): string {
  if (value === undefined) return ''
  if (typeof value === 'string') return value
  return value.zh || value.en || Object.values(value)[0] || ''
}

/* ============================================================
 * 8. 主入口 handleRequest
 * ============================================================ */

/**
 * 处理 /api/generate 请求。
 *
 * @param request Web Request 对象（平台适配层转换而来）
 * @returns Web Response 对象
 *
 * 平台适配层调用此函数后，将 Response 转为平台原生响应。
 */
export async function handleRequest(request: Request): Promise<Response> {
  const startTime = Date.now()

  // 1. 解析请求体
  let req: GenerateRequest
  try {
    const body = await request.json()
    req = parseRequestBody(body)
  } catch (e) {
    if (e instanceof GatewayError) {
      return buildErrorResponse(e)
    }
    return buildErrorResponse(
      new GatewayError('INVALID_BODY', '请求体必须是合法 JSON', 400),
    )
  }

  const { testId, resultId, scores, answers } = req

  try {
    // 2. 加载网关配置
    const gatewayConfig = getGatewayConfig()

    // 3. fetch 测试配置
    const testConfig = await fetchTestConfig(testId, gatewayConfig.siteOrigin)

    // 4. 查找 result
    const result = findResult(testConfig, resultId)

    // 5. 选择 provider（测试级覆盖）
    const { providerName, model } = resolveProvider(testConfig.ai, gatewayConfig.defaultProvider)

    // 6. 拼 prompt
    const promptVariables: PromptVariables = {
      test_title: pickLocalized(testConfig.meta.title),
      result_title: pickLocalized(result.title),
      result_summary: pickLocalized(result.summary),
      dimension_scores: scores,
      user_answers: answers,
    }

    // 补充可选变量
    if ('score' in scores) {
      promptVariables.total_score = scores.score
    }
    if ('topCategory' in scores || testConfig.scoring.type === 'weighted-match') {
      // weighted-match 时 topCategory 由客户端放入 scores 或单独传递
      // 此处从 scores 中尝试取（约定键名 topCategory）
      const topCat = (scores as Record<string, unknown>).topCategory
      if (typeof topCat === 'string') {
        promptVariables.top_category = topCat
      }
    }

    const prompt = buildPrompt(result.aiPrompt, promptVariables)

    // 7. maxTokens 截断
    const maxTokens = clampMaxTokens(testConfig.ai?.maxTokens)

    // 8. 调用 AI
    let aiContent: string
    let usedModel: string
    let fallback = false

    try {
      const aiResult = await callAI(
        providerName,
        model,
        prompt,
        {
          temperature: testConfig.ai?.temperature,
          maxTokens,
        },
      )
      aiContent = aiResult.content
      usedModel = aiResult.usedModel
    } catch (aiError) {
      // 9. 失败兜底
      const fallbackSummary = testConfig.ai?.fallbackSummary ?? true
      logError(testId, resultId, providerName, aiError)

      if (fallbackSummary) {
        aiContent = pickLocalized(result.summary)
        usedModel = model || gatewayConfig.providers[providerName].model
        fallback = true
      } else {
        // fallbackSummary=false 时返回 502
        return buildErrorResponse(
          new GatewayError(
            'AI_FAILED',
            `AI 生成失败: ${aiError instanceof Error ? aiError.message : '未知错误'}`,
            502,
          ),
        )
      }
    }

    // 10. 构造响应
    const durationMs = Date.now() - startTime
    const response: GenerateResponse = {
      resultId: result.id,
      title: pickLocalized(result.title),
      summary: pickLocalized(result.summary),
      aiContent,
      provider: providerName,
      model: usedModel,
      durationMs,
      fallback,
    }

    // 11. 脱敏日志
    logRequest({
      testId,
      resultId,
      provider: providerName,
      model: usedModel,
      durationMs,
      fallback,
    })

    return new Response(JSON.stringify(response), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
  } catch (e) {
    if (e instanceof GatewayError) {
      return buildErrorResponse(e)
    }
    // 兜底处理未知错误
    const message = e instanceof Error ? e.message : '未知错误'
    return buildErrorResponse(
      new GatewayError('INTERNAL_ERROR', `内部错误: ${message}`, 500),
    )
  }
}

/**
 * 构造错误响应。
 */
function buildErrorResponse(error: GatewayError): Response {
  const body = JSON.stringify({
    error: error.code,
    message: error.message,
  })
  return new Response(body, {
    status: error.statusCode,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
