/**
 * Claude Provider - 调用 Anthropic Messages API
 *
 * 端点：https://api.anthropic.com/v1/messages
 * Claude API 与 OpenAI 不兼容，使用独立的请求/响应格式。
 *
 * 配置来源：
 * - endpoint/model：config/providers.json 中 claude 节
 * - API Key：环境变量 CLAUDE_API_KEY
 */
import type { AIProvider, GenerateOptions, ProviderConfig } from './types'

export class ClaudeProvider implements AIProvider {
  readonly name = 'claude' as const
  readonly defaultModel: string
  private readonly endpoint: string
  private readonly apiKey: string

  constructor(config: ProviderConfig, apiKey: string) {
    this.defaultModel = config.model
    this.endpoint = config.endpoint
    this.apiKey = apiKey
  }

  async generate(prompt: string, options: GenerateOptions): Promise<string> {
    const model = options.model || this.defaultModel
    const url = `${this.endpoint.replace(/\/$/, '')}/messages`

    const body = {
      model,
      max_tokens: options.maxTokens ?? 2000,
      temperature: options.temperature ?? 0.7,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      throw new Error(
        `claude API 调用失败: HTTP ${response.status} ${response.statusText}${text ? ` - ${text}` : ''}`,
      )
    }

    const data = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>
    }

    const textBlock = data.content?.find((b) => b.type === 'text')
    if (!textBlock?.text) {
      throw new Error('claude API 返回内容为空')
    }

    return textBlock.text
  }
}
