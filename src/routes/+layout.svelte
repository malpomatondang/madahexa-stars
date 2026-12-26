<script>
  import '@fontsource-variable/saira';
  import '../app.css';
  import { ready } from '$lib/api.js';
  let { children } = $props();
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
