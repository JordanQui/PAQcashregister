// Protège toutes les routes /api/* sauf /api/auth/*
export default defineEventHandler(async (event) => {
  const path = event.path.split('?')[0]!
  if (!path.startsWith('/api/') || path.startsWith('/api/auth/')) return
  if (!(await estConnecte(event))) {
    throw createError({ statusCode: 401, message: 'Non connecté' })
  }
})
