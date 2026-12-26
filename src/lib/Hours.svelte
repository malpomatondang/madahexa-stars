<script>
  import Icon from './Icon.svelte';
  let { hours = $bindable(1), max = 6 } = $props();
</script>

<div class="h" role="group" aria-label="Lama main">
  <button type="button" aria-label="Kurangi satu jam" disabled={hours <= 1} onclick={() => hours--}><Icon name="minus" size={18} /></button>
  <b aria-live="polite">{hours} jam</b>
  <button type="button" aria-label="Tambah satu jam" disabled={hours >= max} onclick={() => hours++}><Icon name="plus" size={18} /></button>
</div>

<style>
  .h { display: flex; align-items: center; background: var(--fill); border-radius: 14px; }
  button { width: 44px; height: 48px; border: 0; background: none; display: grid; place-items: center; }
  button:disabled { opacity: .3; cursor: default; }
  b { min-width: 48px; text-align: center; white-space: nowrap; }
</style>
