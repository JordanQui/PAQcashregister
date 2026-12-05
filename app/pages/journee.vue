<script setup lang="ts">
const route = useRoute()
const date = computed(() => {
  const valeur = route.query.date
  return typeof valeur === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valeur) ? valeur : aujourdhui()
})
const ville = computed(() => (typeof route.query.ville === 'string' && route.query.ville) || '')
const dateCourte = computed(() => date.value.split('-').reverse().join('/'))

// Le titre sert de nom de fichier proposé lors de l’enregistrement en PDF.
useHead({ title: () => `Caisse ${date.value.split('-').reverse().join('-')}${ville.value ? ` ${ville.value}` : ''}` })

const { data: journees, pending, error } = useFetch<Journee[]>('/api/journees', {
  query: computed(() => ({ from: date.value, to: date.value, ville: ville.value || undefined })),
  default: () => [],
})
const liste = computed(() => [...(journees.value ?? [])].sort((a, b) => a.ville.localeCompare(b.ville)))

const total = (valeur: (j: Journee) => number) =>
  Math.round(liste.value.reduce((somme, j) => somme + valeur(j), 0) * 100) / 100
const totaux = computed(() => ({
  ca: total((j) => j.chiffreAffaires),
  cb: total((j) => j.carteBleue),
  cash: total((j) => j.cash),
  monnaie: total((j) => j.monnaieAjoutee),
  sorties: total((j) => calculs(j).totalSorties),
  ecart: total((j) => calculs(j).ecart),
}))

function imprimer() {
  if (!pending.value && !error.value && liste.value.length) window.print()
}
</script>

<template>
  <div>
    <div class="page-head controles-impression">
      <div>
        <h1 style="text-transform:capitalize">{{ dateLongue(date) }}</h1>
        <p class="muted small" style="margin:4px 0 0">
          {{ ville ? `Journée de ${ville}` : 'Toutes les villes de la journée' }} · prête à imprimer ou à enregistrer en PDF pour la partager.
        </p>
      </div>
      <div class="actions">
        <NuxtLink :to="{ path: '/', query: { mois: date.slice(0, 7), jour: date } }" class="btn">Retour au calendrier</NuxtLink>
        <button type="button" class="btn btn-primary" :disabled="pending || !!error || !liste.length" @click="imprimer">Imprimer / enregistrer en PDF</button>
      </div>
    </div>

    <header class="entete-impression">
      <h1>Caisse Biscuiterie — <span style="text-transform:capitalize">{{ dateLongue(date) }}</span></h1>
      <p>{{ ville || 'Toutes les villes' }} · journée du {{ dateCourte }}</p>
    </header>

    <p v-if="error" class="alert alert-error">Impossible de charger la journée : {{ messageErreur(error) }}</p>
    <div v-else-if="pending" class="card empty">Chargement de la journée…</div>
    <div v-else-if="!liste.length" class="card empty">Aucune journée enregistrée le {{ dateCourte }}{{ ville ? ` à ${ville}` : '' }}.</div>
    <template v-else>
      <section v-if="liste.length > 1" class="card bloc-jour">
        <h2>Totaux du jour · {{ liste.length }} villes</h2>
        <div class="totaux">
          <div><span>Chiffre d’affaires</span><strong>{{ euros(totaux.ca) }}</strong></div>
          <div><span>Carte bleue</span><strong>{{ euros(totaux.cb) }}</strong></div>
          <div><span>Cash</span><strong>{{ euros(totaux.cash) }}</strong></div>
          <div><span>Monnaie ajoutée</span><strong>{{ euros(totaux.monnaie) }}</strong></div>
          <div><span>Sorties d’argent</span><strong>{{ euros(totaux.sorties) }}</strong></div>
          <div><span>Écart de caisse</span><strong>{{ euros(totaux.ecart) }}</strong></div>
        </div>
      </section>
      <JourneeImprimable v-for="j in liste" :key="j._id" :journee="j" />
    </template>
  </div>
</template>

<style scoped>
.actions { display: flex; gap: 8px; flex-wrap: wrap; }
.bloc-jour { margin-bottom: 16px; }
.totaux { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 24px; margin-top: 14px; }
.totaux > div { display: flex; justify-content: space-between; gap: 8px; border-bottom: 1px solid var(--grid); padding-bottom: 5px; }
.totaux strong { font-variant-numeric: tabular-nums; white-space: nowrap; }
@media (max-width: 700px) {
  .totaux { grid-template-columns: 1fr; }
  .actions { display: grid; width: 100%; }
}
@media print {
  .bloc-jour { border: 1px solid #bbb; box-shadow: none; border-radius: 0; padding: 10px 12px; break-inside: avoid; }
  .totaux { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
</style>
