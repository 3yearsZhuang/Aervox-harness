<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { ArrowLeft, ArrowRight, Download, Folder, History, Pin, Plus, Search, X } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { AervoxButton, AervoxDialog } from '../../../primitives';
import { useWorkbenchSessions } from '../../../composables/useWorkbenchSessions';
import HistoryContent from './HistoryContent.vue';

const { layout, sessions, projects, conversation, openProjectManager, openImportSession } = useWorkbenchContext();
const { historyOpen, recordSelection, narrowSidebar } = layout;
const { activeSessionId, loading, error, hasMore, loadMoreSessions } = sessions;
const query = ref('');
const search = ref<HTMLInputElement>();
const backButton = ref<HTMLButtonElement>();
const creating = ref(false);
const { rows, filterProject } = useWorkbenchSessions();
const chosen = computed(() => rows.value.find(item => item.id === recordSelection.value));
const narrowDetail = computed(() => narrowSidebar.value && !!chosen.value);
const locked = computed(() => conversation.historyBlocked.value);
const matches = computed(() => {
  const keyword = query.value.trim().toLowerCase();
  return rows.value.filter(row => (row.title || '新对话').toLowerCase().includes(keyword));
});

watch(chosen, (next, old) => {
  if (old && !next) recordSelection.value = '';
});

function focusView() {
  if (narrowDetail.value) backButton.value?.focus();
  else search.value?.focus();
}
function select(id: string) {
  recordSelection.value = id;
  if (narrowSidebar.value || !id) void nextTick(focusView);
}
function resume() {
  const id = chosen.value?.id;
  if (!id || (locked.value && id !== activeSessionId.value)) return;
  sessions.switchSession(id);
  if (activeSessionId.value !== id) return;
  layout.closePanels();
  if (layout.workbenchMode.value === 'window') layout.studio.open('thread');
}
function changeProject(id: string | null) {
  recordSelection.value = '';
  void filterProject(id);
}
function launch(open: () => void) {
  layout.closePanels();
  open();
}
async function create() {
  if (locked.value || creating.value) return;
  creating.value = true;
  try {
    await sessions.createNewSession('新对话', undefined, projects?.selectedProjectId.value || undefined);
    layout.closePanels();
  } catch {
    // The session store owns the error and preserves the current selection.
  } finally { creating.value = false; }
}
</script>

<template>
  <AervoxDialog v-model="historyOpen" title="记录" :icon="History" custom-class="workbench-records"
    size="lg" height="min(650px, calc(100dvh - 28px - env(safe-area-inset-top) - env(safe-area-inset-bottom)))" no-padding :close-on-press-escape="!narrowDetail" @opened="focusView">
    <div class="records-browser" :class="{ narrow: narrowSidebar }" @keydown.esc="narrowDetail && select('')">
      <section v-show="!narrowDetail" class="records-directory" aria-label="查找会话">
        <label class="records-search">
          <Search :size="17" />
          <input ref="search" v-model="query" aria-label="搜索记录" placeholder="搜索会话" type="search" />
        </label>
        <div class="records-actions">
          <select v-if="projects" :value="projects.selectedProjectId.value || ''" aria-label="按项目筛选"
            @change="changeProject(($event.target as HTMLSelectElement).value || null)">
            <option value="">全部项目</option>
            <option v-for="project in projects.projects.value" :key="project.id" :value="project.id">{{ project.name }}</option>
          </select>
          <AervoxButton v-if="openProjectManager" variant="ghost" icon-only :icon="Folder" aria-label="项目管理"
            title="项目管理" @click="launch(openProjectManager)" />
          <AervoxButton v-if="openImportSession" variant="ghost" icon-only :icon="Download" aria-label="导入外部会话"
            title="导入外部会话" @click="launch(openImportSession)" />
        </div>
        <div class="records-list" :aria-busy="loading">
          <p v-if="error" role="alert">会话列表未能更新。<AervoxButton variant="ghost" @click="changeProject(projects?.selectedProjectId.value ?? null)">重试</AervoxButton></p>
          <button v-for="row in matches" :key="row.id" type="button" class="record-choice"
            :aria-pressed="row.id === recordSelection" @click="select(row.id)">
            <span><Pin v-if="row.isPinned" :size="13" /><strong>{{ row.title || '新对话' }}</strong></span>
            <small>{{ new Date(row.updatedAt).toLocaleDateString('zh-CN') }}</small>
            <small v-if="activeSessionId === row.id">当前</small>
          </button>
          <p v-if="loading" role="status">正在读取会话…</p>
          <p v-else-if="!matches.length && !error" role="status">{{ query ? '已加载的会话里没有匹配项' : '这里还没有会话' }}</p>
          <AervoxButton v-if="hasMore" variant="ghost" :disabled="loading" @click="loadMoreSessions()">加载更多会话</AervoxButton>
        </div>
        <AervoxButton variant="secondary" :icon="Plus" :disabled="locked || creating || loading" @click="create">新对话</AervoxButton>
      </section>
      <section v-if="chosen" class="record-detail" aria-label="只读预览">
        <header>
          <button ref="backButton" type="button" aria-label="返回会话列表" @click="select('')">
            <ArrowLeft v-if="narrowDetail" :size="17" /><X v-else :size="17" />
          </button>
          <strong>{{ chosen.title || '新对话' }}</strong>
        </header>
        <HistoryContent :key="chosen.id" :session-id="chosen.id" :open="historyOpen">
          <template #footer="{ ready }">
            <footer>
              <small v-if="locked && chosen.id !== activeSessionId" role="status">先处理当前对话的请求</small>
              <AervoxButton variant="primary" :disabled="!ready || (locked && chosen.id !== activeSessionId)"
                @click="resume">接着聊<ArrowRight :size="16" /></AervoxButton>
            </footer>
          </template>
        </HistoryContent>
      </section>
      <section v-else-if="!narrowSidebar" class="record-detail empty-preview">
        <History :size="25" />选择一段会话回看
      </section>
    </div>
  </AervoxDialog>
