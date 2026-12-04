export default defineEventHandler(async (event) => {
  const { from, to, ville } = getQuery(event) as Record<string, string | undefined>
  const filtre: Record<string, any> = {}
  if (from || to) {
    filtre.date = {}
    if (from) filtre.date.$gte = from
    if (to) filtre.date.$lte = to
  }
  if (ville) filtre.ville = ville
  const col = await journees()
  const docs = await col.find(filtre).sort({ date: -1, ville: 1 }).toArray()
  return docs.map(serialize)
})
