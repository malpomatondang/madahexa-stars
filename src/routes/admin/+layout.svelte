<script>
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { db, run, explain } from '$lib/api.js';
  import { session } from '$lib/session.svelte.js';
  let { children } = $props();

  let phase = $state('memuat'); // memuat | masuk | bukan | admin | gagal
  let email = $state('');
  let password = $state('');
  let error = $state('');
  let busy = $state(false);

  async function check() {
    phase = 'memuat';
    try {
      const { data } = await db.auth.getSession();
      if (!data.session) { phase = 'masuk'; return; }
      email = data.session.user.email ?? '';
      const role = await run(db.rpc('my_role'));
      session.owner = role === 'pemilik';
      phase = role ? 'admin' : 'bukan';
    } catch { phase = 'gagal'; }
  }
  onMount(() => {
    check();
    const { data } = db.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') phase = 'masuk'; });
    return () => data.subscription.unsubscribe();
  });

  async function login(e) {
    e.preventDefault();
    busy = true;
    error = '';
    const { error: err } = await db.auth.signInWithPassword({ email, password });
    busy = false;
    password = '';
    if (err) error = explain(err);
    else check();
  }
  const links = [['/admin', 'Jadwal'], ['/admin/keuangan', 'Keuangan'], ['/admin/pengaturan', 'Pengaturan']];
</script>

{#if phase === 'admin'}
  <nav>
    <div>
      {#each links as [href, label] (href)}
        <a {href} aria-current={page.url.pathname.replace(/\/$/, '') === href ? 'page' : undefined}>{label}</a>
      {/each}
    </div>
  </nav>
  {@render children()}
{:else}
  <main class="wrap" style="max-width:420px">
    <a href="/">← Jadwal lapangan</a>
    {#if phase === 'memuat'}<p class="muted">Memeriksa akun…</p>
    {:else if phase === 'gagal'}
      <p class="error" role="alert">Gagal terhubung ke server.</p><button class="btn" onclick={check}>Coba lagi</button>
    {:else if phase === 'bukan'}
      <h1>Akun belum menjadi admin</h1>
      <p>{email} sudah masuk, tapi belum didaftarkan. Jalankan file tambah-admin.sql di Supabase dengan email ini.</p>
      <button class="btn" onclick={check}>Periksa lagi</button>
      <button class="btn" onclick={() => db.auth.signOut()}>Keluar</button>
    {:else}
      <h1>Masuk admin</h1>
      <form class="card" onsubmit={login}>
        <label>Email<input type="email" bind:value={email} required autocomplete="username" /></label>
        <label>Kata sandi<input type="password" bind:value={password} required autocomplete="current-password" /></label>
        {#if error}<p class="error" role="alert">{error}</p>{/if}
        <button class="btn primary" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
      </form>
    {/if}
  </main>
{/if}

<style>
  nav { background: var(--court); position: sticky; top: 0; z-index: 2; }
  nav div { max-width: 640px; margin: 0 auto; display: grid; grid-template-columns: repeat(3, 1fr); }
  nav a { color: #fff; text-decoration: none; text-align: center; padding: 14px 4px 10px; font-weight: 600; border-bottom: 4px solid transparent; }
  nav a[aria-current] { border-color: var(--ball); }
</style>
