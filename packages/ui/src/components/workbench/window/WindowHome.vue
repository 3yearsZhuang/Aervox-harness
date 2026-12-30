<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { ArrowRight, ArrowUpRight, PenLine } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { canUseText, type WindowDraft } from '../../../composables/useWindowStudio';
import type { StoryLine } from '../../../composables/useWorkbenchConversation';

const props = defineProps<{ lines: StoryLine[]; draft: WindowDraft }>();
defineEmits<{ chat: [] }>();
const { layout, conversation, sessions } = useWorkbenchContext();
const { studio, userAddress, companionDisplayName } = layout;
const { historyError, historyLoading, historyHasEarlier, historyBlocked, refreshHistory } = conversation;
const now = ref(new Date());
const time = computed(() => now.value.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }));
const date = computed(() => now.value.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })
  + '　' + now.value.toLocaleDateString('zh-CN', { weekday: 'long' }));
const greeting = computed(() => {
  const hour = now.value.getHours();
  if (hour < 5) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  return hour < 18 ? '下午好' : '晚上好';
});
const latest = computed(() => props.lines.at(-1));
const hasDraft = computed(() => Boolean(props.draft.body || props.draft.title));
const title = computed(() => {
  const name = sessions.activeSession.value?.title?.trim();
  return name && !['新对话', 'Aervox 会话'].includes(name) ? name : '';
});
const quote = computed(() => {
  const line = latest.value;
  if (!canUseText(line) || line.text.length > 68 || /[\n`#*<>]/.test(line.text)) return '';
  return line.text;
});
let clock: number;
onMounted(() => { clock = window.setInterval(() => { now.value = new Date(); }, 10000); });
onUnmounted(() => window.clearInterval(clock));
</script>

<template>
  <div class="window-hero">
    <div class="window-date"><time>{{ time }}</time><i />{{ date }}</div>
    <template v-if="latest">
      <h1 v-if="quote" :class="{ 'win-quote-long': quote.length > 26 }">{{ quote }}</h1>
      <h1 v-else>上次的对话，<br />要接着聊吗？</h1>
      <div class="window-caption">
        <span v-if="quote || title" :title="title">
          <template v-if="quote">{{ latest.speaker === 'user' ? '你说' : companionDisplayName }}{{ title ? ' · ' : '' }}</template>{{ title }}
        </span>
        <button type="button" class="win-link" @click="studio.open('recall')">{{ quote ? '回到这句' : '回看对话' }}<ArrowUpRight :size="15" /></button>
      </div>
    </template>
    <template v-else>
      <h1>{{ greeting }}{{ userAddress && userAddress !== '你' ? '，' + userAddress : '' }}，<br />今天想聊点什么？</h1>
      <div class="window-caption">
        <span v-if="historyLoading" role="status">正在读取已保存的对话…</span>
        <template v-else-if="historyError">
          <span role="alert">{{ historyError }}</span>
          <button type="button" class="win-link" :disabled="historyBlocked" @click="refreshHistory()">重试</button>
        </template>
        <button v-else-if="historyHasEarlier" type="button" class="win-link" @click="layout.historyOpen.value = true">查看更早的记录</button>
        <span v-else>我是{{ companionDisplayName }}，在这里陪你。</span>
      </div>
    </template>
    <div class="window-actions">
      <button type="button" class="win-btn win-primary" @click="$emit('chat')">
        {{ latest ? '接着聊聊' : '开始聊天' }} <ArrowRight :size="19" />
      </button>
      <button type="button" class="win-btn" @click="studio.open('desk')">
        <PenLine :size="16" />{{ hasDraft ? '接着写' : '随手写' }}
      </button>
    </div>
  </div>
</template>
