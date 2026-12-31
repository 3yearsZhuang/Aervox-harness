<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ArrowRight, BookOpen, Check, CircleAlert, Grid2X2, MessagesSquare, RefreshCw, Sun } from 'lucide-vue-next';
import { AervoxButton, AervoxDialog } from '../../../primitives';
import WorkbenchExtensions from '../WorkbenchExtensions.vue';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { useWorkbenchNavigation } from '../../../composables/useWorkbenchNavigation';

const { layout, cards, sessions, openCommandPalette } = useWorkbenchContext();
const { taskCenterOpen } = layout;
const { attention, find } = useWorkbenchNavigation();
const {
  visible, history, loading, loaded, error, selected, knowledge, readError, reading, busy,
  pending, receipt, reviewError, reviewBusyId, hasHidden, read, grade, retry, closeDetail, refresh, hide, showAll,
} = cards.reviews;
const limit = ref(10);
const date = ref('');
const recent = computed(() => history.value.filter(item => item.id !== receipt.value?.completed.id));

function when(timestamp: string, zone?: string) {
  try {
    return new Date(timestamp).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', timeZone: zone });
  } catch {
    return timestamp.slice(0, 10);
  }
}
watch(taskCenterOpen, open => {
  if (!open) { closeDetail(); return; }
  if (layout.extensionsOpen.value) return;
  date.value = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
  limit.value = 10;
  void refresh();
}, { immediate: true });

function returnToRequest() {
  layout.closePanels();
  if (layout.workbenchMode.value === 'window') layout.studio.open('thread');
  if (layout.workbenchMode.value === 'companion') layout.companionCardsOpen.value = true;
}
</script>

<template>
  <WorkbenchExtensions v-if="layout.extensionsOpen.value" />
  <AervoxDialog v-else v-model="taskCenterOpen" title="今日" :subtitle="date" :icon="Sun" custom-class="workbench-today" size="md">
    <div class="today-list">
      <div v-if="attention" class="today-row">
        <MessagesSquare :size="18" />
        <div><strong>{{ attention }}</strong><small>{{ sessions.activeSession.value?.title || '当前对话' }}</small></div>
        <AervoxButton variant="secondary" @click="returnToRequest">查看<ArrowRight :size="15" /></AervoxButton>
      </div>
      <div v-if="reviewError && pending" class="today-row" role="alert">
        <CircleAlert :size="18" /><div>{{ reviewError }}<small>{{ pending.isCorrect ? '记得' : '还需复习' }}</small></div>
        <AervoxButton :disabled="!!reviewBusyId" @click="retry">重试原自评</AervoxButton>
      </div>
      <div v-if="reviewBusyId" role="status">正在保存自评…</div>
      <div v-if="receipt" class="today-row" role="status">
        <Check :size="18" /><div><strong>已复习 · {{ receipt.completed.completionIsCorrect ? '记得' : '还需复习' }}</strong>
          <small>下次复习 · {{ when(receipt.nextReview.dueAt, receipt.nextReview.timezoneSnapshot) }}</small></div>
      </div>
      <p v-if="loading" role="status">正在读取复习安排…</p>
      <div v-else-if="error || !loaded" class="today-row" role="alert">
        <CircleAlert :size="18" /><div>暂时无法读取复习安排</div>
        <AervoxButton variant="secondary" :icon="RefreshCw" @click="refresh">重试</AervoxButton>
      </div>
      <template v-else>
        <template v-if="selected && !pending">
          <section class="today-detail">
            <small>本机复习安排 · {{ when(selected.dueAt, selected.timezoneSnapshot) }} 到期</small>
            <p v-if="reading" role="status">正在读取知识内容…</p>
            <div v-else-if="readError" role="alert">{{ readError }}
              <AervoxButton variant="ghost" @click="read(selected)">重试</AervoxButton>
            </div>
            <p v-else-if="knowledge" class="today-concept">{{ knowledge.concept }}</p>
            <div class="today-actions">
              <AervoxButton variant="ghost" @click="closeDetail">返回</AervoxButton>
              <template v-if="knowledge">
                <AervoxButton variant="secondary" :disabled="busy" @click="grade(false)">还需复习</AervoxButton>
                <AervoxButton variant="primary" :disabled="busy" @click="grade(true)">记得</AervoxButton>
              </template>
            </div>
          </section>
        </template>
        <template v-else-if="!pending">
          <template v-if="visible.length">
            <h3>到期复习 · {{ visible.length }}</h3>
            <div v-for="(item, index) in visible.slice(0, limit)" :key="item.id" class="today-row">
              <BookOpen :size="17" />
              <div><strong>知识复习 {{ index + 1 }}</strong>
                <small>本机复习安排 · {{ when(item.dueAt, item.timezoneSnapshot) }} 到期</small></div>
              <div class="today-actions">
                <AervoxButton variant="ghost" @click="hide(item.id)">暂时收起</AervoxButton>
                <AervoxButton variant="primary" @click="read(item)">复习</AervoxButton>
              </div>
            </div>
            <AervoxButton v-if="visible.length > limit" variant="ghost" @click="limit += 10">显示更多</AervoxButton>
          </template>
          <p v-else-if="!attention && !receipt" role="status">{{ hasHidden ? '到期复习已收起' : '今天没有待处理的事' }}</p>
          <AervoxButton v-if="hasHidden" variant="ghost" @click="showAll">重新显示已收起的复习</AervoxButton>
        </template>
        <details v-if="recent.length && !selected">
          <summary>最近复习</summary>
          <div v-for="item in recent" :key="item.id" class="today-row">
            <div>{{ item.completionIsCorrect === true ? '记得' : item.completionIsCorrect === false ? '还需复习' : '未记录自评' }}
              <small v-if="item.updatedAt">{{ when(item.updatedAt) }} 复习</small></div>
            <small v-if="item.nextReview">下次 · {{ when(item.nextReview.dueAt, item.nextReview.timezoneSnapshot) }}</small>
          </div>
        </details>
      </template>
      <AervoxButton v-if="openCommandPalette && !selected" class="today-more" variant="ghost" :icon="Grid2X2"
        @click="find('tools')">全部工具</AervoxButton>
    </div>
  </AervoxDialog>
</template>

<style scoped>
.today-list { display: flex; flex-direction: column; gap: 13px; font-size: 14px; color: var(--text-primary); }
.today-list h3,.today-list small,.today-list summary { color: var(--text-secondary); font-size: 13px; margin: 0; font-weight: 400; }
.today-list small { display: block; line-height: 1.65; margin-top: 3px; }
.today-list summary { cursor: pointer; padding-block: 10px; }
.today-list > p { text-align: center; margin: 22px 0; color: var(--text-secondary); }
.today-row,.today-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.today-row { border-radius: 16px; padding: 14px; background: var(--bg-main); }
.today-row > svg { color: var(--accent); }
.today-row > div:first-of-type { flex: 1; min-width: min(100%, 145px); overflow-wrap: anywhere; }
.today-row > .today-actions,.today-actions > :nth-child(2) { margin-left: auto; }
.today-row strong { font-weight: 550; }
.today-concept { font-size: 18px; line-height: 1.8; white-space: pre-wrap; overflow-wrap: anywhere; }
.today-actions { gap: 6px; }
.today-more { align-self: flex-end; }
@media (max-width: 440px) { .today-list :deep(.aervox-btn) { min-height: 44px; padding-inline: 12px; } }
</style>
