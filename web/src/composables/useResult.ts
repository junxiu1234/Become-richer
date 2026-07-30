import { ref, computed } from 'vue'
import type { ScorerOutput, Result, Answers } from '../engine/types'

interface ResultData {
  testId: string
  testTitle: string | Record<string, string>
  answers: Answers
  output: ScorerOutput
  result: Result
}

interface UseResultReturn {
  resultData: ReturnType<typeof ref>
  isValid: ReturnType<typeof computed>
  load: () => boolean
  clear: () => void
}

export function useResult(): UseResultReturn {
  const resultData = ref<ResultData | null>(null)

  const isValid = computed(() => resultData.value !== null)

  const load = (): boolean => {
    try {
      const stored = sessionStorage.getItem('test-result')
      if (!stored) {
        resultData.value = null
        return false
      }
      resultData.value = JSON.parse(stored)
      return true
    } catch {
      resultData.value = null
      return false
    }
  }

  const clear = () => {
    sessionStorage.removeItem('test-result')
    resultData.value = null
  }

  return {
    resultData,
    isValid,
    load,
    clear,
  }
}
