<script setup lang="ts">
useHead({ title: 'Connexion' })
const route = useRoute()
const connecte = useState<boolean | null>('connecte')
const password = ref('')
const erreur = ref('')
const envoi = ref(false)

async function connexion() {
  erreur.value = ''
  envoi.value = true
  try {
    await $fetch('/api/auth/login', { method: 'POST', body: { password: password.value } })
    connecte.value = true
    await navigateTo((route.query.redirect as string) || '/')
  } catch (e) {
    erreur.value = messageErreur(e)
    password.value = ''
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <div class="login">
    <form class="card" @submit.prevent="connexion">
      <div class="logo-big" aria-hidden="true">◆</div>
      <h1>Caisse Biscuiterie</h1>
      <p class="muted small">Entre le mot de passe pour accéder aux journées.</p>
      <label class="field">Mot de passe
        <input v-model="password" type="password" autocomplete="current-password" inputmode="numeric" autofocus required>
      </label>
      <p v-if="erreur" class="alert alert-error">{{ erreur }}</p>
      <button class="btn btn-primary" type="submit" :disabled="envoi || !password">{{ envoi ? 'Connexion…' : 'Se connecter' }}</button>
    </form>
  </div>
</template>

<style scoped>
.login { min-height: 70vh; display: grid; place-items: center; }
form { width: 100%; max-width: 360px; display: flex; flex-direction: column; gap: 14px; text-align: center; padding: 28px; }
.logo-big { font-size: 2rem; color: var(--brand-2); line-height: 1; }
.field { text-align: left; }
input { font-size: 1.2rem; text-align: center; letter-spacing: .2em; }
p { margin: 0; }
</style>
