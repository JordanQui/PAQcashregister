export default defineEventHandler(async () => {
  const col = await journees()
  const res = await col
    .aggregate<{ _id: string; count: number; derniere: string }>([
      { $group: { _id: '$ville', count: { $sum: 1 }, derniere: { $max: '$date' } } },
      { $sort: { count: -1, _id: 1 } },
    ])
    .toArray()
  return res.map((r) => ({ ville: r._id, count: r.count, derniere: r.derniere }))
})
