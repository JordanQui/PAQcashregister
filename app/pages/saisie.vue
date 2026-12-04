<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const id = computed(() => (route.query.id as string) || null)

useHead({ title: () => (id.value ? 'Modifier une journée' : 'Saisir une journée') })

const { data: villes, refresh: refreshVilles } = useVilles()

type SortieForm = { montant: number | null; note: string }
type Form = { date: string; ville: string; note: string; sorties: SortieForm[] } & Record<ChampMontant, number | null>
const vide = (): Form => ({
  date: (route.query.date as string) || aujourdhui(),
  ville: (route.query.ville as string) || '',
  fondMatin: null, chiffreAffaires: null, monnaieAjoutee: null,
  fondSoir: null, cash: null, carteBleue: null, sorties: [], note: '',
})
const form = reactive<Form>(vide())
const chargement = ref(false)
const enregistrement = ref(false)
const erreur = ref('')
const fondMatinAuto = ref(false)

// Chargement d'une journée existante
async function charger() {
  if (!id.value) return
  chargement.value = true
  try {
    const j = await $fetch<Journee>(`/api/journees/${id.value}`)
    Object.assign(form, j, { note: j.note ?? '', sorties: (j.sorties ?? []).map((s) => ({ ...s })) })
  } catch (e) {
    erreur.value = messageErreur(e)
  } finally {
    chargement.value = false
  }
}

onMounted(async () => {
  if (id.value) return charger()
  if (!form.ville) {
    form.ville = localStorage.getItem('derniereVille') || ''
  }
})

watch(id, (v) => { if (v) charger(); else Object.assign(form, vide()) })

// Ville normalisée = clé utilisée en base
const villeCle = computed(() => (form.ville ? normaliserVille(form.ville) : ''))

// Repères statistiques pour la ville sélectionnée
const { data: stats, pending: statsPending } = useFetch<Stats>('/api/stats', {
  query: { ville: villeCle },
  immediate: true,
  watch: [villeCle],
  server: false,
})
const statsVille = computed(() => (villeCle.value && stats.value?.filtre?.ville === villeCle.value ? stats.value : null))

// Pré-remplit le fond de caisse du matin avec le fond du soir de la dernière journée dans cette ville
watch([villeCle, () => form.date], async ([v, d]) => {
  if (id.value || !v || !d) return
  if (form.fondMatin != null && !fondMatinAuto.value) return
  try {
    const avant = new Date(Date.parse(d) - 86400000).toISOString().slice(0, 10)
    const prec = await $fetch<Journee[]>('/api/journees', { query: { ville: v, to: avant } })
    if (prec[0]) {
      form.fondMatin = prec[0].fondSoir
      fondMatinAuto.value = true
    }
  } catch {}
}, { immediate: false })

// Journées déjà enregistrées à cette date (autres villes)
const { data: memeJour, refresh: refreshMemeJour } = useFetch<Journee[]>('/api/journees', {
  query: computed(() => ({ from: form.date, to: form.date })),
  default: () => [],
  server: false,
})
const autresVilles = computed(() => (memeJour.value ?? []).filter((j) => j._id !== id.value))
const doublon = computed(() => autresVilles.value.find((j) => j.ville === villeCle.value) ?? null)
const succes = ref('')

const nombres = computed<JourneeInput>(() => {
  const o: any = { date: form.date, ville: villeCle.value }
  for (const c of MONTANTS) o[c] = Number(form[c]) || 0
  o.sorties = form.sorties.map((s) => ({ montant: Number(s.montant) || 0, note: s.note }))
  return o
})
const calc = computed(() => calculs(nombres.value))
const saisieComplete = computed(() =>
  MONTANTS.every((c) => form[c] != null && (form[c] as any) !== '')
  && form.sorties.every((s) => s.montant != null && s.montant > 0),
)
const position = computed(() =>
  form.chiffreAffaires ? situer(Number(form.chiffreAffaires), statsVille.value, form.date) : null,
)
const jourStats = computed(() => {
  if (!statsVille.value || !form.date) return null
  const js = jourSemaine(form.date)
  return statsVille.value.parJourSemaine.find((j) => j.js === js) ?? null
})

