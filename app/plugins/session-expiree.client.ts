// Si la session expire pendant l'utilisation, retour à l'écran de connexion
export default defineNuxtPlugin(() => {
  const connecte = useState<boolean | null>('connecte')
  globalThis.$fetch = $fetch.create({
    onResponseError({ request, response }) {
      if (response.status === 401 && !String(request).includes('/api/auth/')) {
        connecte.value = false
        navigateTo({ path: '/login', query: { redirect: useRoute().fullPath } })
      }
    },
  }) as typeof $fetch
})
