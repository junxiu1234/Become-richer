/**
 * 腾讯云 SCF（Serverless Cloud Functions）适配层
 *
 * SCF 使用 (event, context) => {} 形式的 handler。
 * event 来自 API 网关触发器，含 httpMethod / headers / body 等字段。
 *
 * 部署方式：
 * 1. 使用 Serverless Framework 或 tcf 部署
 * 2. 配置 API 网关触发器，将 /api/generate 路由到本函数
 */
import { handleRequest } from '../generate'
import type { GatewayError } from '../generate'

/** SCF API 网关事件结构（仅含必要字段） */
interface ScfApiGatewayEvent {
  httpMethod: string
  path: string
  headers: Record<string, string>
  body?: string
  isBase64Encoded?: boolean
}

/** SCF 返回结构 */
interface ScfResponse {
  isBase64Encoded: boolean
  statusCode: number
  headers: Record<string, string>
  body: string
}

export async function main(event: ScfApiGatewayEvent): Promise<ScfResponse> {
  try {
    const url = `https://${event.headers.host || 'localhost'}${event.path}`
    const init: RequestInit = {
      method: event.httpMethod,
      headers: event.headers,
    }

    if (event.body && event.httpMethod !== 'GET' && event.httpMethod !== 'HEAD') {
      init.body = event.isBase64Encoded
        ? Buffer.from(event.body, 'base64').toString('utf-8')
        : event.body
    }

    const request = new Request(url, init)
    const response = await handleRequest(request)

    const headers: Record<string, string> = {}
    response.headers.forEach((value, key) => {
      headers[key] = value
    })

    return {
      isBase64Encoded: false,
      statusCode: response.status,
      headers,
      body: await response.text(),
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : '未知错误'
    const statusCode = isGatewayError(e) ? (e as GatewayError).statusCode : 500
    return {
      isBase64Encoded: false,
      statusCode,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ error: 'INTERNAL_ERROR', message }),
    }
  }
}

function isGatewayError(e: unknown): boolean {
  return e instanceof Error && e.name === 'GatewayError'
}
