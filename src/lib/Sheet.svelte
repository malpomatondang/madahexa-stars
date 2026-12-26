<script>
  import Icon from './Icon.svelte';
  let { title, onclose, children } = $props();
  const open = (el) => { el.showModal(); };
</script>

<dialog use:open oncancel={(e) => { e.preventDefault(); onclose(); }} onclick={(e) => { if (e.target === e.currentTarget) onclose(); }} aria-label={title}>
  <div class="in">
    <div class="row between"><h2>{title}</h2><button type="button" class="x" aria-label="Tutup" onclick={onclose}><Icon name="close" /></button></div>
    {@render children()}
  </div>
</dialog>

<style>
  dialog { border: 0; padding: 0; margin: auto auto 0; width: 100%; max-width: 560px; max-height: 92%; border-radius: 26px 26px 0 0; background: #fff; color: inherit; overflow-y: auto; animation: up .22s ease-out; }
  dialog::backdrop { background: #0f0f0fb0; }
  .in { padding: 18px 18px 26px; display: grid; gap: 16px; }
  h2 { font-size: 1.3rem; }
  .x { width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--fill); display: grid; place-items: center; flex: none; }
  @media (min-width: 960px) { dialog { margin: auto; border-radius: 26px; } }
  @keyframes up { from { transform: translateY(40px); opacity: 0; } }
</style>
