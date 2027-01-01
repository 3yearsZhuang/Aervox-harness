<script setup lang="ts">
import { Grid2X2, Settings } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../composables/workbench-context';
import { useWorkbenchNavigation } from '../../composables/useWorkbenchNavigation';
import WorkbenchMenuItem from './WorkbenchMenuItem.vue';

const { layout, openCommandPalette } = useWorkbenchContext();
const { find } = useWorkbenchNavigation();
</script>

<template>
  <div class="workbench-menu-actions">
    <WorkbenchMenuItem v-if="openCommandPalette" :icon="Grid2X2" label="全部工具" @click="find('tools')" />
    <WorkbenchMenuItem :icon="Settings" label="设置" @click="layout.openSettings()" />
  </div>
</template>

<style scoped>
.workbench-menu-actions { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 4px; }
.workbench-menu-actions button { justify-content: center; }
</style>
