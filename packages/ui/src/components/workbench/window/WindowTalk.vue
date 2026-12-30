<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Check, Copy, MessagesSquare, PenLine } from 'lucide-vue-next';
import type { StoryLine } from '../../../composables/useWorkbenchConversation';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { renderMarkdown } from '../../../utils/markdown';
import ExtensionSlot from '../../extension/ExtensionSlot.vue';
import TurnDiagnostics from '../TurnDiagnostics.vue';

const props = defineProps<{ lines: StoryLine[] }>();
const { layout, conversation } = useWorkbenchContext();
const { studio, companionDisplayName } = layout;
const message = computed(() => props.lines[props.lines.length - 1]!);
const question = computed(() => {
  const previous = props.lines.at(-2);
  return message.value.speaker === 'assistant' && previous?.speaker === 'user' ? previous : undefined;
});
const copied = ref('');
const reading = ref<HTMLElement>();
const following = ref(true);
function track() {
  const element = reading.value;
  if (element) following.value = element.scrollTop + element.clientHeight >= element.scrollHeight - 40;
}
watch(message, () => { copied.value = ''; following.value = true; });
watch(() => message.value.text, () => {
  if (reading.value && following.value) reading.value.scrollTop = reading.value.scrollHeight;
}, { flush: 'post' });
async function copy() {
  const current = message.value;
  try {
    await navigator.clipboard.writeText(current.text);
    if (current === message.value) copied.value = '已复制';
  } catch {
    if (current === message.value) copied.value = '请选中文字后复制';
  }
}
</script>

<template>
  <section class="window-hero window-talk" aria-label="当前对话">
    <ExtensionSlot name="conversation:top" />
    <div v-if="question" class="window-question">
      <span>{{ question.text }}</span>
      <small v-if="question.savedLabel && !question.savedComplete">{{ question.savedLabel }}</small>
    </div>
    <div class="window-byline">
      <i v-if="message.speaker === 'assistant'" class="window-mark" aria-hidden="true" />
      {{ message.speaker === 'assistant' ? companionDisplayName : message.speaker === 'user' ? '你' : '系统记录' }}
    </div>
    <div ref="reading" :key="message.id" class="window-quote" :class="{ 'win-quote-long': message.text.length > 56 }"
      tabindex="0" :aria-busy="conversation.streaming.value" @scroll="track">
      <div v-if="message.speaker === 'assistant' && !message.withheld" class="markdown-body"
        v-html="renderMarkdown(message.text || (message.state === 'stopped' ? '已停止回复' : conversation.streaming.value ? '正在思考…' : '（空记录）'))" />
      <div v-else class="window-verbatim">{{ message.text }}</div>
    </div>
    <small v-if="message.savedLabel && !message.savedComplete" class="window-version">{{ message.savedLabel }}</small>
    <span v-if="message.state === 'stopped' && message.text" class="window-version" role="status">已停止回复</span>
    <div class="window-actions">
      <button type="button" class="win-btn win-primary" @click="studio.open('thread')"><MessagesSquare :size="17" />完整对话</button>
      <button type="button" class="win-btn" @click="studio.open('desk')"><PenLine :size="16" />一起写</button>
      <button v-if="message.text && !message.withheld && !conversation.streaming.value" type="button"
        class="win-btn" aria-label="复制本条消息" title="复制本条消息" @click="copy">
        <component :is="copied === '已复制' ? Check : Copy" :size="16" />
        <span v-if="copied" role="status">{{ copied }}</span>
      </button>
      <TurnDiagnostics v-if="message.turnId" :turn-id="message.turnId" />
      <ExtensionSlot v-if="message.speaker === 'assistant' && !message.readOnly && message.state === 'complete' && !conversation.streaming.value"
        name="message:bubble-actions" :context="{ message, text: message.text, speaker: message.speaker }" />
    </div>
    <ExtensionSlot name="conversation:bottom" />
  </section>
</template>
