<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const mois = computed(() => {
  const valeur = route.query.mois
  return typeof valeur === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(valeur)
    ? valeur : aujourdhui().slice(0, 7)
})
const annee = computed(() => Number(mois.value.slice(0, 4)))
const numeroMois = computed(() => Number(mois.value.slice(5, 7)))
const titre = computed(() => `${MOIS[numeroMois.value - 1]} ${annee.value}`)
const dernierJour = computed(() => new Date(Date.UTC(annee.value, numeroMois.value, 0)).getUTCDate())
const fin = computed(() => `${mois.value}-${String(dernierJour.value).padStart(2, '0')}`)

useHead({ title: () => `Récapitulatif – ${titre.value}` })

const { data: journees, pending, error } = useFetch<Journee[]>('/api/journees', {
  query: computed(() => ({ from: `${mois.value}-01`, to: fin.value })),
  default: () => [],
})

const liste = computed(() => [...(journees.value ?? [])].sort((a, b) =>
  a.date.localeCompare(b.date) || a.ville.localeCompare(b.ville),
))
const nombreJours = computed(() => new Set(liste.value.map((j) => j.date)).size)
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
const parVille = computed(() => {
  const villes = new Map<string, { ville: string; n: number; ca: number; cb: number; cash: number; sorties: number; ecart: number }>()
  for (const j of liste.value) {
    const ligne = villes.get(j.ville) ?? { ville: j.ville, n: 0, ca: 0, cb: 0, cash: 0, sorties: 0, ecart: 0 }
    ligne.n++
    ligne.ca += j.chiffreAffaires
    ligne.cb += j.carteBleue
    ligne.cash += j.cash
    ligne.sorties += calculs(j).totalSorties
    ligne.ecart += calculs(j).ecart
    villes.set(j.ville, ligne)
  }
  return [...villes.values()].sort((a, b) => a.ville.localeCompare(b.ville))
})

function changerMois(delta: number) {
  const date = new Date(Date.UTC(annee.value, numeroMois.value - 1 + delta, 1))
  router.push({ query: { mois: `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}` } })
}
function imprimer() {
  if (!pending.value && !error.value && liste.value.length) window.print()
}
const dateCourte = (date: string) => date.split('-').reverse().join('/')
</script>

