export default defineEventHandler(async (event) => {
  const data = validerJournee(await readBody(event))
  const col = await journees()
  const now = new Date()
  const doc = { ...data, createdAt: now, updatedAt: now }
  try {
    const res = await col.insertOne(doc)
    setResponseStatus(event, 201)
    return serialize({ ...doc, _id: res.insertedId })
  } catch (err) {
    erreurDoublon(err)
  }
})
