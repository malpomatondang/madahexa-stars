<script>
  import '../src/app.css';
  import { nav, wa, look } from '$lib/session.svelte.js';
  import { who, reset, simulate, onDemoLogout } from '$lib/backend.js';
  import Sheet from '$lib/Sheet.svelte';
  import Home from '$lib/views/Home.svelte';
  import Booking from '$lib/views/Booking.svelte';
  import Admin from '$lib/views/Admin.svelte';
  import Schedule from '$lib/views/Schedule.svelte';
  import Money from '$lib/views/Money.svelte';
  import Settings from '$lib/views/Settings.svelte';

  let path = $state('/');
  let role = $state('pelanggan');
  let round = $state(0);
  let last = '/'; // halaman pelanggan terakhir, supaya status booking bisa dilihat lagi

  function go(p) {
    if (p.startsWith('/admin') && role === 'pelanggan') { be('pemilik'); return; }
    if (!p.startsWith('/admin')) last = p;
    path = p;
    window.scrollTo(0, 0);
  }
  function be(r) {
    role = r;
    who.role = r === 'pelanggan' ? null : r;
    round++;
    path = r === 'pelanggan' ? last : '/admin';
    window.scrollTo(0, 0);
  }
  const KEY = 'madahexa-demo-tampilan';
  try { look.id = Number(localStorage.getItem(KEY)) || 1; } catch { /* pakai tampilan 1 */ }
  $effect(() => {
    document.documentElement.dataset.look = look.id;
    try { localStorage.setItem(KEY, look.id); } catch { /* demo tetap jalan */ }
  });
  nav.go = go;
  onDemoLogout(() => be('pelanggan'));
  function click(e) {
    const a = e.target.closest('a[href^="/"]');
    if (a) { e.preventDefault(); go(a.getAttribute('href')); }
  }
</script>

<svelte:document onclick={click} />

<div class="demo">
  <div>
    <div class="row between"><span>{role === 'pelanggan' ? 'Demo, semua data contoh' : 'Demo'}</span>{#if role !== 'pelanggan'}<button class="r" onclick={simulate}>Tiru pesanan masuk</button>{/if}<button class="r" onclick={() => { reset(); last = '/'; be('pelanggan'); }}>Mulai ulang</button></div>
    <div class="seg" role="group" aria-label="Lihat sebagai">
      {#each [['pelanggan', 'Pelanggan'], ['pemilik', 'Malpo'], ['penjaga', 'Penjaga']] as [r, l] (r)}<button aria-pressed={role === r} onclick={() => be(r)}>{l}</button>{/each}
    </div>
    <div class="row"><span>Tampilan</span><div class="seg" style="flex:1" role="group" aria-label="Tampilan">
      {#each [[1, 'Terang'], [2, 'Malam'], [3, 'Emas']] as [n, l] (n)}<button aria-pressed={look.id === n} onclick={() => (look.id = n)}>{l}</button>{/each}
    </div></div>
  </div>
</div>

{#key round}
  {#if path.startsWith('/admin')}
    <Admin {path}>
      {#if path === '/admin/keuangan'}<Money />{:else if path === '/admin/pengaturan'}<Settings />{:else}<Schedule />{/if}
    </Admin>
  {:else if path.startsWith('/booking/')}
    {#key path}<Booking code={path.slice(9)} />{/key}
  {:else}<Home />{/if}
{/key}

{#if wa.text}
  <Sheet title="Pesan WhatsApp" onclose={() => (wa.text = '')}>
    <p>Di aplikasi asli, tombol ini membuka WhatsApp dengan pesan berikut:</p>
    <p class="pre bubble">{wa.text}</p>
    <button class="btn primary" onclick={() => (wa.text = '')}>Mengerti</button>
  </Sheet>
{/if}

<style>
  .demo { background: #000; color: #fff; }
  .demo > div { max-width: 560px; margin: 0 auto; padding: 8px 16px 12px; display: grid; gap: 6px; font-size: .85rem; }
  .demo .seg { background: #3a3936; }
  .demo .seg button { color: #e6e3dc; }
  .demo .seg [aria-pressed='true'] { background: #fff; color: #1d1d1b; }
  .demo .row .seg button { min-height: 36px; }
  .r { white-space: nowrap; border: 0; background: none; color: #fff; text-decoration: underline; min-height: 36px; }
  .bubble { background: #dcf1e4; color: #1d1d1b; border-radius: 4px 18px 18px 18px; padding: 14px 16px; }
</style>
