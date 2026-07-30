/**
 * Cloudflare Workers 适配层
 *
 * Workers 原生使用 Web Request/Response API，与 handleRequest 完全一致。
 * 此适配层仅做 fetch 事件监听绑定。
 *
 * 部署方式：
 * 1. 使用 wrangler 构建：npx wrangler deploy
 * 2. wrangler.toml 中配置 main = "dist/adapters/cloudflare.js"
 */
import { handleRequest } from '../generate'

export default {
  async fetch(request: Request): Promise<Response> {
    return handleRequest(request)
  },
}
