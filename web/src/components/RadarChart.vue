<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import * as echarts from 'echarts'

const props = defineProps<{
  dimensions: { id: string; label: string }[]
  scores: Record<string, number>
}>()

const chartRef = ref<HTMLDivElement | null>(null)
let chartInstance: echarts.ECharts | null = null

const option = computed(() => {
  const indicator = props.dimensions.map((d) => ({
    name: d.label,
    max: Math.max(...Object.values(props.scores), 10),
  }))

  const values = props.dimensions.map((d) => props.scores[d.id] || 0)

  return {
    radar: {
      indicator,
      shape: 'polygon',
      splitNumber: 5,
      axisName: {
        color: '#666',
        fontSize: 13,
      },
      splitLine: {
        lineStyle: {
          color: ['#e8e8e8', '#d0d0d0', '#b8b8b8', '#a0a0a0', '#888888'],
        },
      },
      splitArea: {
        show: true,
        areaStyle: {
          color: ['#fff', '#fafafa', '#f5f5f5', '#f0f0f0', '#ebebeb'],
        },
      },
      axisLine: {
        lineStyle: {
          color: '#ddd',
        },
      },
    },
    series: [
      {
        type: 'radar',
        data: [
          {
            value: values,
            name: '得分',
            areaStyle: {
              color: 'rgba(24, 144, 255, 0.2)',
            },
            lineStyle: {
              color: '#1890ff',
              width: 2,
            },
            itemStyle: {
              color: '#1890ff',
            },
          },
        ],
      },
    ],
  }
})

onMounted(() => {
  if (chartRef.value) {
    chartInstance = echarts.init(chartRef.value)
    chartInstance.setOption(option.value)
  }
})

// 当 props 变化时更新图表
watch(option, (newOption) => {
  chartInstance?.setOption(newOption)
})

onUnmounted(() => {
  chartInstance?.dispose()
})
</script>

<template>
  <div ref="chartRef" class="radar-chart"></div>
</template>

<style scoped>
.radar-chart {
  width: 100%;
  height: 320px;
}
</style>
