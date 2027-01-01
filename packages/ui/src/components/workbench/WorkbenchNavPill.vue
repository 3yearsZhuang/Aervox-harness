<script setup lang="ts">
import { useWorkbenchContext } from '../../composables/workbench-context';
import WindowMenu from './window/WindowMenu.vue';

const { layout } = useWorkbenchContext();
</script>

<template>
  <WindowMenu :companion="layout.workbenchMode.value !== 'window'" />
</template>
