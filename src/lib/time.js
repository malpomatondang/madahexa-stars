// Semua jam adalah waktu WIB. Disimpan sebagai "jam dinding" di Date UTC,
// supaya hasilnya sama walaupun HP memakai zona waktu lain.
const HOUR = 3600e3;
const pad = (n) => String(n).padStart(2, '0');

export const nowWib = () => new Date(Date.now() + 7 * HOUR);
export const parse = (s) => new Date((s.length === 10 ? s + 'T00:00:00' : s.slice(0, 19)) + 'Z');
export const toSql = (d) => d.toISOString().slice(0, 19);
export const dayKey = (d) => d.toISOString().slice(0, 10);
export const addHours = (d, n) => new Date(d.getTime() + n * HOUR);
export const addDays = (d, n) => addHours(d, n * 24);
export const startOfDay = (d) => new Date(dayKey(d) + 'T00:00:00Z');
export const jam = (d) => `${pad(d.getUTCHours())}.00`;

const fmt = (o) => new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', ...o });
const f = {
  day: fmt({ weekday: 'short' }), full: fmt({ weekday: 'long', day: 'numeric', month: 'long' }),
  short: fmt({ day: 'numeric', month: 'short' }), month: fmt({ month: 'long', year: 'numeric' })
};
export const hari = (d) => f.day.format(d);
export const tanggal = (d) => f.full.format(d);
export const tanggalPendek = (d) => f.short.format(d);
export const bulan = (d) => f.month.format(d);

export function rentang(start, hours) {
  const end = addHours(start, hours);
  const next = dayKey(end) !== dayKey(start) && end.getUTCHours() !== 0;
  return `${jam(start)}–${end.getUTCHours() === 0 ? '24.00' : jam(end)}${next ? ` (${tanggalPendek(end)})` : ''}`;
}

export const rupiah = (n) => (n < 0 ? '−' : '') + 'Rp' + Math.abs(n).toLocaleString('id-ID');
export const isDay = (h, s) => h >= s.day_start && h < s.night_start;
export function harga(start, hours, s) {
  let sum = 0;
  for (let i = 0; i < hours; i++) sum += isDay(addHours(start, i).getUTCHours(), s) ? s.day_price : s.night_price;
  return sum;
}
export const waLink = (phone, text) => {
  let p = phone.replace(/\D/g, '');
  if (p.startsWith('0')) p = '62' + p.slice(1);
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
};

// Tutup sementara: berlaku mulai closed_from sampai sebelum closed_until (tanggal buka lagi).
export const closedAt = (s, d) => s.is_closed && dayKey(d) >= s.closed_from && (!s.closed_until || dayKey(d) < s.closed_until);
export function closure(s) {
  if (!s?.is_closed || (s.closed_until && s.closed_until <= dayKey(nowWib()))) return null;
  return { now: closedAt(s, nowWib()), from: tanggal(parse(s.closed_from)), until: s.closed_until ? tanggal(parse(s.closed_until)) : 'Belum ditentukan', note: s.closed_note };
}
