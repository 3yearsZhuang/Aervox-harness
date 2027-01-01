<script setup lang="ts">
import { AervoxButton, AervoxCard } from '../../primitives';
import { computed, nextTick, ref, watch } from 'vue';
import {
  AlertTriangle,
  ArrowUp,
  AudioLines,
  BrainCircuit,
  ChevronDown,
  ChevronUp,
  MessageCircle,
  MessageSquarePlus,
  Mic,
  MicOff,
  Paperclip,
  Send,
  ShieldAlert,
  ShieldCheck,
  Square,
} from 'lucide-vue-next';
import ExtensionSlot from '../extension/ExtensionSlot.vue';
import ComposerAttachments from './ComposerAttachments.vue';
import type { ComposerContractProps } from '../../registry/types';
import { useWorkbenchContext } from '../../composables/workbench-context';

const props = defineProps<Partial<ComposerContractProps>>();

const emit = defineEmits<{
  (e: 'update:input', value: string): void;
  (e: 'send', text?: string, options?: { metadata?: Record<string, unknown>; resend?: boolean }): void;
  (e: 'voice-trigger'): void;
  (e: 'attachment-picker'): void;
}>();

const { layout, composer, conversation, proactive, sendMessage } = useWorkbenchContext();
const { isWeb, enterToSend, openSettingsCategory } = layout;
const standardMode = computed(() => layout.workbenchMode.value === 'standard');
const windowMode = computed(() => layout.workbenchMode.value === 'window');
const roomMode = computed(() => windowMode.value || Boolean(layout.windowAvailable));
const windowTools = ref(false);
const windowHint = computed(() => windowMode.value && layout.studio?.scene === 'desk'
  ? '告诉' + layout.companionDisplayName.value + '怎么改…'
  : '和' + layout.companionDisplayName.value + '说点什么…');
const {
  input,
  composerOpen,
  composerPlaceholder,
  composerTextarea,
  attachmentFileInput,
  pendingAttachments,
  attachmentError,
  attachmentUploading,
  attachmentAccept,
  voiceInput,
  voiceInputError,
  voiceInputStarting,
  expandComposer,
  collapseComposer,
  triggerAttachmentPicker,
  handleFilesChosen,
  toggleVoiceInput,
  handleComposerEnter,
  handleCompositionStart,
  handleCompositionEnd,
  handleComposerInputOrKey,
} = composer;
const { streaming, toolApprovalMode, toggleToolApprovalMode, canStop, stopping, stopError, stopReply } = conversation;
const { proactiveActive } = proactive;
const showComposer = computed(() => composerOpen.value || standardMode.value || windowMode.value || streaming.value);
const canSend = computed(() => Boolean(input.value.trim() || pendingAttachments.value.length)
  && !streaming.value && !attachmentUploading.value && !(roomMode.value && conversation.historyBlocked.value));
const composerStatus = computed(() => {
  if (attachmentUploading.value) return '正在上传附件…';
  if (roomMode.value && stopping.value) return '正在停止回复…';
  if (roomMode.value && stopError.value) return stopError.value;
  if (streaming.value) return '正在回复，你可以先写下一条消息';
  if (voiceInputStarting.value) return '正在准备语音输入…';
  if (voiceInput.isTranscribing.value) return '正在将语音转成文字…';
  if (voiceInput.isListening.value) return '正在录音，点击麦克风结束';
  return '';
});
watch([input, showComposer, standardMode, windowMode, () => layout.studio?.scene, () => layout.studio?.guideOpen], async () => {
  await nextTick();
  const textarea = composerTextarea.value;
  if (textarea) {
    textarea.style.height = '32px';
    textarea.style.height = `${Math.min(160, Math.max(32, textarea.scrollHeight))}px`;
  }
}, { immediate: true });

const accessChipLabel = computed(() =>
  proactiveActive.value
    ? '主动智能模式'
    : toolApprovalMode.value === 'full_access'
      ? '完全访问'
      : '操作需确认',
);

