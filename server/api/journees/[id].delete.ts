export default defineEventHandler(async (event) => {
  const _id = toObjectId(getRouterParam(event, 'id'))
  const res = await (await journees()).deleteOne({ _id })
  if (!res.deletedCount) throw createError({ statusCode: 404, message: 'Journée introuvable' })
  return { ok: true }
})
