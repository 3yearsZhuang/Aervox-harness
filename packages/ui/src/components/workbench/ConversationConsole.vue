<script setup lang="ts">
import TurnRetryAction from './TurnRetryAction.vue';
import ConversationHistoryStatus from './ConversationHistoryStatus.vue';
import WindowStudio from './window/WindowStudio.vue';
import { AervoxButton, AervoxCard, AervoxDialog } from '../../primitives';
import { computed, ref, watch } from 'vue';
import { CalendarDays, ChevronDown, ChevronRight, ChevronUp, History, ListTodo, MessagesSquare, MoreHorizontal, NotebookPen } from 'lucide-vue-next';
import ExtensionSlot from '../extension/ExtensionSlot.vue';
import ToolApprovalCard from './ToolApprovalCard.vue';
import TurnDiagnostics from './TurnDiagnostics.vue';
import { useWorkbenchContext } from '../../composables/workbench-context';
import { renderMarkdown } from '../../utils/markdown';

const { layout, conversation, sessions, openCommandPalette } = useWorkbenchContext();
const { companionDisplayName, historyOpen } = layout;
const {
  consoleCollapsed,
  collapsedSummaryText,
  storyViewport,
  latestAssistantLine,
  novelStreamingText,
  novelIndex,
  novelDisplayText,
  novelSentences,
  hasQueuedSentence,
  queuedSentenceCount,
  showNextSentence,
} = conversation;
const isGreeting = computed(() => conversation.story.value.length === 1
  && latestAssistantLine.value?.state !== 'streaming' && !latestAssistantLine.value?.readOnly);
watch(() => conversation.pendingApproval?.value, approval => {
  if (!approval) return;
  consoleCollapsed.value = false;
  storyViewport.value?.querySelector('.tool-approval-card')?.scrollIntoView({ block: 'nearest' });
}, { flush: 'post' });
const summary = computed(() => {
  if (conversation.activeQuestion?.value) return '等你回答上方的问题';
  if (conversation.pendingApproval?.value) return '有一项操作需要你确认';
  if (latestAssistantLine.value?.state === 'stopped' && !latestAssistantLine.value.text) return '已停止回复';
  return collapsedSummaryText.value;
});
const todayOpen = ref(false);
function closeToday() {
  todayOpen.value = false;
}
const recordsOpen = ref(false);
const showRecords = computed(() => recordsOpen.value || conversation.historyLoading?.value
  || conversation.historyError?.value || conversation.historyIncomplete?.value);
watch(() => sessions?.activeSession?.value?.id, () => { recordsOpen.value = false; });
</script>

