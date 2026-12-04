import type { H3Event } from 'h3'

export interface AuthSession { ok?: boolean; at?: number }

export function authSession(event: H3Event) {
  const { sessionSecret } = useRuntimeConfig(event)
  if (!sessionSecret || sessionSecret.length < 32) {
    throw createError({ statusCode: 500, message: 'NUXT_SESSION_SECRET manquant ou trop court (32 caractères min.) dans .env' })
  }
  return useSession<AuthSession>(event, {
    password: sessionSecret,
    name: 'paq-session',
    maxAge: 60 * 60 * 24 * 30, // 30 jours
    sessionHeader: false,
    cookie: { httpOnly: true, sameSite: 'lax', secure: !import.meta.dev, path: '/' },
  })
}

export async function estConnecte(event: H3Event) {
  const s = await authSession(event)
  return s.data.ok === true
}
