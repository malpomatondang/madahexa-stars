<script>
  import { onMount } from 'svelte';
  import { db, run, getSettings } from '$lib/api.js';
  import { nowWib, startOfDay, addDays, dayKey, toSql, parse, tanggal, rentang, rupiah, harga, waLink } from '$lib/time.js';
  import SlotPicker from '$lib/SlotPicker.svelte';

  let settings = $state(null);
  let day = $state(dayKey(nowWib()));
  let list = $state.raw([]);
  let waiting = $state.raw([]);
  let error = $state('');
  let loading = $state(true);
  let busy = $state(false);

  let open = $state('');     // id kartu yang formnya terbuka
  let mode = $state('');     // bayar | batal
  let amount = $state(0);
  let method = $state('transfer');
  let paidOn = $state('');

  let adding = $state(false);
  let start = $state.raw(null);
  let hours = $state(1);
  let name = $state('');
  let phone = $state('');

  const COLS = '*, paid';

  async function load() {
    loading = true;
    error = '';
    try {
      const from = startOfDay(parse(day));
      const [s, a, w] = await Promise.all([
        getSettings(),
        run(db.from('bookings').select(COLS).lt('starts_at', toSql(addDays(from, 1))).gt('ends_at', toSql(from)).order('starts_at')),
        run(db.from('bookings').select(COLS).eq('status', 'menunggu').gt('ends_at', toSql(nowWib())).order('starts_at').limit(50))
      ]);
      settings = s;
      list = a.filter((b) => b.status !== 'menunggu');
      waiting = w;
    } catch (e) { error = e.message; } finally { loading = false; }
  }
  onMount(load);

  async function act(query) {
    if (busy) return false;
    busy = true;
    error = '';
    try {
      await run(query);
      open = '';
      await load();
      return true;
    } catch (e) { error = e.message; return false; } finally { busy = false; }
  }
  function show(b, m, where) {
    const key = where + b.id;
    if (open === key && mode === m) { open = ''; return; }
    open = key;
    mode = m;
    amount = b.total - b.paid;
    method = 'transfer';
    paidOn = dayKey(nowWib());
  }
  async function add(e) {
    e.preventDefault();
    const d = dayKey(start);
    if (await act(db.rpc('create_booking', { p_start: toSql(start), p_hours: hours, p_name: name, p_phone: phone }))) {
      adding = false; start = null; name = ''; phone = ''; day = d;
      load();
    }
  }
  const shift = (n) => { day = dayKey(addDays(parse(day), n)); load(); };
</script>

