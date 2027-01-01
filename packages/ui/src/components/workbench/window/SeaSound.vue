<script setup lang="ts">
import { onUnmounted, ref } from 'vue';
import { AudioLines, VolumeX } from 'lucide-vue-next';

const playing = ref(false);
const unavailable = ref(false);
let context: AudioContext | undefined;

function stop() {
  const previous = context;
  context = undefined;
  playing.value = false;
  void previous?.close().catch(() => undefined);
}

async function toggle() {
  if (context) return stop();
  unavailable.value = false;
  try {
    const audio = new AudioContext();
    context = audio;
    // A low-pass noise bed with a slow surf envelope, generated only on request.
    const noise = audio.createBuffer(1, audio.sampleRate * 12, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const phase = i / data.length * Math.PI * 2;
      const wave = .55 + .31 * Math.sin(phase * 2) + .12 * Math.sin(phase * 3);
      data[i] = (Math.random() * 2 - 1) * wave;
    }
    const source = audio.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 820;
    const level = audio.createGain();
    level.gain.value = 0;
    level.gain.linearRampToValueAtTime(.23, audio.currentTime + .85);
    source.connect(filter).connect(level).connect(audio.destination);
    source.start();
    await audio.resume();
    if (context === audio) playing.value = true;
  } catch {
    stop();
    unavailable.value = true;
  }
}
onUnmounted(stop);
</script>

<template>
  <button type="button" class="win-btn" :aria-pressed="playing" :aria-label="playing ? '关闭海浪声' : '打开海浪声'"
    :title="playing ? '关闭海浪声' : '打开海浪声'" @click="toggle">
    <component :is="playing ? AudioLines : VolumeX" :size="19" />
  </button>
  <span v-if="unavailable" role="status">无法播放海浪声</span>
</template>
