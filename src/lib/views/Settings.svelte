<script>
  import { onMount } from 'svelte';
  import { api } from '$lib/backend.js';
  import ClosedNotice from '../ClosedNotice.svelte';
  import { nowWib, dayKey, addDays, parse, closure } from '../time.js';
  import { session } from '../session.svelte.js';

  let s = $state(null);
  let qris = $state('');
  let error = $state('');
  let saved = $state('');
  let busy = $state(false);
  const closed = $derived(closure(s));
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
  const today = dayKey(nowWib());
  let note = $state('');
  let from = $state(today);
  let until = $state('');
  let unknown = $state(false); // tanggal buka belum ditentukan
  let affected = $state(0);

  function close(e) {
    e.preventDefault();
    const end = unknown ? null : until;
    save(async () => {
      await api.setClosed(true, note, from, end);
      s = await api.settings();
      affected = (await api.day(from + 'T00:00:00', (end ?? dayKey(addDays(parse(from), 60))) + 'T00:00:00')).filter((b) => b.status === 'disetujui').length;
    }, 'Tutup sementara tersimpan.');
  }
  const reopen = () => save(async () => { await api.setClosed(false, '', null, null); s = await api.settings(); affected = 0; note = until = ''; from = today; unknown = false; },
    'Lapangan dibuka. Pelanggan bisa booking lagi.');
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

<main class="wrap wide">
  <h1>Pengaturan</h1>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if saved}<p class="success" role="status">{saved}</p>{/if}
  {#if s}
    <div class="cols" class:solo={!session.owner}>
    <section class="card">
      <div class="row between"><h2>Tutup sementara</h2><span class="tag {closed ? 'bad' : 'ok'}">{closed ? (closed.now ? 'Sedang tutup' : 'Terjadwal') : 'Buka'}</span></div>
      {#if closed}
        <ClosedNotice settings={s} />
        {#if affected}<p><b>{affected} booking yang sudah disetujui</b> ada di tanggal itu. Hubungi pemesannya dari Jadwal.</p>{/if}
        <button class="btn primary" disabled={busy} onclick={reopen}>{closed.now ? 'Buka sekarang' : 'Batalkan rencana tutup'}</button>
      {:else}
        <form class="stack" onsubmit={close}>
          <label>Alasan tutup<input bind:value={note} required minlength="3" maxlength="200" placeholder="Perbaikan lampu" /></label>
          <div class="two">
            <label>Tanggal tutup<input type="date" bind:value={from} required /></label>
            <label>Buka lagi<input type="date" bind:value={until} min={dayKey(addDays(parse(from || today), 1))} required={!unknown} disabled={unknown} /></label>
          </div>
          <label class="check"><input type="checkbox" bind:checked={unknown} />Belum tahu kapan buka</label>
          <button class="btn danger" disabled={busy}>Tutup lapangan</button>
        </form>
      {/if}
    </section>
    {#if session.owner}
      <form class="stack main" onsubmit={submit}>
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
    </div>
  {/if}
  <button class="btn" onclick={() => api.logout()}>Keluar dari akun</button>
</main>

<style>
  @media (min-width: 960px) {
    .main { grid-column: 2; grid-row: 1 / span 3; }
    .solo { grid-template-columns: minmax(0, 560px); }
  }
  .check { display: flex; align-items: center; gap: 10px; min-height: 44px; }
  .check input { width: 24px; height: 24px; min-height: 0; accent-color: var(--brand); }
  input:disabled { background: var(--fill); color: var(--muted); }
</style>
