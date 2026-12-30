<script setup lang="ts">
import AervoxBrandMark from '../AervoxBrandMark.vue';
import TurnRetryAction from './TurnRetryAction.vue';
import ConversationHistoryStatus from './ConversationHistoryStatus.vue';
import { AervoxButton } from '../../primitives';
import { nextTick, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { ArrowDown, Check, Copy, FileText } from 'lucide-vue-next';
import ExtensionSlot from '../extension/ExtensionSlot.vue';
import ToolApprovalCard from './ToolApprovalCard.vue';
import UserQuestionComposer from '../UserQuestionComposer.vue';
import TurnDiagnostics from './TurnDiagnostics.vue';
import { useWorkbenchContext } from '../../composables/workbench-context';
import { renderMarkdown } from '../../utils/markdown';

const props = defineProps<{ initialLineId?: number }>();
const { layout, conversation } = useWorkbenchContext();
const { story, streaming } = conversation;
const standardRoom = layout.windowAvailable && layout.workbenchMode.value === 'standard';
const viewport = ref<HTMLElement | null>(null);
const following = ref(true);
const copiedId = ref<number | null>(null);
const copyError = ref('');
let copyAttempt = 0;

function trackScroll() {
  const el = viewport.value;
  if (el) following.value = el.scrollHeight - el.scrollTop - el.clientHeight < 72;
}

async function scrollToLatest() {
  following.value = true;
  await nextTick();
  const el = viewport.value;
  if (el) el.scrollTop = el.scrollHeight;
}

watch(() => [story.value, story.value.length, story.value.at(-1)?.text, story.value.at(-1)?.state], async () => {
  if (following.value) await scrollToLatest();
});
// A growing draft and the on-screen keyboard both shorten the message area.
// Preserve the bottom anchor only for readers already following the latest turn.
let resize: ResizeObserver | undefined;
onBeforeUnmount(() => resize?.disconnect());
onMounted(async () => {
  if (standardRoom && viewport.value && typeof ResizeObserver !== 'undefined') {
    resize = new ResizeObserver(() => {
      if (following.value) void scrollToLatest();
    });
    resize.observe(viewport.value);
  }
  if (props.initialLineId === undefined) return scrollToLatest();
  await nextTick();
  const container = viewport.value;
  const line = container?.querySelector<HTMLElement>(`[data-line-id="${props.initialLineId}"]`);
  if (!container || !line) return scrollToLatest();
  container.scrollTop += line.getBoundingClientRect().top - container.getBoundingClientRect().top - 12;
  line.focus({ preventScroll: true });
  trackScroll();
});
watch(() => story.value, scrollToLatest);
watch([conversation.activeQuestion, conversation.questionSubmissionIssue], async () => {
  if (following.value) await scrollToLatest();
});

async function copyMessage(id: number, text: string) {
  const attempt = ++copyAttempt;
  copiedId.value = null;
  copyError.value = '';
  try {
    await navigator.clipboard.writeText(text);
    if (attempt === copyAttempt) {
      copiedId.value = id;
      setTimeout(() => {
        if (copiedId.value === id) copiedId.value = null;
      }, 2000);
    }
  } catch {
    if (attempt === copyAttempt) {
      copyError.value = '无法复制，请选择文字后复制';
      setTimeout(() => {
        if (copyError.value === '无法复制，请选择文字后复制') copyError.value = '';
      }, 4000);
    }
  }
}
</script>

<template>
  <section class="standard-conversation" aria-label="完整对话">
    <div ref="viewport" class="standard-message-scroll" @scroll="trackScroll">
      <div class="standard-message-list">
        <ExtensionSlot name="conversation:top" />
        <ConversationHistoryStatus />
        <article v-for="line in story" :key="line.id" class="standard-message" :class="[line.speaker, line.state]"
          :data-line-id="line.id" :tabindex="initialLineId === line.id ? -1 : undefined"
          :aria-label="line.speaker === 'assistant' ? layout.companionDisplayName.value : line.speaker === 'system' ? '系统记录' : '你'">
          <span v-if="line.speaker === 'assistant'" class="standard-message-speaker">
            <AervoxBrandMark v-if="standardRoom" :size="20" aria-hidden="true" />{{ layout.companionDisplayName.value }}
          </span>
          <div class="standard-message-content">
            <small v-if="line.savedLabel && !line.savedComplete" class="standard-saved-label">{{ line.savedLabel }}</small>
            <small v-if="line.state === 'stopped' && line.text" class="standard-saved-label">已停止回复</small>
            <div v-if="line.speaker === 'assistant'" class="markdown-body" v-html="renderMarkdown(line.text || (line.state === 'stopped' ? '已停止回复' : line.state === 'streaming' ? '正在思考…' : '这次没有收到回答'))" />
            <div v-else class="standard-user-text">{{ line.text }}</div>
            <span v-if="line.state === 'streaming'" class="standard-stream-indicator" aria-label="正在生成" />
            <div v-if="line.attachments?.length" class="standard-message-attachments">
              <span v-for="(attachment, index) in line.attachments" :key="index"><FileText :size="14" />{{ attachment.name }}</span>
            </div>
          </div>
          <div v-if="line.speaker === 'assistant' && (line.text || line.turnId) && line.state !== 'streaming'" class="standard-message-actions">
            <AervoxButton v-if="line.text && !line.withheld" variant="ghost" icon-only type="button" :aria-label="copiedId === line.id ? '已复制回复' : '复制回复'" :title="copiedId === line.id ? '已复制' : '复制回复'" @click="copyMessage(line.id, line.text)">
              <Check v-if="copiedId === line.id" :size="15" /><Copy v-else :size="15" />
            </AervoxButton>
            <TurnDiagnostics v-if="line.turnId" :turn-id="line.turnId" />
            <ExtensionSlot v-if="!line.readOnly && line.state !== 'stopped'" name="message:bubble-actions" :context="{ message: line, text: line.text, speaker: line.speaker }" />
          </div>
        </article>
        <p v-if="!story.length && !conversation.historyLoading?.value && !conversation.historyError?.value && !conversation.historyHasEarlier?.value" class="standard-empty">
          <strong v-if="standardRoom">今天想聊点什么？</strong>
          <template v-else>今天想聊点什么？</template>
        </p>
        <UserQuestionComposer v-if="conversation.activeQuestion.value"
          :question-data="conversation.activeQuestion.value" :submitting="conversation.questionSubmitting.value"
          :submission-issue="conversation.questionSubmissionIssue.value"
          @submit="conversation.handleQuestionSubmit" />
        <ToolApprovalCard />
        <TurnRetryAction />
        <ExtensionSlot name="conversation:bottom" />
        <p v-if="copyError" class="standard-copy-error" role="alert">{{ copyError }}</p>
      </div>
    </div>
    <AervoxButton variant="secondary" v-if="!following" class="standard-jump-latest" type="button" @click="scrollToLatest"><ArrowDown :size="14" />回到最新</AervoxButton>
    <span class="sr-only" role="status">{{ streaming ? '思隅正在生成回复' : '回复已就绪' }}</span>
  </section>
</template>
