const r2 = (n: number) => Math.round(n * 100) / 100

function quantile(sorted: number[], q: number) {
  if (!sorted.length) return 0
  const pos = (sorted.length - 1) * q
  const base = Math.floor(pos)
  const rest = pos - base
  const next = sorted[base + 1]
  return next !== undefined ? sorted[base]! + rest * (next - sorted[base]!) : sorted[base]!
}

function resumer(values: number[]) {
  const s = [...values].sort((a, b) => a - b)
  const n = s.length
  const total = s.reduce((a, b) => a + b, 0)
  const moyenne = n ? total / n : 0
  const variance = n > 1 ? s.reduce((a, v) => a + (v - moyenne) ** 2, 0) / (n - 1) : 0
  return {
    n,
    total: r2(total),
    moyenne: r2(moyenne),
    mediane: r2(quantile(s, 0.5)),
    p25: r2(quantile(s, 0.25)),
    p75: r2(quantile(s, 0.75)),
    min: n ? s[0]! : 0,
    max: n ? s[n - 1]! : 0,
    ecartType: r2(Math.sqrt(variance)),
  }
}

export default defineEventHandler(async (event) => {
  const { ville, from, to } = getQuery(event) as Record<string, string | undefined>

  const filtreDates: Record<string, any> = {}
  if (from || to) {
    filtreDates.date = {}
    if (from) filtreDates.date.$gte = from
    if (to) filtreDates.date.$lte = to
  }

  const col = await journees()
  const toutes = await col.find(filtreDates).sort({ date: 1 }).toArray()
  const docs = ville ? toutes.filter((d) => d.ville === ville) : toutes

  const enrichies = docs.map((d) => ({ ...d, ...calculs(d), js: jourSemaine(d.date) }))
  const ca = enrichies.map((d) => d.chiffreAffaires)

  // ---- Résumé global
  const cbTotal = enrichies.reduce((a, d) => a + d.carteBleue, 0)
  const cashTotal = enrichies.reduce((a, d) => a + d.cash, 0)
  const ecarts = enrichies.map((d) => d.ecart)
  const resume = {
    ...resumer(ca),
    cbTotal: r2(cbTotal),
    cashTotal: r2(cashTotal),
    partCB: cbTotal + cashTotal > 0 ? cbTotal / (cbTotal + cashTotal) : 0,
    monnaieTotal: r2(enrichies.reduce((a, d) => a + d.monnaieAjoutee, 0)),
    ecartTotal: r2(ecarts.reduce((a, b) => a + b, 0)),
    ecartMoyen: ecarts.length ? r2(ecarts.reduce((a, b) => a + b, 0) / ecarts.length) : 0,
    joursAvecEcart: ecarts.filter((e) => Math.abs(e) >= 1).length,
    joursDistincts: new Set(enrichies.map((d) => d.date)).size,
    caMoyenParJour: 0,
    joursMultiVilles: 0,
    premiere: enrichies[0]?.date ?? null,
    derniere: enrichies.at(-1)?.date ?? null,
  }

  // ---- Totaux par date (plusieurs villes possibles le même jour)
  const dateMap = new Map<string, { ca: number; villes: string[]; ecart: number }>()
  for (const d of enrichies) {
    const e = dateMap.get(d.date) ?? { ca: 0, villes: [], ecart: 0 }
    e.ca += d.chiffreAffaires
    e.ecart += d.ecart
    e.villes.push(d.ville)
    dateMap.set(d.date, e)
  }
  const datesTriees = [...dateMap.entries()]
  const parDate = datesTriees.map(([date, e], i) => {
    const fenetre = datesTriees.slice(Math.max(0, i - 6), i + 1)
    return {
      date,
      ca: r2(e.ca),
      ecart: r2(e.ecart),
      villes: e.villes,
      moyenneMobile: r2(fenetre.reduce((a, [, x]) => a + x.ca, 0) / fenetre.length),
    }
  })
  resume.caMoyenParJour = parDate.length ? r2(resume.total / parDate.length) : 0
  resume.joursMultiVilles = parDate.filter((p) => p.villes.length > 1).length

  // ---- Par jour de la semaine (lundi -> dimanche)
  const parJourSemaine = [1, 2, 3, 4, 5, 6, 0].map((js) => {
    const vals = enrichies.filter((d) => d.js === js).map((d) => d.chiffreAffaires)
    return { js, nom: JOURS[js]!, ...resumer(vals) }
  })

  // ---- Par mois (chronologique)
  const moisMap = new Map<string, number[]>()
  for (const d of enrichies) {
    const k = d.date.slice(0, 7)
    if (!moisMap.has(k)) moisMap.set(k, [])
    moisMap.get(k)!.push(d.chiffreAffaires)
  }
  const parMois = [...moisMap.entries()].map(([mois, vals]) => ({ mois, ...resumer(vals) }))

  // ---- Saisonnalité (mois calendaire, toutes années confondues)
  const saisonnalite = MOIS.map((nom, i) => {
    const vals = enrichies.filter((d) => Number(d.date.slice(5, 7)) === i + 1).map((d) => d.chiffreAffaires)
    return { mois: i + 1, nom, ...resumer(vals) }
  })

  // ---- Série temporelle + moyenne mobile (7 dernières journées travaillées)
  const serie = enrichies.map((d, i) => {
    const fenetre = enrichies.slice(Math.max(0, i - 6), i + 1)
    return {
      _id: String(d._id),
      date: d.date,
      ville: d.ville,
      ca: d.chiffreAffaires,
      ecart: d.ecart,
      cb: d.carteBleue,
      cash: d.cash,
      moyenneMobile: r2(fenetre.reduce((a, x) => a + x.chiffreAffaires, 0) / fenetre.length),
    }
  })

  // ---- Comparaison des villes (indépendante du filtre ville)
  const villesMap = new Map<string, typeof toutes>()
  for (const d of toutes) {
    if (!villesMap.has(d.ville)) villesMap.set(d.ville, [])
    villesMap.get(d.ville)!.push(d)
  }
  const parVille = [...villesMap.entries()]
    .map(([v, ds]) => {
      const cb = ds.reduce((a, d) => a + d.carteBleue, 0)
      const cash = ds.reduce((a, d) => a + d.cash, 0)
      const ec = ds.map((d) => calculs(d).ecart)
      return {
        ville: v,
        ...resumer(ds.map((d) => d.chiffreAffaires)),
        partCB: cb + cash > 0 ? cb / (cb + cash) : 0,
        ecartMoyen: r2(ec.reduce((a, b) => a + b, 0) / ec.length),
        derniere: ds.at(-1)!.date,
      }
    })
    .sort((a, b) => b.moyenne - a.moyenne)

  // ---- Meilleures / moins bonnes journées
  const triees = [...serie].sort((a, b) => b.ca - a.ca)
  const top = triees.slice(0, 5)
  const flop = triees.slice(-5).reverse()

  // ---- Tendance : 10 dernières journées vs les 10 précédentes
  const recent = ca.slice(-10)
  const precedent = ca.slice(-20, -10)
  const moy = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
  const tendance = {
    recent: r2(moy(recent)),
    precedent: r2(moy(precedent)),
    variation: precedent.length && moy(precedent) > 0 ? moy(recent) / moy(precedent) - 1 : null,
  }

  return { filtre: { ville: ville ?? null, from: from ?? null, to: to ?? null }, resume, parDate, parJourSemaine, parMois, saisonnalite, serie, parVille, top, flop, tendance }
})
