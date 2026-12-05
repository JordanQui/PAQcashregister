<script setup lang="ts">
useHead({ title: 'Calendrier' })

const route = useRoute()
const router = useRouter()

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`

const mois = computed(() => (route.query.mois as string) || aujourdhui().slice(0, 7))
const jourSel = computed(() => (route.query.jour as string) || null)
const ville = computed({
  get: () => (route.query.ville as string) || '',
  set: (v) => router.replace({ query: { ...route.query, ville: v || undefined } }),
})

const annee = computed(() => Number(mois.value.slice(0, 4)))
const moisNum = computed(() => Number(mois.value.slice(5, 7)))
const titre = computed(() => `${MOIS[moisNum.value - 1]} ${annee.value}`)

// Grille : semaines complètes du lundi au dimanche
const grille = computed(() => {
  const premier = new Date(Date.UTC(annee.value, moisNum.value - 1, 1))
  const decalage = (premier.getUTCDay() + 6) % 7
  const debut = new Date(premier.getTime() - decalage * 86400000)
  const dernier = new Date(Date.UTC(annee.value, moisNum.value, 0))
  const fin = new Date(dernier.getTime() + ((7 - dernier.getUTCDay()) % 7) * 86400000)
  const jours: { date: string; num: number; dansMois: boolean }[] = []
  for (let t = debut.getTime(); t <= fin.getTime(); t += 86400000) {
    const d = new Date(t)
    jours.push({ date: iso(d), num: d.getUTCDate(), dansMois: d.getUTCMonth() === moisNum.value - 1 })
  }
  return jours
})

const { data: villes } = useVilles()
const { data: liste, pending } = useFetch<Journee[]>('/api/journees', {
  query: computed(() => ({
    from: grille.value[0]!.date,
    to: grille.value.at(-1)!.date,
    ville: ville.value || undefined,
  })),
  default: () => [],
})
// Références par ville (pour situer chaque journée)
const { data: global } = useFetch<Stats>('/api/stats', { key: 'stats-global', server: false })
const refVille = computed(() => new Map((global.value?.parVille ?? []).map((v) => [v.ville, v])))

const parDate = computed(() => {
  const m = new Map<string, Journee[]>()
  for (const j of liste.value ?? []) {
    if (!m.has(j.date)) m.set(j.date, [])
    m.get(j.date)!.push(j)
  }
  return m
})

function niveau(j: Journee) {
  const r = refVille.value.get(j.ville)
  if (!r || r.n < 3) return null
  if (j.chiffreAffaires > r.p75) return 'haut'
  if (j.chiffreAffaires < r.p25) return 'bas'
  return 'normal'
}

const resumeMois = computed(() => {
  const js = (liste.value ?? []).filter((j) => j.date.startsWith(mois.value))
  const total = js.reduce((a, j) => a + j.chiffreAffaires, 0)
  const cb = js.reduce((a, j) => a + j.carteBleue, 0)
  const cash = js.reduce((a, j) => a + j.cash, 0)
  const ecart = js.reduce((a, j) => a + calculs(j).ecart, 0)
  return {
    n: js.length,
    jours: new Set(js.map((j) => j.date)).size,
    total,
    moyenne: js.length ? total / js.length : 0,
    partCB: cb + cash ? cb / (cb + cash) : 0,
    ecart: Math.round(ecart * 100) / 100,
    manques: js.filter((j) => calculs(j).ecart <= -1).length,
  }
})

function changerMois(delta: number) {
  const d = new Date(Date.UTC(annee.value, moisNum.value - 1 + delta, 1))
  router.push({ query: { ...route.query, mois: iso(d).slice(0, 7), jour: undefined } })
}
function allerAujourdhui() {
  const a = aujourdhui()
  router.push({ query: { ...route.query, mois: a.slice(0, 7), jour: a } })
}
const panneauRef = ref<HTMLElement | null>(null)
async function selectionner(date: string) {
  await router.replace({ query: { ...route.query, jour: date } })
  await nextTick()
  if (window.matchMedia('(max-width: 640px)').matches) {
    panneauRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

function totalJour(date: string) {
  return (parDate.value.get(date) ?? []).reduce((a, j) => a + j.chiffreAffaires, 0)
}

const journeesSel = computed(() => (jourSel.value ? parDate.value.get(jourSel.value) ?? [] : []))
const aujourd = aujourdhui()
</script>

<template>
  <div>
    <div class="page-head">
      <div class="nav-mois">
        <button class="btn btn-sm" aria-label="Mois précédent" @click="changerMois(-1)">‹</button>
        <h1>{{ titre }}</h1>
        <button class="btn btn-sm" aria-label="Mois suivant" @click="changerMois(1)">›</button>
        <button class="btn btn-sm btn-ghost" @click="allerAujourdhui">Aujourd'hui</button>
      </div>
      <div class="filtres">
        <select v-model="ville" aria-label="Filtrer par ville">
          <option value="">Toutes les villes</option>
          <option v-for="v in villes" :key="v.ville" :value="v.ville">{{ v.ville }}</option>
        </select>
        <NuxtLink :to="{ path: '/recap', query: { mois } }" class="btn">Récap du mois</NuxtLink>
        <NuxtLink :to="{ path: '/saisie', query: { date: jourSel || aujourd } }" class="btn btn-primary">+ Saisir une journée</NuxtLink>
      </div>
    </div>

    <div class="kpis" style="margin-bottom:16px">
      <Kpi label="CA du mois" :value="euros(resumeMois.total, 0)">
        {{ resumeMois.jours }} jour{{ resumeMois.jours > 1 ? 's' : '' }} travaillé{{ resumeMois.jours > 1 ? 's' : '' }}<template v-if="resumeMois.n !== resumeMois.jours"> · {{ resumeMois.n }} journées (villes)</template>
      </Kpi>
      <Kpi label="CA moyen / journée" :value="euros(resumeMois.moyenne, 0)" />
      <Kpi label="Part carte bleue" :value="pct(resumeMois.partCB)" />
      <Kpi label="Écart de caisse cumulé" :value="euros(resumeMois.ecart)">
        <span v-if="resumeMois.manques" class="badge badge-critical"><span aria-hidden="true">!</span>{{ resumeMois.manques }} jour{{ resumeMois.manques > 1 ? 's' : '' }} avec manque</span>
        <span v-else-if="resumeMois.n" class="badge badge-good"><span aria-hidden="true">✓</span>Aucun manque</span>
      </Kpi>
    </div>

    <div class="layout">
      <div class="card cal" :class="{ loading: pending }">
        <div class="cal-head">
          <div v-for="j in ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']" :key="j">{{ j }}</div>
        </div>
        <div class="cal-grid">
          <button
            v-for="c in grille" :key="c.date" type="button" class="jour"
            :aria-label="`${dateLongue(c.date)}${parDate.has(c.date) ? `, ${parDate.get(c.date)!.length} ville(s)` : ''}`"
            :class="{ hors: !c.dansMois, today: c.date === aujourd, sel: c.date === jourSel, plein: parDate.has(c.date) }"
            @click="selectionner(c.date)"
          >
            <span class="num">{{ c.num }}</span>
            <span v-for="j in parDate.get(c.date) ?? []" :key="j._id" class="chip" :class="niveau(j) ? 'n-' + niveau(j) : ''">
              <span class="chip-ville">{{ j.ville }}</span>
              <span class="chip-ca tnum">{{ euros(j.chiffreAffaires, 0) }}</span>
              <span v-if="calculs(j).ecart <= -1" class="chip-alert" title="Manque en caisse">!</span>
            </span>
            <span v-if="(parDate.get(c.date)?.length ?? 0) > 1" class="total-jour tnum">
              Total {{ euros(totalJour(c.date), 0) }}
            </span>
            <span v-if="parDate.has(c.date)" class="mobile-indicator" aria-hidden="true">{{ parDate.get(c.date)!.length }}</span>
          </button>
        </div>
        <p class="mobile-calendar-hint">Touchez un jour pour voir le détail. Le chiffre indique le nombre de villes.</p>
        <div class="legende small muted">
          <span><i class="dot n-haut" /> au-dessus de la normale de la ville</span>
          <span><i class="dot n-normal" /> dans la normale</span>
          <span><i class="dot n-bas" /> en dessous</span>
          <span><b class="chip-alert">!</b> manque en caisse</span>
        </div>
      </div>

      <aside ref="panneauRef" class="card panneau">
        <template v-if="jourSel">
          <h2 style="text-transform:capitalize">{{ dateLongue(jourSel) }}</h2>
          <p v-if="!journeesSel.length" class="sub">Rien d'enregistré ce jour-là.</p>
          <p v-else-if="journeesSel.length === 1" class="sub">1 ville ce jour-là</p>
          <div v-else class="total-panneau">
            <span>{{ journeesSel.length }} villes ce jour-là</span>
            <span>Total du jour <strong class="tnum">{{ euros(totalJour(jourSel)) }}</strong></span>
          </div>
          <JourneeDetail v-for="j in journeesSel" :key="j._id" :journee="j" />
          <NuxtLink v-if="journeesSel.length > 1" :to="{ path: '/journee', query: { date: jourSel } }" class="btn" style="margin-top:12px;width:100%">
            Imprimer / PDF de toute la journée
          </NuxtLink>
          <NuxtLink :to="{ path: '/saisie', query: { date: jourSel } }" class="btn" style="margin-top:12px;width:100%">
            + {{ journeesSel.length ? 'Ajouter une autre ville' : 'Saisir cette journée' }}
          </NuxtLink>
        </template>
        <div v-else class="empty">Sélectionne un jour dans le calendrier pour voir le détail.</div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.nav-mois { display: flex; align-items: center; gap: 8px; }
.nav-mois h1 { min-width: 190px; text-align: center; }
.filtres { display: flex; gap: 8px; align-items: center; }
.filtres select { width: auto; min-width: 180px; }
.layout { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 16px; align-items: start; }
@media (max-width: 980px) { .layout { grid-template-columns: 1fr; } }
.cal { padding: 12px; transition: opacity .15s; }
.cal.loading { opacity: .6; }
.cal-head, .cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.cal-head div { font-size: .75rem; font-weight: 600; color: var(--text-3); text-transform: uppercase; letter-spacing: .05em; padding: 4px 6px 8px; }
.jour {
  all: unset; box-sizing: border-box; cursor: pointer; min-height: 92px; padding: 6px;
  border-radius: 8px; border: 1px solid var(--grid); display: flex; flex-direction: column; gap: 3px;
  background: var(--surface); min-width: 0;
}
.jour:hover { border-color: var(--text-3); }
.jour:focus-visible { outline: 2px solid var(--series-1); }
.jour.hors { background: transparent; border-color: transparent; }
.jour.hors .num { color: var(--text-3); opacity: .6; }
.jour.plein { background: var(--surface-2); }
.jour.sel { border-color: var(--brand); box-shadow: inset 0 0 0 1px var(--brand); }
.num { font-size: .8rem; font-weight: 600; color: var(--text-2); }
.jour.today .num { background: var(--brand); color: #fff; border-radius: 999px; width: 22px; height: 22px; display: inline-grid; place-items: center; }
@media (prefers-color-scheme: dark) { .jour.today .num { color: #0f1b29; } }
.chip {
  display: flex; align-items: center; gap: 4px; font-size: .74rem; line-height: 1.2;
  padding: 3px 5px; border-radius: 5px; background: var(--brand-soft); border-left: 3px solid var(--text-3); min-width: 0;
}
.chip-ville { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; color: var(--text-2); }
.chip-ca { font-weight: 650; white-space: nowrap; }
.chip-alert { display: inline-grid; place-items: center; width: 14px; height: 14px; border-radius: 999px; background: var(--critical); color: #fff; font-size: .65rem; font-weight: 800; flex: none; }
.n-haut { border-left-color: var(--good) !important; }
.n-normal { border-left-color: var(--series-1) !important; }
.n-bas { border-left-color: var(--critical) !important; }
.total-jour { margin-top: auto; font-size: .72rem; font-weight: 700; text-align: right; color: var(--text); padding: 2px 2px 0; border-top: 1px dashed var(--border); }
.total-panneau { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin: 4px 0 12px; padding: 8px 12px; border-radius: 9px; background: var(--brand-soft); font-size: .88rem; }
.total-panneau strong { font-size: 1.1rem; }
.legende { display: flex; gap: 14px; flex-wrap: wrap; margin-top: 12px; padding: 0 4px; align-items: center; }
.legende span { display: inline-flex; gap: 6px; align-items: center; }
.dot { display: inline-block; width: 4px; height: 14px; border-radius: 2px; border-left: 4px solid; }
.dot.n-haut { border-color: var(--good); } .dot.n-normal { border-color: var(--series-1); } .dot.n-bas { border-color: var(--critical); }
.panneau { position: sticky; top: 72px; }
.mobile-indicator, .mobile-calendar-hint { display: none; }
@media (max-width: 640px) {
  .nav-mois { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; width: 100%; }
  .nav-mois h1 { min-width: 0; font-size: 1.2rem; }
  .nav-mois .btn:last-child { grid-column: 1 / -1; }
  .filtres { display: grid; width: 100%; grid-template-columns: 1fr; }
  .filtres select { width: 100%; min-width: 0; }
  .filtres .btn { width: 100%; }
  .cal { padding: 7px; }
  .cal-head, .cal-grid { gap: 2px; }
  .cal-head div { text-align: center; padding: 4px 0 7px; font-size: .68rem; }
  .jour { min-height: 52px; padding: 3px; align-items: center; }
  .chip, .total-jour, .legende { display: none; }
  .mobile-indicator { display: grid; place-items: center; width: 17px; height: 17px; border-radius: 50%; background: var(--brand-soft); color: var(--brand); font-size: .65rem; font-weight: 700; }
  .mobile-calendar-hint { display: block; margin: 10px 3px 0; color: var(--text-2); font-size: .76rem; }
  .panneau { position: static; scroll-margin-top: 114px; }
  .total-panneau { flex-wrap: wrap; }
}
</style>
