export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  css: ['~/assets/main.css'],
  runtimeConfig: {
    mongodbUri: '',
    mongodbDb: 'paqcash',
    appPassword: '',
    sessionSecret: '',
  },
  app: {
    head: {
      htmlAttrs: { lang: 'fr' },
      title: 'Caisse – Biscuiterie',
      meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1' }],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },
})
