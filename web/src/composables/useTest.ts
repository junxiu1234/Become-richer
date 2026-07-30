import { ref, computed } from 'vue'
import type { Question, Answers, ScorerOutput, Result } from '../engine/types'
import { score } from '../engine/scorer'
import { matchResult } from '../engine/resultMatcher'

interface UseTestReturn {
  currentIndex: ReturnType<typeof ref>
  answers: ReturnType<typeof ref>
  setAnswer: (questionId: string, optionId: string) => void
  goToQuestion: (index: number) => void
  prevQuestion: () => void
  nextQuestion: () => void
  isFirst: ReturnType<typeof computed>
  isLast: ReturnType<typeof computed>
  answeredCount: ReturnType<typeof computed>
  isComplete: ReturnType<typeof computed>
  calculateResult: (questions: Question[], results: Result[], scoring: Parameters<typeof score>[2]) => { output: ScorerOutput; matchedResult: Result | null } | null
  reset: () => void
}

export function useTest(): UseTestReturn {
  const currentIndex = ref(0)
  const answers = ref<Answers>({})

  const setAnswer = (questionId: string, optionId: string) => {
    // 整体重新赋值以确保 Object.keys 响应式追踪生效
    answers.value = { ...answers.value, [questionId]: optionId }
  }

  const goToQuestion = (index: number) => {
    currentIndex.value = index
  }

  const prevQuestion = () => {
    if (currentIndex.value > 0) {
      currentIndex.value--
    }
  }

  const nextQuestion = () => {
    currentIndex.value++
  }

  const isFirst = computed(() => currentIndex.value === 0)
  const isLast = computed(() => false)

  const answeredCount = computed(() => Object.keys(answers.value).length)

  const isComplete = computed(() => false)

  const calculateResult = (
    questions: Question[],
    results: Result[],
    scoring: Parameters<typeof score>[2]
  ): { output: ScorerOutput; matchedResult: Result | null } | null => {
    try {
      const output = score(questions, answers.value, scoring)
      const matchedResult = matchResult(results, output)
      return { output, matchedResult }
    } catch {
      return null
    }
  }

  const reset = () => {
    currentIndex.value = 0
    answers.value = {}
  }

  return {
    currentIndex,
    answers,
    setAnswer,
    goToQuestion,
    prevQuestion,
    nextQuestion,
    isFirst,
    isLast,
    answeredCount,
    isComplete,
    calculateResult,
    reset,
  }
}
