<script>
  import { onMount } from 'svelte';
  import { api, demo } from '$lib/backend.js';
  import { session } from '../session.svelte.js';
  import logo from '../assets/logo.webp';
  import { nowWib, toSql } from '../time.js';
  import { beep, unlock } from '../sound.svelte.js';
  import Icon from '../Icon.svelte';
  let { path, children } = $props();

  let phase = $state('memuat'); // memuat | masuk | bukan | admin | gagal
  let email = $state('');
  let password = $state('');
  let error = $state('');
  let busy = $state(false);

  async function check() {
    phase = 'memuat';
    try {
      const r = await api.role();
      email = r.email ?? email;
      session.email = r.email ?? '';
      session.owner = r.role === 'pemilik';
      phase = !r.signedIn ? 'masuk' : r.role ? 'admin' : 'bukan';
    } catch { phase = 'gagal'; }
  }
  onMount(() => {
    check();
    return api.onLogout(() => (phase = 'masuk'));
  });

  // Cek permintaan baru tiap 20 detik selama halaman admin terbuka.
  let known = null;
  async function poll() {
    if (phase !== 'admin') return;
    try {
      const ids = (await api.requests(toSql(nowWib()))).map((b) => b.id);
      if (known && ids.some((id) => !known.has(id))) beep();
      known = new Set(ids);
      session.requests = ids.length;
      session.tick++;
    } catch { /* dicoba lagi pada putaran berikutnya */ }
  }
  $effect(() => {
    if (phase !== 'admin') return;
    poll();
    const timer = setInterval(poll, demo ? 2000 : 20000);
    const back = () => { if (!document.hidden) poll(); };
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', back); };
  });

  async function login(e) {
    e.preventDefault();
    busy = true;
    error = '';
    try { await api.login(email, password); await check(); } catch (err) { error = err.message; }
    busy = false;
    password = '';
  }
  const links = [['/admin', 'Jadwal', 'calendar'], ['/admin/keuangan', 'Keuangan', 'money'], ['/admin/pengaturan', 'Pengaturan', 'gear']];
</script>

<svelte:window onpointerup={() => { if (phase === 'admin') unlock(); }} />

{#if phase === 'admin'}
  <div class="shell">
  <div class="page">{@render children()}</div>
  <nav>
    <img class="only-wide" src={logo} alt="Madahexa Stars" width="120" height="120" />
    <div>
      {#each links as [href, label, icon] (href)}
        <a {href} aria-current={path.replace(/\/$/, '') === href ? 'page' : undefined}><span><Icon name={icon} />{#if href === '/admin' && session.requests}<em aria-label="{session.requests} permintaan baru">{session.requests}</em>{/if}</span>{label}</a>
      {/each}
    </div>
  </nav>
  </div>
{:else}
  <main class="wrap" style="max-width:420px">
    <a href="/" class="row" style="min-height:44px;font-weight:700;color:var(--ink);text-decoration:none;gap:4px"><Icon name="left" />Jadwal lapangan</a>
    {#if phase === 'memuat'}<p class="muted">Memeriksa akun…</p>
    {:else if phase === 'gagal'}
      <p class="error" role="alert">Gagal terhubung ke server.</p><button class="btn" onclick={check}>Coba lagi</button>
    {:else if phase === 'bukan'}
      <h1>Akun belum menjadi admin</h1>
      <p>{email} sudah masuk, tapi belum didaftarkan. Jalankan file tambah-admin.sql di Supabase dengan email ini.</p>
      <button class="btn" onclick={check}>Periksa lagi</button>
      <button class="btn" onclick={() => api.logout()}>Keluar</button>
    {:else}
      <img src={logo} alt="Madahexa Stars" width="150" height="150" style="justify-self:center" />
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
  .page { padding-bottom: 84px; }
  nav { position: fixed; inset: auto 0 0; background: #fff; border-top: 1px solid var(--line); z-index: 2; }
  nav div { max-width: 560px; margin: 0 auto; display: grid; grid-template-columns: repeat(3, 1fr); }
  a { color: var(--muted); text-decoration: none; display: grid; justify-items: center; gap: 2px; padding: 9px 4px 11px; font-size: .82rem; font-weight: 700; }
  span { display: grid; place-items: center; width: 56px; height: 32px; border-radius: 16px; position: relative; }
  em { position: absolute; top: -4px; right: 4px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 10px; background: var(--bad); color: #fff; font-size: .75rem; line-height: 20px; font-weight: 700; font-style: normal; text-align: center; }
  a[aria-current] { color: var(--ink); }
  a[aria-current] span { background: var(--gold); }
  @media (min-width: 960px) {
    .shell { display: grid; grid-template-columns: 220px minmax(0, 1fr); align-items: start; }
    .page { padding-bottom: 0; grid-column: 2; grid-row: 1; }
    nav { grid-column: 1; grid-row: 1; position: sticky; top: 0; height: 100vh; border-top: 0; border-right: 1px solid var(--line); padding: 24px 14px; }
    nav img { margin: 0 auto 24px; }
    nav div { grid-template-columns: 1fr; gap: 6px; }
    a { grid-template-columns: 40px 1fr; justify-items: start; align-items: center; gap: 8px; font-size: 1rem; padding: 8px 10px; border-radius: 14px; }
    a:hover { background: var(--fill); }
    a span { width: 40px; }
    a[aria-current] { background: var(--gold); }
    a[aria-current] span { background: none; }
    em { right: -4px; }
  }
</style>
