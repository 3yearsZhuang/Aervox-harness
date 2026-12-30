<script setup lang="ts">
import { computed, nextTick, ref, watch, type Component } from 'vue';
import {
  ArrowRight,
  Download,
  FilterX,
  Folder,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
} from 'lucide-vue-next';
import { useWorkbenchContext } from '../../composables/workbench-context';
import { AervoxDialog } from '../../primitives';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  'update:open': [value: boolean];
}>();

const { layout, sessions, projects, openProjectManager, openImportSession } = useWorkbenchContext();

const query = ref('');
const inputRef = ref<HTMLInputElement | null>(null);
const activeIndex = ref(0);
const results = ref<HTMLElement>();
watch(query, () => { activeIndex.value = 0; });
watch(activeIndex, () => {
  results.value?.querySelector('[data-current="true"]')?.scrollIntoView?.({ block: 'nearest' });
}, { flush: 'post' });

interface PaletteItem {
  id: string;
  type: 'action' | 'project' | 'session';
  title: string;
  subtitle?: string;
  icon: Component;
  color?: string;
  handler: () => void | Promise<void>;
}

watch(
  () => props.open,
  async (val) => {
    if (val) {
      query.value = '';
      activeIndex.value = 0;
      await nextTick();
      inputRef.value?.focus();
    }
  }, { immediate: true },
);

function close() {
  emit('update:open', false);
}

const items = computed<PaletteItem[]>(() => {
  const q = query.value.trim().toLowerCase();
  const list: PaletteItem[] = [];

  // 1. Actions
  const actions: PaletteItem[] = [
    {
      id: 'action-new-session',
      type: 'action',
      title: '新建会话',
      subtitle: '开启一个崭新的思维与学习对话',
      icon: Plus,
      handler: async () => {
        const pId = projects?.selectedProjectId.value || undefined;
        try {
          await sessions.createNewSession('新对话', undefined, pId);
          close();
        } catch {
          // The shared session error remains visible in the sidebar.
          close();
        }
      },
    },
    {
      id: 'action-project-manager',
      type: 'action',
      title: '项目管理',
      subtitle: '新建、编辑与归档项目上下文',
      icon: Folder,
      handler: () => {
        close();
        openProjectManager?.();
      },
    },
    {
      id: 'action-import-session',
      type: 'action',
      title: '导入外部会话',
      subtitle: '从 ChatGPT、Claude 或 JSON 导入历史记录',
      icon: Download,
      handler: () => {
        close();
        openImportSession?.();
      },
    },
    {
      id: 'action-settings',
      type: 'action',
      title: '系统设置',
      subtitle: '模型配置、人格设定、番茄钟与界面选项',
      icon: Settings,
      handler: () => {
        close();
        layout.openSettings();
      },
    },
    {
      id: 'action-toggle-theme',
      type: 'action',
      title: layout.isDark.value ? '切换至亮色模式' : '切换至暗色模式',
      subtitle: '调整工作台色彩外观风格',
      icon: layout.isDark.value ? Sun : Moon,
      handler: () => {
        void layout.setTheme(layout.isDark.value ? 'light' : 'dark');
        close();
      },
    },
  ];

  if (projects?.selectedProjectId.value) {
    actions.unshift({
      id: 'action-clear-filter',
      type: 'action',
      title: '清除当前项目筛选',
      subtitle: '恢复展示全部会话列表',
      icon: FilterX,
      handler: async () => {
        projects.selectProject(null);
        await sessions.fetchSessions();
        close();
      },
    });
  }

  for (const act of actions) {
    if (!q || act.title.toLowerCase().includes(q) || act.subtitle?.toLowerCase().includes(q)) {
      list.push(act);
    }
  }

  // 2. Projects
  if (projects?.projects.value) {
    for (const p of projects.projects.value) {
      if (!q || p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q)) {
        list.push({
          id: `project-${p.id}`,
          type: 'project',
          title: p.name,
          subtitle: p.description ? `项目 · ${p.description}` : '项目上下文',
          icon: Folder,
          color: p.color || '#6366f1',
          handler: async () => {
            projects.selectProject(p.id);
            await sessions.fetchSessions({ projectId: p.id });
            close();
          },
        });
      }
    }
  }

  // 3. Sessions
  if (sessions.sessions.value) {
    for (const s of sessions.sessions.value) {
      if (!q || s.title.toLowerCase().includes(q)) {
        list.push({
          id: `session-${s.id}`,
          type: 'session',
          title: s.title,
          subtitle: `会话 · 最近更新：${new Date(s.updatedAt).toLocaleDateString()}`,
          icon: MessageSquare,
          handler: () => {
            sessions.switchSession(s.id);
            close();
          },
        });
      }
    }
  }

  return list;
});

