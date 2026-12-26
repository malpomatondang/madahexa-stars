// Pengganti Supabase untuk demo: aturan yang sama, data contoh di browser.
import { explain } from '../src/lib/errors.js';
import { nowWib, startOfDay, addDays, addHours, dayKey, toSql, parse, harga } from '../src/lib/time.js';

export const demo = true;
export const ready = true;
const KEY = 'madahexa-demo-3';
const uid = () => Math.random().toString(16).slice(2, 10).toUpperCase().padEnd(8, '0');
const fail = (m) => { throw new Error(explain({ message: m })); };
const now = () => toSql(nowWib());

const ASAL = { 'Andi': 'Garuda FC', 'Budi': 'SMA Contoh', 'Rudi': 'Kantor Contoh', 'Dedi': 'Desa Contoh', 'Fajar': 'Bintang FC', 'Yoga': 'Karang Taruna' };

function seed() {
  const t = startOfDay(nowWib());
  const d = { day: dayKey(t), bookings: [], kas: [], settings: { day_price: 40000, night_price: 80000, day_start: 6, night_start: 18, is_closed: false, closed_note: '', closed_from: null, closed_until: null, whatsapp: '081255500000', payment_info: 'Bank Contoh 000-555-000\na.n. Madahexa Stars', address: '', qris_image: '' } };
  const book = (off, h, hours, customer_name, status, paid, method = 'transfer') => {
    const s = addHours(addDays(t, off), h);
    const b = { id: uid(), code: 'MS' + uid(), starts_at: toSql(s), ends_at: toSql(addHours(s, hours)), hours, customer_name, origin: ASAL[customer_name], phone: '6281255500' + String(100 + d.bookings.length), total: harga(s, hours, d.settings), status };
    d.bookings.push(b);
    if (paid) d.kas.push({ id: uid(), kind: 'masuk', category: 'Sewa lapangan', amount: paid === true ? b.total : paid, trx_date: dayKey(addDays(t, Math.min(off, 0))), method, note: `${b.code} ${customer_name}`, booking_id: b.id, by: 'pemilik' });
  };
  for (let i = 1; i <= 12; i++) { book(-i, 19, 2, ['Andi', 'Budi', 'Rudi', 'Dedi'][i % 4], 'disetujui', true, ['qris', 'tunai', 'transfer'][i % 3]); if (i % 2) book(-i, 16, 1, 'Budi', 'disetujui', true, 'tunai'); }
  book(0, 16, 2, 'Dedi', 'disetujui', true, 'qris');
  book(0, 19, 2, 'Andi', 'disetujui', 80000);
  book(0, 21, 1, 'Rudi', 'disetujui', 0);
  book(1, 19, 2, 'Budi', 'disetujui', 0);
  book(1, 17, 2, 'Fajar', 'menunggu', 0);
  book(1, 18, 1, 'Yoga', 'menunggu', 0);
  const out = (off, category, amount, note, by) => d.kas.push({ id: uid(), kind: 'keluar', category, amount, trx_date: dayKey(addDays(t, off)), method: 'tunai', note, booking_id: null, by });
  out(-1, 'Perlengkapan', 85000, 'Bola baru', 'penjaga'); out(-3, 'Listrik', 450000, 'Token', 'pemilik'); out(-6, 'Perawatan', 200000, 'Jaring gawang', 'penjaga');
  return d;
}
let d;
try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* penyimpanan tidak tersedia */ }
if (d?.day !== dayKey(nowWib())) d = seed();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* demo tetap jalan */ } };
// Meniru pelanggan lain yang memesan saat admin membuka aplikasi.
export function simulate() {
  const t = startOfDay(nowWib());
  for (let i = 2; i < 30; i++) for (const h of [20, 16, 19, 8]) {
    const s = addHours(addDays(t, i), h);
    const a = toSql(s), e = toSql(addHours(s, 1));
    if (d.bookings.some((b) => ['menunggu', 'disetujui'].includes(b.status) && hit(b, a, e))) continue;
    d.bookings.push({ id: uid(), code: 'MS' + uid(), starts_at: a, ends_at: e, hours: 1, customer_name: 'Hendra', origin: 'Kantor Contoh', phone: '6281255500777', total: harga(s, 1, d.settings), status: 'menunggu' });
    save();
    return;
  }
}
export const reset = () => { d = seed(); save(); };

export const who = { role: null };
let logoutCb = () => {};
const paid = (id) => d.kas.filter((k) => k.booking_id === id).reduce((n, k) => n + (k.kind === 'masuk' ? k.amount : -k.amount), 0);
const view = (b) => b && { ...b, paid: paid(b.id) };
const hit = (b, s, e) => b.starts_at < e && b.ends_at > s;
const find = (id, status) => { const b = d.bookings.find((x) => x.id === id); if (b?.status !== status) fail('SUDAH_DIPROSES'); return b; };
const clash = (ok) => d.bookings.forEach((b) => { if (b.status === 'menunggu' && hit(b, ok.starts_at, ok.ends_at)) b.status = 'ditolak'; });
const wait = (fn) => async (...a) => { await new Promise((r) => setTimeout(r, 120)); const r = fn(...a); save(); return r === undefined ? r : JSON.parse(JSON.stringify(r)); };

