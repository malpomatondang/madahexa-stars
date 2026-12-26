// owner: pemilik atau penjaga. go: cara pindah halaman, diisi oleh +layout.svelte atau demo.
export const session = $state({ owner: false, email: '' });
export const nav = { go: () => {} };
export const wa = $state({ text: '' }); // hanya dipakai demo untuk pratinjau pesan
