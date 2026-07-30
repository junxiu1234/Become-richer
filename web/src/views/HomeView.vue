<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { loadTestIndex, isConfigLoaderError } from '../engine/configLoader'
import type { TestIndexEntry } from '../engine/types'
import TestCard from '../components/TestCard.vue'

const router = useRouter()
const tests = ref<TestIndexEntry[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

const handleCardClick = (testId: string) => {
  router.push(`/test/${testId}`)
}

onMounted(async () => {
  try {
    const index = await loadTestIndex()
    tests.value = index.tests
    error.value = null
  } catch (e) {
    if (isConfigLoaderError(e)) {
      error.value = `加载测试列表失败: ${e.message}`
    } else {
      error.value = '加载测试列表失败，请稍后重试'
    }
    console.error('HomeView loadTestIndex error:', e)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="home-view">
    <header class="header">
      <div class="logo">AI 测评引擎</div>
      <div class="tagline">探索自我，发现潜能</div>
    </header>

    <main class="main">
      <div v-if="loading" class="loading">
        <div class="spinner"></div>
        <span>加载测试列表...</span>
      </div>

      <div v-else-if="error" class="error">
        <span class="error-icon">⚠️</span>
        <span>{{ error }}</span>
      </div>

      <div v-else-if="tests.length === 0" class="empty">
        <span class="empty-icon">📝</span>
        <p>暂无可用测试</p>
        <p class="hint">请在 tests/ 目录下添加测试配置文件</p>
      </div>

      <div v-else class="grid">
        <div
          v-for="test in tests"
          :key="test.id"
          class="grid-item"
          @click="handleCardClick(test.id)"
        >
          <TestCard :test="test" />
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.home-view {
  min-height: 100vh;
  background: linear-gradient(180deg, #f0f5ff 0%, #fafafa 100%);
}

.header {
  text-align: center;
  padding: 48px 24px 32px;
}

.logo {
  font-size: 32px;
  font-weight: 700;
  color: #1a1a1a;
  margin-bottom: 8px;
}

.tagline {
  font-size: 16px;
  color: #666;
}

.main {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px 48px;
}

.loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
  gap: 16px;
}

.spinner {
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

.error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
  gap: 16px;
  color: #e74c3c;
}

.error-icon {
  font-size: 48px;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 80px 0;
  gap: 12px;
  color: #999;
}

.empty-icon {
  font-size: 64px;
}

.empty p {
  margin: 0;
  font-size: 16px;
}

.empty .hint {
  font-size: 14px;
  color: #bbb;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 24px;
}

.grid-item {
  animation: fadeInUp 0.4s ease-out forwards;
  opacity: 0;
}

.grid-item:nth-child(1) {
  animation-delay: 0.05s;
}

.grid-item:nth-child(2) {
  animation-delay: 0.1s;
}

.grid-item:nth-child(3) {
  animation-delay: 0.15s;
}

.grid-item:nth-child(4) {
  animation-delay: 0.2s;
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
