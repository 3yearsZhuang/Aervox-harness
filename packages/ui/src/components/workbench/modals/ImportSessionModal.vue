<script setup lang="ts">
import { AervoxButton, AervoxDialog } from '../../../primitives';
import { onUnmounted, ref, watch } from 'vue';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Upload,
} from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import type { ImportSessionMessage, ImportSessionRequest } from '@aervox/contracts';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { projects, sessions } = useWorkbenchContext();

const title = ref('');
const selectedProjectId = ref<string>('');
const rawText = ref('');
const errorMessage = ref<string | null>(null);
const isImporting = ref(false);
const importSuccess = ref<string | null>(null);
let closeTimer: ReturnType<typeof setTimeout> | undefined;
onUnmounted(() => clearTimeout(closeTimer));

watch(
  () => props.open,
  (val) => {
    clearTimeout(closeTimer);
    if (val) {
      title.value = '';
      rawText.value = '';
      errorMessage.value = null;
      importSuccess.value = null;
      selectedProjectId.value = projects?.selectedProjectId.value || '';
      if (projects) void projects.fetchProjects();
    }
  }, { immediate: true },
);

function close() {
  emit('update:open', false);
}

function parseMessages(content: string): ImportSessionMessage[] {
  const trimmed = content.trim();
  if (!trimmed) throw new Error('请输入待导入的对话内容或 JSON');

  // 1. 尝试按 JSON 解析
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);

      // 直接数组格式 [{ role, content }]
      if (Array.isArray(parsed)) {
        return parsed
          .filter((m) => m && typeof m.content === 'string' && m.content.trim())
          .map((m) => ({
            role: m.role === 'assistant' || m.role === 'system' ? m.role : 'user',
            content: m.content.trim(),
            createdAt: m.createdAt || m.created_at,
          }));
      }

      // 对象包裹格式 { messages: [...] }
      if (parsed.messages && Array.isArray(parsed.messages)) {
        return parsed.messages
          .filter((m: any) => m && typeof m.content === 'string' && m.content.trim())
          .map((m: any) => ({
            role: m.role === 'assistant' || m.role === 'system' ? m.role : 'user',
            content: m.content.trim(),
            createdAt: m.createdAt || m.created_at,
          }));
      }

      // ChatGPT mapping 导出格式
      if (parsed.mapping && typeof parsed.mapping === 'object') {
        const msgs: ImportSessionMessage[] = [];
        for (const node of Object.values(parsed.mapping) as any[]) {
          if (node?.message?.content?.parts && Array.isArray(node.message.content.parts)) {
            const role = node.message.author?.role;
            const textParts = node.message.content.parts.filter((p: any) => typeof p === 'string').join('\n').trim();
            if (textParts && (role === 'user' || role === 'assistant' || role === 'system')) {
              msgs.push({
                role,
                content: textParts,
                createdAt: node.message.create_time ? new Date(node.message.create_time * 1000).toISOString() : undefined,
              });
            }
          }
        }
        if (msgs.length > 0) return msgs;
      }
    } catch {
      // JSON 解析失败则回退到纯文本段落模式
    }
  }

  // 2. 纯文本降级为单条或问答段落
  return [
    {
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    },
  ];
}

async function handleImport() {
  errorMessage.value = null;
  importSuccess.value = null;
  if (!projects) return;

  let messages: ImportSessionMessage[] = [];
  try {
    messages = parseMessages(rawText.value);
    if (messages.length === 0) {
      throw new Error('未解析到有效的对话消息');
    }
  } catch (err: any) {
    errorMessage.value = err.message || '格式解析错误';
    return;
  }

  isImporting.value = true;
  try {
    const payload: ImportSessionRequest = {
      title: title.value.trim() || undefined,
      projectId: selectedProjectId.value || undefined,
      messages,
    };
    const result = await projects.importSession(payload);
    if (!result) {
      throw new Error('导入服务未响应或请求失败');
    }

    importSuccess.value = `成功导入 ${result.turnsCount} 轮对话（共 ${result.messagesCount} 条消息）！`;
    await sessions.fetchSessions();
    sessions.switchSession(result.session.id);

    if (props.open) closeTimer = setTimeout(close, 900);
  } catch (err: any) {
    errorMessage.value = err.message || '导入会话失败';
  } finally {
    isImporting.value = false;
  }
}
</script>

<template>
  <AervoxDialog :model-value="open" title="导入外部会话" subtitle="导入后，会话将保存在本机。"
    :icon="Download" :close-on-click-modal="!isImporting" :close-on-press-escape="!isImporting"
    :show-close="!isImporting" @update:model-value="close">
    <div class="import-conversation">
      <label>会话标题（可选）
        <input v-model="title" type="text" class="aervox-field" placeholder="留空时从首条消息提取" />
      </label>
      <label>归属项目（可选）
        <select v-model="selectedProjectId" class="aervox-field">
          <option value="">无项目（未分类）</option>
          <option v-for="p in projects?.projects.value" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
      </label>
      <label class="import-contents">对话内容或导出的 JSON
        <textarea v-model="rawText" rows="8" class="aervox-field"
          placeholder='粘贴对话内容或 JSON 数组，例如 [{"role":"user","content":"你好"}]' />
      </label>
      <p v-if="errorMessage" role="alert"><AlertCircle :size="16" />{{ errorMessage }}</p>
      <p v-if="importSuccess" role="status"><CheckCircle2 :size="16" />{{ importSuccess }}</p>
    </div>
    <template #footer>
      <AervoxButton variant="secondary" :disabled="isImporting" @click="close">取消</AervoxButton>
      <AervoxButton variant="primary" :icon="Upload" :disabled="!rawText.trim() || !!importSuccess" :loading="isImporting"
        @click="handleImport">{{ isImporting ? '导入中…' : '开始导入' }}</AervoxButton>
    </template>
  </AervoxDialog>
</template>

<style scoped>
.import-conversation { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(210px,100%),1fr)); gap: 18px; }
.import-conversation label { display: grid; gap: 8px; color: var(--text-primary); font-size: 14px; min-width: 0; }
.import-conversation .aervox-field { width: 100%; min-height: 42px; font-size: 15px; }
.import-contents, .import-conversation p { grid-column: 1 / -1; }
.import-conversation textarea { height: 24dvh; min-height: 100px; resize: vertical; line-height: 1.7; }
.import-conversation p { display: flex; align-items: center; gap: 8px; margin: 0; color: var(--success); }
.import-conversation p[role="alert"] { color: var(--danger); }
</style>
