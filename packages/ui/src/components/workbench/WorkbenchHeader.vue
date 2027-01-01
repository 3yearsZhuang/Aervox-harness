<script setup lang="ts">
import { AervoxButton } from '../../primitives';
import { History, Moon, PanelsTopLeft, Search, Settings } from 'lucide-vue-next';
import FocusTimerControl from './FocusTimerControl.vue';
import WindowHeader from './window/WindowHeader.vue';
import { useWorkbenchContext } from '../../composables/workbench-context';
import { useWorkbenchNavigation } from '../../composables/useWorkbenchNavigation';

const { layout, conversation, timer, openCommandPalette } = useWorkbenchContext();
const { find } = useWorkbenchNavigation();
</script>

<template>
  <WindowHeader v-if="layout.workbenchMode.value === 'window'" />
  <div v-else class="floating-top-actions" :inert="layout.menuOpen.value" :aria-hidden="layout.menuOpen.value">
    <button v-if="layout.workbenchMode.value === 'companion'" class="win-btn companion-tools" type="button"
      aria-controls="companion-cards" :aria-expanded="layout.companionCardsOpen.value || Boolean(conversation.activeQuestion.value)"
      :disabled="Boolean(conversation.activeQuestion.value)"
      @click="layout.companionCardsOpen.value = !layout.companionCardsOpen.value">
      <PanelsTopLeft :size="17" /><span>工具卡片</span>
    </button>
    <AervoxButton v-if="openCommandPalette" variant="ghost" icon-only class="floating-search"
      aria-label="查找会话、工具和设置" title="查找" @click="find()">
      <Search :size="18" />
    </AervoxButton>
    <AervoxButton variant="ghost" icon-only class="floating-history"
      aria-label="回看历史记录" title="回看历史记录" @click="layout.openTool('history')">
      <History :size="18" />
    </AervoxButton>
    <FocusTimerControl v-if="timer.timerStatus.value !== 'idle'" />
    <AervoxButton v-else variant="ghost" icon-only aria-label="专注" title="专注" @click="layout.openTool('timer')">
      <Moon :size="18" />
    </AervoxButton>
    <AervoxButton v-if="layout.isWeb.value" variant="ghost" icon-only class="floating-settings"
      aria-label="打开设置" title="打开设置" @click="layout.openSettings()">
      <Settings :size="19" />
    </AervoxButton>
  </div>
</template>
