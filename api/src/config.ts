/**
 * Serverless 网关端 - 配置加载与校验
 *
 * 职责：
 * 1. 读取环境变量 AI_PROVIDER 与对应 API Key
 * 2. 加载 config/providers.json（含四个 provider 的 endpoint 与默认 model）
 * 3. 加载 config/site.json（含站点 origin 用于 fetch 测试配置）
 * 4. 启动时校验必要环境变量存在
 *
 * 设计原则：
 * - providers.json 在仓库内（endpoint/model 可调）
 * - API Key 走环境变量（不进仓库）
 * - SITE_ORIGIN 走环境变量（部署时确定）
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { AiProviderName } from './types'
import type { ProvidersConfig } from './providers/types'
import { API_KEY_ENV } from './providers'

/** 站点配置（config/site.json） */
export interface SiteConfig {
  title: string
  logo?: string
  defaultTheme?: {
    primaryColor?: string
    layout?: string
    resultLayout?: string
    background?: string
  }
  defaultAiProvider?: AiProviderName
}

/** 网关运行时配置（由环境变量与文件配置合并得出） */
export interface GatewayConfig {
  /** 全局默认 provider 名 */
  defaultProvider: AiProviderName
  /** 各 provider 的配置 */
  providers: ProvidersConfig
  /** 站点 origin（用于 fetch 测试配置） */
  siteOrigin: string
}

import { fileURLToPath } from 'node:url'

function readJsonFile<T>(relativePath: string): T {
  const __dirname = fileURLToPath(new URL('.', import.meta.url))
  const projectRoot = resolve(__dirname, '../..')
  const absolutePath = resolve(projectRoot, relativePath)
  const content = readFileSync(absolutePath, 'utf-8')
  return JSON.parse(content) as T
}

/**
 * 从环境变量读取并校验全局默认 provider。
 * - 若设置了 AI_PROVIDER，必须为合法值
 * - 否则尝试从 site.json 的 defaultAiProvider 读取
 * - 最后回退到 "qwen"
 */
function resolveDefaultProvider(siteConfig: SiteConfig): AiProviderName {
  const envValue = process.env.AI_PROVIDER
  if (envValue) {
    const valid: AiProviderName[] = ['qwen', 'deepseek', 'openai', 'claude']
    if (!valid.includes(envValue as AiProviderName)) {
      throw new Error(
        `AI_PROVIDER 环境变量值 "${envValue}" 非法，合法值：${valid.join(' / ')}`,
      )
    }
    return envValue as AiProviderName
  }
  return siteConfig.defaultAiProvider || 'qwen'
}

/**
 * 校验指定 provider 的 API Key 是否已设置。
 * 未设置时抛出明确错误（spec 要求："QWEN_API_KEY not set"）。
 */
export function assertApiKeyExists(provider: AiProviderName): void {
  const envName = API_KEY_ENV[provider]
  const value = process.env[envName]
  if (!value || value.trim() === '') {
    throw new Error(`${envName} not set`)
  }
}

/**
 * 获取指定 provider 的 API Key。
 */
export function getApiKey(provider: AiProviderName): string {
  const envName = API_KEY_ENV[provider]
  const value = process.env[envName]
  if (!value || value.trim() === '') {
    throw new Error(`${envName} not set`)
  }
  return value
}

/**
 * 加载完整网关配置。
 *
 * 调用时机：
 * - 本地开发：在 generate 入口首次调用时加载
 * - Serverless 部署：在 cold start 时加载（模块级别缓存）
 */
interface ProvidersJson {
  default: string
  providers: ProvidersConfig
}

export function loadGatewayConfig(): GatewayConfig {
  const siteConfig = readJsonFile<SiteConfig>('config/site.json')
  const providersJson = readJsonFile<ProvidersJson>('config/providers.json')

  const defaultProvider = resolveDefaultProvider(siteConfig)

  const siteOrigin = process.env.SITE_ORIGIN
  if (!siteOrigin) {
    throw new Error(
      'SITE_ORIGIN not set（需在环境变量中配置站点 origin，用于 fetch 测试配置）',
    )
  }

  return {
    defaultProvider,
    providers: providersJson.providers,
    siteOrigin,
  }
}

/** 模块级缓存，避免每次请求重复读文件 */
let cachedConfig: GatewayConfig | null = null

/**
 * 获取网关配置（带缓存）。
 * 第一次调用时加载，后续直接返回缓存。
 */
export function getGatewayConfig(): GatewayConfig {
  if (!cachedConfig) {
    cachedConfig = loadGatewayConfig()
  }
  return cachedConfig
}