async function enregistrer(e?: SubmitEvent) {
  erreur.value = ''
  succes.value = ''
  if (!villeCle.value) { erreur.value = 'Indique la ville.'; return }
  if (doublon.value) { erreur.value = `${villeCle.value} est déjà enregistrée le ${form.date.split('-').reverse().join('/')}.`; return }
  if (form.sorties.some((s) => s.montant == null || s.montant <= 0)) {
    erreur.value = 'Indique un montant positif pour chaque sortie d’argent.'
    return
  }
  const encoreUne = (e?.submitter as HTMLButtonElement | null)?.value === 'autre'
  enregistrement.value = true
  try {
    const body = { ...nombres.value, note: form.note }
    if (id.value) await $fetch(`/api/journees/${id.value}`, { method: 'PUT', body })
    else await $fetch('/api/journees', { method: 'POST', body })
    localStorage.setItem('derniereVille', villeCle.value)
    await refreshVilles()
    if (encoreUne) {
      succes.value = `Journée à ${villeCle.value} enregistrée. Tu peux saisir la ville suivante pour le même jour.`
      const date = form.date
      Object.assign(form, vide(), { date, ville: '' })
      fondMatinAuto.value = false
      await refreshMemeJour()
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    router.push({ path: '/', query: { mois: form.date.slice(0, 7), jour: form.date } })
  } catch (e) {
    erreur.value = messageErreur(e)
  } finally {
    enregistrement.value = false
  }
}

async function supprimer() {
  if (!id.value || !confirm('Supprimer définitivement cette journée ?')) return
  try {
    await $fetch(`/api/journees/${id.value}`, { method: 'DELETE' })
    await refreshVilles()
    router.push({ path: '/', query: { mois: form.date.slice(0, 7) } })
  } catch (e) {
    erreur.value = messageErreur(e)
  }
}

function onMontant(c: ChampMontant) {
  if (c === 'fondMatin') fondMatinAuto.value = false
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ id ? 'Modifier la journée' : 'Nouvelle journée' }}</h1>
        <p v-if="form.date" class="muted small" style="margin:4px 0 0">{{ dateLongue(form.date) }}</p>
      </div>
      <NuxtLink to="/" class="btn btn-ghost">← Calendrier</NuxtLink>
    </div>

    <div v-if="chargement" class="card empty">Chargement…</div>

    <div v-else class="layout">
      <form class="card form" @submit.prevent="enregistrer($event as SubmitEvent)">
        <p v-if="succes" class="alert alert-ok">✓ {{ succes }}</p>

        <div v-if="autresVilles.length" class="meme-jour">
          <span class="small muted">Déjà enregistré ce jour :</span>
          <NuxtLink
            v-for="j in autresVilles" :key="j._id"
            :to="{ path: '/saisie', query: { id: j._id } }"
            class="badge badge-neutral" title="Modifier cette journée"
          >{{ j.ville }} · {{ euros(j.chiffreAffaires, 0) }}</NuxtLink>
        </div>

        <div class="row-2">
          <label class="field">Date
            <input v-model="form.date" type="date" required>
          </label>
          <label class="field">Ville
            <input v-model="form.ville" list="villes" placeholder="ex : Saint-Malo" required autocomplete="off">
            <datalist id="villes">
              <option v-for="v in villes.filter((v) => !autresVilles.some((a) => a.ville === v.ville))" :key="v.ville" :value="v.ville" />
            </datalist>
            <span v-if="doublon" class="hint-err">
              Déjà saisie ce jour-là —
              <NuxtLink :to="{ path: '/saisie', query: { id: doublon._id } }">modifier cette journée</NuxtLink>
            </span>
          </label>
        </div>

        <fieldset>
          <legend>Matin</legend>
          <div class="row-2">
            <label class="field">{{ LIBELLES.fondMatin }}
              <span class="input-euro"><input v-model.number="form.fondMatin" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0,00" @input="onMontant('fondMatin')"></span>
              <span v-if="fondMatinAuto" class="hint">Repris du fond du soir précédent</span>
            </label>
            <label class="field">{{ LIBELLES.monnaieAjoutee }}
              <span class="input-euro"><input v-model.number="form.monnaieAjoutee" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0,00"></span>
              <span class="hint">Monnaie ajoutée en caisse pendant la journée</span>
            </label>
          </div>
        </fieldset>

        <fieldset>
          <legend>Ventes</legend>
          <label class="field">{{ LIBELLES.chiffreAffaires }}
            <span class="input-euro ca"><input v-model.number="form.chiffreAffaires" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0,00"></span>
          </label>
        </fieldset>

        <fieldset>
          <legend>Sorties d’argent</legend>
          <p class="hint sortie-intro">Argent retiré de la caisse pendant la journée, par exemple pour un achat ou une dépense.</p>
          <div v-for="(sortie, index) in form.sorties" :key="index" class="sortie-row">
            <label class="field">Montant de la sortie {{ index + 1 }}
              <span class="input-euro"><input v-model.number="sortie.montant" type="number" step="0.01" min="0.01" inputmode="decimal" placeholder="0,00" required></span>
            </label>
            <label class="field">Note pour cette sortie
              <input v-model="sortie.note" type="text" maxlength="250" placeholder="Ex : achat de fournitures">
            </label>
            <button type="button" class="btn btn-sm" :aria-label="`Supprimer la sortie ${index + 1}`" @click="form.sorties.splice(index, 1)">Supprimer</button>
          </div>
          <button type="button" class="btn btn-sm" :disabled="form.sorties.length >= 50" @click="form.sorties.push({ montant: null, note: '' })">+ Ajouter une sortie</button>
          <p v-if="form.sorties.length" class="sortie-total tnum">Total des sorties : <strong>{{ euros(calc.totalSorties) }}</strong></p>
        </fieldset>

        <fieldset>
          <legend>Soir</legend>
          <div class="row-3">
            <label class="field">{{ LIBELLES.fondSoir }}
              <span class="input-euro"><input v-model.number="form.fondSoir" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0,00"></span>
            </label>
            <label class="field">{{ LIBELLES.cash }}
              <span class="input-euro"><input v-model.number="form.cash" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0,00"></span>
              <span class="hint">Espèces retirées en fin de journée, hors fond et sorties déjà notées</span>
            </label>
            <label class="field">{{ LIBELLES.carteBleue }}
              <span class="input-euro"><input v-model.number="form.carteBleue" type="number" step="0.01" min="0" inputmode="decimal" placeholder="0,00"></span>
            </label>
          </div>
        </fieldset>

        <label class="field">Note (optionnel)
          <textarea v-model="form.note" rows="2" placeholder="Météo, événement, marché…" />
        </label>

        <div class="controle">
          <div class="controle-ligne"><span>Attendu (fond matin + monnaie + CA − sorties)</span><strong class="tnum">{{ euros(calc.attendu) }}</strong></div>
          <div class="controle-ligne"><span>Compté (fond soir + cash + CB)</span><strong class="tnum">{{ euros(calc.compte) }}</strong></div>
          <div class="controle-ligne total">
            <span>Écart de caisse</span>
            <Ecart v-if="saisieComplete" :value="calc.ecart" />
            <span v-else class="muted small">à compléter</span>
          </div>
        </div>

        <p v-if="erreur" class="alert alert-error">{{ erreur }}</p>

        <div class="actions">
          <button v-if="id" type="button" class="btn btn-danger" @click="supprimer">Supprimer</button>
          <span style="flex:1" />
          <NuxtLink to="/" class="btn">Annuler</NuxtLink>
          <button v-if="!id" type="submit" value="autre" class="btn" :disabled="enregistrement || !!doublon">
            Enregistrer et ajouter une autre ville
          </button>
          <button type="submit" value="fin" class="btn btn-primary" :disabled="enregistrement || !!doublon">
            {{ enregistrement ? 'Enregistrement…' : 'Enregistrer' }}
          </button>
        </div>
      </form>

      <aside class="card reperes">
        <h2>Repères {{ villeCle ? '– ' + villeCle : '' }}</h2>
        <p class="sub">Ce qui se fait habituellement dans cette ville</p>

        <div v-if="!villeCle" class="muted small">Choisis une ville pour voir son historique.</div>
        <div v-else-if="statsPending && !statsVille" class="muted small">Calcul…</div>
        <div v-else-if="!statsVille || !statsVille.resume.n" class="muted small">
          Première journée enregistrée à {{ villeCle }} : pas encore d'historique.
        </div>
        <template v-else>
          <dl class="kv">
            <dt>Journées enregistrées</dt><dd>{{ statsVille.resume.n }}</dd>
            <dt>CA moyen</dt><dd>{{ euros(statsVille.resume.moyenne) }}</dd>
            <dt>CA médian</dt><dd>{{ euros(statsVille.resume.mediane) }}</dd>
            <dt>Fourchette habituelle</dt><dd>{{ euros(statsVille.resume.p25, 0) }} – {{ euros(statsVille.resume.p75, 0) }}</dd>
            <dt>Record</dt><dd>{{ euros(statsVille.resume.max) }}</dd>
            <template v-if="jourStats && jourStats.n">
              <dt>Moyenne des {{ jourStats.nom.toLowerCase() }}s</dt>
              <dd>{{ euros(jourStats.moyenne) }} <span class="muted small">({{ jourStats.n }} j.)</span></dd>
            </template>
            <dt>Part carte bleue</dt><dd>{{ pct(statsVille.resume.partCB) }}</dd>
          </dl>

          <div v-if="position" class="position">
            <div class="small muted">Ce CA par rapport à {{ position.base }} :</div>
            <Niveau :niveau="position.niveau" :variation="position.variation" />
          </div>

          <NuxtLink :to="{ path: '/stats', query: { ville: villeCle } }" class="btn btn-sm" style="margin-top:14px">
            Voir les statistiques de {{ villeCle }} →
          </NuxtLink>
        </template>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.layout { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 16px; align-items: start; }
