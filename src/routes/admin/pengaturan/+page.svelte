<script>
  import { onMount } from 'svelte';
  import { db, run, getSettings } from '$lib/api.js';

  import { session } from '$lib/session.svelte.js';

  let s = $state(null);
  let error = $state('');
  let saved = $state('');
  let busy = $state(false);
  const pad = (h) => String(h).padStart(2, '0') + '.00';

  async function load() {
    error = '';
    try { s = await getSettings(true); } catch (e) { error = e.message; }
  }
  onMount(load);

  async function save(values, message) {
    busy = true;
    error = saved = '';
    try {
      const r = await run(db.from('settings').update(values).eq('id', 1).select().single());
      Object.assign(s, Object.fromEntries(Object.keys(values).map((k) => [k, r[k]])));
      saved = message;
    } catch (e) { error = e.message; } finally { busy = false; }
  }
  async function setClosed(closed) {
    busy = true;
    error = saved = '';
    try {
      await run(db.rpc('set_closed', { p_closed: closed, p_note: s.closed_note }));
      s.is_closed = closed;
      saved = closed ? 'Lapangan ditutup sementara. Booking yang sudah ada tetap tersimpan.' : 'Lapangan dibuka. Pelanggan bisa booking lagi.';
    } catch (e) { error = e.message; } finally { busy = false; }
  }
  async function upload(e) {
    const file = e.currentTarget.files[0];
    e.currentTarget.value = '';
    if (!file) return;
    error = saved = '';
    try {
      // Dikecilkan dulu supaya halaman pelanggan tetap ringan.
      const img = await createImageBitmap(file);
      const k = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      await save({ qris_image: c.toDataURL('image/jpeg', 0.88) }, 'Gambar QRIS tersimpan. Coba pindai dulu dengan HP lain.');
    } catch { error = 'Gambar tidak bisa dibaca. Pakai file JPG atau PNG.'; }
  }
  function submit(e) {
    e.preventDefault();
    const { day_price, night_price, day_start, night_start, whatsapp, payment_info, address } = s;
    save({ day_price, night_price, day_start, night_start, whatsapp, payment_info, address }, 'Pengaturan tersimpan.');
  }
</script>

<main class="wrap">
  <h1>Pengaturan</h1>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if saved}<p class="success" role="status">{saved}</p>{/if}
  {#if s}
    <section class="card">
      <div class="row between"><h2>Status lapangan</h2><span class="tag {s.is_closed ? 'bad' : 'ok'}">{s.is_closed ? 'Tutup sementara' : 'Buka'}</span></div>
      <label>Alasan tutup, dilihat pelanggan<input bind:value={s.closed_note} maxlength="200" placeholder="Contoh: perbaikan lampu sampai Senin" /></label>
      {#if s.is_closed}
        <button class="btn primary" disabled={busy} onclick={() => setClosed(false)}>Buka lagi</button>
      {:else}
        <button class="btn danger" disabled={busy} onclick={() => setClosed(true)}>Tutup sementara</button>
      {/if}
    </section>
    {#if session.owner}
    <form class="card" onsubmit={submit}>
      <h2>Tarif per jam</h2>
      <div class="choices">
        <label>Siang (Rp)<input type="number" inputmode="numeric" min="0" bind:value={s.day_price} required /></label>
        <label>Malam (Rp)<input type="number" inputmode="numeric" min="0" bind:value={s.night_price} required /></label>
        <label>Siang mulai<select bind:value={s.day_start}>{#each Array(s.night_start) as _, h (h)}<option value={h}>{pad(h)}</option>{/each}</select></label>
        <label>Malam mulai<select bind:value={s.night_start}>{#each Array(24 - s.day_start) as _, i (i)}<option value={s.day_start + 1 + i}>{pad(s.day_start + 1 + i)}</option>{/each}</select></label>
      </div>
      <p class="muted">Tarif baru hanya berlaku untuk booking berikutnya.</p>
      <h2>Info untuk pelanggan</h2>
      <label>Nomor WhatsApp admin<input type="tel" bind:value={s.whatsapp} placeholder="081234567890" /></label>
      <label>Rekening dan petunjuk transfer<textarea rows="3" bind:value={s.payment_info} maxlength="500"></textarea></label>
      <label>Alamat singkat<input bind:value={s.address} maxlength="120" /></label>
      <button class="btn primary" disabled={busy}>Simpan pengaturan</button>
    </form>
    <section class="card">
      <h2>Gambar QRIS</h2>
      {#if s.qris_image}
        <img src={s.qris_image} alt="QRIS yang dilihat pelanggan" style="width:100%;max-width:240px" />
        <button class="btn danger" disabled={busy} onclick={() => save({ qris_image: '' }, 'Gambar QRIS dihapus.')}>Hapus gambar</button>
      {/if}
      <label>{s.qris_image ? 'Ganti gambar' : 'Pilih gambar dari HP'}<input type="file" accept="image/*" onchange={upload} /></label>
    </section>
    {/if}
  {/if}
  <button class="btn" onclick={() => db.auth.signOut()}>Keluar</button>
</main>
