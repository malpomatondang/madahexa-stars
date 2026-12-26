<script>
  import { page } from '$app/state';
  import Admin from '$lib/views/Admin.svelte';
  let { children } = $props();
</script>

<Admin path={page.url.pathname}>{@render children()}</Admin>