@media (max-width: 900px) { .layout { grid-template-columns: 1fr; } }
.form { display: flex; flex-direction: column; gap: 16px; }
.row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.row-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
@media (max-width: 600px) { .row-2, .row-3 { grid-template-columns: 1fr; } }
fieldset { border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px 14px; margin: 0; }
legend { padding: 0 6px; font-weight: 650; font-size: .8rem; text-transform: uppercase; letter-spacing: .06em; color: var(--brand); }
.meme-jour { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 10px 12px; border-radius: 9px; background: var(--brand-soft); }
.meme-jour a { text-decoration: none; }
.meme-jour a:hover { border-color: var(--text-3); }
.hint-err { font-weight: 500; font-size: .78rem; color: var(--critical-text); }
.hint { font-weight: 400; font-size: .75rem; color: var(--text-3); }
.ca input { font-size: 1.3rem; font-weight: 700; }
.sortie-intro { margin: 0 0 12px; }
.sortie-row { display: grid; grid-template-columns: minmax(0, 130px) minmax(0, 1fr) auto; align-items: end; gap: 10px; margin-bottom: 12px; }
.sortie-total { margin: 12px 0 0; font-size: .9rem; }
@media (max-width: 600px) { .sortie-row { grid-template-columns: minmax(0, 1fr) auto; } .sortie-row .field:nth-child(2) { grid-column: 1 / -1; grid-row: 2; } }
.controle { background: var(--surface-2); border: 1px solid var(--border); border-radius: 10px; padding: 10px 14px; }
.controle-ligne { display: flex; justify-content: space-between; align-items: center; padding: 5px 0; font-size: .9rem; gap: 10px; }
.controle-ligne span:first-child { color: var(--text-2); }
.controle-ligne.total { border-top: 1px solid var(--border); margin-top: 4px; padding-top: 9px; font-weight: 600; }
.actions { display: flex; gap: 8px; flex-wrap: wrap; }
.reperes { position: sticky; top: 72px; }
.kv { display: grid; grid-template-columns: 1fr auto; gap: 7px 12px; margin: 0; font-size: .9rem; }
.kv dt { color: var(--text-2); }
.kv dd { margin: 0; text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
.position { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--border); display: flex; flex-direction: column; gap: 6px; align-items: flex-start; }
@media (max-width: 640px) {
  .reperes { position: static; }
  .actions { display: grid; grid-template-columns: 1fr; }
  .actions > span { display: none; }
  .actions .btn { width: 100%; }
}
</style>
