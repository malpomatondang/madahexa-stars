<script>
  import { page } from '$app/state';
  import Booking from '$lib/views/Booking.svelte';
</script>

{#key page.params.code}<Booking code={page.params.code} />{/key}
