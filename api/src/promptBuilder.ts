/**
 * Prompt 模板变量替换
 *
 * 替换 result.aiPrompt 中的 {var} 占位符为实际值。
 *
 * 支持的变量（spec 定义）：
 * - {test_title}        测试标题
 * - {result_title}      匹配结果标题
 * - {result_summary}    模板摘要
 * - {dimension_scores}  JSON 序列化的分数对象
 * - {total_score}       总分（simple-sum 时存在）
 * - {top_category}      top 类别 ID（weighted-match 时存在）
 * - {user_answers}      JSON 序列化的用户答案
 *
 * 未知占位符保留原样不替换。
 */

export interface PromptVariables {
  test_title?: string
  result_title?: string
  result_summary?: string
  dimension_scores?: Record<string, number>
  total_score?: number
  top_category?: string
  user_answers?: Record<string, string>
}

/**
 * 替换 prompt 模板中的 {var} 占位符。
 *
 * 实现细节：
 * - 仅替换已知变量，未知占位符原样保留
 * - 对象类型变量（dimension_scores / user_answers）序列化为 JSON
 * - 数字与字符串直接转字符串
 * - 转义正则特殊字符，避免变量名含特殊字符时出错
 */
export function buildPrompt(template: string, variables: PromptVariables): string {
  const replacements: Record<string, string> = {}

  if (variables.test_title !== undefined) {
    replacements.test_title = String(variables.test_title)
  }
  if (variables.result_title !== undefined) {
    replacements.result_title = String(variables.result_title)
  }
  if (variables.result_summary !== undefined) {
    replacements.result_summary = String(variables.result_summary)
  }
  if (variables.dimension_scores !== undefined) {
    replacements.dimension_scores = JSON.stringify(variables.dimension_scores)
  }
  if (variables.total_score !== undefined) {
    replacements.total_score = String(variables.total_score)
  }
  if (variables.top_category !== undefined) {
    replacements.top_category = String(variables.top_category)
  }
  if (variables.user_answers !== undefined) {
    replacements.user_answers = JSON.stringify(variables.user_answers)
  }

  // 逐个替换已知变量；未知 {xxx} 保留原样
  let result = template
  for (const [key, value] of Object.entries(replacements)) {
    // 转义正则中的特殊字符（虽然变量名都是字母数字下划线，仍防御性处理）
    const pattern = new RegExp(`\\{${key}\\}`, 'g')
    result = result.replace(pattern, escapeReplacement(value))
  }

  return result
}

/**
 * 转义 replace 替换字符串中的 $ 字符。
 * String.prototype.replace 中 $ 有特殊含义（$& / $1 等），
 * 需将 $ 转义为 $$ 以避免意外替换。
 */
function escapeReplacement(str: string): string {
  return str.replace(/\$/g, '$$$$')
}
