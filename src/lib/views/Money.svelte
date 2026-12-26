<script>
  import { onMount } from 'svelte';
  import { api, demo } from '$lib/backend.js';
  import { session } from '../session.svelte.js';
  import Icon from '../Icon.svelte';
  import Sheet from '../Sheet.svelte';
  import { nowWib, dayKey, parse, bulan, tanggalPendek, rupiah } from '../time.js';

  const CATS = { keluar: ['Listrik', 'Perawatan', 'Gaji', 'Perlengkapan', 'Lainnya'], masuk: ['Minuman', 'Sewa rompi', 'Lainnya'] };
  const CARA = { tunai: 'tunai', transfer: 'transfer', qris: 'QRIS' };
  let month = $state(dayKey(nowWib()).slice(0, 7));
  let rows = $state.raw([]);
  let error = $state('');
  let info = $state('');
  let loading = $state(true);
  let busy = $state(false);
  let adding = $state(false);
  let picked = $state.raw(null);

  let kind = $state('keluar');
  let category = $state('Listrik');
  let amount = $state(null);
  let date = $state(dayKey(nowWib()));
  let method = $state('tunai');
  let note = $state('');

  const sum = (k) => rows.reduce((n, r) => n + (r.kind === k ? r.amount : 0), 0);
  const masuk = $derived(sum('masuk'));
  const keluar = $derived(sum('keluar'));
  const groups = $derived.by(() => {
    const m = {};
    for (const r of rows) m[`${r.kind}|${r.category}`] = (m[`${r.kind}|${r.category}`] ?? 0) + r.amount;
    const l = Object.entries(m).map(([k, v]) => [...k.split('|'), v]).sort((a, b) => b[0].localeCompare(a[0]) || b[2] - a[2]);
    const top = Math.max(1, ...l.map((x) => x[2]));
    return l.map((x) => [...x, (x[2] / top) * 100]);
  });
  const shift = (m, n) => { const d = parse(m + '-01'); return dayKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1))); };

  let token = 0;
  async function load() {
    const mine = ++token;
    loading = true;
    try {
      const r = await api.kas(month + '-01', shift(month, 1));
      if (mine === token) rows = r;
    } catch (e) { if (mine === token) { rows = []; error = e.message; } } finally { if (mine === token) loading = false; }
  }
  onMount(load);
  function move(n) { month = shift(month, n).slice(0, 7); rows = []; error = info = ''; load(); }

  async function save(job) {
    if (busy) return false;
    busy = true;
    error = info = '';
    try { await job(); await load(); return true; } catch (e) { error = e.message; return false; } finally { busy = false; }
  }
  async function add(e) {
    e.preventDefault();
    const m = date.slice(0, 7);
    if (await save(() => api.addKas({ kind, category, amount, trx_date: date, method, note }))) {
      adding = false; amount = null; note = '';
      if (m !== month) { month = m; load(); }
    }
  }
  function csv() {
    if (demo) { info = 'Unduhan CSV aktif di aplikasi asli.'; return; }
    // Tanda kutip di depan =,+,-,@ mencegah Excel menjalankan isi catatan sebagai rumus.
    const cell = (v) => { v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replaceAll('"', '""')}"`; };
    const lines = [['Tanggal', 'Jenis', 'Kategori', 'Nominal', 'Cara', 'Catatan'], ...rows.map((r) => [r.trx_date, r.kind, r.category, r.amount, r.method, r.note])];
    const url = URL.createObjectURL(new Blob(['\ufeff' + lines.map((l) => l.map(cell).join(';')).join('\r\n')], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: `madahexa-stars-${month}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
</script>

<main class="wrap wide">
  <div class="row between"><h1>Keuangan</h1><button class="btn primary" onclick={() => { adding = true; error = ''; }}><Icon name="plus" size={18} />Catat</button></div>
  <div class="month"><button aria-label="Bulan sebelumnya" onclick={() => move(-1)}><Icon name="left" /></button><b>{bulan(parse(month + '-01'))}</b><button aria-label="Bulan berikutnya" onclick={() => move(1)}><Icon name="right" /></button></div>
  {#if error && !adding && !picked}<p class="error" role="alert">{error}</p>{/if}

  <div class={session.owner ? 'cols' : ''} style={session.owner ? '' : 'display:contents'}>
  <div class="col">
  {#if session.owner}
    <section class="profit" class:dim={loading}>
      <p>{masuk < keluar ? 'Rugi bulan ini' : 'Laba bulan ini'}</p>
      <p class="num">{rupiah(Math.abs(masuk - keluar))}</p>
      <div class="two"><div><span>Pemasukan</span><br /><b>{rupiah(masuk)}</b></div><div><span>Pengeluaran</span><br /><b>{rupiah(keluar)}</b></div></div>
    </section>
    {#if groups.length}
      <section class="stack">
        {#each groups as [k, c, v, w] (k + c)}
          <div class="g"><div class="row between"><span>{c}</span><b>{k === 'masuk' ? '+' : '−'}{rupiah(v)}</b></div><i class={k} style="width:{w}%"></i></div>
        {/each}
      </section>
    {/if}
  {:else}
    <p class="muted">Kamu melihat catatan yang kamu buat sendiri.</p>
  {/if}
  </div>

  <section class="stack">
    <div class="row between"><h2>Catatan</h2>{#if session.owner}<button class="btn" disabled={!rows.length} onclick={csv}>Unduh CSV</button>{/if}</div>
    {#if info}<p class="muted" role="status">{info}</p>{/if}
    {#if loading && !rows.length}<p class="muted">Memuat catatan…</p>
    {:else if !rows.length}<p class="muted">Belum ada catatan di bulan ini.</p>
    {:else}
      <div class="list">
        {#each rows as r (r.id)}
          <button onclick={() => { if (session.owner) { picked = r; error = ''; } }} class:still={!session.owner}>
            <span><b>{r.category}</b><br /><span class="muted">{tanggalPendek(parse(r.trx_date))}, {CARA[r.method]}{r.note ? `, ${r.note}` : ''}</span></span>
            <b class={r.kind === 'masuk' ? 'success' : ''}>{r.kind === 'masuk' ? '+' : '−'}{rupiah(r.amount)}</b>
          </button>
        {/each}
      </div>
    {/if}
  </section>
  </div>
</main>

{#if adding}
  <Sheet title="Catat uang" onclose={() => (adding = false)}>
    <form class="stack" onsubmit={add}>
      <div class="seg" role="group" aria-label="Jenis catatan">
        <button type="button" aria-pressed={kind === 'keluar'} onclick={() => { kind = 'keluar'; category = CATS.keluar[0]; }}>Pengeluaran</button>
        <button type="button" aria-pressed={kind === 'masuk'} onclick={() => { kind = 'masuk'; category = CATS.masuk[0]; }}>Pemasukan lain</button>
      </div>
      {#if kind === 'masuk'}<p class="muted">Uang sewa dicatat dari Jadwal, jangan diisi lagi di sini.</p>{/if}
      <label>Nominal (Rp)<input type="number" inputmode="numeric" min="1" max="2000000000" bind:value={amount} required /></label>
      <div class="two">
        <label>Kategori<select bind:value={category}>{#each CATS[kind] as c (c)}<option>{c}</option>{/each}</select></label>
        <label>Cara<select bind:value={method}><option value="tunai">Tunai</option><option value="transfer">Transfer</option><option value="qris">QRIS</option></select></label>
      </div>
      <label>Tanggal<input type="date" bind:value={date} required /></label>
      <label>Catatan (boleh kosong)<input bind:value={note} maxlength="200" /></label>
      {#if error}<p class="error" role="alert">{error}</p>{/if}
      <button class="btn primary" disabled={busy}>Simpan {kind === 'keluar' ? 'pengeluaran' : 'pemasukan'}</button>
    </form>
  </Sheet>
{/if}

{#if picked}
  <Sheet title={picked.category} onclose={() => (picked = null)}>
    <p class="big">{picked.kind === 'masuk' ? '+' : '−'}{rupiah(picked.amount)}</p>
    <p>{tanggalPendek(parse(picked.trx_date))}, {CARA[picked.method]}{picked.note ? `, ${picked.note}` : ''}</p>
    <p class="muted">{picked.booking_id ? 'Kalau dihapus, sisa tagihan booking ini ikut berubah.' : 'Catatan yang dihapus tidak bisa dikembalikan.'}</p>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <button class="btn danger" disabled={busy} onclick={async () => { if (await save(() => api.delKas(picked.id))) picked = null; }}>Hapus catatan</button>
  </Sheet>
{/if}

<style>
  .month { display: flex; align-items: center; justify-content: space-between; background: var(--fill); border-radius: 16px; }
  .month button { width: 48px; height: 48px; border: 0; background: none; display: grid; place-items: center; }
  .profit { background: var(--brand); color: #fff; border-radius: 24px; padding: 22px 20px; display: grid; gap: 6px; }
  .num { color: var(--gold); font-size: 2.4rem; font-weight: 800; letter-spacing: -.03em; line-height: 1.15; margin-bottom: 10px; }
  .profit span { font-size: .9rem; }
  .profit b { font-size: 1.1rem; }
  .dim { opacity: .6; }
  .g { display: grid; gap: 6px; }
  i { height: 8px; border-radius: 4px; background: var(--gold); min-width: 6px; }
  i.masuk { background: var(--brand); }
  .list { background: #fff; border: 1px solid var(--line); border-radius: 20px; overflow: hidden; }
  .list button { width: 100%; border: 0; background: none; padding: 13px 16px; display: flex; justify-content: space-between; align-items: center; gap: 12px; text-align: left; }
  .list button + button { border-top: 1px solid var(--line); }
  .list button > b { white-space: nowrap; }
  @media (hover: hover) { .list button:hover:not(.still) { background: var(--fill); } }
  .still { cursor: default; }
</style>
