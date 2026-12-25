// Renders the bank in worker threads, in the order the game needs it. Falls back to idle slices of the main thread.
import { BANK, loadPlan, gunNames, render, takesOf } from './synth/bank.js';
export function createLoader(small = false) {
  const buffers = new Map(), queue = [], queued = new Set(), waits = []; let pool = [], busy = 0, sliced = false; const stats = { start: 0, done: 0, takes: 0, bytes: 0, errors: 0 };
  const store = (r) => { if (r.error) stats.errors++; else { const b = new AudioBuffer({ length: r.ch[0].length, numberOfChannels: r.ch.length, sampleRate: r.sr }); r.ch.forEach((c, i) => { b.copyToChannel(c, i); stats.bytes += c.byteLength; }); let a = buffers.get(r.name); if (!a) buffers.set(r.name, a = []); a.push(b); stats.takes++; } for (let i = waits.length - 1; i >= 0; i--) { const w = waits[i]; w.left.delete(`${r.name}#${r.v}`); if (!w.left.size) { waits.splice(i, 1); w.done(); } } };
  const finish = () => { stats.done = performance.now(); for (const w of pool) w.terminate(); pool = []; };
  const slice = () => { const t = performance.now(); while (queue.length && performance.now() - t < 6) { const [n, v] = queue.shift(); try { store(render(n, v, small)); } catch (e) { store({ name: n, v, error: String(e) }); } } if (queue.length) setTimeout(slice, 8); else { sliced = false; finish(); } };
  const inline = () => { if (!sliced) { sliced = true; setTimeout(slice, 0); } };
  // Workers hold a backlog, so they keep going while the main thread is busy building the level.
  const DEPTH = 14, fill = () => { for (let more = true; more && queue.length;) { more = false; for (const w of pool) if (w.jobs.length < DEPTH && queue.length) { const j = queue.shift(); w.jobs.push(j); busy++; w.postMessage([...j, small]); more = true; } } if (!queue.length && !busy && pool.length) finish(); };
  const start = () => {
    stats.start ||= performance.now(); if (pool.length) { fill(); return; } if (sliced) return;
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
    try { for (let i = 0; i < n; i++) { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.jobs = []; w.onmessage = ({ data }) => { busy--; w.jobs.shift(); store(data); fill(); }; w.onerror = (e) => { e.preventDefault?.(); queue.unshift(...w.jobs); busy -= w.jobs.length; w.jobs = []; pool = pool.filter((q) => q !== w); w.terminate(); if (pool.length) fill(); else inline(); }; pool.push(w); } } catch { pool = []; inline(); return; }
    fill();
  };
  const api = { buffers, stats, get pending() { return queue.length + busy; },
    // Resolves once every listed take exists.
    want(list, front = false) { const fresh = list.filter(([n, v]) => BANK[n] && !queued.has(`${n}#${v}`)); fresh.forEach(([n, v]) => queued.add(`${n}#${v}`)); if (front) queue.unshift(...fresh); else queue.push(...fresh); if (!fresh.length) return Promise.resolve(); const p = new Promise((done) => waits.push({ left: new Set(fresh.map(([n, v]) => `${n}#${v}`)), done })); start(); return p; },
    sound(name) { const d = BANK[name]; return d ? api.want(Array.from({ length: takesOf(name, small) }, (_, v) => [name, v]), true) : Promise.resolve(); },
    // reports: only what is heard when somebody else carries it
    gun(id, reports = false) { return api.want(gunNames(id).filter((n) => !reports || /\.(shot|out|in|far)$/.test(n)).flatMap((n) => Array.from({ length: takesOf(n, small) }, (_, v) => [n, v])), true); },
    plan(guns) { if (small) { const p = loadPlan(guns, [], 'hostile', true), cut = p.findIndex(([, v]) => v > 0), core = api.want(p.slice(0, cut)), all = api.want(p.slice(cut)); core.then(() => { stats.core = performance.now(); }); return { core, all: Promise.all([core, all]) }; }
      const p = loadPlan(guns.slice(0, 2), guns.slice(2)), cut = p.findIndex(([n]) => /^gun\.shotgun|^gun\.hostile\.out|^music\.(?!menu)/.test(n) || n.includes(`.${guns[2]}.`)); const core = api.want(p.slice(0, cut)), all = api.want(p.slice(cut)); core.then(() => { stats.core = performance.now(); }); return { core, all: Promise.all([core, all]) }; } };
  return api;
}
