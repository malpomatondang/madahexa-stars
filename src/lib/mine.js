// Kode booking yang dibuat dari HP ini, supaya pelanggan bisa membuka statusnya lagi tanpa akun.
import { api, demo } from '$lib/backend.js';
import { parse, addHours, nowWib } from './time.js';

const KEY = demo ? 'madahexa-demo-punyaku' : 'madahexa-punyaku';
const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : []; } catch { return []; } };
const write = (l) => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 5))); } catch { /* penyimpanan tidak tersedia */ } };

export const remember = (code) => write([code, ...read().filter((c) => c !== code)]);
export async function mine() {
  const found = await Promise.all(read().map((c) => api.booking(c)));
  const list = found.filter((b) => b && addHours(parse(b.starts_at), b.hours) > nowWib());
  write(read().filter((c) => list.some((b) => b.code === c)));
  return list.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}
