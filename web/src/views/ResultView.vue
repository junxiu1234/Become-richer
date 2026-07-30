<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import type { ScorerOutput, Result, TestConfig } from '../engine/types'
import { useResult } from '../composables/useResult'
import { loadTest } from '../engine/configLoader'
import { generateAI, type GenerateAIResponse } from '../api/ai'
import RadarChart from '../components/RadarChart.vue'
import ScoreBar from '../components/ScoreBar.vue'

const router = useRouter()
const { resultData, isValid, load, clear } = useResult()

const aiContent = ref<string>('')
const aiLoading = ref(false)
const aiError = ref<string | null>(null)
const aiFallback = ref(false)
const testConfig = ref<TestConfig | null>(null)

const isMultiDimension = computed(() => {
  return resultData.value?.output.type === 'multi-dimension'
})

const isSimpleSum = computed(() => {
  return resultData.value?.output.type === 'simple-sum'
})

const isWeightedMatch = computed(() => {
  return resultData.value?.output.type === 'weighted-match'
})

const dimensions = computed(() => {
  if (!resultData.value || !isMultiDimension.value) return []
  // 优先从 testConfig 读取维度标签，降级使用 ID
  const configDims =
    testConfig.value?.scoring?.type === 'multi-dimension'
      ? testConfig.value.scoring.dimensions
      : []
  const labelMap = new Map(configDims.map((d) => [d.id, d.label]))
  return Object.keys(resultData.value.output.scores).map((id) => ({
    id,
    label: labelMap.get(id) ?? id,
  }))
})

const maxScore = computed(() => {
  if (!resultData.value) return 100
  const scores = Object.values(resultData.value.output.scores)
  return Math.max(...scores, 100)
})

const handleRetryAI = async () => {
  if (!resultData.value) return

  aiLoading.value = true
  aiError.value = null
  aiContent.value = ''

  await fetchAI()
}

const fetchAI = async () => {
  if (!resultData.value) return

  // 进入 loading 状态
  aiLoading.value = true
  aiError.value = null
  aiContent.value = ''
  aiFallback.value = false

  try {
    const request = {
      testId: resultData.value.testId,
      resultId: resultData.value.result.id,
      scores: resultData.value.output.type === 'simple-sum'
        ? { score: resultData.value.output.score }
        : resultData.value.output.scores,
      answers: resultData.value.answers,
    }

    const response: GenerateAIResponse = await generateAI(request)
    aiContent.value = response.aiContent
    aiFallback.value = response.fallback

    if (response.fallback) {
      // 服务端兜底：使用 summary 作为展示内容
      aiContent.value = resultData.value.result.summary as string
    }
  } catch (error) {
    // 网络错误或服务端不可达：静默兜底为 summary（spec fallbackSummary=true 默认行为）
    console.warn('AI 生成失败，使用 summary 兜底:', error)
    aiContent.value = resultData.value.result.summary as string
    aiFallback.value = true
    // 不设置 aiError，让兜底 UI 正常展示
  } finally {
    aiLoading.value = false
  }
}

onMounted(async () => {
  const loaded = load()

  if (!loaded || !resultData.value) {
    router.push('/')
    return
  }

  // 加载测试配置以获取维度标签等信息
  try {
    testConfig.value = await loadTest(resultData.value.testId)
  } catch (e) {
    console.warn('ResultView 加载 testConfig 失败，将使用降级标签:', e)
  }

  fetchAI()
})

const handleRestart = () => {
  clear()
  if (resultData.value) {
    router.push(`/test/${resultData.value.testId}`)
  } else {
    router.push('/')
  }
}

const handleBackHome = () => {
  clear()
  router.push('/')
}
</script>

