<script>
  // Pemilih tanggal dan jam mulai. Dipakai pelanggan dan admin.
  import { onMount } from 'svelte';
  import { api } from '$lib/backend.js';
  import { look } from './session.svelte.js';
  import Icon from './Icon.svelte';
  import DayStrip from './DayStrip.svelte';
  import { nowWib, startOfDay, addHours, dayKey, toSql, parse, jam, isDay, rupiah, closedAt } from './time.js';

  let { settings, start = $bindable(null), hours = $bindable(1), max = $bindable(1), admin = false, moving = null } = $props();

  // moving: booking yang sedang dipindah, jamnya sendiri dianggap kosong.
  const own = moving && parse(moving.starts_at).getTime();
  const first = moving && parse(moving.starts_at) > nowWib() ? parse(moving.starts_at) : nowWib();
  let day = $state(dayKey(first));
  let part = $state(isDay(first.getUTCHours(), settings) ? 'siang' : 'malam');
  let busy = $state.raw([]);
  let loading = $state(true);
  let error = $state('');
  let token = 0;

  export async function refresh() {
    const mine = ++token;
    loading = true;
    error = '';
    try {
      const from = startOfDay(parse(day));
      const rows = await api.busy(toSql(from), toSql(addHours(from, 30)));
      if (mine !== token) return;
      busy = rows.map((r) => [parse(r.starts_at).getTime(), parse(r.ends_at).getTime(), r.locked]).filter(([a, , locked]) => !(locked && a === own));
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
  const closed = (d) => !admin && closedAt(settings, d);
  const free = (d) => !taken(d) && !closed(d) && (admin ? addHours(d, 1) > nowWib() : d > nowWib());
  const slots = $derived(Array.from({ length: 24 }, (_, h) => addHours(startOfDay(parse(day)), h)));
  const groups = $derived(part === 'siang'
    ? [['', slots.slice(settings.day_start, settings.night_start)]]
    : [['Dini hari', slots.slice(0, settings.day_start)], ['Malam', slots.slice(settings.night_start)]].filter(([, l]) => l.length));

  // Tampilan 3: semua jam dalam satu hari diringkas per waktu, lalu dibuka satu per satu.
  const noon = $derived(Math.min(Math.max(12, settings.day_start), settings.night_start));
  const cards = $derived([['Dini hari', 0, settings.day_start], ['Pagi', settings.day_start, noon], ['Siang', noon, settings.night_start], ['Malam', settings.night_start, 24]]
    .filter(([, a, b]) => b > a)
    .map(([name, a, b]) => { const l = slots.slice(a, b); return { name, a, b, l, price: isDay(a, settings) ? settings.day_price : settings.night_price, n: l.filter(free).length }; }));
  let chosen = $state('');
  const opened = $derived(chosen || (cards.find((c) => c.n) ?? cards[0]).name);
  const pad = (h) => String(h).padStart(2, '0') + '.00';

  function pick(s) {
    if (start && s.getTime() === start.getTime()) { start = null; return; }
    let n = 1;
    while (n < 6 && !taken(addHours(s, n)) && !closed(addHours(s, n))) n++;
    max = n;
    hours = Math.min(moving?.hours ?? 1, n);
    start = s;
  }
</script>

<DayStrip value={day} onpick={(d) => { day = d; start = null; chosen = ''; busy = []; refresh(); }} />

{#snippet slot(s, row)}
  {@const on = start && s >= start && s < addHours(start, hours)}
  {@const ok = free(s)}
  <button type="button" aria-label={jam(s)} aria-pressed={Boolean(on)} disabled={loading || !ok} onclick={() => pick(s)}>
    <b>{jam(s)}{#if row}–{pad(s.getUTCHours() + 1)}{/if}</b>{#if !loading}<small class:wait={ok && at(s, false)}>{taken(s) ? 'Terisi' : closed(s) ? 'Tutup' : !ok ? 'Lewat' : at(s, false) ? 'Menunggu' : 'Kosong'}</small>{/if}
  </button>
{/snippet}

{#if look.id !== 3}
<div class="parts" role="group" aria-label="Siang atau malam">
  {#each [['siang', 'sun', 'Siang', settings.day_price], ['malam', 'moon', 'Malam', settings.night_price]] as [id, icon, name, price] (id)}
    <button type="button" class={id} aria-pressed={part === id} onclick={() => (part = id)}>
      <Icon name={icon} /><span><b>{name}</b><br />{rupiah(price)}/jam</span>
    </button>
  {/each}
</div>
{/if}

{#if error}
  <p class="error" role="alert">{error}</p>
  <button type="button" class="btn" onclick={refresh}>Coba lagi</button>
{:else if look.id === 3}
  <div class="cards" class:loading>
    {#each cards as c (c.name)}
      <section class:open={opened === c.name}>
        <button type="button" class="head" aria-expanded={opened === c.name} onclick={() => (chosen = c.name)}>
          <span><b>{c.name}</b><br />{pad(c.a)}–{pad(c.b)}, {rupiah(c.price)}/jam</span>
          <strong class:none={!c.n}>{loading ? '…' : c.n ? `${c.n} kosong` : 'Penuh'}</strong>
        </button>
        {#if opened === c.name}<div class="slots">{#each c.l as s (s.getTime())}{@render slot(s, false)}{/each}</div>{/if}
      </section>
    {/each}
  </div>
{:else}
  {#each groups as [name, list] (name)}
    <section>
      {#if name}<h3>{name}</h3>{/if}
      <div class="slots" class:rows={look.id === 2} class:loading>
        {#each list as s (s.getTime())}{@render slot(s, look.id === 2)}{/each}
      </div>
    </section>
  {/each}
{/if}

<style>
  .parts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .parts button { display: flex; align-items: center; gap: 12px; padding: 14px; border: 2px solid var(--line); border-radius: 18px; background: var(--card); text-align: left; line-height: 1.35; font-size: .9rem; color: var(--muted); }
  .parts b { font-size: 1.05rem; color: var(--ink); }
  .parts [aria-pressed='true'] { border-color: var(--brand); color: var(--ink); }
  .parts [aria-pressed='true'] :global(svg) { color: var(--brand); }
  section { display: grid; gap: 8px; }
  h3 { font-size: .95rem; font-weight: 700; }
  .slots { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .loading { opacity: .5; }
  .slots button { min-height: 62px; border: 1px solid var(--line); border-radius: 16px; background: var(--card); display: grid; place-content: center; justify-items: center; line-height: 1.3; }
  .slots b { font-size: 1.1rem; }
  small { font-size: .8rem; color: var(--ok); font-weight: 600; }
  small.wait { color: var(--wait, #7d5c12); }
  .slots:not(.loading) button:disabled { background: var(--fill); border-color: transparent; color: var(--muted); cursor: default; }
  .slots button:disabled b { font-weight: 500; }
  .slots button:disabled small { color: inherit; font-weight: 500; }
  .slots [aria-pressed='true'] { background: var(--gold); border-color: var(--gold); color: var(--on-gold); }
  .slots [aria-pressed='true'] small { color: inherit; }
  .rows { grid-template-columns: 1fr; gap: 0; border: 1px solid var(--line); border-radius: 20px; overflow: hidden; background: var(--card); }
  .rows button { display: flex; justify-content: space-between; align-items: center; min-height: 56px; padding: 0 18px; border: 0; border-radius: 0; background: none; }
  .rows button + button { border-top: 1px solid var(--line); }
  .rows small { font-size: .9rem; }
  :global([data-look='2']) .rows { --wait: #f0cf83; }
  .cards { display: grid; gap: 10px; }
  .cards section { border: 1px solid var(--line); border-radius: 22px; background: var(--fill); padding: 6px; gap: 6px; }
  .cards section.open { background: var(--card); border: 2px solid var(--ink); padding: 5px; }
  .head { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 10px; border: 0; background: none; text-align: left; padding: 12px; font-size: .9rem; line-height: 1.4; }
  .head b { font-size: 1.15rem; }
  .head strong { background: var(--gold); color: var(--on-gold); border-radius: 99px; padding: 6px 12px; font-size: .85rem; white-space: nowrap; }
  .head .none { background: none; color: var(--muted); }
  .cards .slots { padding: 0 6px 6px; }
</style>
