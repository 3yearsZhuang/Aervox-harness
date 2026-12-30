<script setup lang="ts">
import { Check, Pause, Play } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../composables/workbench-context';

const { layout, timer } = useWorkbenchContext();
const { formattedTime, timerRunning, timerStatus, timerSummary, timerRatio, timerAction, toggleTimer } = timer;
</script>

<template>
  <div class="focus-control" :data-status="timerStatus" role="group" aria-label="专注计时">
    <button class="win-clock" type="button" aria-label="查看专注计时" :aria-description="timerSummary" :title="timerSummary" @click="layout.openTool('timer')">
      <Check v-if="timerStatus === 'complete'" :size="16" aria-hidden="true" />
      <i v-else-if="layout.workbenchMode.value === 'window'" class="window-cat-asleep" aria-hidden="true" />
      <svg v-else viewBox="0 0 20 20" aria-hidden="true">
        <circle cx="10" cy="10" r="8" opacity=".28" />
        <circle cx="10" cy="10" r="8" pathLength="1" stroke-dasharray="1" :stroke-dashoffset="1 - timerRatio" />
      </svg>
      {{ timerStatus === 'complete' ? '已完成' : formattedTime }}
    </button>
    <button type="button" class="focus-toggle" :aria-label="timerAction" :title="timerAction" @click="toggleTimer">
      <component :is="timerRunning ? Pause : Play" :size="14" fill="currentColor" aria-hidden="true" />
    </button>
    <span class="sr-only" role="status">{{ timer.timerLabel.value }}</span>
  </div>
</template>
