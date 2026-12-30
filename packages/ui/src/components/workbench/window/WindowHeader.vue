<script setup lang="ts">
import { computed } from 'vue';
import { History, Moon, PenLine, Settings } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import FocusTimerControl from '../FocusTimerControl.vue';
import SeaSound from './SeaSound.vue';

const { layout, timer } = useWorkbenchContext();
const { studio } = layout;
const showTimer = computed(() => timer.timerStatus.value !== 'idle' || studio.scene === 'writing');
</script>

<template>
  <header class="window-header" aria-label="窗边快捷操作">
    <template v-if="studio.scene !== 'focus' && studio.scene !== 'writing'">
      <button v-if="studio.scene === 'recall'" type="button" class="win-btn" @click="studio.open('desk')">
        <PenLine :size="17" />随手记
      </button>
      <button v-else type="button" class="win-btn" @click="studio.open('recall')">
        <History :size="17" />回看
      </button>
    </template>
    <FocusTimerControl v-if="showTimer && studio.scene !== 'focus'" />
    <button v-else-if="studio.scene !== 'focus'" type="button" class="win-btn" @click="layout.openTool('timer')">
      <Moon :size="17" />专注
    </button>
    <SeaSound v-if="studio.scene === 'focus' || studio.scene === 'writing'" />
    <button v-else-if="layout.isWeb.value" class="win-btn win-settings" type="button" aria-label="打开设置" title="打开设置"
      @click="layout.openSettingsCategory('appearance')">
      <Settings :size="18" />
    </button>
  </header>
</template>
