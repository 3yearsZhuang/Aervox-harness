<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { ArrowLeft, ArrowRight, BookOpen, RefreshCw } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import type { StoryLine } from '../../../composables/useWorkbenchConversation';
import { renderMarkdown } from '../../../utils/markdown';

const props = defineProps<{ lines: StoryLine[] }>();
defineEmits<{ chat: []; context: [lineId: number] }>();
const { layout, conversation } = useWorkbenchContext();
const { studio, companionDisplayName } = layout;
const { historyError, historyLoading, historyBlocked, refreshHistory } = conversation;
const track = ref<HTMLElement>();
const selectedId = ref<number>();
const selected = computed(() => props.lines.find(line => line.id === selectedId.value) ?? props.lines.at(-1));
const speaker = (line: StoryLine) => line.speaker === 'user' ? '你' : line.speaker === 'system' ? '系统' : companionDisplayName.value;
function when(line: StoryLine, index: number) {
  const date = new Date(line.createdAt || '');
  if (!Number.isFinite(date.getTime())) return '第 ' + (index + 1) + ' 条';
  return date.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}
function move(offset: number) {
  const index = props.lines.findIndex(item => item === selected.value);
  const next = props.lines[index + offset];
  if (next) selectedId.value = next.id;
}
watch(selected, async () => {
  await nextTick();
  const node = track.value?.querySelector<HTMLElement>('[aria-current="true"]');
  if (node && track.value) {
    const container = track.value;
    const offset = node.getBoundingClientRect().left - container.getBoundingClientRect().left;
    container.scrollLeft += offset + (node.clientWidth - container.clientWidth) / 2;
  }
  if (track.value?.contains(document.activeElement)) node?.focus({ preventScroll: true });
}, { immediate: true });
</script>

<template>
  <section class="window-recall" aria-label="回看当前会话">
    <div class="window-hero">
      <div v-if="selected" :key="selected.id" class="window-memory">
        <div class="window-date">
          <time>{{ when(selected, lines.indexOf(selected)) }}</time><i />{{ speaker(selected) }}
        </div>
        <div class="window-quote" tabindex="0" :class="{ 'win-quote-long': selected.text.length > 55 }">
          <div v-if="selected.speaker === 'assistant' && !selected.withheld" class="markdown-body"
            v-html="renderMarkdown(selected.text || (selected.state === 'stopped' ? '已停止回复' : selected.state === 'streaming' ? '正在回复…' : '（空记录）'))" />
          <div v-else class="window-verbatim">{{ selected.text }}</div>
          <small v-for="item in selected.attachments" :key="item.name">{{ item.name }}</small>
        </div>
        <small v-if="selected.savedLabel" class="window-version">{{ selected.savedLabel }}</small>
        <small v-else-if="selected.state === 'error'" class="window-version">本次回复未完成</small>
        <small v-else-if="selected.state === 'stopped' && selected.text" class="window-version">已停止回复</small>
      </div>
      <template v-else>
        <h1>{{ historyLoading ? '正在读取对话…' : historyError ? '暂时读不到记录' : '这里还没有对话。' }}</h1>
        <p v-if="historyError" role="alert">{{ historyError }}</p>
      </template>
      <div class="window-actions">
        <button v-if="studio.returnFromRecall === 'desk' || studio.returnFromRecall === 'writing'" type="button"
          class="win-btn win-primary" @click="studio.back()"><ArrowLeft :size="17" />回到稿件</button>
        <button v-else-if="selected && selected !== lines.at(-1)" type="button"
          class="win-btn win-primary" @click="$emit('context', selected.id)">查看上下文 <ArrowRight :size="17" /></button>
        <button v-else type="button" class="win-btn win-primary" @click="$emit('chat')">
          {{ selected ? '回到对话' : '开始聊天' }} <ArrowRight :size="17" />
        </button>
        <button class="win-btn" type="button" @click="layout.historyOpen.value = true">
          <BookOpen :size="16" />完整记录
        </button>
        <button class="win-btn win-round" type="button" title="刷新已保存记录" aria-label="刷新已保存记录"
          :disabled="historyBlocked || historyLoading" @click="refreshHistory()"><RefreshCw :size="15" /></button>
      </div>
    </div>
    <div v-if="lines.length" ref="track" class="window-timeline" role="group" aria-label="对话时间轴"
      @keydown.left.prevent="move(-1)" @keydown.right.prevent="move(1)">
      <button v-for="(line, i) in lines" :key="line.id" class="window-moment" type="button"
        :aria-current="line === selected" :tabindex="line === selected ? 0 : -1" @click="selectedId = line.id">
        <i aria-hidden="true" />
        <time>{{ when(line, i) }}</time>
        <span>{{ speaker(line) }} · {{ line.text.slice(0, 24) || (line.state === 'stopped' ? '已停止回复' : '…') }}</span>
      </button>
    </div>
  </section>
</template>
