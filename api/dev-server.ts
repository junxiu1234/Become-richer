import { createServer, IncomingMessage, ServerResponse } from 'node:http'
import { config as loadEnv } from 'dotenv'

loadEnv()

import { handleRequest } from './src/generate'
import { assertApiKeyExists } from './src/config'
import { getGatewayConfig } from './src/config'

const PORT = process.env.PORT || 3000

async function handleHttp(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    res.writeHead(200)
    res.end()
    return
  }

  if (req.method !== 'POST' || req.url !== '/api/generate') {
    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'NOT_FOUND', message: '仅支持 POST /api/generate' }))
    return
  }

  try {
    const body = await readBody(req)
    const webRequest = createWebRequest(req, body)
    const webResponse = await handleRequest(webRequest)
    await writeWebResponse(res, webResponse)
  } catch (e) {
    console.error('处理请求失败:', e)
    res.writeHead(500, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'INTERNAL_ERROR', message: '服务器内部错误' }))
  }
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function createWebRequest(req: IncomingMessage, body: Buffer): Request {
  const headers: Record<string, string> = {}
  for (const [key, value] of Object.entries(req.headers)) {
    if (value) headers[key] = Array.isArray(value) ? value.join(', ') : value
  }

  return new Request(`http://localhost:${PORT}${req.url}`, {
    method: req.method,
    headers,
    body,
  })
}

async function writeWebResponse(res: ServerResponse, webResponse: Response) {
  const status = webResponse.status
  const headers: Record<string, string> = {}
  webResponse.headers.forEach((value, key) => {
    headers[key] = value
  })
  res.writeHead(status, headers)
  const body = await webResponse.text()
  res.end(body)
}

async function main() {
  try {
    const config = getGatewayConfig()
    console.log(`[API] 配置已加载: defaultProvider=${config.defaultProvider}, siteOrigin=${config.siteOrigin}`)
    assertApiKeyExists(config.defaultProvider)
    console.log(`[API] ${config.defaultProvider.toUpperCase()}_API_KEY 已配置`)
  } catch (e) {
    console.error('[API] 启动失败:', e instanceof Error ? e.message : e)
    process.exit(1)
  }

  const server = createServer(handleHttp)
  server.listen(PORT, () => {
    console.log(`\n[API] Serverless AI 网关启动成功`)
    console.log(`[API] 监听地址: http://localhost:${PORT}`)
    console.log(`[API] 接口: POST http://localhost:${PORT}/api/generate`)
    console.log(`[API] 前端应配置 VITE_API_BASE_URL=http://localhost:${PORT}`)
  })
}

main().catch(console.error)
