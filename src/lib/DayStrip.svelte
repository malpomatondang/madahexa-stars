<script>
  import Icon from './Icon.svelte';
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
  let strip;
  const slide = (n) => strip.scrollBy({ left: n * strip.clientWidth * 0.8, behavior: 'smooth' });
</script>

<div class="box">
<button type="button" class="arrow" aria-label="Geser ke tanggal sebelumnya" onclick={() => slide(-1)}><Icon name="left" /></button>
<div class="days" bind:this={strip} role="group" aria-label="Pilih tanggal">
  {#each days as d (dayKey(d))}
    <button type="button" use:center={dayKey(d) === value} aria-pressed={dayKey(d) === value} aria-label={tanggal(d)} onclick={() => onpick(dayKey(d))}>
      <span>{dayKey(d) === dayKey(today) ? 'Hari ini' : hari(d)}</span><b>{d.getUTCDate()}</b>
    </button>
  {/each}
</div>
<button type="button" class="arrow" aria-label="Geser ke tanggal berikutnya" onclick={() => slide(1)}><Icon name="right" /></button>
</div>

<style>
  .days { display: flex; gap: 6px; overflow-x: auto; padding: 4px 16px; margin: 0 -16px; scrollbar-width: none; }
  .days::-webkit-scrollbar { display: none; }
  .arrow { display: none; }
  .days button { flex: 0 0 62px; height: 68px; border: 0; border-radius: 18px; background: none; display: grid; place-content: center; justify-items: center; }
  span { font-size: .8rem; color: var(--muted); white-space: nowrap; }
  b { font-size: 1.25rem; line-height: 1.25; }
  .days [aria-pressed='true'] { background: var(--ink); color: #fff; }
  .days [aria-pressed='true'] span { color: #fff; }
  /* Tetikus tidak bisa menggeser seperti jari, jadi di laptop ada panah. */
  @media (min-width: 960px) and (hover: hover) {
    .box { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; align-items: center; gap: 4px; }
    .days { margin: 0; padding: 4px 0; }
    .arrow { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--fill); }
    .days button:hover:not([aria-pressed='true']) { background: var(--fill); }
  }
</style>