</template>

<style scoped>
.records-browser { flex: 1; min-height: 0; padding: 0 18px 18px; display: grid; grid-template-columns: minmax(236px, 35fr) minmax(0,65fr); grid-template-rows: minmax(0,1fr); gap: 16px; color: var(--text-primary); font-size: 14px; }
.records-browser.narrow { grid-template-columns: minmax(0,1fr); padding: 0 12px 12px; }
.records-directory,.record-detail { min-width: 0; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.records-actions,.records-search,.record-detail header,.record-detail footer,.record-choice span { display: flex; align-items: center; gap: 7px; }
.records-search { padding: 0 12px; min-height: 44px; border-radius: 14px; background: var(--bg-input); border: 1px solid var(--border); }
.records-search:focus-within { outline: 2px solid var(--accent); outline-offset: -2px; }
.records-search input,.records-actions select { font: inherit; font-size: 16px; background: transparent; color: inherit; flex: 1; min-width: 0; border: none; height: 40px; }
.records-actions select { padding: 0 6px; font-size: 14px; }
.records-search input { outline: 0; }
.records-search input::placeholder { color: var(--text-muted); }
.records-list { min-height: 0; flex: 1; overflow-y: auto; scrollbar-width: thin; overscroll-behavior: contain; }
.records-list p { margin: 12px; line-height: 1.55; }
.record-choice,.record-detail header button { font: inherit; color: inherit; border: none; background: transparent; cursor: pointer; border-radius: 14px; }
.record-choice { width: 100%; display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 4px; padding: 11px 13px; text-align: left; }
.record-choice:hover,.record-detail header button:hover { background: var(--bg-hover); }
.record-choice[aria-pressed=true] { background: var(--accent-soft); color: var(--accent); }
.record-choice span { grid-column: 1 / -1; }
.records-browser strong { font-weight: 550; text-overflow: ellipsis; white-space: nowrap; overflow: hidden; }
.records-browser small { font-size: 12px; color: var(--text-secondary); }
.record-detail { background: var(--bg-input); border-radius: 18px; padding: 10px 6px 12px; gap: 0; }
.record-detail header { flex-direction: row-reverse; justify-content: space-between; padding-inline: 16px 6px; }
.record-detail header button { flex: none; height: 40px; width: 40px; display: grid; place-items: center; }
.record-detail header strong { font-size: 17px; }
.record-detail footer { padding: 6px 12px 0; justify-content: flex-end; }
.record-detail :deep(.vn-history-list) { padding: 10px 16px; gap: 16px; overscroll-behavior: contain; }
.record-detail :deep(.vn-history-text) { font-size: 15px; padding: 0; border: 0; }
.empty-preview { align-items: center; justify-content: center; color: var(--text-secondary); gap: 15px; }
.narrow .record-detail { background: none; padding: 0; }
.narrow header { flex-direction: row; padding: 0; justify-content: flex-start; }
.narrow .record-detail :deep(.history-controls) { padding: 3px 8px; }
@media (max-height: 470px) {
  .records-directory { gap: 4px; }
  .record-detail header { min-height: 40px; }
  .record-detail :deep(.history-controls) { flex-wrap: nowrap; }
  .record-detail :deep(.history-controls) { padding-block: 0; }
}
</style>
