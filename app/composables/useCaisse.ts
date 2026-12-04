export interface Resume {
  n: number; total: number; moyenne: number; mediane: number
  p25: number; p75: number; min: number; max: number; ecartType: number
}

export interface PointSerie { _id: string; date: string; ville: string; ca: number; ecart: number; cb: number; cash: number; moyenneMobile: number }

export interface Stats {
  filtre: { ville: string | null; from: string | null; to: string | null }
  resume: Resume & {
    cbTotal: number; cashTotal: number; partCB: number; monnaieTotal: number
    ecartTotal: number; ecartMoyen: number; joursAvecEcart: number
    joursDistincts: number; caMoyenParJour: number; joursMultiVilles: number
    premiere: string | null; derniere: string | null
  }
  parDate: { date: string; ca: number; ecart: number; villes: string[]; moyenneMobile: number }[]
  parJourSemaine: (Resume & { js: number; nom: string })[]
  parMois: (Resume & { mois: string })[]
  saisonnalite: (Resume & { mois: number; nom: string })[]
  serie: PointSerie[]
  parVille: (Resume & { ville: string; partCB: number; ecartMoyen: number; derniere: string })[]
  top: PointSerie[]
  flop: PointSerie[]
  tendance: { recent: number; precedent: number; variation: number | null }
}

export function useVilles() {
  return useFetch<{ ville: string; count: number; derniere: string }[]>('/api/villes', {
    key: 'villes',
    default: () => [],
  })
}

/** Message d'erreur lisible à partir d'une erreur $fetch */
export function messageErreur(e: any) {
  return e?.data?.message || e?.data?.statusMessage || e?.statusMessage || e?.message || 'Erreur inconnue'
}

/**
 * Situe un chiffre d'affaires par rapport à ce qui se fait habituellement
 * dans la ville (même jour de semaine si assez d'historique).
 */
export function situer(ca: number, stats: Stats | null | undefined, date?: string) {
  if (!stats || stats.resume.n < 2) return null
  const js = date ? jourSemaine(date) : null
  const jour = js != null ? stats.parJourSemaine.find((j) => j.js === js) : undefined
  const ref = jour && jour.n >= 3 ? jour : stats.resume
  const base = jour && jour.n >= 3 ? `les ${jour.nom.toLowerCase()}s` : 'toutes journées'
  const variation = ref.moyenne > 0 ? ca / ref.moyenne - 1 : null
  let niveau: 'haut' | 'normal' | 'bas' = 'normal'
  if (ca > ref.p75) niveau = 'haut'
  else if (ca < ref.p25) niveau = 'bas'
  return { ref, base, variation, niveau }
}
