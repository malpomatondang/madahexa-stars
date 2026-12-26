<script>
  import { onMount } from 'svelte';
  import { api } from '$lib/backend.js';
  import Icon from '../Icon.svelte';
  import Sheet from '../Sheet.svelte';
  import DayStrip from '../DayStrip.svelte';
  import SlotPicker from '../SlotPicker.svelte';
  import Hours from '../Hours.svelte';
  import WaButton from '../WaButton.svelte';
  import { nowWib, startOfDay, addDays, dayKey, toSql, parse, tanggal, rentang, rupiah, harga } from '../time.js';

  let settings = $state(null);
  let day = $state(dayKey(nowWib()));
  let list = $state.raw([]);
  let waiting = $state.raw([]);
  let error = $state('');
  let loading = $state(true);
  let busy = $state(false);

  let picked = $state.raw(null);
  let mode = $state(''); // '' | bayar | batal
  let amount = $state(0);
  let method = $state('transfer');
  let paidOn = $state('');

  let adding = $state(false);
  let start = $state.raw(null);
  let hours = $state(1);
  let max = $state(1);
  let name = $state('');
  let origin = $state('');
  let phone = $state('');

  let token = 0;
  async function load() {
    const mine = ++token;
    loading = true;
    try {
      const from = startOfDay(parse(day));
      const r = await Promise.all([api.settings(), api.day(toSql(from), toSql(addDays(from, 1))), api.requests(toSql(nowWib()))]);
      if (mine !== token) return;
      [settings, list, waiting] = r;
      if (picked) picked = list.find((b) => b.id === picked.id) ?? null;
    } catch (e) { if (mine === token) error = e.message; } finally { if (mine === token) loading = false; }
  }
  onMount(load);
  const active = $derived(list.filter((b) => b.status === 'disetujui'));

  async function act(job, keep = false) {
    if (busy) return false;
    busy = true;
    error = '';
    try {
      await job();
      mode = '';
      if (!keep) picked = null;
      await load();
      return true;
    } catch (e) { error = e.message; load(); return false; } finally { busy = false; }
  }
  function show(b) {
    picked = b;
    mode = '';
    error = '';
    amount = b.total - b.paid;
    method = 'transfer';
    paidOn = dayKey(nowWib());
  }
  async function add(e) {
    e.preventDefault();
    const d = dayKey(start);
    if (await act(() => api.create(toSql(start), hours, name, origin, phone))) {
      adding = false; start = null; name = ''; origin = ''; phone = ''; day = d;
      load();
    }
  }
  const ask = (b) => `Halo ${b.customer_name}, kami dari Madahexa Stars. Jadi main ${tanggal(parse(b.starts_at))}, ${rentang(parse(b.starts_at), b.hours)}? Total ${rupiah(b.total)}. Kode ${b.code}.`;
</script>

