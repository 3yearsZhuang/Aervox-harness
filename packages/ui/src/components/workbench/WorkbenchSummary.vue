<script setup lang="ts">
defineProps<{ items: readonly { label: string; value: number }[]; label: string }>();
</script>

<template>
  <dl class="workbench-summary" :aria-label="label">
    <div v-for="item in items" :key="item.label">
      <dt>{{ item.label }}</dt>
      <dd>{{ item.value }}</dd>
    </div>
  </dl>
</template>

<style scoped>
.workbench-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(116px, 46%), 1fr));
  gap: 8px;
  margin: 0;
}
@container (max-width: 489px) {
  .workbench-summary:has(> :nth-child(4):last-child) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
.workbench-summary > div {
  min-width: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
  column-gap: 6px; padding: 12px 14px; border-radius: var(--control-card-radius, 14px); background: var(--bg-soft);
}
dt { color: var(--text-secondary); font-size: 13px; }
dd { margin: 0; color: var(--text-primary); font-variant-numeric: tabular-nums; font-size: 18px; font-weight: 600; }
</style>
