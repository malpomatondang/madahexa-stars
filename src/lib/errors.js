const MESSAGES = {
  JAM_TERISI: 'Jam itu sudah terisi. Pilih jam lain.',
  SEDANG_TUTUP: 'Lapangan tutup di tanggal itu. Pilih tanggal lain.',
  ALASAN_KOSONG: 'Isi alasan tutup supaya pelanggan tahu.',
  TANGGAL_TIDAK_VALID: 'Tanggal buka harus setelah tanggal tutup dan setelah hari ini.',
  NOMOR_TIDAK_VALID: 'Nomor WhatsApp belum benar. Contoh: 081234567890.',
  NAMA_TIDAK_VALID: 'Isi nama 2 sampai 60 huruf.',
  ASAL_TIDAK_VALID: 'Isi asal pemesan, misalnya nama desa, sekolah, atau kantor.',
  JAM_TIDAK_VALID: 'Pilih jam yang benar.',
  JAM_SUDAH_LEWAT: 'Jam itu sudah lewat. Pilih jam lain.',
  TERLALU_JAUH: 'Booking paling jauh 30 hari ke depan.',
  TERLALU_BANYAK: 'Nomor ini masih punya 2 permintaan yang belum dijawab. Hubungi admin dulu.',
  DURASI_TIDAK_VALID: 'Lama main belum benar.',
  NOMINAL_TIDAK_VALID: 'Nominal harus lebih dari 0 dan tidak melebihi sisa tagihan.',
  SUDAH_DIPROSES: 'Booking ini sudah diproses admin lain. Muat ulang jadwal.',
  BELUM_DISETUJUI: 'Setujui booking ini dulu sebelum mencatat pembayaran.',
  BUKAN_ADMIN: 'Akun ini belum terdaftar sebagai admin.',
  'Invalid login credentials': 'Email atau kata sandi salah.'
};
export function explain(error) {
  const text = error?.message ?? '';
  const key = Object.keys(MESSAGES).find((k) => text.includes(k));
  return key ? MESSAGES[key] : 'Gagal terhubung ke server. Periksa internet, lalu coba lagi.';
}