{#snippet item(b, where)}
  {@const rest = b.total - b.paid}
  {@const off = b.status === 'batal' || b.status === 'ditolak'}
  <article class="card">
    <div class="row between">
      <h2>{rentang(parse(b.starts_at), b.hours)}</h2>
      {#if off}<span class="tag bad">{b.status === 'ditolak' ? 'Ditolak' : 'Batal'}</span>
      {:else if b.status === 'menunggu'}<span class="tag wait">Menunggu</span>
      {:else if rest === 0}<span class="tag ok">Lunas</span>
      {:else if b.paid > 0}<span class="tag ok">DP {rupiah(b.paid)}</span>
      {:else}<span class="tag wait">Belum bayar</span>{/if}
    </div>
    <p>
      {#if where === 'w'}{tanggal(parse(b.starts_at))}<br />{/if}
      <b>{b.customer_name}</b>{#if b.phone}, <a href={waLink(b.phone, `Halo ${b.customer_name}, soal booking ${b.code} di Madahexa Stars.`)} target="_blank" rel="noopener">{b.phone}</a>{/if}
    </p>
    <p class="muted">{b.code}, total {rupiah(b.total)}{rest > 0 && b.paid > 0 ? `, sisa ${rupiah(rest)}` : ''}</p>
    {#if b.status === 'menunggu'}
      {#if b.phone}<a class="btn" target="_blank" rel="noopener" href={waLink(b.phone, `Halo ${b.customer_name}, kami dari Madahexa Stars. Jadi main ${tanggal(parse(b.starts_at))}, ${rentang(parse(b.starts_at), b.hours)}? Total ${rupiah(b.total)}. Kode ${b.code}.`)}>Minta konfirmasi di WhatsApp</a>{/if}
      <div class="choices">
        <button class="btn primary" disabled={busy} onclick={() => act(db.rpc('admin_approve', { p_id: b.id }))}>Setujui</button>
        <button class="btn danger" disabled={busy} onclick={() => act(db.rpc('admin_reject', { p_id: b.id }))}>Tolak</button>
      </div>
    {:else if !off}
      <div class="row">
        {#if rest > 0}<button class="btn primary" onclick={() => show(b, 'bayar', where)}>Catat bayar</button>{/if}
        <button class="btn danger" onclick={() => show(b, 'batal', where)}>Batalkan</button>
      </div>
      {#if open === where + b.id && mode === 'bayar'}
        <form class="stack" onsubmit={(e) => { e.preventDefault(); act(db.rpc('admin_pay', { p_id: b.id, p_amount: amount, p_method: method, p_date: paidOn })); }}>
          <label>Uang diterima (Rp)<input type="number" inputmode="numeric" min="1" max={rest} bind:value={amount} required /></label>
          <div class="choices">
            <label>Cara<select bind:value={method}><option value="transfer">Transfer</option><option value="qris">QRIS</option><option value="tunai">Tunai</option></select></label>
            <label>Tanggal diterima<input type="date" bind:value={paidOn} required /></label>
          </div>
          <button class="btn primary" disabled={busy}>{amount === rest ? 'Simpan sebagai lunas' : 'Simpan sebagai DP'}</button>
        </form>
      {:else if open === where + b.id && mode === 'batal'}
        <div class="stack">
          {#if b.paid > 0}
            <p>Sudah ada pembayaran {rupiah(b.paid)}. Uangnya bagaimana?</p>
            <button class="btn danger" disabled={busy} onclick={() => act(db.rpc('admin_cancel', { p_id: b.id, p_refund: true }))}>Batalkan, uang dikembalikan</button>
            <button class="btn danger" disabled={busy} onclick={() => act(db.rpc('admin_cancel', { p_id: b.id, p_refund: false }))}>Batalkan, DP hangus</button>
          {:else}
            <p>Jam ini akan terbuka lagi untuk pelanggan lain.</p>
            <button class="btn danger" disabled={busy} onclick={() => act(db.rpc('admin_cancel', { p_id: b.id, p_refund: false }))}>Ya, batalkan booking</button>
          {/if}
        </div>
      {/if}
    {/if}
  </article>
{/snippet}

<main class="wrap">
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  {#if settings?.is_closed}<p class="notice">Aplikasi sedang ditutup sementara. Buka lagi di <a href="/admin/pengaturan" style="color:inherit">Pengaturan</a>.</p>{/if}

  {#if waiting.length}
    <h1>Permintaan baru ({waiting.length})</h1>
    {#each waiting as b (b.id)}{@render item(b, 'w')}{/each}
  {/if}

  <div class="row between">
    <h1>{tanggal(parse(day))}</h1>
    <button class="btn" onclick={load} disabled={loading}>Perbarui</button>
  </div>
  <div class="row" style="flex-wrap:nowrap">
    <button class="btn" aria-label="Hari sebelumnya" onclick={() => shift(-1)}>←</button>
    <input type="date" aria-label="Tanggal" value={day} onchange={(e) => { if (e.currentTarget.value) { day = e.currentTarget.value; load(); } }} />
    <button class="btn" aria-label="Hari berikutnya" onclick={() => shift(1)}>→</button>
  </div>
  {#if loading && !list.length}<p class="muted">Memuat jadwal…</p>
  {:else}
    {#each list as b (b.id)}{@render item(b, 'd')}{:else}<p>Belum ada booking di tanggal ini.</p>{/each}
  {/if}

  {#if settings}
    {#if adding}
      <form class="card" onsubmit={add}>
        <h1>Tambah booking</h1>
        <SlotPicker {settings} admin bind:start bind:hours />
        {#if start}
          <label>Nama pemesan atau tim<input bind:value={name} required minlength="2" maxlength="60" /></label>
          <label>Nomor WhatsApp (boleh kosong)<input bind:value={phone} type="tel" /></label>
          {#if error}<p class="error">{error}</p>{/if}
          <button class="btn primary" disabled={busy}>Simpan booking {rupiah(harga(start, hours, settings))}</button>
        {/if}
        <button type="button" class="btn" onclick={() => { adding = false; start = null; }}>Tutup form</button>
      </form>
    {:else}
      <button class="btn primary" onclick={() => (adding = true)}>Tambah booking</button>
    {/if}
  {/if}
</main>
