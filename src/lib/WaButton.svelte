<script>
  import Icon from './Icon.svelte';
  import { demo } from '$lib/backend.js';
  import { wa } from './session.svelte.js';
  import { waLink } from './time.js';
  let { phone, text, label, primary = false } = $props();
</script>

{#if demo}
  <button type="button" class="btn" class:primary onclick={() => (wa.text = text)}><Icon name="chat" />{label}</button>
{:else}
  <a class="btn" class:primary href={waLink(phone, text)} target="_blank" rel="noopener"><Icon name="chat" />{label}</a>
{/if}
