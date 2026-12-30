<script setup lang="ts">
import { AervoxButton, AervoxCard, AervoxNavDialog } from '../../../primitives';
import {
  Check,
  History,
  NotebookPen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  TimerReset,
  LayoutGrid,
} from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { todayLocalDate } from '../../../composables/useWorkbenchCards';
import { renderMarkdown } from '../../../utils/markdown';
import FocusPresets from '../FocusPresets.vue';
import { DIAL_RADIUS, DIAL_CIRCUMFERENCE } from '../../../composables/useWorkbenchTimer';

const { layout, timer, cards } = useWorkbenchContext();
const {
  toolsOpen,
  activeToolView,
  toolsNavItems,
  switchToolView,
  historyOpen,
} = layout;

const {
  timerMinutes,
  timerRunning,
  timerStatus,
  timerLabel,
  timerAction,
  timerDialRef,
  isDraggingDial,
  formattedTime,
  timerArcDashoffset,
  thumbAngle,
  toggleTimer,
  resetTimer,
  handleDialPointerDown,
  handleDialPointerMove,
  handleDialPointerUp,
  handleDialKey,
} = timer;

const {
  todos,
  newTodo,
  unfinishedTodos,
  completedTodoCount,
  syncGoals,
  syncReviewCount,
  syncedTodoCount,
  goalBusyId,
  addTodo,
  completeGoalFromTodo,
  toggleGoalPausedFromTodo,
  openDiary,
  diaryDate,
  diaryLoading,
  diaryWriting,
  diaryHistoryError,
  loadDiaryHistory,
  viewingDiary,
  diaryHistory,
  diaryBusy,
  diaryError,
  diaryDisplayContent,
  generateDiaryNow,
  selectDiaryDate,
  completeReview,
  reviewBusyId,
  reviewError,
} = cards;

function openHistoryView() {
  toolsOpen.value = false;
  historyOpen.value = true;
}
</script>

