<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { Check, Copy, FilePenLine, MessageSquare, Moon, Undo2, X } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import type { StoryLine } from '../../../composables/useWorkbenchConversation';
import { canUseText, insertSuggestion, undoSuggestion, type WindowDraft } from '../../../composables/useWindowStudio';
import { renderMarkdown } from '../../../utils/markdown';

const props = defineProps<{ draft: WindowDraft; lines: StoryLine[] }>();
const { layout, conversation, composer, timer } = useWorkbenchContext();
const { studio, companionDisplayName } = layout;
const editor = ref<HTMLTextAreaElement>();
const selection = computed({
  get: () => props.draft.selection,
  set: value => { props.draft.selection = value; },
});
const showGuide = ref<HTMLButtonElement>();
const hideGuide = ref<HTMLButtonElement>();
const narrow = ref(false);
let media: MediaQueryList | undefined;
const overlay = computed(() => narrow.value && studio.guideOpen && studio.scene === 'desk');
function resize() {
  narrow.value = Boolean(media?.matches);
}
function onEscape(event: KeyboardEvent) {
  if (overlay.value && event.key === 'Escape' && !event.isComposing && !event.defaultPrevented
    && event.target instanceof Element && event.target.closest('.immersive-console')) {
    event.preventDefault();
    studio.guideOpen = false;
  }
}
onMounted(() => {
  media = window.matchMedia?.('(max-width: 850px)');
  resize();
  if (selection.value) editor.value?.setSelectionRange(...selection.value);
  media?.addEventListener('change', resize);
  document.addEventListener('keydown', onEscape);
});
onUnmounted(() => {
  media?.removeEventListener('change', resize);
  document.removeEventListener('keydown', onEscape);
});
watch(overlay, open => {
  if (open && document.activeElement !== composer.composerTextarea.value) hideGuide.value?.focus({ preventScroll: true });
  if (!open && narrow.value) showGuide.value?.focus({ preventScroll: true });
}, { flush: 'post' });
const feedback = ref('');
const composerHint = ref('');
watch([conversation.streaming, composer.input], ([sending, input]) => {
  if (sending || !input.trim()) composerHint.value = '';
});
const writing = computed(() => studio.scene === 'writing');
const length = computed(() => Array.from(props.draft.body.replace(/\s/g, '')).length);
const last = computed(() => props.lines.at(-1));
const suggestion = computed(() => {
  const line = last.value;
  return canUseText(line) && line.speaker === 'assistant' ? line : undefined;
});
const adopted = computed(() => {
  const line = suggestion.value;
  const undo = props.draft.undo;
  return line && undo && undo.source === (line.turnId ?? line.id) && undo.text === line.text;
});
function trackSelection() {
  const el = editor.value;
  selection.value = el && el.selectionEnd > el.selectionStart ? [el.selectionStart, el.selectionEnd] : undefined;
}
function onEdit() {
  props.draft.undo = undefined;
  feedback.value = '';
  composerHint.value = '';
  selection.value = undefined;
}
function adopt() {
  if (!suggestion.value) return;
  insertSuggestion(props.draft, suggestion.value, selection.value);
  const append = !selection.value;
  selection.value = undefined;
  feedback.value = '';
  void nextTick(() => {
    if (editor.value && append) editor.value.scrollTop = editor.value.scrollHeight;
  });
}
async function prepare() {
  const range = selection.value;
  const text = range ? props.draft.body.slice(...range) : props.draft.body;
  if (!text.trim()) return;
  // Place the exact request in the existing input. The user may edit, discard,
  // or send it through the same path as any other message.
  if (composer.input.value.trim()) {
    composerHint.value = '输入框里还有内容，请先发送或清空。';
  } else {
    composer.input.value = '请润色以下文字，只返回改写后的正文。\n\n' + text;
    composerHint.value = '已放入输入框，确认后再发送。';
  }
  studio.guideOpen = true;
  await nextTick();
  composer.composerTextarea.value?.focus();
}
async function copyDraft() {
  try {
    await navigator.clipboard.writeText([props.draft.title, props.draft.body].filter(Boolean).join('\n\n'));
    feedback.value = '稿件已复制';
  } catch {
    feedback.value = '无法访问剪贴板，请选中文字后复制。';
  }
}
function startWriting() {
  studio.open('writing');
  timer.startTimer();
  void nextTick(() => editor.value?.focus());
}
</script>

