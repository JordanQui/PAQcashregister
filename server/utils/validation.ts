const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function validerJournee(body: any): JourneeInput {
  if (!body || typeof body !== 'object') {
    throw createError({ statusCode: 400, message: 'Corps de requête invalide' })
  }
  const erreurs: string[] = []

  const date = String(body.date ?? '')
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date))) erreurs.push('Date invalide')

  const ville = normaliserVille(String(body.ville ?? ''))
  if (!ville) erreurs.push('Ville obligatoire')

  const montants = {} as Record<ChampMontant, number>
  for (const champ of MONTANTS) {
    const raw = body[champ]
    const n = raw === '' || raw == null ? 0 : Number(String(raw).replace(',', '.'))
    if (!Number.isFinite(n) || n < 0) erreurs.push(`${LIBELLES[champ]} : montant invalide`)
    montants[champ] = Math.round(n * 100) / 100
  }

  const sorties: SortieArgent[] = []
  if (body.sorties != null && !Array.isArray(body.sorties)) {
    erreurs.push('Sorties d’argent : liste invalide')
  } else if (Array.isArray(body.sorties)) {
    if (body.sorties.length > 50) erreurs.push('50 sorties maximum par journée')
    for (const [index, sortie] of body.sorties.entries()) {
      const montant = Number(String(sortie?.montant ?? '').replace(',', '.'))
      const note = sortie?.note
      if (!Number.isFinite(montant) || montant <= 0 || Math.abs(montant * 100 - Math.round(montant * 100)) > 1e-6) {
        erreurs.push(`Sortie ${index + 1} : montant invalide`)
      }
      if (typeof note !== 'string' || note.trim().length > 250) {
        erreurs.push(`Sortie ${index + 1} : note invalide (250 caractères maximum)`)
      }
      if (Number.isFinite(montant) && montant > 0 && typeof note === 'string') {
        sorties.push({ montant: Math.round(montant * 100) / 100, note: note.trim() })
      }
    }
  }

  if (erreurs.length) {
    throw createError({ statusCode: 400, message: erreurs.join(' · '), data: { erreurs } })
  }

  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : ''
  return { date, ville, ...montants, sorties, note }
}

export function erreurDoublon(err: any): never {
  if (err?.code === 11000) {
    throw createError({
      statusCode: 409,
      message: 'Une journée existe déjà pour cette date et cette ville',
    })
  }
  throw err
}
