<script setup lang="ts">
import { computed } from 'vue';
import { ArrowLeft, Moon, Pause, PenLine, Play, RotateCcw, SlidersHorizontal } from 'lucide-vue-next';
import { useWorkbenchContext } from '../../../composables/workbench-context';
import FocusPresets from '../FocusPresets.vue';
import type { WindowDraft } from '../../../composables/useWindowStudio';

const props = defineProps<{ draft: WindowDraft }>();
const { layout, timer } = useWorkbenchContext();
const { studio } = layout;
const {
  timerRunning, timerMinutes, timerStatus, timerAction, formattedTime,
  startTimer, toggleTimer, resetTimer, selectPresetMinutes,
} = timer;
const goal = computed(() => props.draft.title.trim() || '留一段安静的时间');
const dots = Array.from({ length: 88 }, (_, i) => {
  const peak = Math.exp(-(((i - 20) / 17) ** 2)) + .62 * Math.exp(-(((i - 76) / 11) ** 2));
  return 1 + Math.floor(peak * (7 + 6 * Math.cos(i * 8.02) ** 2 + 3 * Math.sin(i * 2.7)));
});
function write() {
  startTimer();
  studio.open('writing');
}
</script>

<template>
  <section class="window-focus" aria-label="专注计时" :data-status="timerStatus">
    <div class="window-goal"><Moon :size="19" /><span>{{ goal }}</span></div>
    <div class="window-count" role="timer" :aria-label="formattedTime">
      {{ formattedTime.slice(0, 2) }}<span>:</span>{{ formattedTime.slice(-2) }}
    </div>
    <div class="window-spectrum" aria-hidden="true" :class="{ 'is-playing': timerRunning }">
      <i v-for="(height, index) in dots" :key="index"
        :style="{ height: height * 6 + '%', animationDelay: '-' + (index % 11) * .17 + 's' }" />
      <b class="window-cat-asleep" />
    </div>
    <div v-if="timerRunning || timerStatus === 'complete'" class="window-date" role="status">
      <i />{{ timerRunning ? `专注中 · ${timerMinutes} 分钟` : '这一段结束了，休息一下吧' }}
    </div>
    <FocusPresets v-else class="window-presets" />
    <div class="window-actions">
      <button type="button" class="win-btn win-primary" @click="toggleTimer">
        <component :is="timerRunning ? Pause : Play" :size="15" fill="currentColor" />
        {{ timerAction }}
      </button>
      <label v-if="timerStatus === 'idle'" class="win-btn win-round window-duration" title="自定义专注时长">
        <SlidersHorizontal :size="17" aria-hidden="true" />
        <select :value="timerMinutes" aria-label="自定义专注时长" @change="selectPresetMinutes(Number(($event.target as HTMLSelectElement).value))">
          <option v-for="minute in 60" :key="minute" :value="minute">{{ minute }} 分钟</option>
        </select>
      </label>
      <button v-else class="win-btn win-round" type="button" aria-label="重置专注计时" title="重置专注计时" @click="resetTimer"><RotateCcw :size="17" /></button>
    </div>
    <footer class="window-focus-foot">
      <button type="button" class="win-btn" @click="studio.back()"><ArrowLeft :size="16" />返回</button>
      <button type="button" class="win-btn" @click="write"><PenLine :size="16" />专注写作</button>
    </footer>
  </section>
</template>