<template>
  <div class="window-desk">
    <section class="window-paper" aria-label="我的稿纸" :inert="overlay">
      <div class="window-paper-head">
        <FilePenLine :size="16" />
        <span>{{ writing ? '专注写作' : '随手写' }}</span>
        <span v-if="!writing" class="window-paper-note">仅本页保留</span>
        <button class="win-btn" type="button" :disabled="!draft.title && !draft.body" aria-label="复制稿件" title="复制稿件" @click="copyDraft"><Copy :size="16" /></button>
        <button v-if="!writing" class="win-btn" type="button" aria-label="收起稿件" @click="studio.home()"><X :size="17" /></button>
      </div>
      <div class="window-manuscript">
        <input v-model="draft.title" maxlength="100" placeholder="无题" aria-label="稿件标题" @input="feedback = ''" />
        <textarea ref="editor" v-model="draft.body" aria-label="稿件正文" placeholder="从第一句话开始写…"
          @input="onEdit" @select="trackSelection" @keyup="trackSelection" @pointerup="trackSelection" />
      </div>
      <div class="window-paper-foot">
        <small>{{ length }} 字</small>
        <button v-if="draft.undo && draft.undo.after === draft.body" class="win-btn" type="button"
          @click="undoSuggestion(draft); selection = undefined"><Undo2 :size="15" />撤销</button>
        <button v-if="writing" type="button" class="win-btn" @click="studio.open('desk'); studio.guideOpen = true">
          <MessageSquare :size="15" />叫{{ companionDisplayName }}帮忙
        </button>
        <template v-else>
          <button v-if="draft.body.trim()" class="win-btn" type="button" @click="prepare">
            {{ selection ? '润色选段' : '润色全文' }}
          </button>
          <button type="button" class="win-btn" @click="startWriting"><Moon :size="15" />专注写作</button>
          <button ref="showGuide" class="win-btn win-mobile-guide" type="button" :aria-label="'叫' + companionDisplayName + '帮忙'"
            @click="studio.guideOpen = true"><MessageSquare :size="19" /></button>
        </template>
      </div>
      <p v-if="feedback" role="status" class="window-paper-status">{{ feedback }}</p>
    </section>
    <button v-if="!writing && studio.guideOpen" type="button" class="window-guide-mask" aria-label="返回稿纸" @click="studio.guideOpen = false" />
    <aside v-if="!writing" class="window-guide" :class="{ 'window-guide-sheet': overlay }" :aria-label="companionDisplayName + '的建议'">
      <div class="window-byline">
        <i class="window-mark" aria-hidden="true" />{{ companionDisplayName }}
        <button ref="hideGuide" class="win-btn win-mobile-guide" type="button" aria-label="收起建议" @click="studio.guideOpen = false"><X :size="19" /></button>
      </div>
      <small v-if="composerHint" class="window-guide-hint" role="status">{{ composerHint }}</small>
      <template v-if="suggestion || conversation.streaming.value || last?.state === 'stopped'">
        <span v-if="conversation.streaming.value || last?.state === 'stopped'" class="window-version" role="status">{{ conversation.streaming.value ? '正在回复…' : '已停止回复' }}</span>
        <div v-if="last?.text" class="window-advice markdown-body" tabindex="0" v-html="renderMarkdown(last.text)" />
        <div class="window-actions">
          <span v-if="adopted" role="status"><Check :size="16" /> 已采用</span>
          <button v-else-if="suggestion && !conversation.streaming.value" type="button" class="win-btn win-primary" @click="adopt">
            <Check :size="16" />{{ selection ? '替换选段' : '追加到稿末' }}
          </button>
          <button type="button" class="win-btn" @click="studio.open('thread')">查看对话</button>
        </div>
      </template>
      <template v-else>
        <h2>想从哪一段开始？</h2>
        <p>选中文字后可以润色选段。</p>
      </template>
    </aside>
  </div>
</template>
