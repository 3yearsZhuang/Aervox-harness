<script setup lang="ts">
defineProps<{ mode: string }>();
</script>

<template>
  <svg class="mode-preview" :class="'preview-' + mode" viewBox="0 0 176 80" aria-hidden="true" focusable="false">
    <g v-if="mode === 'window'" fill="#fffaf0">
      <rect x="12" y="10" width="25" height="4" rx="2" />
      <circle v-for="x in [140, 151, 162]" :key="x" :cx="x" cy="12" r="2" />
      <rect x="23" y="32" width="46" height="4" rx="2" />
      <rect x="23" y="42" width="62" height="3" rx="1.5" opacity=".72" />
      <rect x="44" y="60" width="88" height="12" rx="6" fill-opacity=".28" stroke="#fff9" />
      <circle cx="125" cy="66" r="3.2" />
    </g>
    <g v-else-if="mode === 'standard'" fill="#fffaf0">
      <rect x="6" y="6" width="40" height="68" rx="6" fill-opacity=".22" stroke="#fff6" />
      <rect x="11" y="12" width="30" height="6" rx="3" />
      <rect x="10" y="31" width="32" height="8" rx="3" fill="#ffda9f66" />
      <rect v-for="y in [24, 34, 44, 54]" :key="y" x="14" :y="y" width="23" height="2" rx="1" />
      <rect x="104" y="16" width="46" height="11" rx="4" opacity=".37" />
      <rect x="64" y="34" width="15" height="3" rx="1.5" fill="#ffda9f" />
      <rect x="64" y="42" width="65" height="2.5" rx="1.25" />
      <rect x="64" y="49" width="44" height="2.5" rx="1.25" opacity=".7" />
      <rect x="64" y="62" width="89" height="10" rx="5" fill-opacity=".26" stroke="#fff8" />
      <circle cx="147" cy="67" r="3" />
    </g>
    <g v-else fill="#fffaf0">
      <rect x="10" y="9" width="21" height="3" rx="1.5" />
      <circle v-for="x in [142, 152, 162]" :key="x" :cx="x" cy="10" r="2" />
      <g v-for="x in [85, 126]" :key="x" :transform="'translate(' + x + ' 18)'">
        <rect width="37" height="21" rx="5" fill-opacity=".24" stroke="#fff7" />
        <circle cx="7" cy="7" r="3" fill="#ffda9f" />
        <path d="M14 7h14M6 14h23" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </g>
      <path d="M16 80Q30 64 26 41C24 8 68 8 66 41Q64 64 78 80Z" fill="#d69d9e" />
      <path d="M24 80Q30 47 46 52Q66 52 69 80" />
      <ellipse cx="46" cy="41" rx="15" ry="13" fill="#fff0df" />
      <path d="M30 41Q38 39 44 30Q53 40 63 40C61 15 30 17 30 41" fill="#edbeb8" />
      <path d="M40 42v3m12-3v3" stroke="#4a3140" stroke-width="2.3" stroke-linecap="round" />
      <rect x="86" y="47" width="18" height="3" rx="1.5" fill="#ffda9f" />
      <rect x="86" y="54" width="61" height="3" rx="1.5" />
      <rect x="85" y="63" width="78" height="10" rx="5" fill-opacity=".26" stroke="#fff8" />
      <circle cx="157" cy="68" r="3" />
    </g>
  </svg>
</template>

<style scoped>
.mode-preview {
  width: 100%;
  height: auto;
  border-radius: 10px;
  background: linear-gradient(#14293e38,#0b1b2d70), url("../../../../public/aervox-intro/images/09-context-home.webp") center / cover;
}
.preview-standard, .preview-companion { background-color: #10253b70; background-blend-mode: multiply; }
</style>