const accessChipIcon = computed(() =>
  proactiveActive.value
    ? BrainCircuit
    : toolApprovalMode.value === 'full_access'
      ? ShieldAlert
      : ShieldCheck,
);

function onFormSubmit() {
  if (!canSend.value) return;
  if (props.onSend) {
    void props.onSend(input.value);
  } else {
    emit('send', input.value);
    void sendMessage();
  }
}

function handleAttachmentTrigger() {
  if (props.onAttachmentPicker) {
    props.onAttachmentPicker();
  } else {
    emit('attachment-picker');
    triggerAttachmentPicker();
  }
}

function handleVoiceTrigger() {
  if (props.onVoiceTrigger) {
    props.onVoiceTrigger();
  } else {
    emit('voice-trigger');
    toggleVoiceInput();
  }
}
</script>

<template>
  <AervoxCard as="section" class="composer-dock companion-panel" :class="{
    open: showComposer,
    'has-draft': input.trim() || pendingAttachments.length,
    'window-tools-open': windowMode && windowTools,
  }" aria-label="消息输入">
    <div v-if="!showComposer" class="composer-collapsed-row">
      <button class="composer-collapsed" type="button" aria-label="展开发消息输入框" aria-expanded="false" @click="expandComposer">
        <MessageCircle :size="16" />
        <span class="composer-collapsed-hint">{{ input.trim() || (roomMode ? windowHint : composerPlaceholder) }}</span>
        <span class="composer-access-chip" :class="{ full: toolApprovalMode === 'full_access', proactive: proactiveActive }">
          <component :is="accessChipIcon" :size="12" />
          {{ accessChipLabel }}
        </span>
        <ChevronUp :size="15" />
      </button>
      <ExtensionSlot name="composer:indicator" />
    </div>

    <form v-else class="composer-expanded" @submit.prevent="onFormSubmit">
      <label class="sr-only" for="aervox-composer">输入要发送给思隅的内容</label>
      <input
        ref="attachmentFileInput"
        type="file"
        class="sr-only"
        multiple
        :accept="attachmentAccept"
        aria-label="选择要上传的附件（图片 / PDF / 文档 / 音频）"
        @change="handleFilesChosen"
      />
      <ComposerAttachments />
      <button v-if="windowMode" class="win-btn window-more" type="button" :aria-expanded="windowTools"
        title="附件与权限" aria-label="附件与权限" @click="windowTools = !windowTools">
        <MessageSquarePlus :size="20" />
      </button>
      <textarea
        id="aervox-composer"
        ref="composerTextarea"
        v-model="input"
        aria-label="输入要发送给思隅的内容"
        rows="1"
        :placeholder="standardMode ? '发送消息' : roomMode ? windowHint : composerPlaceholder"
        :disabled="attachmentUploading"
        :aria-describedby="composerStatus ? 'aervox-composer-status' : undefined"
        @keydown.enter="handleComposerEnter"
        @input="handleComposerInputOrKey"
        @compositionstart="handleCompositionStart"
        @compositionend="handleCompositionEnd"
      />
      <div v-if="attachmentError" class="composer-error-banner" role="alert">
        <AlertTriangle :size="13" />
        <span>{{ attachmentError }}</span>
      </div>
      <div v-if="voiceInputError" class="composer-error-banner" role="alert">
        <AlertTriangle :size="13" />
        <span>{{ voiceInputError }}</span>
      </div>
      <p v-if="composerStatus" id="aervox-composer-status" class="composer-status" :class="{ recording: voiceInput.isListening.value }" role="status">
        <span class="composer-status-dot" aria-hidden="true" />
        {{ composerStatus }}
      </p>
      <div class="composer-footer companion-panel-footer">
        <div class="composer-ops">
          <AervoxButton variant="ghost"
            class="composer-op-btn composer-access-btn"
            :icon="accessChipIcon"
            type="button"
            :title="toolApprovalMode === 'full_access' ? '当前已开启完全访问（点击切换）' : '当前处于普通授权模式（点击开启完全访问）'"
            :class="{ active: toolApprovalMode === 'full_access', full: toolApprovalMode === 'full_access' }"
            :aria-pressed="toolApprovalMode === 'full_access'"
            :disabled="streaming"
            @click="toggleToolApprovalMode"
          >
            <span>{{ accessChipLabel }}</span>
          </AervoxButton>
          <AervoxButton variant="ghost"
            v-if="!isWeb"
            class="composer-op-btn composer-proactive-btn"
            :icon="BrainCircuit"
            type="button"
            :title="proactiveActive ? '主动智能模式已生效（点击管理）' : '开启全量本地画像与主动智能模式'"
            :class="{ active: proactiveActive }"
            :aria-pressed="proactiveActive"
            @click="openSettingsCategory('proactive')"
          >
            <span>{{ proactiveActive ? '主动智能生效中' : '主动智能模式' }}</span>
          </AervoxButton>
          <AervoxButton variant="ghost"
            class="composer-op-btn composer-attachment-btn"
            :icon="Paperclip"
            icon-only
            aria-label="添加附件"
            type="button"
            title="上传附件（图片 / PDF / 文档 / 音频，单文件 ≤10MB）"
            :class="{ uploading: attachmentUploading }"
            :disabled="streaming || attachmentUploading || pendingAttachments.length >= 10"
            @click="handleAttachmentTrigger"
          >
            <span v-if="pendingAttachments.length > 0" class="composer-op-count">{{ pendingAttachments.length }}</span>
          </AervoxButton>
          <AervoxButton variant="ghost"
            class="composer-op-btn composer-voice-btn"
            :icon="voiceInput.isListening.value ? MicOff : roomMode ? AudioLines : Mic"
            icon-only
            :aria-label="voiceInput.isListening.value ? '停止语音输入' : '语音输入'"
            type="button"
            :title="voiceInput.isListening.value ? '点击停止语音输入' : '语音输入（点击开始录音）'"
            :class="{ active: voiceInput.isListening.value, recording: voiceInput.isListening.value }"
            :aria-pressed="voiceInput.isListening.value"
            :disabled="streaming"
            @click="handleVoiceTrigger"
          />
          <ExtensionSlot name="composer:toolbar-actions" />
        </div>
        <div class="composer-actions">
          <AervoxButton v-if="!standardMode && !windowMode && !streaming" variant="ghost" icon-only
            class="composer-collapse"
            type="button"
            aria-label="收起输入框"
            aria-expanded="true"
            aria-controls="aervox-composer"
            title="收起输入框"
            @click="collapseComposer"
          >
            <ChevronDown :size="16" />
          </AervoxButton>
          <span class="composer-shortcut-hint">{{ enterToSend ? 'Enter 发送 · Shift+Enter 换行' : '点击发送或使用快捷键' }}</span>
          <AervoxButton v-if="roomMode && streaming" variant="ghost" class="composer-send" icon-only
            type="button" :disabled="!canStop" aria-label="停止回复" title="停止回复" @click="stopReply">
            <Square :size="14" fill="currentColor" />
          </AervoxButton>
          <AervoxButton v-else :variant="canSend ? 'primary' : 'ghost'"
            class="composer-send"
            :icon="roomMode ? ArrowUp : Send"
            icon-only
            type="submit"
            :disabled="!canSend"
            :title="streaming ? '回复结束后即可发送' : (attachmentUploading ? '附件上传完成后即可发送' : '发送消息')"
            :aria-label="streaming ? '思隅正在回应' : (attachmentUploading ? '正在上传附件' : '发送消息')"
          />
        </div>
      </div>
      <ExtensionSlot name="composer:bottom-bar" />
    </form>
  </AervoxCard>
</template>
