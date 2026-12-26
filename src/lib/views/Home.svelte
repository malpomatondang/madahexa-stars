<script>
  import { onMount } from 'svelte';
  import { api } from '$lib/backend.js';
  import { nav } from '../session.svelte.js';
  import { harga, rupiah, toSql, tanggal, rentang, closure, parse } from '../time.js';
  import { mine, remember } from '../mine.js';
  import SlotPicker from '../SlotPicker.svelte';
  import ClosedNotice from '../ClosedNotice.svelte';
  import Hours from '../Hours.svelte';
  import logo from '../assets/logo.webp';
  import Sheet from '../Sheet.svelte';

  let settings = $state(null);
  let error = $state('');
  let start = $state.raw(null);
  let hours = $state(1);
  let max = $state(1);
  let open = $state(false);
  let name = $state('');
  let origin = $state('');
  let phone = $state('');
  let sending = $state(false);
  let formError = $state('');
  let picker = $state();
  let own = $state.raw([]);

  async function load() {
    error = '';
    try { settings = await api.settings(); } catch (e) { error = e.message; }
  }
  onMount(() => { load(); mine().then((l) => (own = l)).catch(() => {}); });
  const label = (b) => b.status === 'menunggu' ? ['wait', 'Menunggu'] : b.status === 'ditolak' ? ['bad', 'Ditolak'] : b.status === 'batal' ? ['bad', 'Batal'] : b.paid >= b.total ? ['ok', 'Lunas'] : ['ok', 'Disetujui'];

  async function submit(e) {
    e.preventDefault();
    if (sending) return;
    sending = true;
    formError = '';
    try {
      const code = await api.create(toSql(start), hours, name, origin, phone);
      remember(code);
      nav.go(`/booking/${code}`);
    } catch (err) {
      formError = err.message;
      await picker?.refresh();
      if (!start) open = false;
    } finally { sending = false; }
  }
</script>

<div class="home">
<header>
  <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#dbb96a" stroke-opacity=".14" stroke-width="2" aria-hidden="true">
    <path d="M-60 16h520v168H-60zM200 16v168M-60 52c62 0 84 20 84 48s-22 48-84 48M460 52c-62 0-84 20-84 48s22 48 84 48" /><circle cx="200" cy="100" r="38" />
  </svg>
  <div class="in">
    <img src={logo} alt="" width="136" height="136" />
    <div>
    <h1>Madahexa Stars</h1>
    <p>{closure(settings)?.now ? 'Tutup sementara' : 'Buka 24 jam, tiap hari'}</p>
    {#if settings?.address}<p>{settings.address}</p>{/if}
    </div>
  </div>
</header>

<main class="wrap" class:pad={start}>
  {#if error}
    <p class="error" role="alert">{error}</p>
    <button class="btn" onclick={load}>Coba lagi</button>
  {:else if !settings}
    <p class="muted">Memuat jadwal…</p>
  {:else}
    {#if own.length}
      <section class="own">
        <h2>Booking kamu</h2>
        {#each own as b (b.code)}
          {@const [tone, word] = label(b)}
          <a href="/booking/{b.code}"><span>{tanggal(parse(b.starts_at))}<br /><b>{rentang(parse(b.starts_at), b.hours)}</b></span><span class="tag {tone}">{word}</span></a>
        {/each}
      </section>
    {/if}
    <ClosedNotice {settings} />
    <h2 class="q">Mau main kapan?</h2>
    {#if formError && !open}<p class="error" role="alert">{formError}</p>{/if}
    <SlotPicker bind:this={picker} {settings} bind:start bind:hours bind:max />
  {/if}
  <a class="muted admin" href="/admin">Masuk admin</a>
</main>
</div>

{#if start && !open}
  <div class="bar">
    <div class="barin">
      <div class="row between"><span><b>{rentang(start, hours)}</b><br /><span class="muted">{tanggal(start)}</span></span><Hours bind:hours {max} /></div>
      <button class="btn primary" onclick={() => { formError = ''; open = true; }}>Lanjut, {rupiah(harga(start, hours, settings))}</button>
    </div>
  </div>
{/if}

{#if open && start}
  <Sheet title="Data pemesan" onclose={() => (open = false)}>
    <div class="sum"><span>{tanggal(start)}<br /><b>{rentang(start, hours)}</b></span><span class="big">{rupiah(harga(start, hours, settings))}</span></div>
    <form class="stack" onsubmit={submit}>
      <label>Nama pemesan<input id="nama" bind:value={name} required minlength="2" maxlength="60" autocomplete="name" /></label>
      <label>Asal pemesan<input id="asal" bind:value={origin} required minlength="2" maxlength="60" placeholder="Desa, sekolah, atau kantor" /></label>
      <label>Nomor WhatsApp<input id="wa" bind:value={phone} required type="tel" autocomplete="tel" placeholder="081234567890" /></label>
      {#if formError}<p class="error" role="alert">{formError}</p>{/if}
      <button class="btn primary" disabled={sending}>{sending ? 'Mengirim…' : 'Minta jam ini'}</button>
      <p class="muted">Jam terkunci setelah admin menyetujui.</p>
    </form>
  </Sheet>
{/if}

<style>
  header { position: relative; background: var(--brand); color: #fff; overflow: hidden; }
  header svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .in { position: relative; max-width: 560px; margin: 0 auto; padding: 22px 16px 46px; display: flex; align-items: center; gap: 16px; }
  .in img { width: 136px; height: 136px; flex: none; }
  .in h1 { font-size: 1.75rem; font-weight: 800; color: var(--gold); margin-bottom: 4px; }
  main { position: relative; margin-top: -24px; background: var(--bg); border-radius: 26px 26px 0 0; padding-top: 24px; }
  .pad { padding-bottom: 170px; }
  .own { display: grid; gap: 10px; }
  .own a { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 14px 16px; background: #fff; border: 1px solid var(--line); border-radius: 18px; text-decoration: none; }
  .q { font-size: 1.3rem; }
  .admin { justify-self: center; padding: 12px; }
  .bar { position: fixed; inset: auto 0 0; background: #fff; border-top: 1px solid var(--line); box-shadow: 0 -8px 24px #1f1f1f14; z-index: 3; }
  .barin { max-width: 560px; margin: 0 auto; padding: 14px 16px 18px; display: grid; gap: 12px; }
  .sum { display: flex; justify-content: space-between; align-items: center; gap: 12px; background: var(--fill); border-radius: 18px; padding: 14px 16px; }
  @media (min-width: 960px) {
    .home { display: grid; grid-template-columns: 360px minmax(0, 1fr); align-items: start; }
    header { position: sticky; top: 0; height: 100vh; display: grid; place-items: center; }
    .in { flex-direction: column; text-align: center; gap: 20px; padding: 32px; }
    .in img { width: 250px; height: 250px; }
    .in h1 { font-size: 2.2rem; }
    header svg { opacity: .55; }
    main { width: 100%; max-width: 860px; justify-self: center; margin-top: 0; border-radius: 0; padding: 40px 40px 48px; }
    .pad { padding-bottom: 130px; }
    .bar { left: 360px; }
    .barin { max-width: 860px; grid-template-columns: 1fr auto; align-items: center; gap: 24px; padding: 16px 40px; }
  }
</style>
