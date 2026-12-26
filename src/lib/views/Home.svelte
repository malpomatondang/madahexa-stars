<script>
  import { onMount } from 'svelte';
  import { api } from '$lib/backend.js';
  import { nav } from '../session.svelte.js';
  import { harga, rupiah, toSql, tanggal, rentang } from '../time.js';
  import SlotPicker from '../SlotPicker.svelte';
  import Hours from '../Hours.svelte';
  import Sheet from '../Sheet.svelte';

  let settings = $state(null);
  let error = $state('');
  let start = $state.raw(null);
  let hours = $state(1);
  let max = $state(1);
  let open = $state(false);
  let name = $state('');
  let phone = $state('');
  let sending = $state(false);
  let formError = $state('');
  let picker = $state();

  async function load() {
    error = '';
    try { settings = await api.settings(); } catch (e) { error = e.message; }
  }
  onMount(load);

  async function submit(e) {
    e.preventDefault();
    if (sending) return;
    sending = true;
    formError = '';
    try {
      nav.go(`/booking/${await api.create(toSql(start), hours, name, phone)}`);
    } catch (err) {
      formError = err.message;
      await picker?.refresh();
      if (!start) open = false;
    } finally { sending = false; }
  }
</script>

<header>
  <svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="400" height="220" fill="#0c6b43" />
    {#each [0, 2, 4, 6] as i (i)}<rect x={i * 57.200} width="57.200" height="220" fill="#0f7449" />{/each}
    <g fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="2.500">
      <path d="M-40 14h480v192H-40zM290 14v192" /><circle cx="290" cy="110" r="42" /><path d="M-40 52c62 0 84 26 84 58s-22 58-84 58" />
    </g>
    <circle cx="290" cy="110" r="3.500" fill="#fff" fill-opacity=".5" />
    <ellipse cx="318" cy="150" rx="15" ry="5" fill="#053220" fill-opacity=".45" />
    <circle cx="312" cy="138" r="14" fill="#ffd028" /><path d="M312 131l6 4.500-2.300 7h-7.400l-2.300-7z" fill="#15201a" />
    <path d="M312 131v-6.500M318 135.500l6-2M315.700 142.500l3.600 5M308.300 142.500l-3.600 5M306 135.500l-6-2" stroke="#15201a" stroke-width="1.500" />
  </svg>
  <div class="in">
    <h1>Madahexa Stars</h1>
    <p>{settings?.is_closed ? 'Tutup sementara' : 'Buka 24 jam, tiap hari'}</p>
    {#if settings?.address}<p>{settings.address}</p>{/if}
  </div>
</header>

<main class="wrap" class:pad={start}>
  {#if error}
    <p class="error" role="alert">{error}</p>
    <button class="btn" onclick={load}>Coba lagi</button>
  {:else if !settings}
    <p class="muted">Memuat jadwal…</p>
  {:else if settings.is_closed}
    <div class="notice" role="status">
      <h2>Lapangan tutup sementara</h2>
      <p class="pre">{settings.closed_note || 'Booking dibuka lagi setelah lapangan beroperasi.'}</p>
    </div>
  {:else}
    <h2 class="q">Mau main kapan?</h2>
    {#if formError && !open}<p class="error" role="alert">{formError}</p>{/if}
    <SlotPicker bind:this={picker} {settings} bind:start bind:hours bind:max />
  {/if}
  <a class="muted admin" href="/admin">Masuk admin</a>
</main>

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
      <label>Nama atau tim<input id="nama" bind:value={name} required minlength="2" maxlength="60" autocomplete="name" /></label>
      <label>Nomor WhatsApp<input id="wa" bind:value={phone} required type="tel" autocomplete="tel" placeholder="081234567890" /></label>
      {#if formError}<p class="error" role="alert">{formError}</p>{/if}
      <button class="btn primary" disabled={sending}>{sending ? 'Mengirim…' : 'Minta jam ini'}</button>
      <p class="muted">Jam terkunci setelah admin menyetujui.</p>
    </form>
  </Sheet>
{/if}

<style>
  header { position: relative; background: var(--pitch); color: #fff; overflow: hidden; }
  header svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .in { position: relative; max-width: 560px; margin: 0 auto; padding: 84px 16px 48px; }
  .in h1 { font-size: 2.1rem; font-weight: 800; }
  main { position: relative; margin-top: -24px; background: var(--bg); border-radius: 26px 26px 0 0; padding-top: 24px; }
  .pad { padding-bottom: 170px; }
  .q { font-size: 1.3rem; }
  .admin { justify-self: center; padding: 12px; }
  .bar { position: fixed; inset: auto 0 0; background: #fff; border-top: 1px solid var(--line); box-shadow: 0 -8px 24px #15201a14; z-index: 3; }
  .barin { max-width: 560px; margin: 0 auto; padding: 14px 16px 18px; display: grid; gap: 12px; }
  .sum { display: flex; justify-content: space-between; align-items: center; gap: 12px; background: var(--fill); border-radius: 18px; padding: 14px 16px; }
</style>
