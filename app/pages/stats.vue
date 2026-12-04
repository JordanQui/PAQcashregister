<script setup lang="ts">
useHead({ title: 'Statistiques' })

const route = useRoute()
const router = useRouter()
const { data: villes } = useVilles()

const ville = computed({
  get: () => (route.query.ville as string) || '',
  set: (v) => router.replace({ query: { ...route.query, ville: v || undefined } }),
})
const periode = computed({
  get: () => (route.query.periode as string) || 'tout',
  set: (v) => router.replace({ query: { ...route.query, periode: v === 'tout' ? undefined : v } }),
})
const from = ref((route.query.from as string) || '')
const to = ref((route.query.to as string) || '')

const PERIODES: Record<string, string> = {
  tout: 'Tout l\'historique',
  '3m': '3 derniers mois',
  '12m': '12 derniers mois',
  annee: 'Cette année',
  anneePrec: 'Année dernière',
  perso: 'Personnalisée',
}

const bornes = computed(() => {
  const a = aujourdhui()
  const y = Number(a.slice(0, 4))
  const ilYa = (mois: number) => {
    const d = new Date(); d.setMonth(d.getMonth() - mois)
    return d.toISOString().slice(0, 10)
  }
  switch (periode.value) {
    case '3m': return { from: ilYa(3), to: a }
    case '12m': return { from: ilYa(12), to: a }
    case 'annee': return { from: `${y}-01-01`, to: `${y}-12-31` }
    case 'anneePrec': return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` }
    case 'perso': return { from: from.value || undefined, to: to.value || undefined }
    default: return {}
  }
})

const { data: stats, pending, error } = useFetch<Stats>('/api/stats', {
  query: computed(() => ({ ville: ville.value || undefined, ...bornes.value })),
})

const s = computed(() => stats.value)
const vide = computed(() => !s.value || !s.value.resume.n)
const d = (date: string) => date.split('-').reverse().join('/')
const dCourte = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}${s.value && s.value.resume.premiere?.slice(0, 4) !== s.value.resume.derniere?.slice(0, 4) ? '/' + date.slice(2, 4) : ''}`
const nomMois = (m: string) => `${MOIS[Number(m.slice(5, 7)) - 1]!.slice(0, 4)}. ${m.slice(2, 4)}`

const mobile = ref(false)
let mediaMobile: MediaQueryList | null = null
function actualiserMobile() { mobile.value = mediaMobile?.matches ?? false }
onMounted(() => {
  mediaMobile = window.matchMedia('(max-width: 640px)')
  actualiserMobile()
  mediaMobile.addEventListener('change', actualiserMobile)
})
onBeforeUnmount(() => mediaMobile?.removeEventListener('change', actualiserMobile))

const pointsParPage = 14
const pageEvolution = ref(0)
const pageEcarts = ref(0)
watch([ville, periode, from, to], () => { pageEvolution.value = 0; pageEcarts.value = 0 })

function fenetre<T>(points: T[], page: number): T[] {
  if (!mobile.value) return points
  const fin = Math.max(0, points.length - page * pointsParPage)
  return points.slice(Math.max(0, fin - pointsParPage), fin)
}
type PointEvolution = { date: string; ca: number; moyenneMobile: number; villes?: string[] }
function labelPointEvolution(p: PointEvolution) {
  const date = dCourte(p.date)
  if (mobile.value || !p.villes) return date
  return date + (p.villes.length > 1 ? ` (${p.villes.length} villes)` : ' · ' + p.villes[0])
}
const tousPointsEvolution = computed<PointEvolution[]>(() => ville.value ? (s.value?.serie ?? []) : (s.value?.parDate ?? []))
const pointsEvolution = computed(() => fenetre(tousPointsEvolution.value, pageEvolution.value))
const pointsEcarts = computed(() => fenetre(s.value?.serie ?? [], pageEcarts.value))
const pagesEvolution = computed(() => Math.ceil(tousPointsEvolution.value.length / pointsParPage))
const pagesEcarts = computed(() => Math.ceil((s.value?.serie.length ?? 0) / pointsParPage))

function allerPoint(points: { date: string }[], i: number) {
  const p = points[i]
  if (p) router.push({ path: '/', query: { mois: p.date.slice(0, 7), jour: p.date } })
}
function couleurEcart(v: number) {
  if (!import.meta.client) return ''
  const cs = getComputedStyle(document.documentElement)
  if (Math.abs(v) < 1) return cs.getPropertyValue('--good').trim()
  return v < 0 ? cs.getPropertyValue('--critical').trim() : cs.getPropertyValue('--warning').trim()
}
const joursAvecDonnees = computed(() => (s.value?.parJourSemaine ?? []).filter((j) => j.n > 0))
const saisonAvecDonnees = computed(() => (s.value?.saisonnalite ?? []).filter((m) => m.n > 0))
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>Statistiques{{ ville ? ' – ' + ville : '' }}</h1>
        <p class="muted small" style="margin:4px 0 0">
          <template v-if="s?.resume.premiere">Du {{ d(s.resume.premiere) }} au {{ d(s.resume.derniere!) }} · {{ s.resume.joursDistincts }} jours travaillés<template v-if="s.resume.n !== s.resume.joursDistincts">, {{ s.resume.n }} journées</template></template>
          <template v-else>&nbsp;</template>
        </p>
      </div>
      <div class="filtres">
        <select v-model="ville" aria-label="Ville">
          <option value="">Toutes les villes</option>
          <option v-for="v in villes" :key="v.ville" :value="v.ville">{{ v.ville }} ({{ v.count }})</option>
        </select>
        <select v-model="periode" aria-label="Période">
          <option v-for="(l, k) in PERIODES" :key="k" :value="k">{{ l }}</option>
        </select>
        <template v-if="periode === 'perso'">
          <input v-model="from" type="date" aria-label="Du">
          <input v-model="to" type="date" aria-label="Au">
        </template>
      </div>
    </div>

    <p v-if="error" class="alert alert-error">Impossible de charger les statistiques : {{ messageErreur(error) }}</p>

    <div v-else-if="vide" class="card empty">
      <template v-if="pending">Calcul des statistiques…</template>
      <template v-else>
        Aucune journée enregistrée pour ce filtre.<br><br>
        <NuxtLink to="/saisie" class="btn btn-primary">+ Saisir une journée</NuxtLink>
      </template>
    </div>

    <div v-else-if="s" class="grid" :style="{ opacity: pending ? .6 : 1 }">
      <!-- Indicateurs clés -->
      <div class="kpis">
        <Kpi label="Chiffre d'affaires total" :value="euros(s.resume.total, 0)">
          {{ s.resume.joursDistincts }} jours travaillés<template v-if="s.resume.n !== s.resume.joursDistincts"> · {{ s.resume.n }} journées (villes)</template>
        </Kpi>
        <Kpi :label="ville ? 'CA moyen / journée' : 'CA moyen / journée (par ville)'" :value="euros(s.resume.moyenne, 0)" :hint="`Médiane ${euros(s.resume.mediane, 0)}`" />
        <Kpi v-if="!ville && s.resume.joursMultiVilles" label="CA moyen / jour (toutes villes)" :value="euros(s.resume.caMoyenParJour, 0)" :hint="`${s.resume.joursMultiVilles} jour(s) avec plusieurs villes`" />
        <Kpi label="Journée habituelle" :value="`${euros(s.resume.p25, 0)} – ${euros(s.resume.p75, 0)}`" hint="La moitié des journées tombe dans cette fourchette" />
        <Kpi label="Record" :value="euros(s.resume.max, 0)" :hint="`Plus faible : ${euros(s.resume.min, 0)}`" />
        <Kpi label="Tendance récente" :value="euros(s.tendance.recent, 0)">
          <template v-if="s.tendance.variation != null">
            <span class="badge" :class="s.tendance.variation >= 0 ? 'badge-good' : 'badge-critical'">
              <span aria-hidden="true">{{ s.tendance.variation >= 0 ? '▲' : '▼' }}</span>{{ s.tendance.variation >= 0 ? '+' : '' }}{{ pct(s.tendance.variation) }}
            </span>
            vs les 10 journées d'avant
          </template>
          <template v-else>Moyenne des 10 dernières journées</template>
        </Kpi>
        <Kpi label="Part carte bleue" :value="pct(s.resume.partCB)" :hint="`CB ${euros(s.resume.cbTotal, 0)} · espèces ${euros(s.resume.cashTotal, 0)}`" />
        <Kpi label="Écart de caisse cumulé" :value="euros(s.resume.ecartTotal)">
          <span v-if="s.resume.joursAvecEcart" class="badge badge-warning"><span aria-hidden="true">!</span>{{ s.resume.joursAvecEcart }} jour(s) avec écart</span>
          <span v-else class="badge badge-good"><span aria-hidden="true">✓</span>Toujours juste</span>
        </Kpi>
      </div>

      <!-- Évolution -->
      <section class="card">
        <h2>Évolution du chiffre d'affaires</h2>
        <p class="sub">
          <template v-if="ville">Chaque point est une journée à {{ ville }}</template>
          <template v-else>Chaque point est le total d'un jour, toutes villes confondues</template>
          · la ligne pointillée est la moyenne des 7 derniers jours travaillés. Touche un point pour l'ouvrir dans le calendrier.
        </p>
        <div v-if="mobile && pagesEvolution > 1" class="graph-nav">
          <button type="button" class="btn btn-sm" :disabled="pageEvolution >= pagesEvolution - 1" @click="pageEvolution++">← Plus anciennes</button>
          <span>{{ dCourte(pointsEvolution[0]!.date) }} – {{ dCourte(pointsEvolution.at(-1)!.date) }}</span>
          <button type="button" class="btn btn-sm" :disabled="pageEvolution === 0" @click="pageEvolution--">Plus récentes →</button>
        </div>
        <Graphique
          v-if="ville"
          type="line" :hauteur="mobile ? 220 : 300"
          :labels="pointsEvolution.map((p) => dCourte(p.date))"
          :series="[
            { label: 'CA de la journée', data: pointsEvolution.map((p) => p.ca), couleur: 1 },
            { label: 'Moyenne mobile (7 j.)', data: pointsEvolution.map((p) => p.moyenneMobile), couleur: 2, pointilles: true },
          ]"
          @clic="(i) => allerPoint(pointsEvolution, i)"
        />
        <Graphique
          v-else
          type="line" :hauteur="mobile ? 220 : 300"
          :labels="pointsEvolution.map(labelPointEvolution)"
          :series="[
            { label: 'CA du jour', data: pointsEvolution.map((p) => p.ca), couleur: 1 },
            { label: 'Moyenne mobile (7 j.)', data: pointsEvolution.map((p) => p.moyenneMobile), couleur: 2, pointilles: true },
          ]"
          @clic="(i) => allerPoint(pointsEvolution, i)"
        />
      </section>

      <div class="grid grid-2">
        <!-- Jour de semaine -->
        <section class="card">
          <h2>Selon le jour de la semaine</h2>
          <p class="sub">CA moyen{{ ville ? ' à ' + ville : '' }} et fourchette habituelle (ce qu'on peut attendre)</p>
          <Graphique type="bar" :hauteur="200" :labels="joursAvecDonnees.map((j) => j.nom)" :series="[{ label: 'CA moyen', data: joursAvecDonnees.map((j) => j.moyenne) }]" />
          <div class="table-wrap desktop-only" style="margin-top:12px">
            <table class="table">
              <thead><tr><th>Jour</th><th class="num">Journées</th><th class="num">Moyenne</th><th class="num">Fourchette habituelle</th><th class="num">Record</th></tr></thead>
              <tbody>
                <tr v-for="j in joursAvecDonnees" :key="j.js">
                  <td>{{ j.nom }}</td><td class="num">{{ j.n }}</td><td class="num"><strong>{{ euros(j.moyenne, 0) }}</strong></td>
                  <td class="num">{{ euros(j.p25, 0) }} – {{ euros(j.p75, 0) }}</td><td class="num">{{ euros(j.max, 0) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="mobile-data-list">
            <div v-for="j in joursAvecDonnees" :key="j.js" class="data-row">
              <div><strong>{{ j.nom }}</strong><span>{{ j.n }} journée{{ j.n > 1 ? 's' : '' }} · record {{ euros(j.max, 0) }}</span></div>
              <div class="data-row-value"><strong>{{ euros(j.moyenne, 0) }}</strong><span>{{ euros(j.p25, 0) }} – {{ euros(j.p75, 0) }}</span></div>
            </div>
          </div>
        </section>

        <!-- Saisonnalité -->
        <section class="card">
          <h2>Selon le mois de l'année</h2>
          <p class="sub">CA moyen par journée, toutes années confondues (saisonnalité)</p>
          <Graphique type="bar" :hauteur="200" :labels="saisonAvecDonnees.map((m) => m.nom.slice(0, 4) + '.')" :series="[{ label: 'CA moyen / journée', data: saisonAvecDonnees.map((m) => m.moyenne) }]" />
          <div class="table-wrap desktop-only" style="margin-top:12px">
            <table class="table">
              <thead><tr><th>Mois</th><th class="num">Journées</th><th class="num">Moyenne</th><th class="num">Fourchette habituelle</th></tr></thead>
              <tbody>
                <tr v-for="m in saisonAvecDonnees" :key="m.mois">
                  <td>{{ m.nom }}</td><td class="num">{{ m.n }}</td><td class="num"><strong>{{ euros(m.moyenne, 0) }}</strong></td>
                  <td class="num">{{ euros(m.p25, 0) }} – {{ euros(m.p75, 0) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="mobile-data-list">
            <div v-for="m in saisonAvecDonnees" :key="m.mois" class="data-row">
              <div><strong>{{ m.nom }}</strong><span>{{ m.n }} journée{{ m.n > 1 ? 's' : '' }}</span></div>
              <div class="data-row-value"><strong>{{ euros(m.moyenne, 0) }}</strong><span>{{ euros(m.p25, 0) }} – {{ euros(m.p75, 0) }}</span></div>
            </div>
          </div>
        </section>
      </div>

      <!-- Par mois -->
      <section class="card">
        <h2>Chiffre d'affaires par mois</h2>
        <p class="sub">Total encaissé chaque mois</p>
        <Graphique type="bar" :hauteur="220" :labels="s.parMois.map((m) => nomMois(m.mois))" :series="[{ label: 'CA du mois', data: s.parMois.map((m) => m.total) }]" />
      </section>

      <!-- Villes -->
      <section class="card">
        <h2>Comparaison des villes</h2>
        <p class="sub">Sur la période choisie · clique sur une ville pour filtrer</p>
        <Graphique v-if="s.parVille.length > 1 && !mobile" type="bar" :hauteur="200" :labels="s.parVille.map((v) => v.ville)" :series="[{ label: 'CA moyen / journée', data: s.parVille.map((v) => v.moyenne) }]" style="margin-bottom:12px" />
        <div class="table-wrap desktop-only">
          <table class="table">
            <thead>
              <tr><th>Ville</th><th class="num">Journées</th><th class="num">CA moyen</th><th class="num">Médiane</th><th class="num">Fourchette habituelle</th><th class="num">Record</th><th class="num">CA total</th><th class="num">Part CB</th><th class="num">Écart moyen</th><th>Dernière fois</th></tr>
            </thead>
            <tbody>
              <tr v-for="v in s.parVille" :key="v.ville" class="clic" :class="{ actif: v.ville === ville }" @click="ville = v.ville === ville ? '' : v.ville">
                <td><strong>{{ v.ville }}</strong></td>
                <td class="num">{{ v.n }}</td>
                <td class="num"><strong>{{ euros(v.moyenne, 0) }}</strong></td>
                <td class="num">{{ euros(v.mediane, 0) }}</td>
                <td class="num">{{ euros(v.p25, 0) }} – {{ euros(v.p75, 0) }}</td>
                <td class="num">{{ euros(v.max, 0) }}</td>
                <td class="num">{{ euros(v.total, 0) }}</td>
                <td class="num">{{ pct(v.partCB) }}</td>
                <td class="num">{{ euros(v.ecartMoyen) }}</td>
                <td>{{ d(v.derniere) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="mobile-data-list ville-list">
          <button v-for="v in s.parVille" :key="v.ville" type="button" class="ville-card" :class="{ actif: v.ville === ville }" @click="ville = v.ville === ville ? '' : v.ville">
            <span class="ville-card-head"><strong>{{ v.ville }}</strong><span>{{ v.n }} journée{{ v.n > 1 ? 's' : '' }} · {{ d(v.derniere) }}</span></span>
            <span class="ville-card-main"><strong>{{ euros(v.moyenne, 0) }}</strong><span>CA moyen / journée</span></span>
            <span class="ville-card-meta">Total {{ euros(v.total, 0) }} · Record {{ euros(v.max, 0) }} · CB {{ pct(v.partCB) }}</span>
            <span class="ville-card-meta">Médiane {{ euros(v.mediane, 0) }} · Habituel {{ euros(v.p25, 0) }} – {{ euros(v.p75, 0) }} · Écart moyen {{ euros(v.ecartMoyen) }}</span>
          </button>
        </div>
      </section>

      <div class="grid grid-2">
        <section class="card">
          <h2>Meilleures journées</h2>
          <table class="table desktop-only" style="margin-top:8px">
            <tbody>
              <tr v-for="p in s.top" :key="p._id" class="clic" @click="router.push({ path: '/', query: { mois: p.date.slice(0, 7), jour: p.date } })">
                <td>{{ d(p.date) }}</td><td>{{ JOURS[jourSemaine(p.date)] }}</td><td>{{ p.ville }}</td><td class="num"><strong>{{ euros(p.ca, 0) }}</strong></td>
              </tr>
            </tbody>
          </table>
          <div class="mobile-data-list ranking-list">
            <button v-for="p in s.top" :key="p._id" type="button" class="ranking-row" @click="router.push({ path: '/', query: { mois: p.date.slice(0, 7), jour: p.date } })">
              <span><strong>{{ p.ville }}</strong><small>{{ d(p.date) }} · {{ JOURS[jourSemaine(p.date)] }}</small></span>
              <strong class="tnum">{{ euros(p.ca, 0) }}</strong>
            </button>
          </div>
        </section>
        <section class="card">
          <h2>Journées les plus faibles</h2>
          <table class="table desktop-only" style="margin-top:8px">
            <tbody>
              <tr v-for="p in s.flop" :key="p._id" class="clic" @click="router.push({ path: '/', query: { mois: p.date.slice(0, 7), jour: p.date } })">
                <td>{{ d(p.date) }}</td><td>{{ JOURS[jourSemaine(p.date)] }}</td><td>{{ p.ville }}</td><td class="num"><strong>{{ euros(p.ca, 0) }}</strong></td>
              </tr>
            </tbody>
          </table>
          <div class="mobile-data-list ranking-list">
            <button v-for="p in s.flop" :key="p._id" type="button" class="ranking-row" @click="router.push({ path: '/', query: { mois: p.date.slice(0, 7), jour: p.date } })">
              <span><strong>{{ p.ville }}</strong><small>{{ d(p.date) }} · {{ JOURS[jourSemaine(p.date)] }}</small></span>
              <strong class="tnum">{{ euros(p.ca, 0) }}</strong>
            </button>
          </div>
        </section>
      </div>

      <!-- Écarts -->
      <section class="card">
        <h2>Écarts de caisse</h2>
        <p class="sub">
          Compté (fond du soir + cash + CB) moins attendu (fond du matin + monnaie + CA − sorties d’argent).
          <span class="badge badge-good">✓ juste</span> <span class="badge badge-warning">+ surplus</span> <span class="badge badge-critical">! manque</span>
        </p>
        <div v-if="mobile && pagesEcarts > 1" class="graph-nav">
          <button type="button" class="btn btn-sm" :disabled="pageEcarts >= pagesEcarts - 1" @click="pageEcarts++">← Plus anciennes</button>
          <span>{{ dCourte(pointsEcarts[0]!.date) }} – {{ dCourte(pointsEcarts.at(-1)!.date) }}</span>
          <button type="button" class="btn btn-sm" :disabled="pageEcarts === 0" @click="pageEcarts--">Plus récentes →</button>
        </div>
        <Graphique
          type="bar" :hauteur="mobile ? 190 : 200"
          :labels="pointsEcarts.map((p) => dCourte(p.date) + (mobile || ville ? '' : ' · ' + p.ville))"
          :series="[{ label: 'Écart', data: pointsEcarts.map((p) => p.ecart), couleurs: pointsEcarts.map((p) => couleurEcart(p.ecart)) }]"
          @clic="(i) => allerPoint(pointsEcarts, i)"
        />
      </section>
    </div>
  </div>
</template>

<style scoped>
.filtres { display: flex; gap: 8px; flex-wrap: wrap; }
.filtres select, .filtres input { width: auto; }
.clic { cursor: pointer; }
.clic:hover td { background: var(--surface-2); }
.actif td { background: var(--brand-soft); }
.mobile-data-list { display: none; }
@media (max-width: 1050px) { .grid-2 { grid-template-columns: 1fr; } }
@media (max-width: 640px) {
  .page-head { display: block; }
  .page-head h1 { font-size: 1.35rem; }
  .filtres { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 12px; }
  .filtres select, .filtres input { width: 100%; min-width: 0; font-size: .85rem; }
  .desktop-only { display: none; }
  .mobile-data-list { display: block; margin-top: 12px; }
  .graph-nav { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin: 12px 0 8px; }
  .graph-nav .btn { padding: 6px 5px; font-size: .76rem; }
  .graph-nav span { grid-column: 1 / -1; grid-row: 2; text-align: center; color: var(--text-2); font-size: .8rem; }
  .data-row { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--border); font-size: .86rem; }
  .data-row > div { display: flex; flex-direction: column; min-width: 0; }
  .data-row span { color: var(--text-2); font-size: .75rem; }
  .data-row-value { text-align: right; }
  .data-row-value strong { font-variant-numeric: tabular-nums; }
  .ville-list { display: grid; gap: 8px; }
  .ville-card { width: 100%; display: grid; gap: 8px; text-align: left; padding: 12px; border: 1px solid var(--border); border-radius: 9px; background: var(--surface-2); color: var(--text); font: inherit; cursor: pointer; }
  .ville-card.actif { border-color: var(--brand); background: var(--brand-soft); }
  .ville-card-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .ville-card-head span, .ville-card-meta, .ville-card-main span { color: var(--text-2); font-size: .75rem; }
  .ville-card-head span { text-align: right; }
  .ville-card-main { display: flex; align-items: baseline; gap: 7px; }
  .ville-card-main strong { font-size: 1.3rem; font-variant-numeric: tabular-nums; }
  .ville-card-meta { line-height: 1.4; }
  .ranking-list { margin-top: 8px; }
  .ranking-row { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 10px; text-align: left; padding: 10px 0; border: 0; border-top: 1px solid var(--border); background: transparent; color: var(--text); font: inherit; cursor: pointer; }
  .ranking-row span { display: grid; gap: 2px; min-width: 0; }
  .ranking-row small { color: var(--text-2); }
  .ranking-row > strong { white-space: nowrap; }
}
</style>
