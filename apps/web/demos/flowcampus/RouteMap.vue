<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ destination: { id: string, name: string } | null }>()
// Coordinates are illustration pixels. No location services or map tiles.
const routes: Record<string, { via: string, end: string }> = {
  yifu: { via: '176 69', end: '270 69' },
  teaching: { via: '176 69', end: '176 46' },
  library: { via: '176 69 L219 69', end: '252 118' },
  activity: { via: '173 133', end: '302 133' },
}
const route = computed(() => props.destination && routes[props.destination.id])
const path = computed(() => route.value && 'M63 112 L117 112 L' + route.value.via + ' L' + route.value.end)
</script>

<template>
  <svg class="map" viewBox="0 0 360 166" role="img" :aria-label="destination ? '学生宿舍到' + destination.name : '校园示意图'">
    <defs>
      <pattern id="grid" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#34423c" /></pattern>
    </defs>
    <rect width="360" height="166" fill="#101715" /><rect width="360" height="166" fill="url(#grid)" />
    <g fill="none" stroke-linejoin="round">
      <path d="M-8 70Q46 10 103 42T228 11T370 24" stroke="#192c30" stroke-width="16" />
      <path d="M-8 112H117L176 69H270L370 41M117 112L173 133H302L362 113M176-5V69M219 69L252 118 251 166M77-6L97 73 63 112 66 172" stroke="#27332f" stroke-width="11" />
      <path d="M-8 112H117L176 69H270L370 41M117 112L173 133H302L362 113M176-5V69M219 69L252 118 251 166M77-6L97 73 63 112 66 172" stroke="#55675d" stroke-dasharray="3 6" />
    </g>
    <g fill="#23342d" stroke="#35453e">
      <rect x="19" y="55" width="45" height="35" rx="5" transform="rotate(-9 41 72)" />
      <rect x="106" y="61" width="32" height="20" rx="4" />
      <rect x="190" y="89" width="28" height="24" rx="4" />
      <rect x="193" y="21" width="41" height="29" rx="5" />
      <rect x="272" y="87" width="47" height="24" rx="4" transform="rotate(-9 295 99)" />
      <rect x="130" y="143" width="51" height="26" rx="5" />
      <rect x="271" y="146" width="46" height="25" rx="4" />
    </g>
    <g fill="#1c392b" stroke="#264737">
      <circle cx="35" cy="23" r="13"/><circle cx="48" cy="32" r="10"/><circle cx="147" cy="43" r="9"/>
      <circle cx="99" cy="146" r="14"/><circle cx="335" cy="84" r="11"/><circle cx="233" cy="149" r="9"/>
    </g>
    <g v-if="path" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path :d="path" stroke="#0c2017" stroke-width="8"/><path :d="path" stroke="#a9f0c5" stroke-width="4" stroke-dasharray="6 6" />
    </g>
    <g font-size="12" text-anchor="middle">
      <circle cx="63" cy="112" r="7" fill="#a9f0c5" stroke="#0f1415" stroke-width="3" />
      <rect x="24" y="125" rx="6" width="78" height="24" fill="#0b100f"/><text x="63" y="141" fill="#ecf3ee">学生宿舍</text>
      <g v-if="route && destination" :transform="'translate(' + route.end + ')'">
        <circle r="11" fill="#11261d" stroke="#a9f0c5" stroke-width="2"/><circle r="4" fill="#a9f0c5" />
        <rect x="-48" y="-41" width="96" height="24" rx="6" fill="#a9f0c5"/>
        <text y="-25" font-weight="600" fill="#0f2117">{{ destination.name }}</text>
      </g>
    </g>
  </svg>
</template>
