<script>
  import { onMount } from 'svelte';
  import { db, run } from '$lib/api.js';
  import { nowWib, dayKey, parse, bulan, tanggalPendek, rupiah } from '$lib/time.js';

  import { session } from '$lib/session.svelte.js';

  const CATS = { keluar: ['Listrik', 'Perawatan', 'Gaji', 'Perlengkapan', 'Lainnya'], masuk: ['Minuman', 'Sewa rompi', 'Lainnya'] };
  let month = $state(dayKey(nowWib()).slice(0, 7));
  let rows = $state.raw([]);
  let error = $state('');
  let loading = $state(true);
  let busy = $state(false);
  let confirming = $state('');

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
    return Object.entries(m).map(([k, v]) => [...k.split('|'), v]).sort((a, b) => b[0].localeCompare(a[0]) || b[2] - a[2]);
  });

  let token = 0;
  async function load() {
    const mine = ++token;
    loading = true;
    error = '';
    const d = parse(month + '-01');
    const next = dayKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)));
    try {
      // Supabase membatasi 1.000 baris per permintaan, jadi diambil bertahap.
      const all = [];
      for (let i = 0; ; i += 1000) {
        const part = await run(db.from('kas').select('*').gte('trx_date', month + '-01').lt('trx_date', next)
          .order('trx_date', { ascending: false }).order('created_at', { ascending: false }).order('id').range(i, i + 999));
        all.push(...part);
        if (part.length < 1000) break;
      }
      if (mine === token) rows = all;
    } catch (e) { if (mine === token) { rows = []; error = e.message; } } finally { if (mine === token) loading = false; }
  }
  onMount(load);

  async function save(query) {
    busy = true;
    error = '';
    try { await run(query); confirming = ''; await load(); return true; }
    catch (e) { error = e.message; return false; } finally { busy = false; }
  }
  async function add(e) {
    e.preventDefault();
    const m = date.slice(0, 7);
    if (await save(db.from('kas').insert({ kind, category, amount, trx_date: date, method, note }))) {
      amount = null; note = '';
      if (m !== month) { month = m; load(); }
    }
  }
  function csv() {
    // Tanda kutip di depan =,+,-,@ mencegah Excel menjalankan isi catatan sebagai rumus.
    const cell = (v) => { v = String(v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replaceAll('"', '""')}"`; };
    const lines = [['Tanggal', 'Jenis', 'Kategori', 'Nominal', 'Cara', 'Catatan'], ...rows.map((r) => [r.trx_date, r.kind, r.category, r.amount, r.method, r.note])];
    const url = URL.createObjectURL(new Blob(['\ufeff' + lines.map((l) => l.map(cell).join(';')).join('\r\n')], { type: 'text/csv' }));
    Object.assign(document.createElement('a'), { href: url, download: `madahexa-stars-${month}.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
</script>

<main class="wrap">
  <div class="row between">
    <h1>{bulan(parse(month + '-01'))}</h1>
    <input type="month" aria-label="Bulan" style="width:auto" value={month} onchange={(e) => { if (e.currentTarget.value) { month = e.currentTarget.value; load(); } }} />
  </div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if session.owner}
  <section class="card" class:dim={loading}>
    <div><span class="muted">{masuk - keluar < 0 ? 'Rugi' : 'Laba'}</span><p class="profit" class:error={masuk < keluar}>{rupiah(masuk - keluar)}</p></div>
    <div class="choices">
      <div><span class="muted">Pemasukan</span><p class="big">{rupiah(masuk)}</p></div>
      <div><span class="muted">Pengeluaran</span><p class="big">{rupiah(keluar)}</p></div>
    </div>
    {#each groups as [k, c, v] (k + c)}
      <div class="row between line"><span>{c}</span><b>{k === 'masuk' ? '+' : '−'}{rupiah(v)}</b></div>
    {/each}
  </section>
  {/if}

  <form class="card" onsubmit={add}>
    <h2>Catat uang</h2>
    <div class="choices">
      <button type="button" class="choice" aria-pressed={kind === 'keluar'} onclick={() => { kind = 'keluar'; category = CATS.keluar[0]; }}>Pengeluaran</button>
      <button type="button" class="choice" aria-pressed={kind === 'masuk'} onclick={() => { kind = 'masuk'; category = CATS.masuk[0]; }}>Pemasukan lain</button>
    </div>
    {#if kind === 'masuk'}<p class="muted">Uang sewa lapangan dicatat dari halaman Jadwal, jangan diisi lagi di sini.</p>{/if}
    <label>Nominal (Rp)<input type="number" inputmode="numeric" min="1" max="2000000000" bind:value={amount} required /></label>
    <div class="choices">
      <label>Kategori<select bind:value={category}>{#each CATS[kind] as c (c)}<option>{c}</option>{/each}</select></label>
      <label>Cara<select bind:value={method}><option value="tunai">Tunai</option><option value="transfer">Transfer</option><option value="qris">QRIS</option></select></label>
    </div>
    <label>Tanggal<input type="date" bind:value={date} required /></label>
    <label>Catatan (boleh kosong)<input bind:value={note} maxlength="200" /></label>
    <button class="btn primary" disabled={busy}>Simpan {kind === 'keluar' ? 'pengeluaran' : 'pemasukan'}</button>
  </form>

  <div class="row between"><h2>{session.owner ? 'Rincian' : 'Catatan kamu'}</h2>{#if session.owner}<button class="btn" disabled={!rows.length} onclick={csv}>Unduh CSV</button>{/if}</div>
  {#if loading && !rows.length}<p class="muted">Memuat catatan…</p>{/if}
  <div class="card">
    {#each rows as r (r.id)}
      <div class="line stack" style="gap:4px">
        <div class="row between"><span>{r.category}</span><b class={r.kind === 'masuk' ? 'success' : ''}>{r.kind === 'masuk' ? '+' : '−'}{rupiah(r.amount)}</b></div>
        <div class="row between muted" style="flex-wrap:nowrap">
          <span>{tanggalPendek(parse(r.trx_date))}, {r.method}{r.note ? `, ${r.note}` : ''}</span>
          {#if session.owner}<button class="del" onclick={() => (confirming = confirming === r.id ? '' : r.id)}>Hapus</button>{/if}
        </div>
        {#if confirming === r.id}
          <p>{r.booking_id ? 'Sisa tagihan booking ini akan ikut berubah.' : 'Catatan ini akan dihapus permanen.'}</p>
          <button class="btn danger" disabled={busy} onclick={() => save(db.from('kas').delete().eq('id', r.id))}>Ya, hapus catatan</button>
        {/if}
      </div>
    {:else}{#if !loading}<p>Belum ada catatan di bulan ini.</p>{/if}{/each}
  </div>
</main>

<style>
  .profit { font-size: 2.2rem; font-weight: 700; line-height: 1.15; }
  .dim { opacity: .5; }
  .line { border-top: 1px solid var(--line); padding-top: 10px; }
  .card > .line:first-child { border: 0; padding: 0; }
  .del { background: none; border: 0; text-decoration: underline; color: var(--muted); padding: 10px 0 10px 12px; cursor: pointer; }
</style>
