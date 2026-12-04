export default defineNuxtRouteMiddleware(async (to) => {
  const connecte = useState<boolean | null>('connecte', () => null)
  if (connecte.value === null) {
    const headers = import.meta.server ? useRequestHeaders(['cookie']) : undefined
    try {
      const r = await $fetch<{ connecte: boolean }>('/api/auth/me', { headers })
      connecte.value = r.connecte
    } catch {
      connecte.value = false
    }
  }
  if (to.path === '/login') {
    if (connecte.value) return navigateTo((to.query.redirect as string) || '/')
    return
  }
  if (!connecte.value) {
    return navigateTo({ path: '/login', query: to.fullPath !== '/' ? { redirect: to.fullPath } : {} })
  }
})
