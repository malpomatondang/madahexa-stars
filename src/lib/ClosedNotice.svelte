<script>
  import { closure } from './time.js';
  let { settings } = $props();
  const c = $derived(closure(settings));
</script>

{#if c}
  <section role="status">
    <h2>{c.now ? 'Lapangan tutup sementara' : 'Lapangan akan tutup'}</h2>
    <p class="pre">{c.note}</p>
    <dl><div><dt>Tutup</dt><dd>{c.from}</dd></div><div><dt>Buka lagi</dt><dd>{c.until}</dd></div></dl>
  </section>
{/if}

<style>
  section { background: #f7e9c4; color: #1d1d1b; border-radius: 20px; padding: 18px; display: grid; gap: 6px; }
  dl { margin: 8px 0 0; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; border-top: 1px solid #1f1f1f33; padding-top: 12px; }
  dt { font-size: .85rem; }
  dd { margin: 0; font-weight: 700; }
</style>
