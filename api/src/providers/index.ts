/**
 * Provider 注册中心
 *
 * 导出所有 provider 实现类，以及按 name 获取 provider 的工厂函数。
 * generate.ts 通过此模块动态选择 provider。
 */
import type { AIProvider, ProvidersConfig } from './types'
import { QwenProvider } from './qwen'
import { DeepSeekProvider } from './deepseek'
import { OpenAIProvider } from './openai'
import { ClaudeProvider } from './claude'
import type { AiProviderName } from '../types'

export { QwenProvider, DeepSeekProvider, OpenAIProvider, ClaudeProvider }
export type { AIProvider, GenerateOptions, ProviderConfig, ProvidersConfig } from './types'

/**
 * API Key 环境变量名映射。
 */
export const API_KEY_ENV: Record<AiProviderName, string> = {
  qwen: 'QWEN_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
  openai: 'OPENAI_API_KEY',
  claude: 'CLAUDE_API_KEY',
}

/**
 * 按 provider 名构造对应实例。
 * @param name provider 名
 * @param config providers.json 中的配置
 * @param apiKey 对应的 API Key
 */
export function createProvider(
  name: AiProviderName,
  config: ProvidersConfig[AiProviderName],
  apiKey: string,
): AIProvider {
  switch (name) {
    case 'qwen':
      return new QwenProvider(config, apiKey)
    case 'deepseek':
      return new DeepSeekProvider(config, apiKey)
    case 'openai':
      return new OpenAIProvider(config, apiKey)
    case 'claude':
      return new ClaudeProvider(config, apiKey)
  }
}
