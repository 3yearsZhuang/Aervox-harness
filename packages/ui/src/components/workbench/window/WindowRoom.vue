<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { useRoomViewport } from '../../../composables/useRoomViewport';
import { useWorkbenchContext } from '../../../composables/workbench-context';

const { studio, isMobile } = useWorkbenchContext().layout;
const room = ref<HTMLElement>();
let observer: ResizeObserver | undefined;
useRoomViewport(room, isMobile.value);

// Keep the lamp in the photograph under the hit target, also on portrait screens.
function positionLamp() {
  const el = room.value;
  if (!el) return;
  const w = el.clientWidth;
  const h = el.clientHeight;
  const scale = Math.max(w / 1586, h / 992);
  const overflow = 1586 * scale - w;
  const crop = overflow > 1 ? Math.max(.5, Math.min(.83, (1351 * scale - .95 * w) / overflow)) : .5;
  el.style.setProperty('--room-crop', crop * 100 + '%');
  el.style.setProperty('--lamp-x', (1351 * scale - overflow * crop) + 'px');
  el.style.setProperty('--lamp-y', (541 * scale - (992 * scale - h) / 2) + 'px');
  el.style.setProperty('--lamp-w', 234 * scale + 'px');
  el.style.setProperty('--lamp-h', 336 * scale + 'px');
}
onMounted(() => {
  positionLamp();
  if (room.value && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(positionLamp);
    observer.observe(room.value);
  }
});
onUnmounted(() => {
  observer?.disconnect();
});
</script>

<template>
  <div ref="room" class="window-room" :class="['room-' + studio.scene, { 'room-dim': studio.dimmed }]">
    <div class="window-light" />
    <button v-if="studio.scene === 'home' || studio.scene === 'recall'" type="button" class="window-lamp"
      :aria-pressed="studio.dimmed" aria-label="调暗窗景" @click="studio.dimmed = !studio.dimmed">
      <span>{{ studio.dimmed ? '调亮一点' : '调暗一点' }}</span>
    </button>
  </div>
</template>
