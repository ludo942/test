import { h, show, flag, text } from './anim.js';
import { t, onLang } from './strings.js';
// Touch controls: a floating stick on the left, drag-to-look on the right, buttons for the rest. They drive the same actions as keys.
const svg = (d, o = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}${o}</svg>`;
const ICON = {
  fire: svg('<path d="M9 21V9c0-3 1.2-5 3-6.5C13.800 4 15 6 15 9v12z"/><path d="M9 17h6"/>'),
  ads: svg('<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>'),
  jump: svg('<path d="M5 13l7-7 7 7M5 20l7-7 7 7"/>'),
  crouch: svg('<path d="M5 4l7 7 7-7M5 11l7 7 7-7M5 21h14"/>'),
  reload: svg('<path d="M20 12a8 8 0 1 1-2.500-5.800"/><path d="M20 3v5h-5"/>'),
  grenade: svg('<circle cx="11" cy="14.500" r="6.500"/><path d="M9 8V5h4v3M13 5.500h4l2 4"/>'),
  tactical: svg('<path d="M3 8h18v11H3zM8 8v11M16 8v11M15 8V3"/><path d="M11 12h2v3h-2z" fill="currentColor"/>'),
  detonate: svg('<path d="M8 11h8v11H8zM9.500 11V7.500h5V11M16 7V2"/><path d="M10.500 4.500h3M11 15h2M11 18h2"/>'),
  melee: svg('<path d="M4 20l4-4M7 13l4 4M9.500 14.500L19 5c.500 4-1 7-6.500 12.500"/>'),
  swap: svg('<path d="M4 8h14l-4-4M20 16H6l4 4"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  use: svg('<path d="M7 12V6.500a1.500 1.500 0 0 1 3 0V11M10 10V4.500a1.500 1.500 0 0 1 3 0V11M13 10.500V6a1.500 1.500 0 0 1 3 0v6M16 9a1.500 1.500 0 0 1 3 0v5a7 7 0 0 1-7 7c-3 0-4.500-1.500-6-4l-2-3.500c1-1.500 2.500-1 3 0"/>'),
  streak1: svg('<circle cx="12" cy="12" r="9"/><path d="M12 12l6-6M12 7a5 5 0 1 0 5 5"/>'),
  streak2: svg('<path d="M12 3v8M4 15l8-4 8 4M9 20l3-2 3 2M12 11v7"/>'),
};
ICON.seat = svg('<path d="M2 9h11v5H2zM13 10.500h9M13 12.500h5M5 14l-1.500 6M9 14l2 6"/><path d="M4 5.500h12l-2.500-2.500M16 5.500"/>');
ICON.launcher = svg('<path d="M2 9.500l3 1h12v4H5l-3 1zM17 10.500l2.500-1.500L23 12.500l-3.500 3.500L17 14.500M8 14.500v4M13 14.500v3"/>');
export const prefersTouch = () => !!globalThis.matchMedia?.('(pointer: coarse)').matches && !globalThis.matchMedia('(any-pointer: fine) and (any-hover: hover)').matches;

export function createTouch(ctx, { pause, playing }) {
  const { input } = ctx, el = h('div.touch.off'), rootEl = document.getElementById('ui');
  const base = h('div.t-stick', h('i')), knob = base.firstChild, tip = h('p.t-tip'), btn = {}; let riding = false, on = false, visible = false, aiming = false, stick = null; const looks = new Map();
  const pulse = (a) => { input.set(a, true); setTimeout(() => input.set(a, false), 90); };
  const setAim = (v) => { if (aiming === v) return; aiming = v; if (ctx.settings.adsToggle) pulse('ads'); else input.set('ads', v); flag(btn.ads, 'on', v); };
  const letGo = () => { stick = null; looks.clear(); input.touch.x = input.touch.y = 0; for (const a of ['fire', 'sprint', 'jump', 'crouch', 'grenade', 'interact', 'tactical', 'detonate']) input.set(a, false); if (aiming) setAim(false); base.classList.remove('live', 'run'); base.style.left = base.style.top = knob.style.transform = ''; for (const b of Object.values(btn)) b.classList.remove('down'); };

  // hold: the action lasts as long as the finger. look: sliding on the button also turns the view, so you can track while firing.
  const add = (id, { hold = false, look = false, press, release } = {}) => {
    const b = btn[id] = h(`button.t-b.t-${id}`, { type: 'button', tabIndex: -1, html: ICON[id] }); let pid = null, at = 0;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (pid != null) return; pid = e.pointerId; at = performance.now(); try { b.setPointerCapture(pid); } catch { /* pointer already gone */ } b.classList.add('down'); input.device = 'touch'; if (press) press(); else if (hold) input.set(id, true); else pulse(id); if (look) looks.set(pid, [e.clientX, e.clientY]); });
    const end = (e) => { if (e.pointerId !== pid) return; pid = null; looks.delete(e.pointerId); b.classList.remove('down'); if (release) release(performance.now() - at); else if (hold) input.set(id, false); };
    b.addEventListener('pointermove', turn); b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); el.append(b); return b;
  };
  function turn(e) { const p = looks.get(e.pointerId); if (!p) return; const k = 3; input.dx += (e.clientX - p[0]) * k; input.dy += (e.clientY - p[1]) * k; p[0] = e.clientX; p[1] = e.clientY; input.device = 'touch'; }

  const radius = () => base.offsetWidth * .5 || 56;
  function steer(e) {
    const R = radius(); let x = e.clientX - stick.x, y = e.clientY - stick.y; const l = Math.hypot(x, y), run = l > R * 1.25 && -y > l * .72;
    if (l > R) { x *= R / l; y *= R / l; } knob.style.transform = `translate(${x}px,${y}px)`;
    const m = Math.min(1, Math.max(0, (l / R - .14) / .7)), n = Math.hypot(x, y) || 1; input.touch.x = x / n * m; input.touch.y = -y / n * m;
    if (run !== stick.run) { stick.run = run; if (run && aiming) setAim(false); input.set('sprint', run); base.classList.toggle('run', run); }
  }
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); input.device = 'touch'; try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    if (e.clientX < innerWidth * .42 && !stick && !ctx.chase?.active) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY, run: false }; base.style.left = `${e.clientX}px`; base.style.top = `${e.clientY}px`; base.classList.add('live'); }
    else looks.set(e.pointerId, [e.clientX, e.clientY]);
  });
  el.addEventListener('pointermove', (e) => { if (stick?.id === e.pointerId) steer(e); else turn(e); });
  const up = (e) => { looks.delete(e.pointerId); if (stick?.id !== e.pointerId) return; stick = null; input.touch.x = input.touch.y = 0; input.set('sprint', false); base.classList.remove('live', 'run'); base.style.left = base.style.top = knob.style.transform = ''; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  for (const n of ['touchstart', 'touchmove']) el.addEventListener(n, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // no emulated mouse, scroll or zoom

  el.append(base, tip);
  add('fire', { hold: true, look: true }); add('ads', { look: true, press: () => setAim(!aiming) }); add('jump', { hold: true }); add('reload'); add('grenade', { hold: true, look: true }); add('tactical', { hold: true, look: true }); add('detonate', { hold: true }); add('melee'); add('swap'); add('launcher'); add('seat'); add('interact', { hold: true });
  // Tap to crouch or slide, hold to go prone.
  add('crouch', { press: () => {}, release: (ms) => pulse(ms > 380 ? 'prone' : 'crouch') });
  add('pause', { press: () => {}, release: () => pause() }); add('streak1'); add('streak2');
  btn.interact.innerHTML = ICON.use; const idle = (k, v) => flag(btn[k], 'idle', v);
  // Counts on the explosive buttons, and how far the nearest charge is on the detonator.
  const cap = h('b'), gauge = h('i.t-hot'); const name = h('b.t-name'); btn.launcher.append(name); btn.seat.append(cap); btn.fire.append(gauge); let heatN = -1;
  const badge = {}; for (const k of ['grenade', 'tactical', 'detonate', 'launcher']) btn[k].append(badge[k] = h('b'));
  // A blow only matters with someone in reach.
  let seatN = ''; const near = () => ctx.enemies.list.some((e) => e.alive && e.position.distanceToSquared(ctx.player.position) < 9);
  const words = () => { seatN = ''; tip.textContent = t('touch.rotate'); name.textContent = t('touch.launcher'); for (const k in btn) btn[k].setAttribute('aria-label', t(`touch.${k}`)); }; words(); onLang(words);
  addEventListener('blur', letGo);

  return {
    el, get on() { return on; },
    enable() { if (on) return; on = true; input.useTouch = true; rootEl.classList.add('touching'); },
    update() {
      const v = on && playing(), rides = !!ctx.chase?.active; if (rides !== riding) { riding = rides; if (visible) letGo(); } if (v !== visible) { visible = v; show(el, v); if (!v) letGo(); } if (!v) return;
      if (aiming && !ctx.player.alive) setAim(false);
      show(btn.interact, !!rootEl.querySelector('.prompt:not(.off):not(.nokey)'));
      const q = ctx.match.streaks || []; show(btn.streak1, !!q[0]?.ready); show(btn.streak2, !!q[1]?.ready); show(tip, innerHeight > innerWidth * 1.3 && ctx.time < 12);
      const w = ctx.weapons, c = ctx.c4, live = c?.charges.length || 0; text(badge.grenade, String(w.grenades ?? 0)); flag(btn.grenade, 'none', !w.grenades); const belt = !!w.current?.def.belt; show(btn.grenade, !belt); show(btn.reload, !belt); show(btn.swap, !belt); const tube = w.slots.find((q) => q.def.launcher); show(btn.launcher, !!tube && !belt); if (tube) { const n = tube.ammo + tube.reserve; text(badge.launcher, String(n)); flag(btn.launcher, 'none', !n); flag(btn.launcher, 'on', w.current === tube); } show(btn.tactical, !!c?.max && !belt);
      const ch = ctx.chase; show(btn.seat, rides && ch.state === 'drive'); if (rides) { const n = ch.gunner ? 'touch.seat.back' : 'touch.seat'; if (n !== seatN) { seatN = n; text(cap, t(n)); btn.seat.setAttribute('aria-label', t(n)); } flag(btn.seat, 'lit', ch.offer > 0); flag(btn.seat, 'idle', ch.trading); }
      const heat = belt ? Math.round(w.current.heat * 50) : 0; if (heat !== heatN) { heatN = heat; gauge.style.setProperty('--h', `${heat * 7.2}deg`); flag(gauge, 'max', belt && w.current.jam); show(gauge, heat > 0); } if (c) { text(badge.tactical, String(c.count)); flag(btn.tactical, 'none', !c.count); show(btn.detonate, live > 0); if (live) { let d = 1e9; for (const q of c.charges) d = Math.min(d, q.distance); text(badge.detonate, t('u.m', { n: Math.round(d) })); flag(btn.detonate, 'lit', c.charges.some((q) => q.lit > 0)); } }
      const s = w.current, full = !s || s.ammo >= s.def.mag || !s.reserve, p = ctx.player; idle('reload', full || w.reloading); idle('swap', (w.slots?.length || 0) < 2); idle('grenade', aiming); idle('tactical', aiming); if (!rides) { idle('melee', !near()); idle('jump', !p.grounded); }
      flag(btn.reload, 'want', !w.reloading && (ctx.weapons.current?.ammo ?? 9) <= (ctx.weapons.current?.def.mag ?? 30) * .25);
    },
  };
}
