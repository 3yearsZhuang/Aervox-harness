<script setup lang="ts">
import { AervoxButton, AervoxCard, AervoxDialog } from '../../../primitives';
import {
  Check,
  BookOpen,
  NotebookPen,
  Pause,
  Play,
  Plus,
  TimerReset,
} from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { todayLocalDate } from '../../../composables/useWorkbenchCards';
import { renderMarkdown } from '../../../utils/markdown';
import WorkbenchSummary from '../WorkbenchSummary.vue';
import FocusPresets from '../FocusPresets.vue';
import { DIAL_RADIUS, DIAL_CIRCUMFERENCE } from '../../../composables/useWorkbenchTimer';

const { layout, timer, cards } = useWorkbenchContext();
const {
  toolsOpen,
  activeToolView,
  toolsNavItems,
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
} = cards;

</script>

<template>
  <AervoxDialog v-model="toolsOpen" :title="toolsNavItems.find(item => item.id === activeToolView)?.label"
    :icon="toolsNavItems.find(item => item.id === activeToolView)?.icon"
    custom-class="workbench-tool" size="md">
      <template v-if="activeToolView === 'todo'">

          <form class="todo-form" @submit.prevent="addTodo">
            <label class="sr-only" for="new-todo">添加待办</label>
            <input class="aervox-field" id="new-todo" v-model="newTodo" placeholder="添加一件小事" />
            <AervoxButton variant="ghost" icon-only type="submit" aria-label="添加待办"><Plus :size="20" /></AervoxButton>
          </form>
          <WorkbenchSummary v-if="todos.length || syncedTodoCount" class="todo-summary" label="待办进度" :items="[
            { label: '待完成', value: unfinishedTodos.length + syncedTodoCount },
            { label: '已完成', value: completedTodoCount },
          ]" />
          <div class="todo-list">
            <label v-for="todo in todos" :key="todo.id" class="todo-item" :class="{ done: todo.done }">
              <input class="aervox-checkbox" v-model="todo.done" type="checkbox" />
              <span>{{ todo.text }}</span>
              <Check v-if="todo.done" :size="18" />
            </label>
            <p v-if="todos.length === 0 && !syncedTodoCount" class="drawer-empty">暂无待办</p>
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
              <li v-if="syncReviewCount">
                <AervoxButton variant="secondary" :icon="BookOpen" @click="layout.openTaskCenter()">到期复习 · {{ syncReviewCount }}</AervoxButton>
              </li>
            </ul>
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

        <template v-else-if="activeToolView === 'diary'">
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
  </AervoxDialog>
</template>

