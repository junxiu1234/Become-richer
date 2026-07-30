<script setup lang="ts">
import type { Question } from '../engine/types'
import SingleChoice from './SingleChoice.vue'

const props = defineProps<{
  question: Question
  selectedId?: string
  questionIndex?: number
}>()

const emit = defineEmits<{
  answer: [questionId: string, optionId: string]
}>()

const handleSelect = (optionId: string) => {
  emit('answer', props.question.id, optionId)
}
</script>

<template>
  <div class="question-card">
    <div class="question-header">
      <span class="question-number">Q{{ (questionIndex ?? 0) + 1 }}</span>
      <span class="question-type">{{ question.type === 'single' ? '单选题' : '多选题' }}</span>
    </div>
    <div class="question-body">
      <p class="question-text">{{ question.text }}</p>
      <SingleChoice
        :options="question.options"
        :selected-id="selectedId"
        @select="handleSelect"
      />
    </div>
  </div>
</template>

<style scoped>
.question-card {
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.06);
  overflow: hidden;
}

.question-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  background: linear-gradient(90deg, var(--primary-color, #1890ff) 0%, rgba(24, 144, 255, 0.8) 100%);
}

.question-number {
  font-size: 18px;
  font-weight: 700;
  color: #fff;
}

.question-type {
  font-size: 12px;
  padding: 4px 12px;
  background: rgba(255, 255, 255, 0.25);
  color: #fff;
  border-radius: 12px;
}

.question-body {
  padding: 24px;
}

.question-text {
  font-size: 18px;
  font-weight: 500;
  color: #1a1a1a;
  margin: 0 0 24px;
  line-height: 1.6;
}
</style>
