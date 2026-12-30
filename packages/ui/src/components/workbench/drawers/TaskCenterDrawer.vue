<script setup lang="ts">
import { computed } from 'vue';
import { ArrowRight, BrainCircuit, Clock3, NotebookPen, Zap } from 'lucide-vue-next';
import { AervoxButton, AervoxCard, AervoxDialog } from '../../../primitives';
import ExtensionSlot from '../../extension/ExtensionSlot.vue';
import { useWorkbenchContext } from '../../../composables/workbench-context';

const { layout, cards, timer } = useWorkbenchContext();
const { taskCenterOpen, openTool, openSettingsCategory } = layout;

const tasks = computed(() => [
  {
    id: 'diary', title: '今日日记', icon: NotebookPen,
    status: cards.todayDiary.value?.content ? '已写好' : '待记录',
    complete: Boolean(cards.todayDiary.value?.content),
    action: '查看日记', open: () => openTool('diary'),
  },
  {
    id: 'timer', title: '专注计时', icon: Clock3,
    status: timer.timerSummary.value,
    complete: timer.timerStatus.value === 'complete',
    action: timer.focusSessionAction.value,
    open() {
      openTool('timer');
      timer.startTimer();
    },
  },
  {
    id: 'proactive', title: '主动陪伴', icon: BrainCircuit,
    action: '管理提醒', open: () => openSettingsCategory('proactive'),
  },
]);

function openTask(open: () => void) {
  taskCenterOpen.value = false;
  open();
}
</script>

<template>
  <AervoxDialog v-model="taskCenterOpen" title="任务中心" :icon="Zap" size="lg">
    <div class="task-card-grid">
      <ExtensionSlot name="taskcenter:cards" />
      <AervoxCard v-for="task in tasks" :key="task.id" as="div" class="task-summary-card">
        <div class="task-card-header">
          <div class="task-card-icon" :class="task.id + '-icon'">
            <component :is="task.icon" :size="20" />
          </div>
          <div class="task-card-meta">
            <h4>{{ task.title }}</h4>
            <span v-if="task.status" class="aervox-badge task-status-tag"
              :class="{ 'tag-success': task.complete, 'tag-running': task.id === 'timer' && timer.timerRunning.value }">
              {{ task.status }}
            </span>
          </div>
        </div>
        <div class="task-card-actions">
          <AervoxButton variant="secondary" type="button" class="task-link-btn" @click="openTask(task.open)">
            <span>{{ task.action }}</span>
            <ArrowRight :size="14" />
          </AervoxButton>
        </div>
      </AervoxCard>
    </div>
  </AervoxDialog>
</template>
