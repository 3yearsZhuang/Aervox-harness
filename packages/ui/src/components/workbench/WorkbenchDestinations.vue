<script setup lang="ts">
import { destinations, useWorkbenchNavigation } from '../../composables/useWorkbenchNavigation';

defineProps<{ placement: 'top' | 'menu' | 'sidebar' }>();
const { active, showDot, visit } = useWorkbenchNavigation();
</script>

<template>
  <div class="workbench-destinations" :class="'destinations-' + placement" role="group" aria-label="主要入口">
    <button v-for="entry in destinations" :key="entry.id" type="button"
      :class="{ 'window-menu-item': placement === 'menu' }"
      :aria-current="active === entry.id ? 'page' : undefined" @click="visit(entry.id)">
      <component v-if="placement !== 'top'" :is="entry.icon" :size="17" />
      {{ entry.label }}
      <i v-if="entry.id === 'today' && showDot" class="destination-dot" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.workbench-destinations { display: flex; align-items: center; gap: 4px; }
.workbench-destinations button {
  border: none; display: inline-flex; align-items: center; gap: 8px;
  background: transparent; color: inherit; cursor: pointer; font: inherit;
  min-height: 40px; padding: 0 15px; border-radius: 24px; white-space: nowrap;
}
.workbench-destinations button:hover { background: var(--bg-hover, #fff2); }
.workbench-destinations button[aria-current] { background: #ffffff21; font-weight: 600; }
.destinations-top { margin-left: 14px; font-size: 14px; }
.destinations-menu,.destinations-sidebar { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); }
.destinations-sidebar { padding: 0 12px 12px; gap: 3px; }
.destinations-sidebar button { padding: 0 11px; min-height: 38px; border-radius: 12px; font-size: 14px; }
.destinations-sidebar button[aria-current] { background: var(--accent-soft); color: var(--accent); }
.destination-dot { display: inline-block; width: 6px; height: 6px; background: var(--win-gold, var(--accent)); border-radius: 50%; }
.destinations-sidebar .destination-dot { background: var(--accent); }
@media (max-width: 1020px) {
  .destinations-top { margin-left: 4px; gap: 0; }
  .destinations-top button { padding-inline: 10px; }
}
@media (max-width: 760px), (pointer: coarse) {
  .workbench-destinations button { min-height: 44px; }
}
</style>
