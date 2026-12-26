<script>
  import { onMount } from 'svelte';
  import { api, demo } from '$lib/backend.js';
  import logo from '../assets/logo.webp';
  import Icon from '../Icon.svelte';
  import WaButton from '../WaButton.svelte';
  import { parse, tanggal, rentang, rupiah } from '../time.js';
  let { code } = $props();

  let b = $state(null);
  let settings = $state(null);
  let qris = $state('');
  let loading = $state(true);
  let error = $state('');

  async function load(quiet = false) {
    loading = quiet !== true;
    error = '';
    try {
      [b, settings] = await Promise.all([api.booking(code), api.settings()]);
      if (b?.status === 'disetujui') qris = await api.qris();
    } catch (e) { if (quiet !== true) error = e.message; } finally { loading = false; }
  }
  // Segarkan sendiri selama masih menunggu persetujuan.
  onMount(() => {
    load();
    const timer = setInterval(() => { if (b?.status === 'menunggu' && !loading && !document.hidden) load(true); }, 20000);
    return () => clearInterval(timer);
  });

  const rest = $derived(b ? b.total - b.paid : 0);
  const off = $derived(b?.status === 'batal' || b?.status === 'ditolak');
  const step = $derived(!b ? 0 : b.status === 'menunggu' ? 1 : rest > 0 ? 2 : 3);
  const text = $derived(b && `Halo admin Madahexa Stars, saya ${b.customer_name}${b.origin ? ` dari ${b.origin}` : ''}.\nKode booking: ${b.code}\nJadwal: ${tanggal(parse(b.starts_at))}, ${rentang(parse(b.starts_at), b.hours)}\nTotal: ${rupiah(b.total)}` + `\nCek status: ${demo ? 'https://alamat-aplikasi' : location.origin}/booking/${b.code}` + (b.status === 'menunggu' ? '\nMohon disetujui ya.' : ''));
</script>

<main class="wrap">
  <a class="back" href="/"><Icon name="left" />Jadwal lapangan</a>
  {#if loading && !b}
    <p class="muted">Memuat booking…</p>
  {:else if error}
    <p class="error" role="alert">{error}</p>
    <button class="btn" onclick={load}>Coba lagi</button>
  {:else if !b}
    <h1>Booking tidak ditemukan</h1>
    <p>Periksa lagi link atau kode booking dari admin.</p>
  {:else}
    <article>
      <div class="top" class:off>
        <img class="logo" src={logo} alt="Madahexa Stars" width="76" height="76" />
        <p>{tanggal(parse(b.starts_at))}</p>
        <p class="time">{rentang(parse(b.starts_at), b.hours)}</p>
        <p>{b.customer_name}{b.origin ? `, ${b.origin}` : ''}</p>
      </div>
      <div class="bottom">
        <div><span class="muted">Kode</span><br /><b>{b.code}</b></div>
        <div style="text-align:right"><span class="muted">{b.paid > 0 && rest > 0 ? 'Sisa bayar' : 'Total'}</span><br /><b>{rupiah(b.paid > 0 && rest > 0 ? rest : b.total)}</b></div>
      </div>
    </article>

    {#if off}
      <div class="card">
        <h2>{b.status === 'ditolak' ? 'Permintaan tidak disetujui' : 'Booking dibatalkan'}</h2>
        <p>{b.status === 'ditolak' ? 'Biasanya karena jamnya sudah diberikan ke pemesan lain.' : 'Hubungi admin kalau ada pertanyaan.'}</p>
        <a class="btn primary" href="/">Pilih jam lain</a>
      </div>
    {:else}
      <ol>
        {#each ['Diminta', 'Disetujui', 'Lunas'] as s, i (s)}
          <li class:done={i < step}><span>{#if i < step}<Icon name="check" size={16} />{/if}</span>{s}</li>
        {/each}
      </ol>
      {#if b.status === 'menunggu'}
        <div class="stack"><h2>Kabari admin supaya disetujui</h2><p>Jam ini belum terkunci. Kirim pesan yang sudah kami siapkan.</p></div>
      {:else if rest > 0}
        <div class="card">
          <h2>Jam sudah terkunci untukmu</h2>
          <p>Bayar lewat transfer, QRIS, atau di tempat. Boleh DP dulu.</p>
          {#if settings.payment_info}<p class="pre"><b>{settings.payment_info}</b></p>{/if}
          {#if qris}<img src={qris} alt="QRIS Madahexa Stars" />{/if}
        </div>
      {:else}
        <h2>Sudah lunas. Selamat main!</h2>
      {/if}
    {/if}
    {#if settings.whatsapp}<WaButton phone={settings.whatsapp} {text} label="Kabari admin di WhatsApp" primary={!off && rest > 0} />
    {:else}<p class="muted">Nomor WhatsApp admin belum diisi.</p>{/if}
    <button class="btn" onclick={load} disabled={loading}>{loading ? 'Memuat…' : 'Perbarui status'}</button>
  {/if}
</main>

<style>
  .back { display: inline-flex; align-items: center; gap: 4px; min-height: 44px; color: var(--ink); font-weight: 700; text-decoration: none; justify-self: start; }
  article { filter: drop-shadow(0 8px 18px #1f1f1f1f); }
  .top { background: var(--hero); color: #fff; border-radius: 24px 24px 0 0; padding: 22px 20px 26px; mask: radial-gradient(circle at 0 100%, #0000 11px, #000 11.500px) left / 51% 100% no-repeat, radial-gradient(circle at 100% 100%, #0000 11px, #000 11.500px) right / 51% 100% no-repeat; }
  .top.off { background: #5f5c56; }
  .top.off .time { color: #fff; }
  .time { color: var(--gold); font-size: 2.1rem; font-weight: 800; letter-spacing: -.03em; line-height: 1.25; }
  .bottom { background: var(--card); border-radius: 0 0 24px 24px; padding: 20px; display: flex; justify-content: space-between; mask: radial-gradient(circle at 0 0, #0000 11px, #000 11.500px) left / 51% 100% no-repeat, radial-gradient(circle at 100% 0, #0000 11px, #000 11.500px) right / 51% 100% no-repeat; }
  .bottom b { font-size: 1.1rem; }
  ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); }
  li { display: grid; justify-items: center; gap: 6px; font-size: .9rem; color: var(--muted); position: relative; }
  li + li::before { content: ''; position: absolute; top: 13px; right: calc(50% + 18px); width: calc(100% - 36px); height: 3px; border-radius: 2px; background: var(--dot); }
  li.done { color: var(--ink); font-weight: 700; }
  li.done::before { background: var(--ok) !important; }
  li span { width: 28px; height: 28px; border-radius: 50%; background: var(--dot); color: #fff; display: grid; place-items: center; }
  li.done span { background: var(--ok); }
  .logo { float: right; margin: -4px -4px 0 8px; }
  .card img { width: 100%; max-width: 280px; justify-self: center; border-radius: 12px; }
  :global([data-look='2']) .top:not(.off) { background: var(--gold); color: var(--on-gold); }
  :global([data-look='2']) .top:not(.off) .time { color: var(--on-gold); }
  :global([data-look='2']) li span { color: var(--on-gold); }
</style>
