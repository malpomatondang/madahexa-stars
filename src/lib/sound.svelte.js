// Bunyi saat ada permintaan baru. Browser baru mengizinkan suara setelah layar disentuh sekali.
const KEY = 'madahexa-bunyi';
let ctx;
const read = () => { try { return localStorage.getItem(KEY) !== 'mati'; } catch { return true; } };
export const sound = $state({ on: read() });

export function unlock() {
  if (!sound.on || !window.AudioContext) return;
  ctx ??= new AudioContext();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export function beep() {
  if (!sound.on) return;
  navigator.vibrate?.([200, 100, 200]);
  if (ctx?.state !== 'running') return;
  [[0, 740], [0.18, 988], [0.5, 740], [0.68, 988]].forEach(([at, hz]) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + at;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.18);
  });
}
export async function toggle() {
  sound.on = !sound.on;
  try { localStorage.setItem(KEY, sound.on ? 'nyala' : 'mati'); } catch { /* tetap berlaku selama halaman terbuka */ }
  if (sound.on) { unlock(); await ctx?.resume().catch(() => {}); beep(); }
}
