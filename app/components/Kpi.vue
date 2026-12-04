<script setup lang="ts">
defineProps<{ label: string; value: string; hint?: string }>()
</script>

<template>
  <div class="kpi card">
    <div class="kpi-label">{{ label }}</div>
    <div class="kpi-value tnum">{{ value }}</div>
    <div v-if="hint || $slots.default" class="kpi-hint"><slot>{{ hint }}</slot></div>
  </div>
</template>

<style scoped>
.kpi { padding: 14px 16px; }
.kpi-label { font-size: .8rem; color: var(--text-2); font-weight: 550; }
.kpi-value { font-size: 1.5rem; font-weight: 700; margin-top: 2px; letter-spacing: -.01em; }
.kpi-hint { font-size: .8rem; color: var(--text-2); margin-top: 4px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
@media (max-width: 640px) {
  .kpi { padding: 11px 12px; }
  .kpi-value { font-size: clamp(1.05rem, 4.5vw, 1.35rem); line-height: 1.2; }
  .kpi-label { font-size: .75rem; }
  .kpi-hint { font-size: .73rem; }
}
</style>
