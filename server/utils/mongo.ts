import { MongoClient, ObjectId, type Collection, type Db } from 'mongodb'

export interface JourneeDoc extends JourneeInput {
  _id?: ObjectId
  createdAt: Date
  updatedAt: Date
}

let client: MongoClient | null = null
let dbPromise: Promise<Db> | null = null

export function getDb(): Promise<Db> {
  if (!dbPromise) {
    const config = useRuntimeConfig()
    if (!config.mongodbUri) {
      throw createError({ statusCode: 500, message: 'NUXT_MONGODB_URI manquant dans le fichier .env' })
    }
    client = new MongoClient(config.mongodbUri)
    dbPromise = client
      .connect()
      .then(async (c) => {
        const db = c.db(config.mongodbDb || 'paqcash')
        await db.collection('journees').createIndexes([
          { key: { date: 1, ville: 1 }, unique: true, name: 'date_ville_unique' },
          { key: { ville: 1, date: 1 }, name: 'ville_date' },
        ])
        return db
      })
      .catch((err) => {
        dbPromise = null
        throw err
      })
  }
  return dbPromise
}

export async function journees(): Promise<Collection<JourneeDoc>> {
  return (await getDb()).collection<JourneeDoc>('journees')
}

export function toObjectId(id: string | undefined) {
  if (!id || !ObjectId.isValid(id)) {
    throw createError({ statusCode: 400, message: 'Identifiant invalide' })
  }
  return new ObjectId(id)
}

export function serialize(doc: JourneeDoc): Journee {
  const { _id, createdAt, updatedAt, ...rest } = doc
  return {
    ...rest,
    _id: String(_id),
    createdAt: createdAt?.toISOString(),
    updatedAt: updatedAt?.toISOString(),
  }
}
