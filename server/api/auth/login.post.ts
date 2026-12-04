import { timingSafeEqual, createHash } from 'node:crypto'

const hash = (s: string) => createHash('sha256').update(s).digest()

export default defineEventHandler(async (event) => {
  const { appPassword } = useRuntimeConfig(event)
  if (!appPassword) throw createError({ statusCode: 500, message: 'NUXT_APP_PASSWORD manquant dans .env' })

  const body = await readBody<{ password?: string }>(event)
  const ok = timingSafeEqual(hash(String(body?.password ?? '')), hash(String(appPassword)))
  if (!ok) {
    await new Promise((r) => setTimeout(r, 800)) // ralentit les essais en série
    throw createError({ statusCode: 401, message: 'Mot de passe incorrect' })
  }
  const session = await authSession(event)
  await session.update({ ok: true, at: Date.now() })
  return { ok: true }
})
