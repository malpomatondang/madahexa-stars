<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { db, run, getSettings } from '$lib/api.js';
  import { harga, rupiah, toSql } from '$lib/time.js';
  import SlotPicker from '$lib/SlotPicker.svelte';

  let settings = $state(null);
  let error = $state('');
  let start = $state.raw(null);
  let hours = $state(1);
  let name = $state('');
  let phone = $state('');
  let sending = $state(false);
  let formError = $state('');
  let picker = $state();

  async function load() {
    error = '';
    try { settings = await getSettings(); } catch (e) { error = e.message; }
  }
  onMount(load);

  async function submit(e) {
    e.preventDefault();
    if (sending) return;
    sending = true;
    formError = '';
    try {
      const result = await run(db.rpc('create_booking', { p_start: toSql(start), p_hours: hours, p_name: name, p_phone: phone }));
      await goto(`/booking/${result}`);
    } catch (err) {
      formError = err.message;
      picker?.refresh();
    } finally {
      sending = false;
    }
  }
</script>

<header>
  <div class="in">
    <img src="/logo.svg" alt="" width="56" height="56" />
    <div>
      <h1>Madahexa Stars</h1>
      <p>Lapangan futsal, buka 24 jam{settings?.address ? `. ${settings.address}` : ''}</p>
    </div>
  </div>
</header>

<main class="wrap">
  {#if error}
    <p class="error" role="alert">{error}</p>
    <button class="btn" onclick={load}>Coba lagi</button>
  {:else if !settings}
    <p class="muted">Memuat jadwal…</p>
  {:else}
    {#if settings.is_closed}
      <div class="notice" role="status">
        <h2>Lapangan tutup sementara</h2>
        <p class="pre">{settings.closed_note || 'Booking dibuka lagi setelah lapangan beroperasi.'}</p>
      </div>
    {:else}
      <div class="card"><SlotPicker bind:this={picker} {settings} bind:start bind:hours /></div>
      {#if formError}<p class="error" role="alert">{formError}</p>{/if}
      {#if start}
        <form class="card" onsubmit={submit}>
          <div class="row between"><h2>Total</h2><span class="big">{rupiah(harga(start, hours, settings))}</span></div>
          <label>Nama pemesan atau tim<input bind:value={name} required minlength="2" maxlength="60" autocomplete="name" /></label>
          <label>Nomor WhatsApp<input bind:value={phone} required type="tel" inputmode="tel" autocomplete="tel" placeholder="081234567890" /></label>
          <p class="muted">Setelah ini, kabari admin lewat WhatsApp. Jam terkunci setelah admin menyetujui.</p>
          <button class="btn primary full" disabled={sending}>{sending ? 'Memproses…' : 'Minta jam ini'}</button>
        </form>
      {/if}
    {/if}
    <a class="muted" href="/admin" style="justify-self:center;padding:12px">Masuk admin</a>
  {/if}
</main>

<style>
  header { background: var(--court); color: #fff; }
  .in { max-width: 640px; margin: 0 auto; padding: 20px 16px; display: flex; gap: 14px; align-items: center; }
  img { background: #fff; border-radius: 14px; padding: 5px; flex: none; }
</style>
