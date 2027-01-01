<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { useRoomViewport } from '../../../composables/useRoomViewport';
import { useWorkbenchContext } from '../../../composables/workbench-context';

const { studio, isMobile } = useWorkbenchContext().layout;
const room = ref<HTMLElement>();
let observer: ResizeObserver | undefined;
useRoomViewport(room, isMobile.value);

// Match the pleated shade in window-room.webp after background-size: cover.
const photo = { width: 1586, height: 992, lampX: 1348, lampY: 470, shadeWidth: 258, shadeHeight: 170 };
function positionLamp() {
  const el = room.value;
  if (!el) return;
  const w = el.clientWidth;
  const h = el.clientHeight;
  const scale = Math.max(w / photo.width, h / photo.height);
  const overflow = photo.width * scale - w;
  // Keep the full shade on short screens. On tall phones crop the right
  // edge instead of putting the light behind the text.
  const halfShade = photo.shadeWidth * scale / 2;
  const targetX = Math.min(.92 * w, Math.max(.82 * w, .64 * w + halfShade));
  const crop = overflow > 1 ? Math.min(1, (photo.lampX * scale - targetX) / overflow) : .5;
  el.style.setProperty('--room-crop', crop * 100 + '%');
  el.style.setProperty('--lamp-x', (photo.lampX * scale - overflow * crop) + 'px');
  el.style.setProperty('--lamp-y', (photo.lampY * scale - (photo.height * scale - h) / 2) + 'px');
  el.style.setProperty('--lamp-w', photo.shadeWidth * scale + 'px');
  el.style.setProperty('--lamp-h', photo.shadeHeight * scale + 'px');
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
