<script setup lang="ts">
import { destinations, useWorkbenchNavigation } from '../../composables/useWorkbenchNavigation';
import WorkbenchMenuItem from './WorkbenchMenuItem.vue';

defineProps<{ placement: 'top' | 'menu' | 'sidebar' }>();
const { active, showDot, visit } = useWorkbenchNavigation();
</script>

<template>
  <div class="workbench-destinations" :class="'destinations-' + placement" role="group" aria-label="主要入口">
    <WorkbenchMenuItem v-for="entry in destinations" :key="entry.id" :icon="placement === 'top' ? undefined : entry.icon"
      :label="entry.label" :current="active === entry.id" @click="visit(entry.id)">
      <i v-if="entry.id === 'today' && showDot" class="destination-dot" aria-hidden="true" />
    </WorkbenchMenuItem>
  </div>
</template>

<style scoped>
.workbench-destinations { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 4px; }
.destinations-top { margin-left: 14px; grid-template-columns: repeat(4, auto); }
.destinations-top button { border-radius: 24px; padding-inline: 15px; white-space: nowrap; }
.destinations-top button[aria-current] { background: #ffffff21; color: inherit; }
.destinations-menu button { justify-content: center; flex-direction: column; gap: 6px; padding: 9px 2px; }
.destinations-sidebar { padding: 0 12px 10px; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px; }
.destination-dot { display: inline-block; vertical-align: top; margin: 2px -8px 0 2px; width: 6px; height: 6px; background: var(--accent); border-radius: 50%; }
@media (max-width: 1020px) {
  .destinations-top { margin-left: 4px; gap: 0; }
  .destinations-top button { padding-inline: 10px; }
}
</style>
