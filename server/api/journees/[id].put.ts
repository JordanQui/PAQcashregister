export default defineEventHandler(async (event) => {
  const _id = toObjectId(getRouterParam(event, 'id'))
  const data = validerJournee(await readBody(event))
  try {
    const doc = await (await journees()).findOneAndUpdate(
      { _id },
      { $set: { ...data, updatedAt: new Date() } },
      { returnDocument: 'after' },
    )
    if (!doc) throw createError({ statusCode: 404, message: 'Journée introuvable' })
    return serialize(doc)
  } catch (err) {
    erreurDoublon(err)
  }
})