<template>
  <WindowStudio v-if="layout.workbenchMode?.value === 'window'" />
  <AervoxCard v-else as="section" class="message-panel companion-panel" :class="{ collapsed: consoleCollapsed }" aria-label="助手对话">
    <ExtensionSlot name="conversation:top" />
    <header class="companion-panel-head dialogue-heading">
      <span class="message-speaker">{{ companionDisplayName }}</span>
      <span v-if="!consoleCollapsed && sessions?.activeSession?.value?.title" class="companion-session">{{ sessions.activeSession.value.title }}</span>
      <span v-if="consoleCollapsed" class="console-collapsed-text">{{ summary }}</span>
      <AervoxButton variant="ghost" icon-only
        type="button"
        class="companion-panel-action console-collapse-toggle"
        :title="consoleCollapsed ? '展开对话' : '收起对话'"
        :aria-label="consoleCollapsed ? '展开对话区域' : '收起对话区域'"
        :aria-expanded="!consoleCollapsed"
        @click="consoleCollapsed = !consoleCollapsed"
      >
        <ChevronDown v-if="consoleCollapsed" :size="16" />
        <ChevronUp v-else :size="16" />
      </AervoxButton>
    </header>

    <div v-show="!consoleCollapsed || conversation.pendingApproval?.value" ref="storyViewport" class="message-viewport"
      :tabindex="hasQueuedSentence && !isGreeting ? 0 : undefined"
      @keydown.space.self.prevent="showNextSentence" aria-live="polite" :aria-busy="latestAssistantLine?.state === 'streaming'">
      <p
        v-if="latestAssistantLine && (latestAssistantLine.text || (!conversation.pendingApproval?.value && !conversation.activeQuestion?.value))"
        class="message-line"
        :class="[latestAssistantLine.state, { 'long-reply': (isGreeting ? latestAssistantLine.text : novelDisplayText).length > 66 }]"
      >
        <span v-if="latestAssistantLine.state === 'streaming'" class="message-text">
          <span class="markdown-body" v-html="renderMarkdown(novelStreamingText)" />
          <i class="stream-cursor" aria-hidden="true" />
        </span>
        <span v-else class="message-text message-novel-text">
          <!-- 视觉小说分句（切换模式）：:key 随句索引变化，整句替换触发切换动画 -->
          <span :key="novelIndex" class="markdown-body" v-html="renderMarkdown((isGreeting ? latestAssistantLine.text : novelDisplayText) || (latestAssistantLine.state === 'stopped' ? '已停止回复' : '正在连接 Aervox…'))" />
          <span v-if="!isGreeting" class="novel-meta-row">
            <!-- 进度指示：仅在存在多句时展示「1/3 句」，单句时隐藏避免干扰 -->
            <small v-if="novelSentences.length > 1" class="novel-progress">
              {{ novelIndex + 1 }} / {{ novelSentences.length }} 句
            </small>
            <!-- 下一句切换按钮：有待释放句子时高亮显示气泡角标，点击切至下一句 -->
            <AervoxButton variant="secondary"
              v-if="hasQueuedSentence"
              type="button"
              class="novel-next-btn"
              title="下一句（或按空格）"
              aria-label="显示下一句"
              @click.stop="showNextSentence"
            >
              <span>下一句</span>
              <span class="aervox-badge novel-next-badge">+{{ queuedSentenceCount }}</span>
              <ChevronRight :size="13" />
            </AervoxButton>
            <ExtensionSlot
              v-if="!latestAssistantLine.readOnly"
              name="message:bubble-actions"
              :context="{
                message: latestAssistantLine,
                text: latestAssistantLine?.text,
                sentence: novelDisplayText,
                index: novelIndex,
                sentences: novelSentences,
              }"
              wrapper-class="novel-bubble-actions-slot"
            />
          </span>
        </span>
        <small v-if="latestAssistantLine.state === 'stopped' && latestAssistantLine.text" class="saved-message-label">已停止回复</small>
      </p>
      <p v-else-if="!latestAssistantLine && !conversation.historyLoading?.value && !conversation.historyError?.value" class="message-empty">今天想从哪里开始？</p>

      <ToolApprovalCard />
    </div>

    <footer v-if="!consoleCollapsed" class="companion-panel-footer message-panel-footer" aria-label="陪伴快捷操作">
      <AervoxButton v-if="!isGreeting" variant="ghost" size="sm" class="message-history-entry" type="button" aria-label="回看完整对话" @click="historyOpen = true">
        <History :size="15" />回看
      </AervoxButton>
      <AervoxButton variant="ghost" size="sm" type="button" @click="todayOpen = true">
        <CalendarDays :size="15" />今日
      </AervoxButton>
      <AervoxButton v-if="openCommandPalette" variant="ghost" size="sm" type="button" @click="openCommandPalette()">
        <MessagesSquare :size="15" />会话
      </AervoxButton>
      <AervoxButton variant="ghost" size="sm" type="button" @click="layout.openTool('diary')">
        <NotebookPen :size="15" />日记
      </AervoxButton>
      <AervoxButton v-if="conversation.historyEnabled || latestAssistantLine?.turnId" variant="ghost" icon-only type="button"
        class="companion-saved-toggle" aria-label="对话详情" title="保存记录与运行详情"
        :aria-expanded="Boolean(showRecords)" aria-controls="companion-records"
        :disabled="Boolean(showRecords && !recordsOpen)" @click="recordsOpen = !recordsOpen">
        <MoreHorizontal :size="17" />
      </AervoxButton>
    </footer>

    <div v-show="showRecords || (consoleCollapsed && latestAssistantLine?.turnId)" id="companion-records">
      <small v-if="showRecords && latestAssistantLine?.savedLabel" class="saved-message-label">{{ latestAssistantLine.savedLabel }}</small>
      <ConversationHistoryStatus v-if="showRecords" details />
      <TurnDiagnostics v-if="latestAssistantLine?.turnId" :turn-id="latestAssistantLine.turnId" />
    </div>
    <AervoxDialog v-model="todayOpen" title="今日" :icon="CalendarDays" custom-class="companion-today" destroy-on-close>
      <ExtensionSlot name="companion:cards" :context="{ beforeOpen: closeToday }" wrapper-class="companion-today-cards" />
      <AervoxButton variant="secondary" type="button" :icon="ListTodo" @click="closeToday(); layout.openTool('todo')">待办清单</AervoxButton>
    </AervoxDialog>
    <TurnRetryAction />
    <ExtensionSlot name="conversation:bottom" />
  </AervoxCard>
</template>
