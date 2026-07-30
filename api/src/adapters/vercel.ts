/**
 * Vercel Serverless Functions 适配层
 *
 * Vercel 默认导出 (req, res) => {} 形式的 handler。
 * 此适配层将 Vercel 的 IncomingMessage 转换为 Web Request，
 * 调用 handleRequest 后将 Web Response 写回 Vercel ServerlessResponse。
 *
 * 部署位置：api/api/generate.ts（Vercel 约定 api/ 目录下文件即函数）
 * 或通过 vercel.json 配置 rewrites 将 /api/generate 路由到本文件。
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleRequest } from '../generate'

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    // 把 Node IncomingMessage 转为 Web Request
    const url = `https://${req.headers.host || 'localhost'}${req.url || '/'}`
    const init: RequestInit = {
      method: req.method || 'POST',
      headers: req.headers as Record<string, string>,
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const chunks: Buffer[] = []
      for await (const chunk of req) {
        chunks.push(chunk as Buffer)
      }
      init.body = Buffer.concat(chunks).toString('utf-8')
    }

    const request = new Request(url, init)
    const response = await handleRequest(request)

    // 写回 Vercel response
    response.headers.forEach((value, key) => {
      res.setHeader(key, value)
    })
    res.statusCode = response.status
    res.end(await response.text())
  } catch (e) {
    const message = e instanceof Error ? e.message : '未知错误'
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'INTERNAL_ERROR', message }))
  }
}
