<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { ArrowUpRight, Pin, Search, X } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../composables/workbench-context';
import { useWorkbenchDirectory, type DirectoryItem } from '../../composables/useWorkbenchDirectory';
import type { PaletteScope } from '../../composables/useWorkbenchLayout';
import { AervoxDialog, AervoxSegmentedControl } from '../../primitives';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ 'update:open': [value: boolean] }>();
const { layout, cards, sessions } = useWorkbenchContext();
const query = ref('');
const scope = ref<PaletteScope>('all');
const filters = [
  { value: 'all', label: '全部' },
  { value: 'tools', label: '工具' },
  { value: 'sessions', label: '会话' },
  { value: 'settings', label: '设置' },
];
const { catalog } = useWorkbenchDirectory(scope, query);
const inputRef = ref<HTMLInputElement>();
const results = ref<HTMLElement>();
const activeIndex = ref(0);
const running = ref(false);
const message = ref('');

watch(() => props.open, open => {
  if (!open) return;
  scope.value = layout.paletteScope?.value ?? 'all';
  if (layout.paletteScope) layout.paletteScope.value = 'all';
  layout.closePanels?.();
  query.value = '';
  message.value = '';
  activeIndex.value = 0;
  void nextTick(() => inputRef.value?.focus());
}, { immediate: true });

watch([scope, query], () => {
  activeIndex.value = 0;
  if (results.value) results.value.scrollTop = 0;
});
watch(catalog, items => {
  if (!items[activeIndex.value] || items[activeIndex.value]?.disabled) {
    activeIndex.value = Math.max(0, items.findIndex(item => !item.disabled));
  }
});
watch(activeIndex, () => {
  results.value?.querySelector('[data-current="true"]')?.scrollIntoView?.({ block: 'nearest' });
}, { flush: 'post' });

function close() { emit('update:open', false); }

function pin(item: DirectoryItem) {
  if (!item.card) return;
  if (item.pinned) cards.removeQuickTool(item.card.id);
  else cards.addQuickTool(item.card.id);
}

async function choose(item?: DirectoryItem) {
  if (!item || !props.open || running.value || item.disabled || !catalog.value.includes(item)) return;
  running.value = true;
  message.value = '';
  try {
    // Actions may open their own dialog. Release this focus trap first.
    if (!item.waitForSuccess) close();
    await item.run();
    if (item.waitForSuccess) close();
  } catch {
    message.value = '未能完成操作，请稍后重试。';
  } finally {
    running.value = false;
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.isComposing) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    void choose(catalog.value[activeIndex.value]);
  } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const length = catalog.value.length;
    const step = event.key === 'ArrowDown' ? 1 : -1;
    for (let n = 1; n <= length; n++) {
      const index = (activeIndex.value + n * step + length) % length;
      if (!catalog.value[index]?.disabled) { activeIndex.value = index; break; }
    }
  }
}
</script>

<template>
  <AervoxDialog :model-value="open" :title="scope === 'tools' ? '全部工具' : '查找'" :icon="Search"
    custom-class="workbench-palette" no-padding destroy-on-close @update:model-value="close" @opened="inputRef?.focus()">
    <div v-if="open" class="palette-body">
      <div class="palette-input">
        <input ref="inputRef" v-model="query" class="aervox-field" type="search" aria-label="搜索功能、项目或会话"
          placeholder="搜索会话、工具和设置" autocomplete="off"
          aria-controls="workbench-results" @keydown="handleKeydown" />
        <button v-if="query" type="button" aria-label="清空查询" @click="query = ''; inputRef?.focus()"><X :size="16" /></button>
      </div>
      <AervoxSegmentedControl v-model="scope" :options="filters" label="查找范围" />
      <div id="workbench-results" ref="results" class="palette-results" role="group" aria-label="查找结果">
        <span v-if="catalog.length" class="sr-only" role="status">{{ activeIndex + 1 }} / {{ catalog.length }} {{ catalog[activeIndex]?.title }}</span>
        <p v-if="message" role="alert">{{ message }}</p>
        <p v-if="!catalog.length" role="status">没有匹配项</p>
        <div v-for="(item, index) in catalog" :key="item.id" class="palette-row">
          <button :id="'directory-option-' + index" type="button" class="palette-result" :data-current="index === activeIndex"
            :aria-label="item.title" :disabled="item.disabled || running"
            @click="choose(item)" @focus="activeIndex = index">
            <i v-if="item.color" :style="{ backgroundColor: item.color }" />
            <component :is="item.icon" v-else :size="18" />
            <strong>{{ item.title }}</strong>
            <small>{{ item.group }}</small>
            <ArrowUpRight v-if="!item.card" :size="15" />
          </button>
          <button v-if="item.card" type="button" class="palette-pin" :disabled="running" :aria-pressed="item.pinned"
            :aria-label="(item.pinned ? '取消固定' : '固定') + item.title" :title="item.pinned ? '取消固定' : '固定'"
            @click="pin(item)"><Pin :size="16" /></button>
        </div>
        <button v-if="sessions.hasMore?.value && (scope === 'sessions' || scope === 'all')" type="button"
          class="palette-result" :disabled="sessions.loading.value" @click="sessions.loadMoreSessions()">更多会话</button>
      </div>
    </div>
  </AervoxDialog>
</template>

<style scoped>
.palette-body { box-sizing: border-box; min-height: 0; display: flex; flex-direction: column; gap: 12px; height: min(520px, 66dvh); padding: 4px 18px 18px; }
.palette-body input { width: 100%; font-size: 16px; min-height: 44px; padding-inline-end: 42px !important; }
.palette-input input::-webkit-search-cancel-button { display: none; }
.palette-input { flex: none; position: relative; }
.palette-input button { position: absolute; inset: 0 2px 0 auto; }
.palette-results { min-height: 0; overflow-y: auto; scrollbar-width: thin; overscroll-behavior: contain; }
.palette-row { display: flex; gap: 4px; margin-block: 2px; }
.palette-body button { color: var(--text-primary); border: 0; border-radius: 12px; background: none; font: inherit; display: flex; align-items: center; justify-content: center; min-height: 44px; min-width: 44px; cursor: pointer; }
.palette-body button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.palette-body button:hover { background: var(--bg-hover); }
.palette-body button:disabled { opacity: .52; cursor: default; }
.palette-body .palette-result { flex: 1; min-width: 0; gap: 12px; padding: 10px 13px; text-align: start; }
.palette-results button[data-current="true"] { background: var(--accent-soft); color: var(--accent); }
.palette-pin[aria-pressed="true"] { color: var(--accent); }
.palette-results i { flex: none; border-radius: 50%; width: 14px; height: 14px; }
.palette-results strong { flex: 1; min-width: 0; font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.palette-results small { color: var(--text-secondary); font-size: 12px; }
.palette-results p { padding: 22px 0; text-align: center; color: var(--text-secondary); }
@media (max-width: 600px) {
  .palette-body { padding-inline: 12px; }
  .palette-body .palette-result { padding-inline: 9px; gap: 8px; }
}
</style>
