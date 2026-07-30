/**
 * DeepSeek Provider - 调用 DeepSeek OpenAI 兼容接口
 *
 * 端点：https://api.deepseek.com/v1/chat/completions
 *
 * 配置来源：
 * - endpoint/model：config/providers.json 中 deepseek 节
 * - API Key：环境变量 DEEPSEEK_API_KEY
 */
import { OpenAICompatibleProvider } from './openaiCompatible'
import type { ProviderConfig } from './types'

export class DeepSeekProvider extends OpenAICompatibleProvider {
  constructor(config: ProviderConfig, apiKey: string) {
    super({
      name: 'deepseek',
      defaultModel: config.model,
      endpoint: config.endpoint,
      apiKey,
    })
  }
}