{#snippet tag(b)}
  {#if b.status === 'ditolak'}<span class="tag bad">Ditolak</span>
  {:else if b.status === 'batal'}<span class="tag bad">Batal</span>
  {:else if b.paid >= b.total}<span class="tag ok">Lunas</span>
  {:else if b.paid > 0}<span class="tag wait">DP {rupiah(b.paid)}</span>
  {:else}<span class="tag wait">Belum bayar</span>{/if}
{/snippet}

<main class="wrap">
  <div class="row between"><h1>Jadwal</h1><button class="btn primary" onclick={() => { adding = true; error = ''; }}><Icon name="plus" size={18} />Tambah</button></div>
  {#if error && !picked && !adding}<p class="error" role="alert">{error}</p>{/if}
  {#if settings?.is_closed}<p class="notice">Aplikasi sedang ditutup sementara. Buka lagi di Pengaturan.</p>{/if}

  {#if waiting.length}
    <section class="stack">
      <h2>{waiting.length} permintaan baru</h2>
      {#each waiting as b (b.id)}
        <article class="card req">
          <div class="row between" style="align-items:start">
            <div><b class="name">{b.customer_name}</b>{#if b.origin}<p>{b.origin}</p>{/if}<p>{tanggal(parse(b.starts_at))}<br /><b>{rentang(parse(b.starts_at), b.hours)}</b></p></div>
            <b>{rupiah(b.total)}</b>
          </div>
          {#if b.phone}<WaButton phone={b.phone} text={ask(b)} label="Tanya jadi atau tidak" />{/if}
          <div class="two">
            <button class="btn danger" disabled={busy} onclick={() => act(() => api.reject(b.id))}>Tolak</button>
            <button class="btn primary" disabled={busy} onclick={() => act(() => api.approve(b.id))}>Setujui</button>
          </div>
        </article>
      {/each}
    </section>
  {/if}

  <DayStrip value={day} back={14} onpick={(d) => { day = d; error = ''; load(); }} />
  <section class="stack">
    <div class="row between"><h2>{tanggal(parse(day))}</h2><span class="muted">{active.length ? `${active.length} booking, ${active.reduce((n, b) => n + b.hours, 0)} jam` : ''}</span></div>
    {#if loading && !list.length}<p class="muted">Memuat jadwal…</p>
    {:else}
      {#each list as b (b.id)}
        <button class="item" class:off={b.status !== 'disetujui'} onclick={() => show(b)}>
          <span><b>{rentang(parse(b.starts_at), b.hours)}</b><br />{b.customer_name}{b.origin ? `, ${b.origin}` : ''}</span>{@render tag(b)}
        </button>
      {:else}<p class="empty">Belum ada booking di tanggal ini.</p>{/each}
    {/if}
  </section>
</main>

{#if picked}
  {@const rest = picked.total - picked.paid}
  <Sheet title={picked.customer_name} onclose={() => { picked = null; error = ''; }}>
    <div class="row between"><p>{tanggal(parse(picked.starts_at))}<br /><b>{rentang(parse(picked.starts_at), picked.hours)}</b></p>{@render tag(picked)}</div>
    <div class="facts"><div><span>Total</span><b>{rupiah(picked.total)}</b></div><div><span>Dibayar</span><b>{rupiah(picked.paid)}</b></div><div><span>Sisa</span><b>{rupiah(picked.status === 'disetujui' ? rest : 0)}</b></div></div>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    {#if mode === 'bayar'}
      <form class="stack" onsubmit={(e) => { e.preventDefault(); act(() => api.pay(picked.id, amount, method, paidOn), true); }}>
        <label>Uang diterima (Rp)<input type="number" inputmode="numeric" min="1" max={rest} bind:value={amount} required /></label>
        <div class="seg" role="group" aria-label="Cara bayar">
          {#each [['transfer', 'Transfer'], ['qris', 'QRIS'], ['tunai', 'Tunai']] as [v, l] (v)}<button type="button" aria-pressed={method === v} onclick={() => (method = v)}>{l}</button>{/each}
        </div>
        <label>Tanggal diterima<input type="date" bind:value={paidOn} required /></label>
        <button class="btn primary" disabled={busy}>{amount === rest ? 'Simpan, lunas' : 'Simpan sebagai DP'}</button>
        <button type="button" class="btn" onclick={() => (mode = '')}>Kembali</button>
      </form>
    {:else if mode === 'batal'}
      {#if picked.paid > 0}
        <p>Sudah ada pembayaran {rupiah(picked.paid)}. Uangnya bagaimana?</p>
        <button class="btn danger" disabled={busy} onclick={() => act(() => api.cancel(picked.id, true))}>Batalkan, uang dikembalikan</button>
        <button class="btn danger" disabled={busy} onclick={() => act(() => api.cancel(picked.id, false))}>Batalkan, DP hangus</button>
      {:else}
        <p>Jam ini akan terbuka lagi untuk pelanggan lain.</p>
        <button class="btn danger" disabled={busy} onclick={() => act(() => api.cancel(picked.id, false))}>Ya, batalkan booking</button>
      {/if}
      <button class="btn" onclick={() => (mode = '')}>Kembali</button>
    {:else}
      {#if picked.status === 'disetujui' && rest > 0}<button class="btn primary" onclick={() => { mode = 'bayar'; amount = rest; }}>Catat pembayaran</button>{/if}
      {#if picked.phone}<WaButton phone={picked.phone} text={`Halo ${picked.customer_name}, soal booking ${picked.code} di Madahexa Stars.`} label="Hubungi di WhatsApp" />{/if}
      {#if picked.status === 'disetujui'}<button class="btn danger" onclick={() => (mode = 'batal')}>Batalkan booking</button>{/if}
      {#if picked.origin}<p>Asal: {picked.origin}</p>{/if}
      <p class="muted">Kode {picked.code}{picked.phone ? `, ${picked.phone}` : ''}</p>
    {/if}
  </Sheet>
{/if}

{#if adding && settings}
  <Sheet title="Tambah booking" onclose={() => { adding = false; start = null; error = ''; }}>
    <form class="stack" onsubmit={add}>
      <SlotPicker {settings} admin bind:start bind:hours bind:max />
      {#if start}
        <div class="row between"><b>{rentang(start, hours)}</b><Hours bind:hours {max} /></div>
        <label>Nama pemesan<input bind:value={name} required minlength="2" maxlength="60" /></label>
        <label>Asal pemesan (boleh kosong)<input bind:value={origin} maxlength="60" /></label>
        <label>Nomor WhatsApp (boleh kosong)<input bind:value={phone} type="tel" /></label>
        {#if error}<p class="error" role="alert">{error}</p>{/if}
        <button class="btn primary" disabled={busy}>Simpan, {rupiah(harga(start, hours, settings))}</button>
      {/if}
    </form>
  </Sheet>
{/if}

<style>
  .req { border: 2px solid var(--gold); }
  .name { font-size: 1.1rem; }
  .item { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 10px; text-align: left; border: 1px solid var(--line); background: #fff; border-radius: 18px; padding: 14px 16px; }
  .item.off { background: none; color: var(--muted); }
  .item.off b { text-decoration: line-through; font-weight: 600; }
  .empty { background: var(--fill); border-radius: 18px; padding: 24px 16px; text-align: center; color: var(--muted); }
  .facts { display: grid; grid-template-columns: repeat(3, 1fr); background: var(--fill); border-radius: 18px; padding: 14px; gap: 8px; }
  .facts div { display: grid; }
  .facts span { font-size: .85rem; color: var(--muted); }
</style>
