<script setup lang="ts">
import { useId } from 'vue';
import AervoxSwitch from '../form/AervoxSwitch.vue';

defineProps<{ label: string; description?: string; modelValue: boolean; disabled?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; change: [value: boolean] }>();
const hintId = useId();

function update(value: boolean) {
  emit('update:modelValue', value);
  emit('change', value);
}
</script>

<template>
  <label class="settings-row settings-choice-row">
    <span><strong>{{ label }}</strong><small v-if="description" :id="hintId">{{ description }}</small></span>
    <AervoxSwitch :model-value="modelValue" :disabled="disabled" :aria-label="label"
      :aria-describedby="description ? hintId : undefined" @update:model-value="update" />
  </label>
</template>

<style scoped>
.settings-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 48px; }
.settings-row > span { min-width: 0; display: grid; gap: 3px; overflow-wrap: anywhere; }
.settings-row > span small { white-space: normal; line-height: 1.55; }
.settings-row:has(:enabled) { cursor: pointer; }
</style>
