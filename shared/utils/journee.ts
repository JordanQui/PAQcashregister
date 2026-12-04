export interface SortieArgent {
  montant: number
  note: string
}

export interface JourneeInput {
  date: string // YYYY-MM-DD
  ville: string
  fondMatin: number
  chiffreAffaires: number
  monnaieAjoutee: number
  fondSoir: number
  cash: number
  carteBleue: number
  sorties?: SortieArgent[]
  note?: string
}

export interface Journee extends JourneeInput {
  _id: string
  createdAt?: string
  updatedAt?: string
}

export const MONTANTS = [
  'fondMatin',
  'chiffreAffaires',
  'monnaieAjoutee',
  'fondSoir',
  'cash',
  'carteBleue',
] as const

export type ChampMontant = (typeof MONTANTS)[number]

export const LIBELLES: Record<ChampMontant, string> = {
  fondMatin: 'Fond de caisse (matin)',
  chiffreAffaires: "Chiffre d'affaires",
  monnaieAjoutee: 'Monnaie ajoutée',
  fondSoir: 'Fond de caisse (soir)',
  cash: 'Cash (espèces)',
  carteBleue: 'Carte bleue',
}

export const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']
export const MOIS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
]

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Ce qui doit se trouver en caisse le soir (espèces + CB) d'après la théorie :
 *   fond du matin + monnaie ajoutée + chiffre d'affaires - sorties d'argent
 * Ce qui a été réellement compté :
 *   fond du soir + cash + carte bleue
 * L'écart est la différence entre les deux (positif = surplus, négatif = manque).
 */
export function calculs(j: JourneeInput) {
  const totalSorties = round2((j.sorties ?? []).reduce((total, sortie) => total + sortie.montant, 0))
  const attendu = j.fondMatin + j.monnaieAjoutee + j.chiffreAffaires - totalSorties
  const compte = j.fondSoir + j.cash + j.carteBleue
  const encaisse = j.cash + j.carteBleue
  return {
    attendu: round2(attendu),
    totalSorties,
    compte: round2(compte),
    ecart: round2(compte - attendu),
    encaisse: round2(encaisse),
    partCB: encaisse > 0 ? j.carteBleue / encaisse : 0,
  }
}

/** Jour de la semaine (0 = dimanche) d'une date YYYY-MM-DD, sans souci de fuseau. */
export function jourSemaine(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()
}

export function euros(n: number | null | undefined, decimals = 2) {
  if (n == null || Number.isNaN(n)) return '–'
  return n.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export function pct(n: number | null | undefined, decimals = 0) {
  if (n == null || Number.isNaN(n) || !Number.isFinite(n)) return '–'
  return (n * 100).toLocaleString('fr-FR', { maximumFractionDigits: decimals }) + ' %'
}

export function dateLongue(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  })
}

export function aujourdhui() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Normalise le nom de ville : "  saint-malo " -> "Saint-Malo" */
export function normaliserVille(v: string) {
  return v
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(/(^|[\s\-'])(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase())
}
