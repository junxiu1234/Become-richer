/**
 * AI 在线测评引擎 - 配置 Schema 校验器
 *
 * 使用 zod 定义与 types.ts 类型一一对应的运行时校验 schema。
 * ConfigLoader 加载完 JSON 后 MUST 调用 `parseTestConfig` 进行校验，
 * 校验失败时抛出 `TestConfigValidationError`，包含可读的字段路径与原因。
 *
 * 关键约束：
 * - `scoring.type` 仅接受 "simple-sum" / "multi-dimension" / "weighted-match"
 *   其他值 SHALL 抛出明确错误（见 task 2.3）
 * - `question.type` 仅接受 "single"，其他值 SHALL 抛出明确错误（见 task 2.4）
 */
import { z } from 'zod'

/* ============================================================
 * 通用：多语言字段
 * ============================================================ */

/**
 * LocalizedString 校验器：
 * - 接受字符串（视为 zh 文案）
 * - 接受对象，键为语言代码，值为字符串
 */
const LocalizedStringSchema = z.union([
  z.string().min(1, { message: '本地化字段为字符串时不能为空' }),
  z.record(z.string(), z.string()).refine(
    (obj) => Object.keys(obj).length > 0,
    { message: '本地化字段为对象时至少需要一个语言条目' },
  ),
])

/* ============================================================
 * Meta
 * ============================================================ */

const MetaSchema = z.object({
  title: LocalizedStringSchema,
  subtitle: LocalizedStringSchema.optional(),
  description: LocalizedStringSchema.optional(),
  cover: z.string().optional(),
  tags: z.array(z.string()).optional(),
  duration: z.number().int().positive().optional(),
})

/* ============================================================
 * Theme
 * ============================================================ */

const ThemeSchema = z.object({
  primaryColor: z.string().optional(),
  layout: z.enum(['card', 'swiper', 'list']).optional(),
  resultLayout: z.enum(['radar', 'bar', 'card', 'text']).optional(),
  background: z.string().optional(),
})

/* ============================================================
 * Question / Option
 * ============================================================ */

/**
 * Question.type 仅接受字面量 "single"。
 * 遇到其他值（如 "multiple"）时 zod 会抛出明确错误：
 * "Invalid literal value, expected \"single\""
 * 配合 parseTestConfig 的错误包装，最终错误信息为中文可读形式。
 */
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

/* ============================================================
 * Scoring（discriminatedUnion 按 type 分发）
 * ============================================================ */

const DimensionSchema = z.object({
  id: z.string().min(1, { message: '维度 id 不能为空' }),
  label: LocalizedStringSchema,
  weight: z.number().optional(),
})

const CategorySchema = z.object({
  id: z.string().min(1, { message: '类别 id 不能为空' }),
  label: LocalizedStringSchema,
})

/**
 * Scoring 用 discriminatedUnion 路由到三种策略之一。
 * 遇到未知 type 值时 zod 会抛出明确错误：
 * "Invalid discriminator value. Expected 'simple-sum' | 'multi-dimension' | 'weighted-match'"
 */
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

/* ============================================================
 * MatchCondition（递归联合类型）
 * ============================================================ */

const OperatorSchema = z.enum(['>=', '>', '<=', '<', '==', '!='])

const SingleConditionSchema = z.object({
  dim: z.string().min(1, { message: '条件 dim 不能为空' }),
  op: OperatorSchema,
  val: z.union([z.number(), z.string()]),
})

/**
 * MatchCondition 是递归类型，用 z.lazy 延迟定义。
 * - 单条件：{ dim, op, val }
 * - AND：{ all: [...] }
 * - OR：{ any: [...] }
 */
const MatchConditionSchema: z.ZodType<MatchConditionType> = z.lazy(() =>
  z.union([
    SingleConditionSchema,
    z.object({ all: z.array(MatchConditionSchema).min(1) }),
    z.object({ any: z.array(MatchConditionSchema).min(1) }),
  ]),
)

/* ============================================================
 * Result
 * ============================================================ */

const ResultSchema = z.object({
  id: z.string().min(1, { message: '结果 id 不能为空' }),
  match: MatchConditionSchema,
  title: LocalizedStringSchema,
  summary: LocalizedStringSchema,
  aiPrompt: z.string().min(1, { message: 'aiPrompt 不能为空' }),
})

/* ============================================================
 * AiConfig
 * ============================================================ */

