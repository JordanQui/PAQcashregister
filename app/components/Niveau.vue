<script setup lang="ts">
const props = defineProps<{ niveau: 'haut' | 'normal' | 'bas'; variation?: number | null }>()
const map = {
  haut: { cls: 'badge-good', icon: '▲', label: 'Au-dessus de la normale' },
  normal: { cls: 'badge-neutral', icon: '●', label: 'Dans la normale' },
  bas: { cls: 'badge-critical', icon: '▼', label: 'En dessous de la normale' },
}
const v = computed(() => map[props.niveau])
</script>

<template>
  <span class="badge" :class="v.cls">
    <span aria-hidden="true">{{ v.icon }}</span>{{ v.label }}
    <template v-if="variation != null"> ({{ variation >= 0 ? '+' : '' }}{{ pct(variation) }})</template>
  </span>
</template>
