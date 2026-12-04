<script setup lang="ts">
const props = defineProps<{ value: number; seuil?: number }>()
const s = computed(() => props.seuil ?? 1)
</script>

<template>
  <span v-if="Math.abs(value) < s" class="badge badge-good"><span aria-hidden="true">✓</span>Caisse juste</span>
  <span v-else-if="value > 0" class="badge badge-warning"><span aria-hidden="true">+</span>Surplus {{ euros(value) }}</span>
  <span v-else class="badge badge-critical"><span aria-hidden="true">!</span>Manque {{ euros(-value) }}</span>
</template>
