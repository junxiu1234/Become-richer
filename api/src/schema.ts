/**
 * Serverless 网关端 - 配置 Schema 校验器
 *
 * 与 web/src/engine/schema.ts 保持结构一致，独立实现以避免跨工程依赖。
 * 用于校验从 /tests/<id>.json fetch 回来的 TestConfig。
 */
import { z } from 'zod'
import type { TestConfig } from './types'

const LocalizedStringSchema = z.union([
  z.string().min(1, { message: '本地化字段为字符串时不能为空' }),
  z.record(z.string(), z.string()).refine(
    (obj) => Object.keys(obj).length > 0,
    { message: '本地化字段为对象时至少需要一个语言条目' },
  ),
])

const MetaSchema = z.object({
  title: LocalizedStringSchema,
  subtitle: LocalizedStringSchema.optional(),
  description: LocalizedStringSchema.optional(),
  cover: z.string().optional(),
  tags: z.array(z.string()).optional(),
  duration: z.number().int().positive().optional(),
})

const ThemeSchema = z.object({
  primaryColor: z.string().optional(),
  layout: z.enum(['card', 'swiper', 'list']).optional(),
  resultLayout: z.enum(['radar', 'bar', 'card', 'text']).optional(),
  background: z.string().optional(),
})

const QuestionSchema = z.object({
  id: z.string().min(1, { message: '题目 id 不能为空' }),
  type: z.literal('single'),
  text: LocalizedStringSchema,
  options: z
    .array(
      z.object({
        id: z.string().min(1, { message: '选项 id 不能为空' }),
        text: LocalizedStringSchema,
        scores: z.record(z.string(), z.number()),
      }),
    )
    .min(1, { message: '每道题至少需要一个选项' }),
})

const DimensionSchema = z.object({
  id: z.string().min(1, { message: '维度 id 不能为空' }),
  label: LocalizedStringSchema,
  weight: z.number().optional(),
})

const CategorySchema = z.object({
  id: z.string().min(1, { message: '类别 id 不能为空' }),
  label: LocalizedStringSchema,
})

const ScoringSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('simple-sum') }),
  z.object({
    type: z.literal('multi-dimension'),
    dimensions: z.array(DimensionSchema).min(1, {
      message: 'multi-dimension 评分策略至少需要一个维度',
    }),
  }),
  z.object({
    type: z.literal('weighted-match'),
    categories: z.array(CategorySchema).min(1, {
      message: 'weighted-match 评分策略至少需要一个类别',
    }),
  }),
])

const OperatorSchema = z.enum(['>=', '>', '<=', '<', '==', '!='])

const SingleConditionSchema = z.object({
  dim: z.string().min(1, { message: '条件 dim 不能为空' }),
  op: OperatorSchema,
  val: z.union([z.number(), z.string()]),
})

type MatchConditionType = import('./types').MatchCondition

const MatchConditionSchema: z.ZodType<MatchConditionType> = z.lazy(() =>
  z.union([
    SingleConditionSchema,
    z.object({ all: z.array(MatchConditionSchema).min(1) }),
    z.object({ any: z.array(MatchConditionSchema).min(1) }),
  ]),
)

const ResultSchema = z.object({
  id: z.string().min(1, { message: '结果 id 不能为空' }),
  match: MatchConditionSchema,
  title: LocalizedStringSchema,
  summary: LocalizedStringSchema,
  aiPrompt: z.string().min(1, { message: 'aiPrompt 不能为空' }),
})

const AiConfigSchema = z.object({
  provider: z.enum(['qwen', 'deepseek', 'openai', 'claude']).optional(),
  model: z.string().optional(),
  temperature: z.number().min(0).max(1).optional(),
  maxTokens: z.number().int().positive().optional(),
  fallbackSummary: z.boolean().optional(),
})

const TestConfigSchema = z.object({
  id: z
    .string()
    .min(1, { message: '测试 id 不能为空' })
    .regex(/^[a-z][a-z0-9-]*$/, {
      message: '测试 id 必须为 kebab-case（小写字母、数字、连字符，且以字母开头）',
    }),
  version: z
    .string()
    .min(1, { message: 'version 不能为空' })
    .regex(/^\d+\.\d+\.\d+$/, {
      message: 'version 必须为语义化版本号（如 "1.0.0"）',
    }),
  meta: MetaSchema,
  theme: ThemeSchema.optional(),
  questions: z.array(QuestionSchema).min(1, {
    message: 'questions 至少需要 1 道题',
  }),
  scoring: ScoringSchema,
  results: z.array(ResultSchema).min(1, {
    message: 'results 至少需要 1 个结果',
  }),
  ai: AiConfigSchema.optional(),
})

/** 校验单个测试配置 JSON，失败抛出 Error 含可读信息 */
export function parseTestConfig(raw: unknown): TestConfig {
  const result = TestConfigSchema.safeParse(raw)
  if (result.success) {
    return result.data as TestConfig
  }
  const issues = result.error.issues.map((i) => {
    const path = i.path.length === 0 ? '<root>' : i.path.join('.')
    return `[${path}] ${i.message}`
  })
  throw new Error(`测试配置校验失败:\n${issues.join('\n')}`)
}
