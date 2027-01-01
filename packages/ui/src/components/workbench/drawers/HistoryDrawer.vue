<script setup lang="ts">
import { History } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { AervoxDrawer } from '../../../primitives';
import HistoryContent from './HistoryContent.vue';
import RecordBrowser from './RecordBrowser.vue';

const { layout, sessions } = useWorkbenchContext();
const { historyOpen, recordSelection } = layout;
</script>

<template>
  <RecordBrowser v-if="recordSelection != null" />
  <AervoxDrawer v-else v-model="historyOpen" title="对话回看" :icon="History" width="480px" aria-label="对话回看" no-padding>
    <HistoryContent :open="historyOpen" :session-id="sessions.activeSessionId.value" />
  </AervoxDrawer>
</template>