<template>
  <AervoxNavDialog
    v-model="toolsOpen"
    title="工具管理"
    :icon="LayoutGrid"
    :items="toolsNavItems"
    :active-key="activeToolView"
    :detail-key="activeToolView"
    :content-centered="activeToolView === 'timer'"
    nav-aria-label="工具导航"
    custom-class="tools-dialog"
    @update:active-key="switchToolView($event as any)"
  >
    <template #content>
      <template v-if="activeToolView === 'todo'">

          <form class="todo-form" @submit.prevent="addTodo">
            <label class="sr-only" for="new-todo">添加待办</label>
            <input class="aervox-field" id="new-todo" v-model="newTodo" placeholder="添加一件小事" />
            <AervoxButton variant="ghost" icon-only type="submit" aria-label="添加待办"><Plus :size="20" /></AervoxButton>
          </form>
          <div class="todo-summary">
            已完成 {{ completedTodoCount }} 件 · 待完成 {{ unfinishedTodos.length + syncedTodoCount }} 件（含学习同步）
          </div>
          <div class="todo-list">
            <label v-for="todo in todos" :key="todo.id" class="todo-item" :class="{ done: todo.done }">
              <input class="aervox-checkbox" v-model="todo.done" type="checkbox" />
              <span>{{ todo.text }}</span>
              <Check v-if="todo.done" :size="18" />
            </label>
            <p v-if="todos.length === 0" class="drawer-empty">暂无待办</p>
          </div>

          <!-- 学习同步：进行中目标 + 到期复习 -->
          <div v-if="syncGoals.length > 0 || syncReviewCount > 0" class="settings-section" style="margin-top: 18px;">
            <p v-if="cards.syncError?.value" class="drawer-error" role="alert">{{ cards.syncError?.value }}</p>
            <h4>学习同步 <small>{{ syncedTodoCount }}</small></h4>
            <ul class="tool-list">
              <li v-for="goal in syncGoals" :key="goal.id">
                <label class="todo-item" :class="{ done: goal.status === 'completed' }">
                  <input class="aervox-checkbox"
                    type="checkbox"
                    :disabled="goalBusyId === goal.id"
                    @change="completeGoalFromTodo(goal.id)"
                  />
                  <span>目标：{{ goal.topic }} · {{ goal.availableMinutes }} 分钟/天</span>
                </label>
                <div class="goal-actions">
                  <AervoxButton variant="secondary" v-if="goal.status === 'active'" type="button" :disabled="goalBusyId === goal.id" @click="toggleGoalPausedFromTodo(goal.id, 'paused')">
                    <Pause :size="14" />暂停
                  </AervoxButton>
                  <AervoxButton variant="secondary" v-else type="button" :disabled="goalBusyId === goal.id" @click="toggleGoalPausedFromTodo(goal.id, 'active')">
                    <Play :size="14" />继续
                  </AervoxButton>
                </div>
              </li>
              <li v-for="item in cards.dueReviews.value" :key="item.id">
                <label class="todo-item">
                  <input class="aervox-checkbox"
                    type="checkbox"
                    :disabled="reviewBusyId === item.id"
                    @change="completeReview(item.id, true)"
                  />
                  <span>复习：知识点 #{{ item.knowledgeId }} · 间隔 {{ item.intervalDays }} 天</span>
                </label>
                <div class="goal-actions">
                  <AervoxButton variant="secondary" type="button" :disabled="reviewBusyId === item.id" @click="completeReview(item.id, false)">
                    <RotateCcw :size="14" />忘了
                  </AervoxButton>
                </div>
              </li>
            </ul>
            <p v-if="reviewError" class="drawer-empty" role="alert">{{ reviewError }}</p>
          </div>
        </template>

        <template v-else-if="activeToolView === 'timer'">
          <div class="timer-panel" :data-status="timerStatus">
            <div
              class="timer-dial-wrapper"
              :class="{ running: timerStatus !== 'idle', dragging: isDraggingDial }"
              :role="timerStatus === 'idle' ? 'slider' : 'timer'"
              :aria-label="timerStatus === 'idle' ? '专注时长' : formattedTime"
              :aria-valuemin="timerStatus === 'idle' ? 1 : undefined"
              :aria-valuemax="timerStatus === 'idle' ? 60 : undefined"
              :aria-valuenow="timerStatus === 'idle' ? timerMinutes : undefined"
              :aria-valuetext="timerStatus === 'idle' ? timerMinutes + ' 分钟' : undefined"
              :tabindex="timerStatus === 'idle' ? 0 : undefined"
              @keydown="handleDialKey"
              @pointerdown="handleDialPointerDown"
              @pointermove="handleDialPointerMove"
              @lostpointercapture="handleDialPointerUp"
            >
              <svg
                ref="timerDialRef"
                class="timer-dial-svg"
                viewBox="0 0 200 200"
                aria-hidden="true"
              >
                <circle
                  class="timer-dial-track"
                  cx="100"
                  cy="100"
                  :r="DIAL_RADIUS"
                />
                <circle
                  class="timer-dial-progress"
                  cx="100"
                  cy="100"
                  :r="DIAL_RADIUS"
                  :stroke-dasharray="DIAL_CIRCUMFERENCE"
                  :stroke-dashoffset="timerArcDashoffset"
                />
                <g
                  v-if="timerStatus === 'idle'"
                  class="timer-dial-thumb-group"
                  :style="{ transform: `rotate(${thumbAngle}deg)` }"
                >
                  <circle
                    class="timer-dial-thumb-halo"
                    cx="180"
                    cy="100"
                    r="13"
                  />
                  <circle
                    class="timer-dial-thumb"
                    cx="180"
                    cy="100"
                    r="7.5"
                  />
                </g>
              </svg>
              <div class="timer-dial-center">
                <strong>{{ formattedTime }}</strong>
                <small>{{ timerLabel }}</small>
              </div>
            </div>

            <p v-if="timerStatus === 'complete'" class="timer-guide-text" role="status">这一段结束了，休息一下吧</p>

            <FocusPresets v-else-if="!timerRunning" />

            <div class="timer-actions">
              <AervoxButton variant="primary" type="button" @click="toggleTimer">
                <Pause v-if="timerRunning" :size="20" />
                <Play v-else :size="20" />
                {{ timerAction }}
              </AervoxButton>
              <AervoxButton variant="secondary" type="button" @click="resetTimer">
                <TimerReset :size="20" />
                重置
              </AervoxButton>
            </div>
          </div>
        </template>

        <template v-else-if="activeToolView === 'history'">
          <div class="diary-actions">
            <AervoxButton variant="primary" type="button" class="diary-generate-btn" @click="openHistoryView">
              <History :size="16" />
              <span>查看对话记录</span>
            </AervoxButton>
          </div>
        </template>

        <template v-else-if="activeToolView === 'diary'">
          <p class="drawer-intro">{{ layout.companionDisplayName.value }}可以把今天的聊天、笔记和一起做过的事写成日记。</p>
          <div class="diary-actions">
            <AervoxButton v-if="diaryDate !== todayLocalDate()" variant="secondary" type="button" @click="openDiary">返回今天</AervoxButton>
            <AervoxButton v-if="diaryError && !viewingDiary" variant="secondary" type="button" @click="selectDiaryDate(diaryDate)">重新读取</AervoxButton>
            <AervoxButton v-else-if="diaryDate === todayLocalDate() && !diaryLoading" variant="primary" type="button" class="diary-generate-btn" :disabled="diaryBusy" @click="generateDiaryNow">
              <NotebookPen :size="16" />
              <span>{{ diaryWriting ? '正在写日记…' : (viewingDiary ? '重写今天的日记' : '写今日日记') }}</span>
            </AervoxButton>
          </div>
          <p v-if="diaryLoading" class="drawer-empty" role="status">正在读取日记…</p>
          <p v-if="diaryError" class="drawer-empty" role="alert">{{ diaryError }}</p>
          <AervoxCard as="article" v-if="viewingDiary" class="diary-card">
            <header class="diary-head">
              <strong>{{ viewingDiary.title }}</strong>
              <small class="diary-meta">{{ viewingDiary.localDate }} · {{ viewingDiary.generatedBy === 'template' ? '模板生成' : '模型生成' }}</small>
            </header>
            <div class="markdown-body diary-body" v-html="renderMarkdown(diaryDisplayContent)" />
          </AervoxCard>
          <p v-else-if="!diaryBusy && !diaryError" class="drawer-empty">今天还没有日记。</p>
          <p v-if="diaryHistoryError" role="alert">{{ diaryHistoryError }}
            <AervoxButton variant="ghost" type="button" @click="loadDiaryHistory">重试</AervoxButton>
          </p>

          <div v-if="diaryHistory.length > 0" class="settings-section" style="margin-top: 20px;">
            <h4>历史日记 <small>{{ diaryHistory.length }}</small></h4>
            <ul class="diary-history-list">
              <li v-for="item in diaryHistory" :key="item.localDate">
                <AervoxButton variant="secondary" type="button" :disabled="diaryWriting" :class="{ active: viewingDiary?.localDate === item.localDate }" @click="selectDiaryDate(item.localDate)">
                  <span class="diary-history-date">{{ item.localDate }}</span>
                  <span class="diary-history-title">{{ item.title }}</span>
                </AervoxButton>
              </li>
            </ul>
          </div>
        </template>
      </template>
    </AervoxNavDialog>
  </template>

