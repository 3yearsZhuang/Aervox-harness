<script setup lang="ts">
import type { Component } from 'vue';
import { ChevronDown } from 'lucide-vue-next';

defineProps<{ title: string; icon?: Component; detail?: string }>();
</script>

<template>
  <details class="workbench-disclosure">
    <summary>
      <component :is="icon" v-if="icon" :size="18" aria-hidden="true" />
      <strong>{{ title }}</strong>
      <small v-if="detail">{{ detail }}</small>
      <ChevronDown class="disclosure-chevron" :size="16" aria-hidden="true" />
    </summary>
    <div class="disclosure-content"><slot /></div>
  </details>
</template>

<style scoped>
.workbench-disclosure { min-width: 0; background: var(--bg-soft); border-radius: var(--control-card-radius, 14px); }
summary {
  display: flex; gap: 10px; align-items: center; padding: 10px 15px; box-sizing: border-box;
  min-height: 50px; border-radius: inherit; cursor: pointer; list-style: none; color: var(--text-primary);
}
summary::-webkit-details-marker { display: none; }
summary:hover { background: var(--bg-hover); }
summary:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
summary strong { flex: 1; font-weight: 500; font-size: 14px; }
summary small { color: var(--text-muted); font-size: 12px; }
summary > svg { flex: none; color: var(--text-secondary); }
.workbench-disclosure[open] .disclosure-chevron { transform: rotate(180deg); }
.disclosure-content { padding: 2px 15px 14px; min-width: 0; overflow-wrap: anywhere; }
</style>
