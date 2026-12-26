<script>
  import { nowWib, startOfDay, addDays, dayKey, hari, tanggal, parse } from './time.js';
  let { value, onpick, back = 0 } = $props();
  const today = startOfDay(nowWib());
  const days = Array.from({ length: 31 + back }, (_, i) => addDays(today, i - back));
  // Geser strip saja, tanpa ikut menggulung halaman.
  const center = (el, on) => {
    const move = (v) => { if (v) el.parentElement.scrollLeft = el.offsetLeft - el.parentElement.offsetLeft - (el.parentElement.clientWidth - el.clientWidth) / 2; };
    move(on);
    return { update: move };
  };
</script>

<div class="days" role="group" aria-label="Pilih tanggal">
  {#each days as d (dayKey(d))}
    <button type="button" use:center={dayKey(d) === value} aria-pressed={dayKey(d) === value} aria-label={tanggal(d)} onclick={() => onpick(dayKey(d))}>
      <span>{dayKey(d) === dayKey(today) ? 'Hari ini' : hari(d)}</span><b>{d.getUTCDate()}</b>
    </button>
  {/each}
</div>

<style>
  .days { display: flex; gap: 6px; overflow-x: auto; padding: 4px 16px; margin: 0 -16px; scrollbar-width: none; }
  .days::-webkit-scrollbar { display: none; }
  button { flex: 0 0 62px; height: 68px; border: 0; border-radius: 18px; background: none; display: grid; place-content: center; justify-items: center; }
  span { font-size: .8rem; color: var(--muted); white-space: nowrap; }
  b { font-size: 1.25rem; line-height: 1.25; }
  [aria-pressed='true'] { background: var(--ink); color: var(--bg); }
  [aria-pressed='true'] span { color: var(--bg); }
</style>
