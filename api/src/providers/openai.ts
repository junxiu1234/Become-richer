/**
 * OpenAI Provider - 调用 OpenAI Chat Completions API
 *
 * 端点：https://api.openai.com/v1/chat/completions
 *
 * 配置来源：
 * - endpoint/model：config/providers.json 中 openai 节
 * - API Key：环境变量 OPENAI_API_KEY
 */
import { OpenAICompatibleProvider } from './openaiCompatible'
import type { ProviderConfig } from './types'

export class OpenAIProvider extends OpenAICompatibleProvider {
  constructor(config: ProviderConfig, apiKey: string) {
    super({
      name: 'openai',
      defaultModel: config.model,
      endpoint: config.endpoint,
      apiKey,
    })
  }
}
