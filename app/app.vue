<script setup lang="ts">
const route = useRoute()
const connecte = useState<boolean | null>('connecte')
async function deconnexion() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  connecte.value = false
  clearNuxtData()
  await navigateTo('/login')
}
</script>

<template>
  <div>
    <header class="topbar">
      <div class="topbar-inner">
        <NuxtLink to="/" class="logo">
          <span class="logo-mark" aria-hidden="true">◆</span>
          <span>Caisse <strong>Biscuiterie</strong></span>
        </NuxtLink>
        <nav v-if="route.path !== '/login'" class="nav">
          <NuxtLink to="/" class="nav-link" exact-active-class="active">Calendrier</NuxtLink>
          <NuxtLink to="/saisie" class="nav-link" active-class="active">Saisir</NuxtLink>
          <NuxtLink to="/stats" class="nav-link" active-class="active">Statistiques</NuxtLink>
          <button type="button" class="nav-link nav-btn" aria-label="Se déconnecter" title="Se déconnecter" @click="deconnexion">Déconnexion</button>
        </nav>
      </div>
    </header>
    <main class="container">
      <NuxtPage />
    </main>
  </div>
</template>

<style>
.topbar { background: var(--brand); color: #fff; position: sticky; top: 0; z-index: 20; }
@media (prefers-color-scheme: dark) { .topbar { background: #0e2440; } }
.topbar-inner { max-width: 1180px; margin: 0 auto; padding: 10px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.logo { display: flex; align-items: center; gap: 8px; text-decoration: none; font-size: 1.05rem; }
.logo-mark { color: var(--brand-2); }
.nav { display: flex; gap: 4px; }
.nav-link { text-decoration: none; padding: 7px 12px; border-radius: 8px; color: rgba(255,255,255,.8); font-weight: 550; font-size: .92rem; }
.nav-link:hover { color: #fff; background: rgba(255,255,255,.08); }
.nav-btn { background: none; border: 0; font: inherit; font-weight: 550; font-size: .92rem; cursor: pointer; }
@media (max-width: 520px) { .nav-btn { font-size: 0; } .nav-btn::before { content: "⏻"; font-size: .95rem; } }
.nav-link.active { color: #fff; background: rgba(255,255,255,.16); }
@media (max-width: 640px) {
  .topbar-inner { padding: 8px 12px 6px; gap: 5px; }
  .logo { width: 100%; font-size: .95rem; }
  .nav { width: 100%; gap: 2px; }
  .nav-link { flex: 1; text-align: center; padding: 10px 4px; font-size: .8rem; white-space: nowrap; }
  .nav-btn { flex: 0 0 44px; padding: 10px 0; }
}
</style>
