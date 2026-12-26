<script>
  // Pemilih tanggal dan jam mulai. Dipakai pelanggan dan admin.
  import { onMount } from 'svelte';
  import { api } from '$lib/backend.js';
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

  // Di laptop, pelanggan melihat 24 jam sekaligus. Di HP dan di panel admin tetap per Siang/Malam.
  const media = window.matchMedia('(min-width: 960px)');
  let wide = $state(media.matches);
  onMount(() => {
    const change = () => (wide = media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  });
  const all = $derived(wide && !admin);

  const at = (d, lock) => busy.some(([a, b, locked]) => locked === lock && d.getTime() >= a && d.getTime() < b);
  const taken = (d) => at(d, true);
  const closed = (d) => !admin && closedAt(settings, d);
  const free = (d) => !taken(d) && !closed(d) && (admin ? addHours(d, 1) > nowWib() : d > nowWib());
  const slots = $derived(Array.from({ length: 24 }, (_, h) => addHours(startOfDay(parse(day)), h)));
  const groups = $derived(all
    ? [['Dini hari', slots.slice(0, settings.day_start)], ['Siang', slots.slice(settings.day_start, settings.night_start)], ['Malam', slots.slice(settings.night_start)]].filter(([, l]) => l.length)
    : part === 'siang'
    ? [['', slots.slice(settings.day_start, settings.night_start)]]
    : [['Dini hari', slots.slice(0, settings.day_start)], ['Malam', slots.slice(settings.night_start)]].filter(([, l]) => l.length));

  function pick(s) {
    if (start && s.getTime() === start.getTime()) { start = null; return; }
    let n = 1;
    while (n < 6 && !taken(addHours(s, n)) && !closed(addHours(s, n))) n++;
    max = n;
    hours = Math.min(moving?.hours ?? 1, n);
    start = s;
  }
</script>

<DayStrip value={day} onpick={(d) => { day = d; start = null; busy = []; refresh(); }} />

{#if !all}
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
{:else}
  {#each groups as [name, list] (name)}
    <section>
      {#if name}<h3>{name}{#if all}<span>{rupiah(isDay(list[0].getUTCHours(), settings) ? settings.day_price : settings.night_price)}/jam</span>{/if}</h3>{/if}
      <div class="slots" class:all class:loading>
        {#each list as s (s.getTime())}
          {@const on = start && s >= start && s < addHours(start, hours)}
          {@const ok = free(s)}
          <button type="button" aria-pressed={Boolean(on)} disabled={loading || !ok} onclick={() => pick(s)}>
            <b>{jam(s)}</b>{#if !loading}<small class:wait={ok && at(s, false)}>{taken(s) ? 'Terisi' : closed(s) ? 'Tutup' : !ok ? 'Lewat' : at(s, false) ? 'Menunggu' : 'Kosong'}</small>{/if}
          </button>
        {/each}
      </div>
    </section>
  {/each}
{/if}

<style>
  .parts { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .parts button { display: flex; align-items: center; gap: 12px; padding: 14px; border: 2px solid var(--line); border-radius: 18px; background: #fff; text-align: left; line-height: 1.35; font-size: .9rem; color: var(--muted); }
  .parts b { font-size: 1.05rem; color: var(--ink); }
  .parts [aria-pressed='true'] { border-color: var(--brand); color: var(--ink); }
  .parts [aria-pressed='true'] :global(svg) { color: var(--brand); }
  section { display: grid; gap: 8px; }
  h3 { font-size: .95rem; font-weight: 700; display: flex; justify-content: space-between; }
  h3 span { font-weight: 500; color: var(--muted); }
  .slots.all { grid-template-columns: repeat(6, 1fr); }
  @media (hover: hover) { .slots button:hover:not(:disabled, [aria-pressed='true']) { border-color: var(--ink); } }
  .slots { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .loading { opacity: .5; }
  .slots button { min-height: 62px; border: 1px solid var(--line); border-radius: 16px; background: #fff; display: grid; place-content: center; justify-items: center; line-height: 1.3; }
  .slots b { font-size: 1.1rem; }
  small { font-size: .8rem; color: var(--ok); font-weight: 600; }
  small.wait { color: #7d5c12; }
  .slots:not(.loading) button:disabled { background: var(--fill); border-color: transparent; color: #6b675f; cursor: default; }
  .slots button:disabled b { font-weight: 500; }
  .slots button:disabled small { color: inherit; font-weight: 500; }
  .slots [aria-pressed='true'] { background: var(--gold); border-color: var(--gold); }
  .slots [aria-pressed='true'] small { color: var(--ink); }
</style>