const AiConfigSchema = z.object({
  provider: z.enum(['qwen', 'deepseek', 'openai', 'claude']).optional(),
  model: z.string().optional(),
  temperature: z.number().min(0).max(1).optional(),
  maxTokens: z.number().int().positive().optional(),
  fallbackSummary: z.boolean().optional(),
})

/* ============================================================
 * 顶层：TestConfig
 * ============================================================ */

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

/* ============================================================
 * TestIndex
 * ============================================================ */

const TestIndexEntrySchema = z.object({
  id: z
    .string()
    .min(1, { message: '清单条目 id 不能为空' })
    .regex(/^[a-z][a-z0-9-]*$/, {
      message: '清单条目 id 必须为 kebab-case',
    }),
  title: LocalizedStringSchema,
  subtitle: LocalizedStringSchema.optional(),
  description: LocalizedStringSchema.optional(),
  cover: z.string().optional(),
  tags: z.array(z.string()).optional(),
  duration: z.number().int().positive().optional(),
})

const TestIndexSchema = z.object({
  tests: z.array(TestIndexEntrySchema).min(1, {
    message: 'index.json 至少需要 1 条测试',
  }),
})

/* ============================================================
 * 导出：类型推导 + 校验函数
 * ============================================================ */

export {
  TestConfigSchema,
  TestIndexSchema,
  QuestionSchema,
  ScoringSchema,
  MatchConditionSchema,
  ResultSchema,
  AiConfigSchema,
  ThemeSchema,
  MetaSchema,
}

/**
 * 自定义错误类型，包装 zod 错误为可读形式。
 * ConfigLoader 与上层 UI 应捕获此类型并展示 message。
 */
export class TestConfigValidationError extends Error {
  /** 原始 zod 错误，便于调试 */
  readonly zodError: unknown
  /** 顶层文件类型（testConfig / testIndex） */
  readonly kind: 'testConfig' | 'testIndex'
  /** 可读的错误条目数组 */
  readonly issues: ReadonlyArray<{ path: string; message: string }>

  constructor(
    kind: 'testConfig' | 'testIndex',
    zodError: unknown,
    issues: Array<{ path: string; message: string }>,
  ) {
    const detail = issues.map((i) => `  - [${i.path}] ${i.message}`).join('\n')
    super(`测试配置校验失败（${kind}）：\n${detail}`)
    this.name = 'TestConfigValidationError'
    this.kind = kind
    this.zodError = zodError
    this.issues = issues
  }
}

/**
 * 把 zod 错误路径数组转换为点号字符串。
 * 例如 ['questions', 0, 'options', 1, 'text'] → 'questions[0].options[1].text'
 */
function formatZodPath(path: Array<string | number>): string {
  if (path.length === 0) return '<root>'
  return path
    .map((seg, idx) => (typeof seg === 'number' ? `[${seg}]` : idx === 0 ? seg : `.${seg}`))
    .join('')
}

/**
 * 将 zod 错误转换为可读的 issue 数组。
 */
function toIssues(zodError: unknown): Array<{ path: string; message: string }> {
  if (zodError && typeof zodError === 'object' && 'issues' in zodError) {
    const issues = (zodError as { issues: Array<{ path: Array<string | number>; message: string }> })
      .issues
    return issues.map((i) => ({
      path: formatZodPath(i.path),
      message: i.message,
    }))
  }
  return [{ path: '<root>', message: '未知校验错误' }]
}

/**
 * 校验单个测试配置 JSON。
 * 校验失败抛出 TestConfigValidationError，含可读字段路径与原因。
 *
 * 针对常见错误场景提供明确错误信息：
 * - 未知 scoring.type → zod discriminatedUnion 自动列出合法值
 * - 非 "single" 的 question.type → zod literal 自动报 expected "single"
 *
 * 返回值已通过 zod 运行时校验，类型安全为 TestConfig。
 */
export function parseTestConfig(raw: unknown): TestConfig {
  const result = TestConfigSchema.safeParse(raw)
  if (result.success) {
    return result.data as TestConfig
  }
  throw new TestConfigValidationError('testConfig', result.error, toIssues(result.error))
}

/**
 * 校验测试清单 index.json。
 */
export function parseTestIndex(raw: unknown): TestIndex {
  const result = TestIndexSchema.safeParse(raw)
  if (result.success) {
    return result.data as TestIndex
  }
  throw new TestConfigValidationError('testIndex', result.error, toIssues(result.error))
}
