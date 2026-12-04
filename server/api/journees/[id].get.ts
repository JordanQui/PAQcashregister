export default defineEventHandler(async (event) => {
  const _id = toObjectId(getRouterParam(event, 'id'))
  const doc = await (await journees()).findOne({ _id })
  if (!doc) throw createError({ statusCode: 404, message: 'Journée introuvable' })
  return serialize(doc)
})
