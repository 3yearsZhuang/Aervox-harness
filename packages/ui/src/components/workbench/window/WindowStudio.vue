<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import StandardConversation from '../StandardConversation.vue';
import WindowHome from './WindowHome.vue';
import WindowRecall from './WindowRecall.vue';
import WindowDesk from './WindowDesk.vue';
import WindowFocus from './WindowFocus.vue';
import WindowTalk from './WindowTalk.vue';

const { layout, conversation, sessions, composer } = useWorkbenchContext();
const { studio } = layout;
const { activeQuestion, pendingApproval, retryAvailable, streaming, story } = conversation;
const draft = computed(() => studio.draftFor(sessions.activeSessionId.value));
const lines = computed(() => story.value.filter(line => line.id !== 1 || line.readOnly || line.turnId));
const needsAttention = computed(() => Boolean(activeQuestion.value || pendingApproval.value || retryAvailable.value));
const scene = computed(() => needsAttention.value ? 'thread' : studio.scene);
const contextLine = ref<number>();

function showContext(lineId: number) {
  contextLine.value = lineId;
  studio.open('thread');
}

function chat() {
  if (lines.value.length) studio.open('chat');
  else studio.home();
  void nextTick(() => composer.composerTextarea.value?.focus());
}
watch(sessions.activeSessionId, () => studio.home(), { flush: 'sync' });
watch([streaming, needsAttention, () => story.value.at(-1)?.state], ([sending, urgent, state]) => {
  if (urgent || state === 'error') studio.open('thread');
  else if (sending) {
    if (studio.scene === 'desk') studio.guideOpen = true;
    else if (studio.scene !== 'thread') studio.open('chat');
  }
}, { immediate: true });
watch([scene, () => studio.guideOpen], ([next, guide]) => {
  if (next !== 'thread') contextLine.value = undefined;
  if (['recall', 'writing', 'focus'].includes(next) || (next === 'desk' && !guide)) {
    composer.stopVoiceInput();
  }
});
</script>

<template>
  <main class="window-studio" :data-window-scene="scene"
    :class="{ 'window-guide-open': studio.guideOpen, 'window-needs-action': needsAttention }">
    <WindowHome v-if="scene === 'home'" :lines="lines" :draft="draft" @chat="chat" />
    <WindowRecall v-else-if="scene === 'recall'" :lines="lines" @chat="chat" @context="showContext" />
    <WindowDesk v-else-if="scene === 'desk' || scene === 'writing'" :draft="draft" :lines="lines" />
    <WindowFocus v-else-if="scene === 'focus'" :draft="draft" />
    <WindowTalk v-else-if="scene === 'chat' && lines.length" :lines="lines" />
    <div v-else class="window-chat mode-standard">
      <div class="window-chat-heading">
        <span>{{ sessions.activeSession.value?.title || '新对话' }}</span>
        <button v-if="!needsAttention" type="button" class="win-btn" @click="studio.open('desk')">一起写 ↗</button>
      </div>
      <StandardConversation :initial-line-id="contextLine" />
    </div>
  </main>
</template>
