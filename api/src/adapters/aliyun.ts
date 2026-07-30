/**
 * 阿里云 FC（Function Compute）适配层
 *
 * FC 使用 (event, context, callback) 或 async (event, context) 形式。
 * HTTP 触发器事件结构含 method / headers / body / queries 等字段。
 *
 * 部署方式：
 * 1. 使用 fun 或 Serverless Devs 部署
 * 2. 配置 HTTP 触发器，路由 /api/generate 到本函数
 */
import { handleRequest } from '../generate'
import type { GatewayError } from '../generate'

/** 阿里云 FC HTTP 触发器事件结构 */
interface FcHttpEvent {
  method: string
  path: string
  headers: Record<string, string>
  body?: string
  isBase64Encoded?: boolean
}

/** 阿里云 FC HTTP 触发器返回结构 */
interface FcHttpResponse {
  isBase64Encoded: boolean
  statusCode: number
  headers: Record<string, string>
  body: string
}

export async function handler(event: FcHttpEvent): Promise<FcHttpResponse> {
  try {
    const url = `https://${event.headers.host || 'localhost'}${event.path}`
    const init: RequestInit = {
      method: event.method,
      headers: event.headers,
    }

    if (event.body && event.method !== 'GET' && event.method !== 'HEAD') {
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
