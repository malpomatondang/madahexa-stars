// owner: pemilik atau penjaga. go: cara pindah halaman, diisi oleh +layout.svelte atau demo.
// requests: jumlah permintaan baru. tick: bertambah tiap penyegaran otomatis.
export const session = $state({ owner: false, email: '', requests: 0, tick: 0 });
export const nav = { go: () => {} };
export const wa = $state({ text: '' }); // hanya dipakai demo untuk pratinjau pesan
export const look = $state({ id: 1 }); // 1 Terang, 2 Malam, 3 Emas
