<script setup lang="ts">
import { AervoxButton } from '../../primitives';
import { History, PanelsTopLeft, Settings } from 'lucide-vue-next';
import FocusTimerControl from './FocusTimerControl.vue';
import WindowHeader from './window/WindowHeader.vue';
import ExtensionSlot from '../extension/ExtensionSlot.vue';
import { useWorkbenchContext } from '../../composables/workbench-context';

const { layout, conversation, timer } = useWorkbenchContext();
const { isWeb, settingsOpen } = layout;
</script>

<template>
  <WindowHeader v-if="layout.workbenchMode?.value === 'window'" />
  <div v-else class="floating-top-actions">
    <button v-if="layout.workbenchMode?.value === 'companion'" class="win-btn companion-tools" type="button"
      aria-controls="companion-cards" :aria-expanded="layout.companionCardsOpen.value || Boolean(conversation.activeQuestion.value)"
      :disabled="Boolean(conversation.activeQuestion.value)"
      @click="layout.companionCardsOpen.value = !layout.companionCardsOpen.value">
      <PanelsTopLeft :size="17" /><span>工具卡片</span>
    </button>
    <FocusTimerControl v-if="timer.timerStatus.value !== 'idle'" />
    <ExtensionSlot name="header:before" />
    <ExtensionSlot name="header:actions" />

    <AervoxButton v-if="layout.windowAvailable" variant="ghost" icon-only
      type="button" aria-label="回看历史记录" title="回看历史记录" @click="layout.historyOpen.value = true">
      <History :size="18" />
    </AervoxButton>
    <AervoxButton variant="ghost" icon-only v-if="isWeb" class="floating-settings" type="button" aria-label="打开设置" @click="settingsOpen = true">
      <Settings :size="19" />
    </AervoxButton>
  </div>
</template>
