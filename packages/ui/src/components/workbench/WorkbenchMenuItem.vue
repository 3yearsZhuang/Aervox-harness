<script setup lang="ts">
import type { Component } from 'vue';
import { AervoxButton } from '../../primitives';

defineProps<{ label: string; icon?: Component; current?: boolean }>();
</script>

<template>
  <AervoxButton variant="ghost" class="workbench-menu-item" :icon="icon" :aria-current="current ? 'page' : undefined">
    <span class="menu-label">{{ label }}<slot /></span>
    <slot name="trailing" />
  </AervoxButton>
</template>

<style scoped>
.workbench-menu-item {
  justify-content: flex-start;
  gap: 9px;
  min-width: 0;
  min-height: 42px;
  padding: 7px 11px;
  border: 0;
  border-radius: 12px;
  color: inherit;
  font-weight: 400;
  font-size: 14px;
  text-align: start;
  white-space: normal;
  touch-action: manipulation;
}
.workbench-menu-item :deep(.btn-icon) { flex: none; width: 17px; height: 17px; stroke-width: 1.7; }
.workbench-menu-item :deep(.btn-text) { min-width: 0; }
.menu-search :deep(.btn-text) { flex: 1; }
.menu-label { min-width: 0; overflow-wrap: anywhere; }
.workbench-menu-item:hover { background: var(--bg-hover); }
.workbench-menu-item[aria-current] { background: var(--accent-soft); color: var(--accent); font-weight: 600; }
.workbench-menu-item:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
@media (max-width: 760px), (pointer: coarse) {
  .workbench-menu-item { min-height: 44px; }
}
</style>
