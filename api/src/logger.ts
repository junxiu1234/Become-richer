/**
 * 脱敏日志工具
 *
 * 严格遵守 spec 要求：
 * - 日志仅记录 testId / resultId / provider / model / durationMs
 * - 不记录 prompt 内容（含用户答案等隐私）
 * - 不记录 API Key
 *
 * 各 Serverless 平台的日志收集方式不同，统一通过此模块输出。
 */

export interface RequestLogData {
  testId: string
  resultId: string
  provider: string
  model: string
  durationMs: number
  fallback: boolean
}

/**
 * 输出请求日志（脱敏后）。
 * 仅包含允许的字段，绝不输出 prompt 与 API Key。
 */
export function logRequest(data: RequestLogData): void {
  const logLine = JSON.stringify({
    type: 'ai-generate',
    timestamp: new Date().toISOString(),
    testId: data.testId,
    resultId: data.resultId,
    provider: data.provider,
    model: data.model,
    durationMs: data.durationMs,
    fallback: data.fallback,
  })
  console.log(logLine)
}

/**
 * 输出错误日志（脱敏后）。
 * 仅记录错误类型与 message（已由 provider 脱敏），不含 prompt 与 Key。
 */
export function logError(
  testId: string,
  resultId: string,
  provider: string,
  error: unknown,
): void {
  const message = error instanceof Error ? error.message : String(error)
  const logLine = JSON.stringify({
    type: 'ai-generate-error',
    timestamp: new Date().toISOString(),
    testId,
    resultId,
    provider,
    error: message,
  })
  console.error(logLine)
}
