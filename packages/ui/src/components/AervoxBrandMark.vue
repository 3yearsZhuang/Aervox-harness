<script setup lang="ts">
withDefaults(defineProps<{size?: number; label?: string}>(), {size: 24, label: 'Aervox 思隅'})
</script>

<template>
  <svg class="aervox-brand-mark" viewBox="0 0 100 100" fill="currentColor" :width="size" :height="size" role="img" :aria-label="label">
    <path fill-rule="evenodd" d="M6 79C25 74 15 36 58 26Q86 20 94 4C87 35 50 32 35 55Q21 78 6 79ZM30 94V73Q30 64 35 59L37 45Q39 38 52 51Q62 49 70 51Q85 35 86 46L89 60Q94 66 94 77Q94 94 77 94ZM44 73a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM68 73a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z" />
  </svg>
</template>

<style scoped>.aervox-brand-mark { display:block; flex:none; }</style>
