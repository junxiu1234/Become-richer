import type { Answers } from '../engine/types'

export interface GenerateAIRequest {
  testId: string
  resultId: string
  scores: Record<string, number>
  answers?: Answers
}

export interface GenerateAIResponse {
  resultId: string
  title: string
  summary: string
  aiContent: string
  provider: string
  model: string
  durationMs: number
  fallback: boolean
}

export interface GenerateAIError {
  error: string
  message: string
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

export async function generateAI(
  request: GenerateAIRequest
): Promise<GenerateAIResponse> {
  const response = await fetch(`${API_BASE_URL}/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error((data as GenerateAIError).message || 'AI 生成失败')
  }

  return data as GenerateAIResponse
}
