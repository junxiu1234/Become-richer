/**
 * AI Provider 抽象层
 *
 * 定义统一的 AIProvider 接口，各 provider（qwen/deepseek/openai/claude）
 * 独立实现此接口。generate.ts 通过 AI_PROVIDER 环境变量选择具体 provider。
 *
 * 设计原则：
 * - 接口最小化：仅暴露 generate(prompt, options) 方法
 * - 配置分离：endpoint/model 由 providers.json 提供，API Key 由环境变量提供
 * - 错误透传：provider 内部抛错，由 generate.ts 统一兜底处理
 */
import type { AiProviderName } from '../types'

/**
 * Provider 调用时的可选参数。
 * - model：覆盖 provider 默认模型
 * - temperature：采样温度 0-1
 * - maxTokens：最大输出 token 数，由 generate.ts 保证 ≤ 2000
 */
export interface GenerateOptions {
  model?: string
  temperature?: number
  maxTokens?: number
}

/**
 * AI Provider 接口。
 * 各 provider 必须实现此接口，由 generate.ts 通过策略模式调用。
 */
export interface AIProvider {
  /** provider 名（qwen/deepseek/openai/claude） */
  readonly name: AiProviderName
  /** 默认模型名（可被 options.model 覆盖） */
  readonly defaultModel: string
  /**
   * 调用 AI 生成文本。
   * @param prompt 完整 prompt 字符串（已替换变量）
   * @param options 调用参数
   * @returns AI 生成的文本内容
   * @throws Error 网络/超时/API 错误时抛出
   */
  generate(prompt: string, options: GenerateOptions): Promise<string>
}

/**
 * Provider 配置项（来自 config/providers.json）。
 */
export interface ProviderConfig {
  /** 默认模型名 */
  model: string
  /** API endpoint */
  endpoint: string
}

/**
 * 各 provider 的配置映射。
 */
export type ProvidersConfig = Record<AiProviderName, ProviderConfig>
