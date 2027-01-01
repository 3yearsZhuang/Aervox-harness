<script setup lang="ts">
import { computed } from 'vue';
import { History, Moon, PenLine, Search, Settings } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import { useWorkbenchNavigation } from '../../../composables/useWorkbenchNavigation';
import FocusTimerControl from '../FocusTimerControl.vue';
import SeaSound from './SeaSound.vue';

const { layout, timer, openCommandPalette } = useWorkbenchContext();
const { studio, narrowSidebar } = layout;
const { visit, find, showDot } = useWorkbenchNavigation();
const showTimer = computed(() => timer.timerStatus.value !== 'idle' || studio.scene === 'writing');
const quiet = computed(() => studio.scene === 'focus' || studio.scene === 'writing');
</script>

<template>
  <header class="window-header" aria-label="窗边快捷操作" :inert="layout.menuOpen.value" :aria-hidden="layout.menuOpen.value">
    <button v-if="narrowSidebar && !layout.menuOpen.value && studio.scene === 'home'" type="button" class="win-btn win-today"
      @click="visit('today')">今日<i v-if="showDot" aria-hidden="true" /></button>
    <button v-else-if="openCommandPalette && !narrowSidebar && !quiet" type="button"
      class="win-btn" title="查找" aria-label="查找会话、工具和设置" @click="find()">
      <Search :size="18" />
    </button>
    <button v-if="['chat', 'thread', 'desk'].includes(studio.scene)" type="button" class="win-btn"
      title="回看" aria-label="回看" @click="layout.openTool('history')"><History :size="17" /></button>
    <button v-if="studio.scene === 'recall'" type="button" class="win-btn"
      title="随手写" aria-label="随手写" @click="studio.open('desk')"><PenLine :size="17" /></button>
    <FocusTimerControl v-if="showTimer && studio.scene !== 'focus'" />
    <button v-else-if="studio.scene !== 'focus'" type="button" class="win-btn" @click="layout.openTool('timer')">
      <Moon :size="17" />专注
    </button>
    <SeaSound v-if="quiet" />
    <button v-else-if="layout.isWeb.value && !narrowSidebar" class="win-btn win-settings" type="button" aria-label="打开设置" title="打开设置"
      @click="layout.openSettings()">
      <Settings :size="18" />
    </button>
  </header>
</template>
