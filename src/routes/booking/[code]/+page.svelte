<script>
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { db, run, getSettings } from '$lib/api.js';
  import { parse, tanggal, rentang, rupiah, waLink } from '$lib/time.js';

  let b = $state(null);
  let settings = $state(null);
  let loading = $state(true);
  let error = $state('');

  async function load() {
    loading = true;
    error = '';
    try {
      [b, settings] = await Promise.all([run(db.rpc('get_booking', { p_code: page.params.code })), getSettings(true)]);
    } catch (e) { error = e.message; } finally { loading = false; }
  }
  onMount(load);

  const when = $derived(b && `${tanggal(parse(b.starts_at))}, ${rentang(parse(b.starts_at), b.hours)}`);
  const rest = $derived(b ? b.total - b.paid : 0);
  const text = $derived(b && `Halo admin Madahexa Stars, saya ${b.customer_name}.\nKode booking: ${b.code}\nJadwal: ${when}\nTotal: ${rupiah(b.total)}\n${b.status === 'menunggu' ? 'Mohon disetujui ya.' : ''}`);
</script>

<main class="wrap">
  <a href="/">← Jadwal lapangan</a>
  {#if loading && !b}
    <p class="muted">Memuat booking…</p>
  {:else if error}
    <p class="error" role="alert">{error}</p>
    <button class="btn" onclick={load}>Coba lagi</button>
  {:else if !b}
    <h1>Booking tidak ditemukan</h1>
    <p>Periksa lagi kodenya. Kode diawali MS dan terdiri dari 10 karakter.</p>
  {:else}
    <div class="card">
      <div class="row between">
        <span class="muted">Kode booking</span>
        {#if b.status === 'batal'}<span class="tag bad">Batal</span>
        {:else if b.status === 'ditolak'}<span class="tag bad">Ditolak</span>
        {:else if b.status === 'menunggu'}<span class="tag wait">Menunggu persetujuan</span>
        {:else if rest === 0}<span class="tag ok">Lunas</span>
        {:else}<span class="tag ok">Disetujui</span>{/if}
      </div>
      <h1>{b.code}</h1>
      <p><b>{when}</b><br />{b.customer_name}</p>
      <div class="row between"><span>Total</span><b>{rupiah(b.total)}</b></div>
      {#if b.paid > 0}<div class="row between"><span>Sudah dibayar</span><b>{rupiah(b.paid)}</b></div>{/if}
      {#if b.status === 'disetujui' && rest > 0}<div class="row between"><span>Sisa tagihan</span><span class="big">{rupiah(rest)}</span></div>{/if}
    </div>
    {#if b.status === 'batal'}
      <p>Booking ini sudah dibatalkan. Hubungi admin kalau ada pertanyaan.</p>
    {:else if b.status === 'menunggu'}
      <p><b>Jam ini belum terkunci.</b> Kirim pesan ke admin supaya permintaanmu disetujui.</p>
    {:else if b.status === 'ditolak'}
      <p>Permintaan ini tidak disetujui, biasanya karena jamnya sudah diberikan ke pemesan lain. <a href="/">Pilih jam lain</a>.</p>
    {:else}
      <p>Booking disetujui dan jam sudah terkunci untukmu.</p>
    {/if}
    {#if settings.whatsapp}<a class="btn primary" href={waLink(settings.whatsapp, text)} target="_blank" rel="noopener">Kirim ke WhatsApp admin</a>
    {:else}<p class="error">Nomor WhatsApp admin belum diisi di Pengaturan.</p>{/if}
    {#if b.status === 'disetujui' && rest > 0}
      <div class="card">
        <h2>Pembayaran</h2>
        <p>Bisa transfer, QRIS, atau bayar di tempat. Boleh DP dulu.</p>
        {#if settings.payment_info}<p class="pre">{settings.payment_info}</p>{/if}
        {#if settings.qris_image}<img src={settings.qris_image} alt="QRIS Madahexa Stars" style="width:100%;max-width:320px;justify-self:center" />{/if}
      </div>
    {/if}
    <button class="btn" onclick={load} disabled={loading}>Perbarui status</button>
  {/if}
</main>
