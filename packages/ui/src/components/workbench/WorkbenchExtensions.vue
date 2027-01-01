<script setup lang="ts">
import { computed, ref } from 'vue';
import { Puzzle } from 'lucide-vue-next';
import { AervoxDialog, AervoxSegmentedControl } from '../../primitives';
import { useWorkbenchContext } from '../../composables/workbench-context';
import ExtensionSlot from '../extension/ExtensionSlot.vue';

const { layout, registry } = useWorkbenchContext();
const hasWidgets = computed(() => !!registry?.getSlotComponents('sidecards:widgets').length);
const section = ref('extensions');
const sections = [{ value: 'extensions', label: '扩展' }, { value: 'widgets', label: '小组件' }];
</script>

<template>
  <AervoxDialog v-model="layout.taskCenterOpen.value" title="扩展与小组件" :icon="Puzzle" size="lg" destroy-on-close>
    <AervoxSegmentedControl v-if="hasWidgets" v-model="section" :options="sections" label="扩展内容" />
    <ExtensionSlot v-if="hasWidgets && section === 'widgets'" name="sidecards:widgets"
      :context="{ beforeOpen: layout.closeTaskCenter }" />
    <template v-else>
      <div class="extension-actions">
        <ExtensionSlot name="header:before" />
        <ExtensionSlot name="header:actions" />
        <ExtensionSlot name="nav:menu-items" />
      </div>
      <ExtensionSlot v-if="layout.workbenchMode.value === 'companion'" name="companion:cards"
        :context="{ beforeOpen: layout.closeTaskCenter }" wrapper-class="companion-today-cards" />
      <div v-else class="task-card-grid">
        <ExtensionSlot name="taskcenter:cards" />
      </div>
    </template>
  </AervoxDialog>
</template>

<style scoped>
.extension-actions,.extension-actions :deep(.aervox-extension-slot) {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
}
.extension-actions { margin-bottom: 14px; }
.extension-actions :deep(.menu-item) {
  display: inline-flex; gap: 8px; align-items: center; min-height: 42px;
  padding: 8px 14px; font: inherit; border-radius: 16px; background: var(--bg-input);
  color: var(--text-primary); border: none; cursor: pointer;
}
.extension-actions :deep(.menu-item:hover) { background: var(--bg-hover); }
.aervox-segmented { margin-bottom: 14px; }
</style>
