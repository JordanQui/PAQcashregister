<script setup lang="ts">
const props = defineProps<{ journee: Journee }>()

const { data: stats } = useFetch<Stats>('/api/stats', {
  query: computed(() => ({ ville: props.journee.ville })),
  server: false,
})
const c = computed(() => calculs(props.journee))
const position = computed(() => situer(props.journee.chiffreAffaires, stats.value, props.journee.date))
</script>

<template>
  <article class="detail">
    <header class="detail-head">
      <h3>{{ journee.ville }}</h3>
      <div class="detail-actions">
        <NuxtLink :to="{ path: '/journee', query: { date: journee.date, ville: journee.ville } }" class="btn btn-sm" title="Imprimer ou enregistrer cette journée en PDF">PDF</NuxtLink>
        <NuxtLink :to="{ path: '/saisie', query: { id: journee._id } }" class="btn btn-sm">Modifier</NuxtLink>
      </div>
    </header>

    <div class="ca">
      <span class="muted small">Chiffre d'affaires</span>
      <strong class="tnum">{{ euros(journee.chiffreAffaires) }}</strong>
    </div>

    <div class="badges">
      <Ecart :value="c.ecart" />
      <Niveau v-if="position" :niveau="position.niveau" :variation="position.variation" />
    </div>
    <p v-if="position" class="muted small" style="margin:6px 0 0">
      Comparé à {{ position.base }} à {{ journee.ville }} (moyenne {{ euros(position.ref.moyenne, 0) }},
      habituellement {{ euros(position.ref.p25, 0) }} – {{ euros(position.ref.p75, 0) }}).
    </p>

    <dl class="kv">
      <dt>Fond de caisse matin</dt><dd>{{ euros(journee.fondMatin) }}</dd>
      <dt>Monnaie ajoutée</dt><dd>{{ euros(journee.monnaieAjoutee) }}</dd>
      <template v-if="journee.sorties?.length">
        <dt>Sorties d’argent</dt><dd>{{ euros(c.totalSorties) }}</dd>
      </template>
      <dt>Fond de caisse soir</dt><dd>{{ euros(journee.fondSoir) }}</dd>
      <dt>Cash</dt><dd>{{ euros(journee.cash) }}</dd>
      <dt>Carte bleue</dt><dd>{{ euros(journee.carteBleue) }} <span class="muted small">({{ pct(c.partCB) }})</span></dd>
      <dt>Attendu / compté</dt><dd>{{ euros(c.attendu) }} / {{ euros(c.compte) }}</dd>
    </dl>
    <ul v-if="journee.sorties?.length" class="sorties">
      <li v-for="(sortie, index) in journee.sorties" :key="index">
        <span>{{ sortie.note || `Sortie ${index + 1}` }}</span>
        <strong class="tnum">{{ euros(sortie.montant) }}</strong>
      </li>
    </ul>
    <p v-if="journee.note" class="note">{{ journee.note }}</p>
  </article>
</template>

<style scoped>
.detail { border: 1px solid var(--border); border-radius: 10px; padding: 14px; background: var(--surface-2); }
.detail + .detail { margin-top: 12px; }
.detail-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.detail-actions { display: flex; gap: 6px; }
.ca { display: flex; flex-direction: column; margin-top: 8px; }
.ca strong { font-size: 1.6rem; letter-spacing: -.01em; }
.badges { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
.kv { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; margin: 12px 0 0; font-size: .88rem; }
.kv dt { color: var(--text-2); }
.kv dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; font-weight: 550; }
.note { margin: 12px 0 0; padding: 8px 10px; background: var(--surface); border-radius: 8px; font-size: .88rem; color: var(--text-2); white-space: pre-wrap; }
.sorties { list-style: none; margin: 10px 0 0; padding: 0; font-size: .85rem; }
.sorties li { display: flex; justify-content: space-between; gap: 12px; padding: 5px 0; border-top: 1px solid var(--border); }
.sorties li span { overflow-wrap: anywhere; }
</style>
