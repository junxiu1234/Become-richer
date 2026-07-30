<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  label: string
  value: number
  max?: number
}>()

const maxValue = computed(() => props.max || 100)
const percentage = computed(() => Math.min((props.value / maxValue.value) * 100, 100))
</script>

<template>
  <div class="score-bar">
    <div class="bar-header">
      <span class="bar-label">{{ label }}</span>
      <span class="bar-value">{{ value }}</span>
    </div>
    <div class="bar-track">
      <div class="bar-fill" :style="{ width: percentage + '%' }"></div>
    </div>
  </div>
</template>

<style scoped>
.score-bar {
  margin-bottom: 16px;
}

.bar-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

.bar-label {
  font-size: 14px;
  color: #666;
}

.bar-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--primary-color, #1890ff);
}

.bar-track {
  height: 8px;
  background: #f0f0f0;
  border-radius: 4px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  background: var(--primary-color, #1890ff);
  border-radius: 4px;
  transition: width 0.6s ease;
}
</style>
