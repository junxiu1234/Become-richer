<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { loadTest, isConfigLoaderError } from '../engine/configLoader'
import type { TestConfig } from '../engine/types'
import QuestionCard from '../components/QuestionCard.vue'
import { useTest } from '../composables/useTest'

const route = useRoute()
const router = useRouter()
const testId = computed(() => route.params.id as string)

const testConfig = ref<TestConfig | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

const {
  currentIndex,
  answers,
  setAnswer,
  goToQuestion,
  prevQuestion,
  nextQuestion,
  isFirst,
  answeredCount,
  calculateResult,
} = useTest()

const isLast = computed(() => {
  if (!testConfig.value) return true
  return currentIndex.value >= testConfig.value.questions.length - 1
})

const isComplete = computed(() => {
  if (!testConfig.value) return false
  return answeredCount.value >= testConfig.value.questions.length
})

const currentQuestion = computed(() => {
  if (!testConfig.value) return null
  return testConfig.value.questions[currentIndex.value] || null
})

const progress = computed(() => {
  if (!testConfig.value) return 0
  return Math.round(((currentIndex.value + 1) / testConfig.value.questions.length) * 100)
})

const handleAnswer = (questionId: string, optionId: string) => {
  setAnswer(questionId, optionId)
}

const handlePrev = () => {
  if (!isFirst.value) {
    prevQuestion()
  }
}

const handleNext = () => {
  if (!isLast.value) {
    nextQuestion()
  }
}

const handleSubmit = () => {
  if (!testConfig.value) return
  
  const result = calculateResult(
    testConfig.value.questions,
    testConfig.value.results,
    testConfig.value.scoring
  )
  
  if (!result || !result.matchedResult) {
    alert('计算结果失败，请重试')
    return
  }
  
  sessionStorage.setItem('test-result', JSON.stringify({
    testId: testConfig.value.id,
    testTitle: testConfig.value.meta.title,
    answers: answers.value,
    output: result.output,
    result: result.matchedResult,
  }))
  
  router.push(`/result/${testConfig.value.id}`)
}

onMounted(async () => {
  try {
    testConfig.value = await loadTest(testId.value)
    error.value = null
  } catch (e) {
    if (isConfigLoaderError(e)) {
      error.value = `加载测试失败: ${e.message}`
    } else {
      error.value = '加载测试失败，请稍后重试'
    }
    console.error('TestView loadTest error:', e)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="test-view">
    <div v-if="loading" class="loading">
      <div class="spinner"></div>
      <span>加载测试中...</span>
    </div>

    <div v-else-if="error" class="error">
      <span class="error-icon">⚠️</span>
      <span>{{ error }}</span>
      <button class="back-btn" @click="router.push('/')">返回首页</button>
    </div>

    <template v-else-if="testConfig && currentQuestion">
      <div class="test-header">
        <button class="back-btn" @click="router.push('/')">← 返回</button>
        <h1 class="test-title">{{ testConfig.meta.title }}</h1>
      </div>

      <div class="progress-bar">
        <div class="progress-fill" :style="{ width: progress + '%' }"></div>
        <span class="progress-text">{{ currentIndex + 1 }} / {{ testConfig.questions.length }}</span>
      </div>

      <main class="test-main" :class="`layout-${testConfig.theme?.layout || 'card'}`">
        <QuestionCard
          :question="currentQuestion"
          :selected-id="answers[currentQuestion.id]"
          :question-index="currentIndex"
          @answer="handleAnswer"
        />
      </main>

      <div class="nav-footer">
        <button
          :class="['nav-btn', 'prev', { disabled: isFirst }]"
          @click="handlePrev"
          :disabled="isFirst"
        >
          ← 上一题
        </button>

        <div class="indicators">
          <button
            v-for="(q, idx) in testConfig.questions"
            :key="q.id"
            :class="['indicator', { active: idx === currentIndex, answered: answers[q.id] }]"
            @click="goToQuestion(idx)"
          >
            {{ idx + 1 }}
          </button>
        </div>

        <button
          v-if="!isLast"
          :class="['nav-btn', 'next']"
          @click="handleNext"
        >
          下一题 →
        </button>

        <button
          v-else
          :class="['nav-btn', 'submit', { disabled: !isComplete }]"
          @click="handleSubmit"
          :disabled="!isComplete"
        >
          提交结果
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.test-view {
  min-height: 100vh;
  background: linear-gradient(180deg, #f5f7fa 0%, #fff 100%);
}

.loading,
.error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
  gap: 16px;
}

.spinner {
  width: 48px;
  height: 48px;
  border: 4px solid #f0f0f0;
  border-top-color: var(--primary-color, #1890ff);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.error {
  color: #e74c3c;
}

.error-icon {
  font-size: 64px;
}

.back-btn {
  padding: 10px 24px;
  background: #fff;
  border: 1px solid #ddd;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  color: #666;
}

.test-header {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 20px 24px;
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.test-title {
  font-size: 20px;
  font-weight: 600;
  margin: 0;
  color: #1a1a1a;
}

.progress-bar {
  position: relative;
  height: 6px;
  background: #e8e8e8;
}

.progress-fill {
  height: 100%;
  background: var(--primary-color, #1890ff);
  transition: width 0.3s ease;
}

.progress-text {
  position: absolute;
  right: 16px;
  top: -24px;
  font-size: 13px;
  color: #999;
}

.test-main {
  max-width: 800px;
  margin: 32px auto;
  padding: 0 24px;
}

.layout-card {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.layout-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.layout-swiper {
  overflow: hidden;
}

.nav-footer {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  background: #fff;
  box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.04);
}

.nav-btn {
  padding: 12px 24px;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-size: 15px;
  font-weight: 500;
  transition: all 0.2s ease;
}

.nav-btn.prev {
  background: #f5f5f5;
  color: #666;
}

.nav-btn.prev:hover:not(.disabled) {
  background: #e8e8e8;
}

.nav-btn.next {
  background: var(--primary-color, #1890ff);
  color: #fff;
}

.nav-btn.next:hover {
  opacity: 0.9;
}

.nav-btn.submit {
  background: var(--primary-color, #1890ff);
  color: #fff;
}

.nav-btn.submit:hover:not(.disabled) {
  opacity: 0.9;
}

.nav-btn.disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.indicators {
  display: flex;
  gap: 8px;
}

.indicator {
  width: 32px;
  height: 32px;
  border: 2px solid #ddd;
  border-radius: 50%;
  background: #fff;
  cursor: pointer;
  font-size: 13px;
  color: #999;
  transition: all 0.2s ease;
}

.indicator:hover {
  border-color: var(--primary-color, #1890ff);
}

.indicator.active {
  border-color: var(--primary-color, #1890ff);
  background: var(--primary-color, #1890ff);
  color: #fff;
}

.indicator.answered:not(.active) {
  background: #e6f7ff;
  border-color: rgba(24, 144, 255, 0.4);
  color: var(--primary-color, #1890ff);
}
</style>
