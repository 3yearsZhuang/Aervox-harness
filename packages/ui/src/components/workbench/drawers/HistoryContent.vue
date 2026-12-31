<script setup lang="ts">
import { toRef } from 'vue';
import { RefreshCw } from 'lucide-vue-next';
import type { SessionHistoryMessage } from '@aervox/contracts';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { useSessionHistory } from '../../../composables/useSessionHistory';
import { renderMarkdown } from '../../../utils/markdown';
import { AervoxButton } from '../../../primitives';

const props = defineProps<{ open: boolean; sessionId: string }>();
const { layout: { companionDisplayName } } = useWorkbenchContext();
const { page, limit, loading, error, atLatest, refresh, earlier } = useSessionHistory(toRef(props, 'open'), toRef(props, 'sessionId'));
const labels: Record<string, string> = {
  Created: '等待执行', Running: '执行中', CancelRequested: '正在取消',
  Completed: '已完成', Failed: '失败', Interrupted: '已中断', Cancelled: '已取消',
};
function speaker(message: SessionHistoryMessage) {
  if (message.contentKind === 'accepted_input') return '本轮输入';
  if (message.role === 'assistant') return companionDisplayName.value;
  return message.role === 'system' ? '系统记录' : '用户记录';
}
</script>

<template>
  <div class="history-content">
    <div class="history-controls">
      <label>每页轮数
        <select v-model.number="limit" aria-label="历史每页轮数" :disabled="loading">
          <option v-for="count in [1, 5, 10, 20]" :key="count" :value="count">{{ count }}</option>
        </select>
      </label>
      <AervoxButton variant="ghost" size="sm" :icon="RefreshCw" :disabled="loading || !sessionId" @click="refresh">
        {{ atLatest ? '刷新最新记录' : '回到最新记录' }}
      </AervoxButton>
    </div>
    <div class="vn-history-list" aria-label="已保存的对话记录" :aria-busy="loading">
      <p v-if="loading" role="status">正在读取对话记录…</p>
      <p v-else-if="error" role="alert">{{ error }}</p>
      <template v-else-if="page">
        <section v-for="turn in page.items" :key="turn.turnId" class="history-turn" :aria-label="`对话轮次 · ${labels[turn.status] ?? turn.status}`">
          <p v-if="turn.status !== 'Completed' || !turn.isComplete" class="history-turn-status">{{ labels[turn.status] ?? turn.status }}<span v-if="!turn.isComplete"> · 未完成</span></p>
          <p v-for="message in turn.messages" :key="message.versionId" class="vn-history-line" :class="message.role">
            <span class="vn-history-speaker" :title="'版本 ' + message.version">{{ speaker(message) }} <small class="sr-only">版本 {{ message.version }}</small> <small v-if="message.readOnly">只读记录</small></span>
            <span v-if="message.visibility === 'withheld'" class="vn-history-text history-withheld">这条记录当前不可显示。</span>
            <span v-else class="vn-history-text">
              <span v-if="message.role === 'assistant'" class="markdown-body" v-html="renderMarkdown(message.content || '（空记录）')" />
              <template v-else>{{ message.content || '（空记录）' }}</template>
            </span>
          </p>
          <p v-if="!turn.messages.length" class="history-turn-status">这一轮暂无可显示的消息。</p>
        </section>
        <p v-if="!page.items.length" class="vn-history-empty">这一页暂无可显示的对话记录。</p>
        <AervoxButton v-if="page.nextCursor" variant="secondary" class="history-earlier" @click="earlier">更早一页</AervoxButton>
      </template>
      <p v-else class="vn-history-empty">请先选择一段对话。</p>
    </div>
    <slot name="footer" :ready="!loading && !error && page?.sessionId === sessionId" />
  </div>
</template>

<style scoped>
.history-content { display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0; }
.history-controls { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding: 8px 16px; }
.history-controls label { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--text-secondary); }
.history-controls select { padding: 5px 8px; color: var(--text-primary); background: var(--bg-main); border: 1px solid var(--border); border-radius: 6px; }
.history-turn { display: grid; gap: 16px; }
.history-turn + .history-turn { padding-top: 12px; }
.history-turn-status { margin: 0; color: var(--text-muted); font-size: 12px; line-height: 1.6; }
.vn-history-speaker small { font-weight: 400; letter-spacing: normal; }
.history-withheld { color: var(--text-muted); }
.history-earlier { align-self: center; }
</style>
