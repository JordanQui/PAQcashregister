<script setup lang="ts">
const props = defineProps<{ journee: Journee }>()
const c = computed(() => calculs(props.journee))
</script>

<template>
  <article class="card journee-recap">
    <h3>{{ dateLongue(journee.date) }} · {{ journee.ville }}</h3>
    <dl class="champs-recap">
      <div><dt>Fond de caisse matin</dt><dd>{{ euros(journee.fondMatin) }}</dd></div>
      <div><dt>Monnaie ajoutée</dt><dd>{{ euros(journee.monnaieAjoutee) }}</dd></div>
      <div><dt>Chiffre d’affaires</dt><dd>{{ euros(journee.chiffreAffaires) }}</dd></div>
      <div><dt>Sorties d’argent</dt><dd>{{ euros(c.totalSorties) }}</dd></div>
      <div><dt>Fond de caisse soir</dt><dd>{{ euros(journee.fondSoir) }}</dd></div>
      <div><dt>Cash</dt><dd>{{ euros(journee.cash) }}</dd></div>
      <div><dt>Carte bleue</dt><dd>{{ euros(journee.carteBleue) }}</dd></div>
      <div><dt>Attendu</dt><dd>{{ euros(c.attendu) }}</dd></div>
      <div><dt>Compté</dt><dd>{{ euros(c.compte) }}</dd></div>
      <div><dt>Écart de caisse</dt><dd>{{ euros(c.ecart) }}</dd></div>
    </dl>
    <div v-if="journee.sorties?.length" class="texte-recap">
      <strong>Détail des sorties</strong>
      <p v-for="(sortie, index) in journee.sorties" :key="index">{{ sortie.note || `Sortie ${index + 1}` }} : {{ euros(sortie.montant) }}</p>
    </div>
    <p v-if="journee.note" class="texte-recap"><strong>Note :</strong> {{ journee.note }}</p>
  </article>
</template>

<style scoped>
.journee-recap { margin-bottom: 12px; break-inside: avoid; page-break-inside: avoid; }
.journee-recap h3 { text-transform: capitalize; margin-bottom: 12px; }
.champs-recap { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px 24px; margin: 0; }
.champs-recap > div { display: flex; justify-content: space-between; gap: 10px; border-bottom: 1px solid var(--grid); padding: 3px 0; }
.champs-recap dt { color: var(--text-2); }
.champs-recap dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.texte-recap { margin: 12px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.texte-recap p { margin: 3px 0 0; }
@media (max-width: 700px) { .champs-recap { grid-template-columns: 1fr; } }
@media print {
  .journee-recap { border: 1px solid #bbb; box-shadow: none; border-radius: 0; padding: 10px 12px; }
  .champs-recap { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
