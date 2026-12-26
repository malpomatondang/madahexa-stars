<script>
  // Pemilih tanggal, jam mulai, dan lama main. Dipakai pelanggan dan admin.
  import { onMount } from 'svelte';
  import { db, run } from './api.js';
  import { nowWib, startOfDay, addDays, addHours, dayKey, toSql, parse, jam, hari, tanggal, isDay, rupiah, rentang } from './time.js';

  let { settings, start = $bindable(null), hours = $bindable(1), admin = false } = $props();

  const today = startOfDay(nowWib());
  const days = Array.from({ length: 31 }, (_, i) => addDays(today, i));
  let day = $state.raw(today);
  let busy = $state.raw([]);
  let loading = $state(true);
  let error = $state('');
  let token = 0;

  export async function refresh() {
    const mine = ++token;
    loading = true;
    error = '';
    try {
      const rows = await run(db.rpc('get_busy', { p_from: toSql(day), p_to: toSql(addHours(day, 30)) }));
      if (mine !== token) return;
      busy = rows.map((r) => [parse(r.starts_at).getTime(), parse(r.ends_at).getTime(), r.locked]);
      if (start && !free(start)) start = null;
    } catch (e) {
      if (mine === token) error = e.message;
    } finally {
      if (mine === token) loading = false;
    }
  }
  onMount(refresh);

  const at = (d, lock) => busy.some(([a, b, locked]) => locked === lock && d.getTime() >= a && d.getTime() < b);
  const taken = (d) => at(d, true);
  const pending = (d) => at(d, false);
  const free = (d) => !taken(d) && (admin ? addHours(d, 1) > nowWib() : d > nowWib());
  const slots = $derived(Array.from({ length: 24 }, (_, h) => addHours(day, h)));
  const groups = $derived([
    ['Dini hari dan pagi', slots.slice(0, settings.day_start)],
    ['Siang', slots.slice(settings.day_start, settings.night_start)],
    ['Malam', slots.slice(settings.night_start)]
  ].filter(([, s]) => s.length));
  const maxHours = $derived.by(() => {
    if (!start) return 0;
    let n = 1;
    while (n < 6 && !taken(addHours(start, n))) n++;
    return n;
  });

  function pickDay(d) {
    day = d;
    start = null;
    busy = [];
    refresh();
  }
  function pick(s) {
    start = s;
    hours = 1;
  }
</script>

<div class="days" role="group" aria-label="Pilih tanggal">
  {#each days as d (dayKey(d))}
    <button type="button" aria-pressed={dayKey(d) === dayKey(day)} aria-label={tanggal(d)} onclick={() => pickDay(d)}>
      <span>{dayKey(d) === dayKey(today) ? 'Hari ini' : hari(d)}</span><b>{d.getUTCDate()}</b>
    </button>
  {/each}
</div>

<h2>{tanggal(day)}</h2>
{#if error}
  <p class="error" role="alert">{error}</p>
  <button type="button" class="btn" onclick={refresh}>Coba lagi</button>
{:else}
  {#each groups as [name, list] (name)}
    <section class="stack" style="gap:6px">
      <div class="row between">
        <h3>{name}</h3>
        <span class="muted">{rupiah(isDay(list[0].getUTCHours(), settings) ? settings.day_price : settings.night_price)}/jam</span>
      </div>
      <div class="slots" class:loading>
        {#each list as s (s.getTime())}
          {@const inRange = start && s >= start && s < addHours(start, hours)}
          <button type="button" class={isDay(s.getUTCHours(), settings) ? 'day' : 'night'} aria-pressed={Boolean(inRange)}
            disabled={loading || !free(s)} onclick={() => pick(s)}>
            {jam(s)}{#if !loading && taken(s)}<small>Terisi</small>{:else if !loading && !free(s)}<small>Lewat</small>{:else if !loading && pending(s)}<small>Menunggu</small>{/if}
          </button>
        {/each}
      </div>
    </section>
  {/each}
{/if}

{#if start}
  <div class="stack" style="gap:6px">
    <h3>Mulai {jam(start)}, main berapa jam?</h3>
    <div class="hours" role="group" aria-label="Lama main">
      {#each [1, 2, 3, 4, 5, 6] as n (n)}
        <button type="button" class="choice" aria-label="{n} jam" aria-pressed={hours === n} disabled={n > maxHours} onclick={() => (hours = n)}>{n}</button>
      {/each}
    </div>
    <p class="muted">{tanggal(start)}, {rentang(start, hours)}</p>
  </div>
{/if}

<style>
  h3 { font-size: 1rem; font-weight: 600; }
  .days { display: flex; gap: 8px; overflow-x: auto; padding: 4px 4px 8px; margin: 0 -4px; }
  .days button { flex: 0 0 64px; border: 1px solid var(--line); border-radius: 12px; background: #fff; padding: 6px 0; display: grid; justify-items: center; cursor: pointer; }
  .days span { font-size: .8rem; color: var(--muted); }
  .days b { font-size: 1.25rem; line-height: 1.2; }
  .days [aria-pressed='true'] { background: var(--court); border-color: var(--court); color: #fff; }
  .days [aria-pressed='true'] span { color: #fff; }
  .slots { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .slots.loading { opacity: .5; }
  .slots button { min-height: 50px; border: 0; border-radius: 8px; font-weight: 600; cursor: pointer; display: grid; place-content: center; justify-items: center; line-height: 1.15; }
  .slots small { font-size: .75rem; font-weight: 500; }
  .day { background: var(--day); color: var(--day-ink); }
  .night { background: var(--night); color: var(--night-ink); }
  .slots:not(.loading) button:disabled { background: #e1e7eb; color: #5d6d79; cursor: default; }
  .slots button[aria-pressed='true'] { background: var(--ball); color: #3d2d00; box-shadow: 0 0 0 3px var(--court); }
  .hours { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
  .hours button { text-align: center; font-weight: 600; }
  .hours button:disabled { opacity: .35; }
</style>