function handleKeydown(e: KeyboardEvent) {
  if (e.isComposing) return;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (items.value.length > 0) {
      activeIndex.value = (activeIndex.value + 1) % items.value.length;
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (items.value.length > 0) {
      activeIndex.value = (activeIndex.value - 1 + items.value.length) % items.value.length;
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const item = items.value[activeIndex.value];
    if (item) {
      void item.handler();
    }
  } else if (e.key === 'Escape') {
    close();
  }
}
</script>

<template>
  <AervoxDialog :model-value="open" title="搜索与切换会话" :icon="Search" custom-class="workbench-palette"
    no-padding destroy-on-close @update:model-value="close" @opened="inputRef?.focus()">
    <!-- Suspend keyboard commands synchronously, including during dialog leave. -->
    <div v-if="open" class="palette-body">
      <input ref="inputRef" v-model="query" class="aervox-field" type="text" aria-label="搜索功能、项目或会话"
        placeholder="搜索功能、项目或会话…" @keydown="handleKeydown" />
      <div ref="results" class="palette-results">
        <p v-if="!items.length" role="status">未找到匹配的命令、项目或会话</p>
        <button v-for="(item, index) in items" :key="item.id" type="button" :data-current="index === activeIndex"
          @click="item.handler()" @focus="activeIndex = index">
          <i v-if="item.color" :style="{ backgroundColor: item.color }" />
          <component :is="item.icon" v-else :size="18" />
          <span><strong>{{ item.title }}</strong><small v-if="item.subtitle">{{ item.subtitle }}</small></span>
          <ArrowRight v-if="index === activeIndex" :size="16" />
        </button>
      </div>
      <small class="palette-help">↑ ↓ 选择　Enter 确认　Esc 关闭</small>
    </div>
  </AervoxDialog>
</template>

<style scoped>
.palette-body { display: flex; flex-direction: column; gap: 10px; max-height: 64dvh; padding: 4px 18px 15px; }
.palette-body input { flex: none; width: 100%; font-size: 16px; min-height: 44px; }
.palette-results { min-height: 0; overflow-y: auto; scrollbar-width: thin; }
.palette-results button { background: none; color: var(--text-primary); border: 0; border-radius: 12px; font: inherit; display: flex; align-items: center; gap: 16px; padding: 11px 16px; cursor: pointer; width: 100%; text-align: start; }
.palette-results button:hover { background: var(--bg-hover); }
.palette-results button[data-current="true"] { background: var(--accent-soft); color: var(--accent); }
.palette-results i { border-radius: 50%; width: 14px; height: 14px; }
.palette-results span { display: grid; gap: 4px; flex: 1; min-width: 0; }
.palette-results strong { font-size: 14px; font-weight: 550; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.palette-body small { color: var(--text-secondary); font-size: 12px; overflow-wrap: anywhere; }
.palette-help { align-self: flex-end; }
@media (max-width: 600px) {
  .palette-help { display: none; }
  .palette-body { padding-inline: 12px; }
  .palette-results button { padding-inline: 10px; }
}
</style>
