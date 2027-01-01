<script setup lang="ts">
import { computed } from 'vue';
import { ChevronDown, CircleCheck } from 'lucide-vue-next';
import { ElDropdown, ElDropdownMenu, ElDropdownItem } from 'element-plus/es/components/dropdown/index.mjs';
import AervoxBrandMark from '../AervoxBrandMark.vue';
import { AervoxButton, AervoxSegmentedControl } from '../../primitives';
import { useWorkbenchContext } from '../../composables/workbench-context';
import { useWorkbenchModes } from '../../composables/useWorkbenchNavigation';
import WorkbenchModePreview from './WorkbenchModePreview.vue';

const props = defineProps<{ preview?: boolean; dropdown?: boolean }>();
const { layout } = useWorkbenchContext();
const modes = useWorkbenchModes();
const brand = layout.windowAvailable ? '思隅' : 'Aervox 思隅';
const options = computed(() => props.preview ? modes.value.map(({ value, label }) => ({ value, label })) : modes.value);
function choose(value: string) {
  const mode = modes.value.find(option => option.value === value);
  if (!mode) return;
  if (props.preview || props.dropdown) layout.switchWorkbenchMode(mode.value);
  else layout.runMenuAction(() => layout.switchWorkbenchMode(mode.value));
}
</script>

<template>
  <ElDropdown v-if="dropdown && modes.length > 1" trigger="click" @command="choose">
    <AervoxButton variant="ghost" class="brand-badge" aria-label="切换工作台布局" title="切换工作台布局">
      <AervoxBrandMark :size="22" aria-hidden="true" />
      <span class="brand-title">{{ brand }}</span>
      <ChevronDown :size="15" aria-hidden="true" />
    </AervoxButton>
    <template #dropdown>
      <ElDropdownMenu>
        <ElDropdownItem v-for="mode in modes" :key="mode.value" :command="mode.value" :disabled="layout.workbenchMode.value === mode.value">
          <component :is="mode.icon" :size="15" aria-hidden="true" />{{ mode.label }}
        </ElDropdownItem>
      </ElDropdownMenu>
    </template>
  </ElDropdown>
  <div v-else-if="dropdown" class="brand-badge">
    <AervoxBrandMark :size="22" aria-hidden="true" />
    <span class="brand-title">{{ brand }}</span>
  </div>
  <AervoxSegmentedControl v-else :class="preview ? 'settings-modes' : 'window-layout-choices'"
    :model-value="layout.workbenchMode.value" :options="options" label="工作台布局" @update:model-value="choose">
    <template v-if="preview" #preview="{ option }">
      <WorkbenchModePreview :mode="option.value" />
      <CircleCheck v-if="option.value === layout.workbenchMode.value" class="mode-check" :size="17" aria-hidden="true" />
    </template>
  </AervoxSegmentedControl>
</template>
