<script setup lang="ts">
import type { Option } from '../engine/types'

defineProps<{
  options: Option[]
  selectedId?: string
}>()

const emit = defineEmits<{
  select: [optionId: string]
}>()

const handleSelect = (optionId: string) => {
  emit('select', optionId)
}
</script>

<template>
  <div class="single-choice">
    <button
      v-for="option in options"
      :key="option.id"
      :class="['option', { selected: selectedId === option.id }]"
      @click="handleSelect(option.id)"
    >
      <span class="option-id">{{ option.id }}</span>
      <span class="option-text">{{ option.text }}</span>
      <span v-if="selectedId === option.id" class="check-icon">✓</span>
    </button>
  </div>
</template>

<style scoped>
.single-choice {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.option {
  display: flex;
  align-items: center;
  padding: 16px 20px;
  background: #fafafa;
  border: 2px solid transparent;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
  text-align: left;
}

.option:hover {
  background: #f0f4f8;
  border-color: rgba(24, 144, 255, 0.3);
}

.option.selected {
  background: #e6f7ff;
  border-color: var(--primary-color, #1890ff);
}

.option-id {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #e8e8e8;
  border-radius: 50%;
  font-size: 14px;
  font-weight: 600;
  color: #666;
  margin-right: 16px;
  flex-shrink: 0;
}

.option.selected .option-id {
  background: var(--primary-color, #1890ff);
  color: #fff;
}

.option-text {
  flex: 1;
  font-size: 15px;
  color: #333;
  line-height: 1.5;
}

.check-icon {
  color: var(--primary-color, #1890ff);
  font-size: 18px;
  font-weight: bold;
  margin-left: 12px;
}
</style>
