/**
 * Qwen Provider - 调用通义千问 DashScope API（OpenAI 兼容模式）
 *
 * 使用 DashScope 的 OpenAI 兼容端点：
 * https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions
 *
 * 配置来源：
 * - endpoint/model：config/providers.json 中 qwen 节
 * - API Key：环境变量 QWEN_API_KEY
 */
import { OpenAICompatibleProvider } from './openaiCompatible'
import type { ProviderConfig } from './types'

export class QwenProvider extends OpenAICompatibleProvider {
  constructor(config: ProviderConfig, apiKey: string) {
    super({
      name: 'qwen',
      defaultModel: config.model,
      endpoint: config.endpoint,
      apiKey,
    })
  }
}
