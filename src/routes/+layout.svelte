<script>
  import '../app.css';
  import { goto } from '$app/navigation';
  import { ready } from '$lib/backend.js';
  import { nav } from '$lib/session.svelte.js';
  let { children } = $props();
  nav.go = goto;
</script>

<svelte:head><title>Madahexa Stars</title></svelte:head>

{#if ready}
  {@render children()}
{:else}
  <main class="wrap">
    <h1>Madahexa Stars belum terhubung</h1>
    <p>Isi <b>supabaseUrl</b> dan <b>supabaseKey</b> di file <b>config.js</b>, lalu muat ulang halaman ini.</p>
  </main>
{/if}
