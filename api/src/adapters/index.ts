/**
 * 多平台部署适配层
 *
 * 各平台入口签名差异：
 * - Vercel:        (req, res) => {}      Node IncomingMessage/ServerResponse
 * - Cloudflare:    { fetch(request) }    Web Request/Response（原生）
 * - 腾讯云 SCF:    (event, context) => {} 自定义事件结构
 * - 阿里云 FC:     (event, context) => {} 自定义事件结构
 *
 * 所有适配层仅做入口签名转换，核心调用 generate.ts 的 handleRequest 函数。
 * 这样业务逻辑与平台解耦，切换平台无需修改 generate.ts。
 */

export { default as vercelHandler } from './vercel'
export { default as cloudflareHandler } from './cloudflare'
export { main as tencentHandler } from './tencent'
export { handler as aliyunHandler } from './aliyun'
