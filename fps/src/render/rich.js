// The richer phone picture: sits on top of the low tier, so scene, triangles and draw calls stay those of low.
// Screen work (contact shading, soft shadows, sharper scale) switches live; finer textures only ever change at launch.
const KEY = 'blacktide.rich';

// Decides from frame spacing alone. feed() returns 'up', 'down' or 'keep' (proved itself), else null. One attempt per session, so it can never oscillate.
export function createPace({ goal = 1000 / 60, on = false, proven = false, auto = true } = {}) {
  let good = 0, bad = 0, age = 0, avg = 0, spent = false;
  return {
    get on() { return on; }, get trial() { return on && !proven; },
    set(v, a) { on = v; auto = a; proven = spent = false; good = bad = age = 0; },
    feed(ms, top = true) {
      if (!(ms > 0) || ms > 250) return null; avg = avg ? avg * .9 + ms * .1 : ms;
      if (!on) { if (!auto || spent) return null; good = top && avg < goal * 1.08 ? good + ms : Math.max(0, good - ms * 4); if (good < 6000) return null; on = true; good = bad = age = 0; return 'up'; }
      age += ms; if (age < 700) return null;                      // reallocating targets costs a frame or two
      bad = ms > goal * 1.3 ? bad + Math.min(ms, 60) : Math.max(0, bad - ms * .5);
      if (bad > 1500) { on = false; spent = true; return 'down'; }
      if (!proven && age > 20000) { proven = true; return 'keep'; } return null;
    } };
}

export function createRich(ctx, { phone, apply }) {
  const forced = ctx.params?.get('rich'), S = ctx.settings, low = S.quality === 'low'; let m = {}; try { m = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* storage blocked: decided anew each time */ }
  const save = () => { if (forced != null) return; try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* ignored */ } }, mode = () => (forced != null ? (forced === '1' ? 'on' : 'off') : S.phoneDetail ?? 'auto');
  // A launch with fine textures that never got settled means the browser ran out of memory. The next one is light; a second time ends it for good.
  if (m.boot) { m.boot = 0; m.strikes = (m.strikes || 0) + 1; m.rest = 1; if (m.strikes > 1) m.verdict = 'no'; } else m.rest = 0;
  const able = !m.rest && !((navigator.deviceMemory ?? 8) < 4 && mode() !== 'on'), want = low && able && (mode() === 'on' ? (m.strikes || 0) < 2 : mode() === 'auto' && phone && m.verdict === 'yes');
  const textures = want; if (textures && !ctx.headless) { m.boot = 1; const calm = () => { m.boot = 0; m.strikes = 0; save(); }; ctx.events.on('load:done', () => setTimeout(calm, 8000)); addEventListener('pagehide', () => { m.boot = 0; save(); }); }
  save();
  const pace = createPace({ goal: 1000 / (S.targetFps ?? 60), on: want, proven: m.verdict === 'yes', auto: low && able && phone && mode() === 'auto' && m.verdict !== 'no' }); let last = 0;
  const api = { textures, get on() { return pace.on; }, pace,
    frame(top) {
      const now = performance.now(), ms = now - last; last = now; if (ctx.headless || S.quality !== 'low' || ctx.paused || ctx.match?.state !== 'playing' || S.dynamicResolution === false) return;
      const e = pace.feed(ms, top); if (!e) return; if (e === 'keep') { m.verdict = 'yes'; save(); return; }
      if (e === 'down') { m.falls = (m.falls || 0) + 1; if (mode() === 'auto' && (m.verdict !== 'yes' || m.falls > 1)) m.verdict = 'no'; save(); } apply();
    },
    // From the settings screen. Choosing again wipes what was learned.
    choose() { m = { boot: m.boot }; save(); pace.set(S.quality === 'low' && (mode() === 'on' || (mode() === 'auto' && textures)), able && phone && mode() === 'auto'); apply(); } };
  return api;
}
