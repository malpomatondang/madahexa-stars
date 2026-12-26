<script>
  import { onMount } from 'svelte';
  import { api } from '$lib/backend.js';
  import { session } from '../session.svelte.js';

  let s = $state(null);
  let qris = $state('');
  let error = $state('');
  let saved = $state('');
  let busy = $state(false);
  const pad = (h) => String(h).padStart(2, '0') + '.00';

  async function load() {
    error = '';
    try { [s, qris] = await Promise.all([api.settings(), session.owner ? api.qris() : '']); } catch (e) { error = e.message; }
  }
  onMount(load);

  async function save(job, message) {
    if (busy) return;
    busy = true;
    error = saved = '';
    try { await job(); saved = message; } catch (e) { error = e.message; } finally { busy = false; }
  }
  const setClosed = (closed) => save(async () => { await api.setClosed(closed, s.closed_note); s.is_closed = closed; },
    closed ? 'Lapangan ditutup sementara. Booking yang sudah ada tetap tersimpan.' : 'Lapangan dibuka. Pelanggan bisa booking lagi.');
  async function upload(e) {
    const file = e.currentTarget.files[0];
    e.currentTarget.value = '';
    if (!file) return;
    let url;
    try {
      // Dikecilkan dulu supaya halaman pelanggan tetap ringan.
      const img = await createImageBitmap(file);
      const k = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      url = c.toDataURL('image/jpeg', 0.88);
    } catch { error = 'Gambar tidak bisa dibaca. Pakai file JPG atau PNG.'; return; }
    save(async () => { await api.saveSettings({ qris_image: url }); qris = url; }, 'Gambar QRIS tersimpan. Coba pindai dulu dengan HP lain.');
  }
  function submit(e) {
    e.preventDefault();
    const { day_price, night_price, day_start, night_start, whatsapp, payment_info, address } = s;
    save(() => api.saveSettings({ day_price, night_price, day_start, night_start, whatsapp, payment_info, address }), 'Pengaturan tersimpan.');
  }
</script>

<main class="wrap">
  <h1>Pengaturan</h1>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if saved}<p class="success" role="status">{saved}</p>{/if}
  {#if s}
    <section class="card">
      <div class="row between"><h2>Status lapangan</h2><span class="tag {s.is_closed ? 'bad' : 'ok'}">{s.is_closed ? 'Tutup sementara' : 'Buka'}</span></div>
      {#if s.is_closed}
        {#if s.closed_note}<p>{s.closed_note}</p>{/if}
        <button class="btn primary" disabled={busy} onclick={() => setClosed(false)}>Buka lagi</button>
      {:else}
        <label>Alasan tutup, dilihat pelanggan<input bind:value={s.closed_note} maxlength="200" placeholder="Perbaikan lampu sampai Senin" /></label>
        <button class="btn danger" disabled={busy} onclick={() => setClosed(true)}>Tutup sementara</button>
      {/if}
    </section>
    {#if session.owner}
      <form class="stack" onsubmit={submit}>
        <section class="card">
          <h2>Tarif per jam</h2>
          <div class="two">
            <label>Siang (Rp)<input type="number" inputmode="numeric" min="0" bind:value={s.day_price} required /></label>
            <label>Malam (Rp)<input type="number" inputmode="numeric" min="0" bind:value={s.night_price} required /></label>
            <label>Siang mulai<select bind:value={s.day_start}>{#each Array(s.night_start) as _, h (h)}<option value={h}>{pad(h)}</option>{/each}</select></label>
            <label>Malam mulai<select bind:value={s.night_start}>{#each Array(24 - s.day_start) as _, i (i)}<option value={s.day_start + 1 + i}>{pad(s.day_start + 1 + i)}</option>{/each}</select></label>
          </div>
          <p class="muted">Tarif baru berlaku untuk booking berikutnya.</p>
        </section>
        <section class="card">
          <h2>Info untuk pelanggan</h2>
          <label>Nomor WhatsApp admin<input type="tel" bind:value={s.whatsapp} placeholder="081234567890" /></label>
          <label>Rekening<textarea rows="3" bind:value={s.payment_info} maxlength="500"></textarea></label>
          <label>Alamat singkat<input bind:value={s.address} maxlength="120" /></label>
        </section>
        <button class="btn primary" disabled={busy}>Simpan pengaturan</button>
      </form>
      <section class="card">
        <h2>Gambar QRIS</h2>
        {#if qris}
          <img src={qris} alt="QRIS yang dilihat pelanggan" style="width:100%;max-width:220px" />
          <button class="btn danger" disabled={busy} onclick={() => save(async () => { await api.saveSettings({ qris_image: '' }); qris = ''; }, 'Gambar QRIS dihapus.')}>Hapus gambar</button>
        {/if}
        <label>{qris ? 'Ganti gambar' : 'Pilih gambar'}<input type="file" accept="image/*" onchange={upload} /></label>
      </section>
    {/if}
  {/if}
  <button class="btn" onclick={() => api.logout()}>Keluar dari akun</button>
</main>
