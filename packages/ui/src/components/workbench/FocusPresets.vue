<script setup lang="ts">
import { computed } from 'vue';
import { AervoxSegmentedControl } from '../../primitives';
import { FOCUS_PRESETS } from '../../composables/useWorkbenchTimer';
import { useWorkbenchContext } from '../../composables/workbench-context';

const props = defineProps<{ compact?: boolean }>();
const { timer: { timerMinutes, selectPresetMinutes } } = useWorkbenchContext();
const options = computed(() => FOCUS_PRESETS.map(value => ({
  value: String(value),
  label: props.compact ? `${value}分` : `${value} 分钟`,
})));
</script>

<template>
  <AervoxSegmentedControl
    label="专注时长"
    :model-value="String(timerMinutes)"
    :options="options"
    @update:model-value="selectPresetMinutes(Number($event))"
    @click.stop
  />
</template>