<template>
  <div class="recap">
    <div class="page-head controles-impression">
      <div>
        <h1>Récapitulatif mensuel</h1>
        <p class="muted small" style="margin:4px 0 0">Toutes les journées enregistrées, avec les montants, sorties d’argent et notes.</p>
      </div>
      <div class="actions-recap">
        <button type="button" class="btn btn-sm" aria-label="Mois précédent" @click="changerMois(-1)">‹</button>
        <strong>{{ titre }}</strong>
        <button type="button" class="btn btn-sm" aria-label="Mois suivant" @click="changerMois(1)">›</button>
        <button type="button" class="btn btn-primary" :disabled="pending || !!error || !liste.length" @click="imprimer">Imprimer / enregistrer en PDF</button>
      </div>
    </div>

    <header class="entete-impression">
      <h1>Caisse Biscuiterie — {{ titre }}</h1>
      <p>Récapitulatif de toutes les villes · du 01/{{ mois.slice(5, 7) }}/{{ annee }} au {{ dateCourte(fin) }}</p>
    </header>

    <p v-if="error" class="alert alert-error">Impossible de charger le récapitulatif : {{ messageErreur(error) }}</p>
    <div v-else-if="pending" class="card empty">Chargement du mois…</div>
    <div v-else-if="!liste.length" class="card empty">Aucune journée enregistrée pour {{ titre.toLowerCase() }}.</div>
    <template v-else>
      <section class="card bloc-recap">
        <h2>Totaux du mois</h2>
        <p>{{ nombreJours }} jour{{ nombreJours > 1 ? 's' : '' }} travaillé{{ nombreJours > 1 ? 's' : '' }} · {{ liste.length }} journée{{ liste.length > 1 ? 's' : '' }} enregistrée{{ liste.length > 1 ? 's' : '' }}</p>
        <div class="totaux">
          <div><span>Chiffre d’affaires</span><strong>{{ euros(totaux.ca) }}</strong></div>
          <div><span>Carte bleue</span><strong>{{ euros(totaux.cb) }}</strong></div>
          <div><span>Cash</span><strong>{{ euros(totaux.cash) }}</strong></div>
          <div><span>Monnaie ajoutée</span><strong>{{ euros(totaux.monnaie) }}</strong></div>
          <div><span>Sorties d’argent</span><strong>{{ euros(totaux.sorties) }}</strong></div>
          <div><span>Écart de caisse</span><strong>{{ euros(totaux.ecart) }}</strong></div>
        </div>
      </section>

      <section class="card bloc-recap">
        <h2>Par ville</h2>
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Ville</th><th class="num">Journées</th><th class="num">CA</th><th class="num">CB</th><th class="num">Cash</th><th class="num">Sorties</th><th class="num">Écart</th></tr></thead>
            <tbody>
              <tr v-for="v in parVille" :key="v.ville">
                <td>{{ v.ville }}</td><td class="num">{{ v.n }}</td><td class="num">{{ euros(v.ca) }}</td><td class="num">{{ euros(v.cb) }}</td><td class="num">{{ euros(v.cash) }}</td><td class="num">{{ euros(v.sorties) }}</td><td class="num">{{ euros(v.ecart) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="details-recap">
        <h2>Détail des journées</h2>
        <article v-for="j in liste" :key="j._id" class="card journee-recap">
          <h3>{{ dateLongue(j.date) }} · {{ j.ville }}</h3>
          <dl class="champs-recap">
            <div><dt>Fond de caisse matin</dt><dd>{{ euros(j.fondMatin) }}</dd></div>
            <div><dt>Monnaie ajoutée</dt><dd>{{ euros(j.monnaieAjoutee) }}</dd></div>
            <div><dt>Chiffre d’affaires</dt><dd>{{ euros(j.chiffreAffaires) }}</dd></div>
            <div><dt>Sorties d’argent</dt><dd>{{ euros(calculs(j).totalSorties) }}</dd></div>
            <div><dt>Fond de caisse soir</dt><dd>{{ euros(j.fondSoir) }}</dd></div>
            <div><dt>Cash</dt><dd>{{ euros(j.cash) }}</dd></div>
            <div><dt>Carte bleue</dt><dd>{{ euros(j.carteBleue) }}</dd></div>
            <div><dt>Attendu</dt><dd>{{ euros(calculs(j).attendu) }}</dd></div>
            <div><dt>Compté</dt><dd>{{ euros(calculs(j).compte) }}</dd></div>
            <div><dt>Écart de caisse</dt><dd>{{ euros(calculs(j).ecart) }}</dd></div>
          </dl>
          <div v-if="j.sorties?.length" class="texte-recap">
            <strong>Détail des sorties</strong>
            <p v-for="(sortie, index) in j.sorties" :key="index">{{ sortie.note || `Sortie ${index + 1}` }} : {{ euros(sortie.montant) }}</p>
          </div>
          <p v-if="j.note" class="texte-recap"><strong>Note :</strong> {{ j.note }}</p>
        </article>
      </section>
    </template>
  </div>
</template>

<style scoped>
.actions-recap { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.actions-recap strong { min-width: 125px; text-align: center; }
.entete-impression { display: none; }
.bloc-recap { margin-bottom: 16px; }
.bloc-recap > p { margin: 8px 0 0; color: var(--text-2); }
.totaux { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 24px; margin-top: 16px; }
.totaux > div { display: flex; justify-content: space-between; gap: 8px; border-bottom: 1px solid var(--grid); padding-bottom: 5px; }
.totaux strong, .champs-recap dd { font-variant-numeric: tabular-nums; white-space: nowrap; }
.details-recap > h2 { margin: 22px 0 12px; }
.journee-recap { margin-bottom: 12px; break-inside: avoid; page-break-inside: avoid; }
.journee-recap h3 { text-transform: capitalize; margin-bottom: 12px; }
.champs-recap { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px 24px; margin: 0; }
.champs-recap > div { display: flex; justify-content: space-between; gap: 10px; border-bottom: 1px solid var(--grid); padding: 3px 0; }
.champs-recap dt { color: var(--text-2); }
.champs-recap dd { margin: 0; font-weight: 600; }
.texte-recap { margin: 12px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.texte-recap p { margin: 3px 0 0; }
@media (max-width: 700px) { .totaux, .champs-recap { grid-template-columns: 1fr; } }
@media print {
  :global(:root) { color-scheme: light; }
  :global(body) { background: white !important; color: #111 !important; font-size: 10pt; }
  :global(.topbar), .controles-impression { display: none !important; }
  :global(.container) { max-width: none; padding: 0; }
  .entete-impression { display: block; margin-bottom: 16px; }
  .entete-impression p { margin: 4px 0 0; }
  .bloc-recap, .journee-recap { border: 1px solid #bbb; box-shadow: none; border-radius: 0; padding: 10px 12px; }
  .bloc-recap { break-inside: avoid; page-break-inside: avoid; }
  .totaux { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .champs-recap { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .table-wrap { overflow: visible; }
  .table { font-size: 9pt; }
  .table th, .table td { padding: 4px; white-space: normal; }
  .details-recap > h2 { margin-top: 14px; }
  @page { size: A4; margin: 12mm; }
}
</style>
