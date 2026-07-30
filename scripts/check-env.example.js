#!/usr/bin/env node
/**
 * .env.example 校验脚本
 *
 * 检查仓库中是否存在真实的 API Key 字面量，避免开发者误提交。
 *
 * 用法：
 *   node scripts/check-env.example.js
 *
 * 退出码：
 *   0 = 通过（未发现疑似 Key）
 *   1 = 发现疑似 Key，需要修正
 */
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(__dirname, '..')

// 疑似 API Key 的正则模式（覆盖常见 provider 前缀）
const SUSPICIOUS_PATTERNS = [
  /sk-[a-zA-Z0-9]{20,}/i, // OpenAI / DeepSeek 风格
  /sk-ant-[a-zA-Z0-9]{20,}/i, // Anthropic Claude 风格
  /sk-[a-zA-Z0-9]{32,}/i, // 通义千问 DashScope 风格
]

// 仅检查这些路径（避免扫描 node_modules）
const CHECK_PATHS = [
  'web/.env',
  'web/.env.local',
  'api/.env',
  'api/.env.local',
  '.env',
  '.env.local',
  'config/site.json',
  'config/providers.json',
  'web/public/tests',
]

// 白名单：.env.example 文件允许包含占位符
const WHITELIST = ['web/.env.example', 'api/.env.example']

let hasViolation = false

function checkContent(filePath, content) {
  for (const pattern of SUSPICIOUS_PATTERNS) {
    const match = content.match(pattern)
    if (match) {
      console.error(`✗ 在 ${filePath} 中发现疑似 API Key：${match[0].slice(0, 12)}...`)
      hasViolation = true
    }
  }
}

function checkFile(filePath) {
  if (!existsSync(filePath)) return
  const stat = statSync(filePath)
  if (stat.isDirectory()) {
    // 递归扫描目录
    const entries = readdirSync(filePath)
    for (const entry of entries) {
      const fullPath = join(filePath, entry)
      const fullStat = statSync(fullPath)
      if (fullStat.isDirectory()) {
        checkFile(fullPath)
      } else if (fullStat.isFile() && fullPath.endsWith('.json')) {
        const content = readFileSync(fullPath, 'utf-8')
        checkContent(fullPath, content)
      }
    }
  } else if (stat.isFile()) {
    const content = readFileSync(filePath, 'utf-8')
    checkContent(filePath, content)
  }
}

console.log('检查仓库中是否存在疑似 API Key 字面量...')

for (const path of CHECK_PATHS) {
  const fullPath = resolve(repoRoot, path)
  if (WHITELIST.includes(path)) {
    continue // 跳过白名单
  }
  checkFile(fullPath)
}

if (hasViolation) {
  console.error('\n✗ 发现疑似 API Key！请立即从仓库中移除，并通过环境变量注入。')
  console.error('  参见 docs/部署指南.md 中的"安全注意事项"章节。')
  process.exit(1)
} else {
  console.log('✓ 未发现疑似 API Key 字面量')
  process.exit(0)
}