<template>
  <div class="result-view">
    <div v-if="!isValid" class="invalid">
      <span class="invalid-icon">🔄</span>
      <p>结果已失效，请重新测试</p>
      <button class="back-btn" @click="router.push('/')">返回首页</button>
    </div>

    <template v-else-if="resultData">
      <header class="result-header">
        <button class="back-btn" @click="handleBackHome">← 返回首页</button>
      </header>

      <main class="result-main">
        <div class="result-card">
          <div class="result-title-section">
            <h1 class="result-title">{{ resultData.result.title }}</h1>
            <p class="result-summary">{{ resultData.result.summary }}</p>
          </div>

          <div class="visualization-section" :class="`layout-${resultData.output.type}`">
            <div v-if="isMultiDimension" class="radar-container">
              <RadarChart :dimensions="dimensions" :scores="resultData.output.scores" />
            </div>

            <div v-else-if="isSimpleSum" class="simple-sum-container">
              <div class="score-circle">
                <span class="score-value">{{ resultData.output.score }}</span>
              </div>
              <p class="score-label">总分</p>
            </div>

            <div v-else-if="isWeightedMatch" class="weighted-match-container">
              <div class="category-list">
                <div
                  v-for="(score, category) in resultData.output.scores"
                  :key="category"
                  class="category-item"
                >
                  <ScoreBar
                    :label="category"
                    :value="score"
                    :max="maxScore"
                  />
                </div>
              </div>
              <div class="top-category">
                <span class="top-category-label">最匹配类别：</span>
                <span class="top-category-value">{{ resultData.output.topCategory }}</span>
              </div>
            </div>
          </div>

          <div class="ai-section">
            <h3 class="ai-title">AI 分析报告</h3>
            
            <div v-if="aiLoading" class="ai-loading">
              <div class="ai-spinner"></div>
              <span>AI 正在生成分析报告...</span>
            </div>

            <div v-else-if="aiError" class="ai-error">
              <span class="error-icon">⚠️</span>
              <span>{{ aiError }}</span>
              <button class="retry-btn" @click="handleRetryAI">重试</button>
            </div>

            <div v-else class="ai-content">
              <div v-if="aiFallback" class="fallback-badge">
                ⚠️ AI 生成失败，展示模板内容
              </div>
              <p>{{ aiContent }}</p>
            </div>
          </div>
        </div>

        <div class="action-buttons">
          <button class="action-btn" @click="handleRestart">再测一次</button>
          <button class="action-btn primary" @click="handleBackHome">返回首页</button>
        </div>
      </main>
    </template>
  </div>
</template>

<style scoped>
.result-view {
  min-height: 100vh;
  background: linear-gradient(180deg, #f0f5ff 0%, #fafafa 100%);
  padding-bottom: 48px;
}

.invalid {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 120px 0;
  gap: 20px;
  color: #999;
}

.invalid-icon {
  font-size: 64px;
}

.invalid p {
  margin: 0;
  font-size: 18px;
}

.back-btn {
  padding: 12px 24px;
  background: #fff;
  border: 1px solid #ddd;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  color: #666;
}

.result-header {
  padding: 20px 24px;
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.result-main {
  max-width: 800px;
  margin: 0 auto;
  padding: 32px 24px;
}

.result-card {
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
  overflow: hidden;
}

.result-title-section {
  padding: 32px;
  background: linear-gradient(135deg, var(--primary-color, #1890ff) 0%, rgba(24, 144, 255, 0.8) 100%);
  text-align: center;
  color: #fff;
}

.result-title {
  font-size: 28px;
  font-weight: 700;
  margin: 0 0 12px;
}

.result-summary {
  font-size: 16px;
  line-height: 1.6;
  margin: 0;
  opacity: 0.9;
}

.visualization-section {
  padding: 32px;
}

.radar-container {
  max-width: 400px;
  margin: 0 auto;
}

.simple-sum-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 0;
}

.score-circle {
  width: 160px;
  height: 160px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--primary-color, #1890ff) 0%, rgba(24, 144, 255, 0.6) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 30px rgba(24, 144, 255, 0.3);
}

.score-value {
  font-size: 48px;
  font-weight: 700;
  color: #fff;
}

.score-label {
  margin-top: 16px;
  font-size: 16px;
  color: #666;
}

.weighted-match-container {
  padding: 0;
}

.category-list {
  margin-bottom: 24px;
}

.top-category {
  padding: 16px;
  background: #f5f7fa;
  border-radius: 8px;
  text-align: center;
}

.top-category-label {
  font-size: 14px;
  color: #666;
}

.top-category-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--primary-color, #1890ff);
}

.ai-section {
  padding: 0 32px 32px;
}

.ai-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 16px;
  color: #1a1a1a;
}

.ai-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 0;
  gap: 16px;
  color: #999;
}

.ai-spinner {
  width: 40px;
  height: 40px;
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

.ai-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 0;
  gap: 12px;
  color: #e74c3c;
}

.retry-btn {
  padding: 10px 20px;
  background: var(--primary-color, #1890ff);
  color: #fff;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

.ai-content {
  padding: 20px;
  background: #fafafa;
  border-radius: 8px;
}

.fallback-badge {
  display: inline-block;
  padding: 6px 12px;
  background: #fff3cd;
  color: #856404;
  border-radius: 4px;
  font-size: 12px;
  margin-bottom: 12px;
}

.ai-content p {
  margin: 0;
  line-height: 1.8;
  color: #333;
}

.action-buttons {
  display: flex;
  gap: 16px;
  margin-top: 24px;
}

.action-btn {
  flex: 1;
  padding: 16px;
  border: 2px solid #ddd;
  border-radius: 10px;
  background: #fff;
  cursor: pointer;
  font-size: 16px;
  font-weight: 500;
  color: #666;
  transition: all 0.2s ease;
}

.action-btn:hover {
  border-color: var(--primary-color, #1890ff);
  color: var(--primary-color, #1890ff);
}

.action-btn.primary {
  background: var(--primary-color, #1890ff);
  border-color: var(--primary-color, #1890ff);
  color: #fff;
}

.action-btn.primary:hover {
  opacity: 0.9;
}
</style>
