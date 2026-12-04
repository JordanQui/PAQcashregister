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

  if (erreurs.length) {
    throw createError({ statusCode: 400, message: erreurs.join(' · '), data: { erreurs } })
  }

  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : ''
  return { date, ville, ...montants, note }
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
