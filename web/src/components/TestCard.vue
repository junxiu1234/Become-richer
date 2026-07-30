<script setup lang="ts">
import type { TestIndexEntry } from '../engine/types'

defineProps<{
  test: TestIndexEntry
}>()

const formatDuration = (minutes?: number): string => {
  if (!minutes) return '约 5 分钟'
  if (minutes < 60) return `约 ${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return mins > 0 ? `约 ${hours} 小时 ${mins} 分钟` : `约 ${hours} 小时`
}
</script>

<template>
  <div class="test-card" :key="test.id">
    <div class="cover-wrapper">
      <img
        v-if="test.cover"
        :src="test.cover"
        :alt="test.title as string"
        class="cover"
      />
      <div v-else class="cover-placeholder">
        <span class="cover-icon">📋</span>
      </div>
    </div>
    <div class="content">
      <h3 class="title">{{ test.title }}</h3>
      <p v-if="test.subtitle" class="subtitle">{{ test.subtitle }}</p>
      <p v-if="test.description" class="description">{{ test.description }}</p>
      <div class="tags" v-if="test.tags && test.tags.length">
        <span v-for="tag in test.tags" :key="tag" class="tag">{{ tag }}</span>
      </div>
      <div class="footer">
        <span class="duration">{{ formatDuration(test.duration) }}</span>
        <span class="arrow">→</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.test-card {
  background: #fff;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.test-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.cover-wrapper {
  width: 100%;
  height: 160px;
  overflow: hidden;
  position: relative;
}

.cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.cover-icon {
  font-size: 48px;
  opacity: 0.6;
}

.content {
  padding: 16px;
}

.title {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 8px;
  color: #1a1a1a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.subtitle {
  font-size: 14px;
  color: #666;
  margin: 0 0 8px;
}

.description {
  font-size: 13px;
  color: #888;
  margin: 0 0 12px;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.tag {
  font-size: 12px;
  padding: 3px 8px;
  background: #f0f4f8;
  color: #5a6c7d;
  border-radius: 4px;
}

.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.duration {
  font-size: 13px;
  color: #999;
}

.arrow {
  font-size: 16px;
  color: var(--primary-color, #1890ff);
  font-weight: bold;
}
</style>