export const api = Object.fromEntries(Object.entries({
  settings: () => ({ ...d.settings, qris_image: undefined }),
  qris: () => d.settings.qris_image,
  busy: (from, to) => d.bookings.filter((b) => ['menunggu', 'disetujui'].includes(b.status) && hit(b, from, to)).map((b) => ({ starts_at: b.starts_at, ends_at: b.ends_at, locked: b.status === 'disetujui' })),
  create: (start, hours, name, origin, phone) => {
    const admin = Boolean(who.role);
    let p = phone.replace(/\D/g, '');
    if (p.startsWith('0')) p = '62' + p.slice(1);
    name = name.trim();
    origin = origin.trim();
    if (name.length < 2) fail('NAMA_TIDAK_VALID');
    if (!admin && origin.length < 2) fail('ASAL_TIDAK_VALID');
    if (!admin) {
      const c = d.settings;
      if (c.is_closed && toSql(addHours(parse(start), hours)) > c.closed_from + 'T00:00:00' && (!c.closed_until || start < c.closed_until)) fail('SEDANG_TUTUP');
      if (!/^628\d{7,12}$/.test(p)) fail('NOMOR_TIDAK_VALID');
      if (start <= now()) fail('JAM_SUDAH_LEWAT');
      if (d.bookings.filter((b) => b.phone === p && b.status === 'menunggu' && b.ends_at > now()).length >= 2) fail('TERLALU_BANYAK');
    }
    const s = parse(start);
    const b = { id: uid(), code: 'MS' + uid(), starts_at: start, ends_at: toSql(addHours(s, hours)), hours, customer_name: name, origin, phone: p, total: harga(s, hours, d.settings), status: admin ? 'disetujui' : 'menunggu' };
    if (d.bookings.some((x) => x.status === 'disetujui' && hit(x, b.starts_at, b.ends_at))) fail('JAM_TERISI');
    d.bookings.push(b);
    if (admin) clash(b);
    return b.code;
  },
  booking: (code) => view(d.bookings.find((b) => b.code === code)) ?? null,
  role: () => ({ signedIn: Boolean(who.role), role: who.role, email: 'demo' }),
  login: () => fail('Invalid login credentials'),
  day: (from, to) => d.bookings.filter((b) => b.status !== 'menunggu' && hit(b, from, to)).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).map(view),
  requests: (n) => d.bookings.filter((b) => b.status === 'menunggu' && b.ends_at > n).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).map(view),
  approve: (id) => { const b = find(id, 'menunggu'); if (d.bookings.some((x) => x.status === 'disetujui' && hit(x, b.starts_at, b.ends_at))) fail('JAM_TERISI'); b.status = 'disetujui'; clash(b); },
  reject: (id) => { find(id, 'menunggu').status = 'ditolak'; },
  pay: (id, amount, method, date) => {
    const b = find(id, 'disetujui');
    if (!(amount > 0) || amount > b.total - paid(id)) fail('NOMINAL_TIDAK_VALID');
    d.kas.push({ id: uid(), kind: 'masuk', category: 'Sewa lapangan', amount, trx_date: date, method, note: `${b.code} ${b.customer_name}`, booking_id: id, by: who.role });
  },
  move: (id, start, hours) => {
    const b = find(id, 'disetujui');
    const s = parse(start);
    const end = toSql(addHours(s, hours));
    if (d.bookings.some((x) => x !== b && x.status === 'disetujui' && hit(x, start, end))) fail('JAM_TERISI');
    Object.assign(b, { starts_at: start, ends_at: end, hours, total: harga(s, hours, d.settings) });
    const over = paid(id) - b.total;
    if (over > 0) d.kas.push({ id: uid(), kind: 'keluar', category: 'Pengembalian uang', amount: over, trx_date: dayKey(nowWib()), method: 'tunai', note: `${b.code} ${b.customer_name} pindah jam`, booking_id: id, by: who.role });
    clash(b);
  },
  cancel: (id, refund) => {
    const b = find(id, 'disetujui');
    const n = paid(id);
    if (refund && n > 0) d.kas.push({ id: uid(), kind: 'keluar', category: 'Pengembalian uang', amount: n, trx_date: dayKey(nowWib()), method: 'tunai', note: `${b.code} ${b.customer_name}`, booking_id: id, by: who.role });
    b.status = 'batal';
  },
  setClosed: (c, note, from, until) => {
    if (c && note.trim().length < 3) fail('ALASAN_KOSONG');
    if (c && (!from || (until && (until <= from || until <= dayKey(nowWib()))))) fail('TANGGAL_TIDAK_VALID');
    Object.assign(d.settings, { is_closed: c, closed_note: note.trim(), closed_from: from, closed_until: until || null });
  },
  saveSettings: (v) => { Object.assign(d.settings, v); },
  kas: (from, to) => d.kas.map((k, i) => [k, i]).filter(([k]) => k.trx_date >= from && k.trx_date < to && (who.role === 'pemilik' || k.by === who.role)).sort((a, b) => b[0].trx_date.localeCompare(a[0].trx_date) || b[1] - a[1]).map(([k]) => k),
  addKas: (r) => { d.kas.push({ ...r, id: uid(), booking_id: null, by: who.role }); },
  delKas: (id) => { d.kas = d.kas.filter((k) => k.id !== id); }
}).map(([k, f]) => [k, wait(f)]));
api.logout = async () => logoutCb();
api.onLogout = () => () => {};
export const onDemoLogout = (cb) => { logoutCb = cb; };
