/**
 * OpenAI Chat Completions 兼容协议基类
 *
 * Qwen / DeepSeek / OpenAI 三个 provider 都使用 OpenAI 兼容接口，
 * 仅 endpoint / model / API Key 不同。本基类封装共享的 HTTP 调用逻辑。
 *
 * 各具体 provider 只需提供 endpoint / model / apiKey 即可。
 */
import type { AIProvider, GenerateOptions, ProviderConfig } from './types'

export interface OpenAICompatibleOptions {
  /** provider 名 */
  name: AIProvider['name']
  /** 默认模型 */
  defaultModel: string
  /** API endpoint（如 https://api.openai.com/v1） */
  endpoint: string
  /** API Key */
  apiKey: string
}

export class OpenAICompatibleProvider implements AIProvider {
  readonly name: AIProvider['name']
  readonly defaultModel: string
  protected readonly endpoint: string
  protected readonly apiKey: string

  constructor(opts: OpenAICompatibleOptions) {
    this.name = opts.name
    this.defaultModel = opts.defaultModel
    this.endpoint = opts.endpoint
    this.apiKey = opts.apiKey
  }

  async generate(prompt: string, options: GenerateOptions): Promise<string> {
    const model = options.model || this.defaultModel
    const url = `${this.endpoint.replace(/\/$/, '')}/chat/completions`

    const body = {
      model,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 2000,
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      throw new Error(
        `${this.name} API 调用失败: HTTP ${response.status} ${response.statusText}${text ? ` - ${text}` : ''}`,
      )
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }

    const content = data.choices?.[0]?.message?.content
    if (!content) {
      throw new Error(`${this.name} API 返回内容为空`)
    }

    return content
  }
}

/**
 * 从 ProviderConfig + API Key 构造 OpenAI 兼容 provider 的工厂函数。
 */
export function createOpenAICompatible(
  name: AIProvider['name'],
  config: ProviderConfig,
  apiKey: string,
): OpenAICompatibleProvider {
  return new OpenAICompatibleProvider({
    name,
    defaultModel: config.model,
    endpoint: config.endpoint,
    apiKey,
  })
}
