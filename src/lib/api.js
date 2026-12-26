import { createClient } from '@supabase/supabase-js';

const cfg = globalThis.window?.MADAHEXA ?? {};
export const ready = Boolean(cfg.supabaseUrl && cfg.supabaseKey);
export const db = ready ? createClient(cfg.supabaseUrl, cfg.supabaseKey) : null;

const MESSAGES = {
  JAM_TERISI: 'Jam itu sudah terisi. Pilih jam lain.',
  SEDANG_TUTUP: 'Lapangan sedang ditutup sementara, jadi belum bisa booking.',
  NOMOR_TIDAK_VALID: 'Nomor WhatsApp belum benar. Contoh: 081234567890.',
  NAMA_TIDAK_VALID: 'Isi nama 2 sampai 60 huruf.',
  JAM_SUDAH_LEWAT: 'Jam itu sudah lewat. Pilih jam lain.',
  TERLALU_JAUH: 'Booking paling jauh 30 hari ke depan.',
  TERLALU_BANYAK: 'Nomor ini masih punya 2 permintaan yang belum dijawab. Hubungi admin dulu.',
  DURASI_TIDAK_VALID: 'Lama main belum benar.',
  NOMINAL_TIDAK_VALID: 'Nominal harus lebih dari 0 dan tidak melebihi sisa tagihan.',
  SUDAH_DIPROSES: 'Booking ini sudah diproses admin lain. Tekan Perbarui.',
  BELUM_DISETUJUI: 'Setujui booking ini dulu sebelum mencatat pembayaran.',
  BUKAN_ADMIN: 'Akun ini belum terdaftar sebagai admin.',
  'Invalid login credentials': 'Email atau kata sandi salah.'
};

export function explain(error) {
  const text = error?.message ?? '';
  const key = Object.keys(MESSAGES).find((k) => text.includes(k));
  return key ? MESSAGES[key] : 'Gagal terhubung ke server. Periksa internet, lalu coba lagi.';
}

export async function run(query) {
  const { data, error } = await query;
  if (error) {
    console.error(error);
    throw new Error(explain(error));
  }
  return data;
}

// Gambar QRIS besar, jadi hanya diambil di halaman yang menampilkannya.
const COLS = 'day_price, night_price, day_start, night_start, is_closed, closed_note, whatsapp, payment_info, address';
export const getSettings = (qris = false) => run(db.from('settings').select(qris ? COLS + ', qris_image' : COLS).single());
