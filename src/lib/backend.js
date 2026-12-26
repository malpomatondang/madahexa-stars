// Satu-satunya file yang berbicara dengan Supabase. Versi demo menggantinya dengan demo/backend.js.
import { createClient } from '@supabase/supabase-js';
import { explain } from './errors.js';

export const demo = false;
const cfg = globalThis.window?.MADAHEXA ?? {};
export const ready = Boolean(cfg.supabaseUrl && cfg.supabaseKey);
const db = ready ? createClient(cfg.supabaseUrl, cfg.supabaseKey) : null;

async function run(query) {
  const { data, error } = await query;
  if (error) {
    console.error(error);
    throw new Error(explain(error));
  }
  return data;
}
const rpc = (name, args) => run(db.rpc(name, args));
const COLS = 'day_price, night_price, day_start, night_start, is_closed, closed_note, closed_from, closed_until, whatsapp, payment_info, address';

export const api = {
  settings: () => run(db.from('settings').select(COLS).single()),
  // Gambar QRIS besar, jadi hanya diambil di halaman yang menampilkannya.
  qris: async () => (await run(db.from('settings').select('qris_image').single())).qris_image,
  busy: (from, to) => rpc('get_busy', { p_from: from, p_to: to }),
  create: (start, hours, name, origin, phone) => rpc('create_booking', { p_start: start, p_hours: hours, p_name: name, p_origin: origin, p_phone: phone }),
  booking: (code) => rpc('get_booking', { p_code: code }),

  role: async () => {
    const { data } = await db.auth.getSession();
    if (!data.session) return { signedIn: false };
    return { signedIn: true, email: data.session.user.email, role: await rpc('my_role') };
  },
  login: (email, password) => run(db.auth.signInWithPassword({ email, password })),
  logout: () => db.auth.signOut(),
  onLogout: (cb) => {
    const { data } = db.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') cb(); });
    return () => data.subscription.unsubscribe();
  },

  day: (from, to) => run(db.from('bookings').select('*, paid').neq('status', 'menunggu').lt('starts_at', to).gt('ends_at', from).order('starts_at')),
  requests: (now) => run(db.from('bookings').select('*, paid').eq('status', 'menunggu').gt('ends_at', now).order('starts_at').limit(50)),
  approve: (id) => rpc('admin_approve', { p_id: id }),
  reject: (id) => rpc('admin_reject', { p_id: id }),
  pay: (id, amount, method, date) => rpc('admin_pay', { p_id: id, p_amount: amount, p_method: method, p_date: date }),
  move: (id, start, hours) => rpc('admin_move', { p_id: id, p_start: start, p_hours: hours }),
  cancel: (id, refund) => rpc('admin_cancel', { p_id: id, p_refund: refund }),
  setClosed: (closed, note, from, until) => rpc('set_closed', { p_closed: closed, p_note: note, p_from: from, p_until: until || null }),
  saveSettings: (values) => run(db.from('settings').update(values).eq('id', 1).select('id').single()),

  // Supabase membatasi 1.000 baris per permintaan, jadi diambil bertahap.
  kas: async (from, to) => {
    const all = [];
    for (let i = 0; ; i += 1000) {
      const part = await run(db.from('kas').select('*').gte('trx_date', from).lt('trx_date', to)
        .order('trx_date', { ascending: false }).order('created_at', { ascending: false }).order('id').range(i, i + 999));
      all.push(...part);
      if (part.length < 1000) return all;
    }
  },
  addKas: (row) => run(db.from('kas').insert(row)),
  delKas: (id) => run(db.from('kas').delete().eq('id', id))
};
