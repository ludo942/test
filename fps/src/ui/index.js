import { h, show, alpha, flag, tick, Tween, clamp } from './anim.js';
import { t, onLang } from './strings.js';
import { createSettings, createProfile } from './settings.js';
import { createHud } from './hud.js';
import { createMenus } from './menus.js';
import { createStage, bakeSilhouettes } from './stage.js';
import { WEAPONS, MOUNTED, FOUND } from '../weapons/defs.js';
import { bakeChart } from './radar.js';
import { mark, setSilhouettes } from './icons.js';
import { demo } from './demo.js';
import { createTouch, prefersTouch } from './touch.js';

const STEPS = ['render', 'physics', 'materials', 'lighting', 'world', 'navigation', 'audio', 'effects', 'player', 'weapons', 'enemies', 'chase', 'match'];
export async function createUI(ctx) {
  const root = document.getElementById('ui'), { events } = ctx, settings = createSettings(ctx), profile = createProfile(); root.classList.toggle('instant', ctx.headless);
  const hud = createHud(ctx, settings), stage = createStage(ctx), dead = deathScreen(), sheet = scoreSheet(), cut = h('div.cut'); let coverK = 0, hudOn = true, wasLocked = false, tryAt = 0, warm = -1;
  const actions = {
    changed(n) { stage.set(n === 'loadout' ? 'bench' : ['title', 'play', 'settings', 'controls'].includes(n) && ctx.match?.state === 'menu' ? 'fly' : ''); if (ctx.weapons) ctx.weapons.viewmodel.root.visible = stageless(); show(hud.el, false); },
    deploy() { ctx.audio.resume(); ctx.timeScale = 1; api.hideMenu(); cutT.play(); capture(); ctx.match.start({ mode: ctx.settings.mode, difficulty: ctx.settings.difficulty, primary: ctx.settings.primary, secondary: ctx.settings.secondary }); },
    mission(checkpoint = 0) { ctx.audio.resume(); ctx.timeScale = 1; api.hideMenu(); cutT.dur = .7; cutT.play(); capture(); ctx.match.start({ mode: 'mission', checkpoint, difficulty: ctx.settings.difficulty, primary: ctx.settings.primary, secondary: WEAPONS[ctx.settings.secondary]?.launcher ? ctx.settings.secondary : 'pelican' }); },
    mute() { settings.set('muted', !ctx.settings.muted); },
    again() { ctx.match.mode === 'mission' ? actions.mission() : actions.deploy(); },
    skip() { actions.resume(); ctx.chase.skip(); },
    restart() { actions.again(); },
    resume() { ctx.audio.resume(); leave(); capture(); },
    quit() { ctx.match.quit(); hud.reset(); api.showMenu(); },
  };
  const menus = createMenus(ctx, { settings, profile, stage, chart: () => hud.radar.chart, actions });
  const stageless = () => ctx.match?.state !== 'menu';
  const touch = createTouch(ctx, { pause: () => pause(), playing: () => ctx.match?.state === 'playing' && !menus.name && hudOn });
  if (prefersTouch() || ctx.params.has('touch')) touch.enable();
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { touch.enable(); if (menus.name === 'lock') actions.resume(); } }, true);
  const cutT = new Tween(.7, (k) => alpha(cut, 1 - k)); alpha(cut, 0);
  root.replaceChildren(root.querySelector('.boot') || boot(), hud.el, touch.el, dead.el, sheet.el, cut, menus.el); const loading = loader(root.querySelector('.boot')); show(hud.el, false);

  // The browser may refuse the mouse for about a second after Esc, so a failed capture turns into a click prompt.
  function capture() { ctx.input.lock(); if (touch.on) return fullscreen(); if (!ctx.headless) tryAt = performance.now() + 600; }
  // Best effort: some app frames refuse fullscreen or orientation lock, and the game plays without either.
  function fullscreen() { if (ctx.headless || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch { /* unsupported */ } }
  function leave() { menus.close(); stage.set(''); ctx.paused = false; if (ctx.weapons) ctx.weapons.viewmodel.root.visible = ctx.player.alive; show(hud.el, true); }
  function pause(which = 'pause') { if (menus.name || ctx.match.state !== 'playing') return; ctx.input.unlock(); ctx.paused = true; tryAt = 0; menus.open(which, null, { root: true }); ctx.weapons.viewmodel.root.visible = true; }
  events.on('input:lock', ({ locked }) => { if (locked) { tryAt = 0; if (menus.name === 'lock') leave(); } else if (wasLocked && !menus.name) pause(); wasLocked = locked; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !ctx.headless && ctx.match) pause(); });
  addEventListener('keydown', (e) => { if (e.ctrlKey && e.code !== 'ControlLeft' || e.metaKey || e.altKey) return; if (e.key?.toLowerCase() === 'm' && !e.repeat) actions.mute(); if (menus.name) { e.stopImmediatePropagation(); menus.key(e); } else if (e.code === 'Escape' && !e.repeat && ctx.match?.state === 'playing') pause(); }, true);
  addEventListener('resize', () => menus.relayout());
  events.on('settings:change', ({ key }) => { if (key === 'hudScale') { hud.radar.rescale(); menus.relayout(); } });
  events.on('load:step', ({ name }) => { loading.step(name); if (name === 'lighting') settings.applyAll(); if (name === 'match') hud.radar.chart = bakeChart(ctx); });
  events.on('load:done', () => { settings.applyAll(); setSilhouettes(bakeSilhouettes(ctx, [...Object.values(WEAPONS), ...Object.values(MOUNTED), ...Object.values(FOUND)])); api.showMenu(); if (ctx.headless) loading.done(); else warm = 0; });
  // The loading screen stays until real frames have been drawn. The first ones also hold a soldier of each kind and the gun, so their shaders compile here and not mid-fight.
  function warmUp() {
    warm++; if (warm === 1) { const c = ctx.camera, p = c.position.clone().add(c.getWorldDirection(c.position.clone()).multiplyScalar(6)); for (const kind of Object.keys(ctx.enemies.models || { rifle: 1 })) ctx.enemies.spawn(p, { frozen: true, kind }); ctx.weapons.viewmodel.root.visible = true; ctx.match.props(true); ctx.chase?.preview(true); }
    else if (warm === 3) { ctx.enemies.clear(); ctx.match.props(false); ctx.chase?.preview(false); ctx.weapons.viewmodel.root.visible = false; } else if (warm === 5) { warm = -1; loading.done(); }
  }
  events.on('match:start', () => { hud.reset(); dead.hide(); });
  events.on('match:death', (d) => { dead.show(d); ctx.weapons.viewmodel.root.visible = false; }); events.on('player:spawn', () => { dead.hide(); if (!menus.name) ctx.weapons.viewmodel.root.visible = true; });
  events.on('match:summary', (s) => { const r = profile.add(s.xp, s.mode, s.best); dead.hide(); ctx.input.unlock(); ctx.paused = true; hud.reset(); menus.open('summary', { ...s, xpFrom: r.before, xpTo: r.after, record: r.record }, { root: true }); ctx.weapons.viewmodel.root.visible = false; });

  function boot() { return h('div.boot', h('div.b-in')); }
  function loader(el) {
    el.replaceChildren(h('div.b-word', h('span.emblem', { html: mark }), h('b', 'BLACKTIDE')), h('div.b-tank', h('div.scale', Array.from({ length: 25 }, (_, i) => h(i % 6 ? 'i' : 'i.n', i % 6 ? '' : h('b', String((24 - i) / 6 * 25)))))), h('div.b-tide', h('i')), h('div.b-txt', h('b.pl', t('load.place')), h('span'), h('p', t(`load.tip${1 + Math.floor(Math.random() * 4)}`))));
    const fill = el.querySelector('.b-tide'), label = el.querySelector('.b-txt span'); const set = (k) => { fill.style.transform = `translateY(${(1 - k) * 100}%)`; }; set(0);
    const tw = new Tween(.6, (k) => alpha(el, 1 - k), () => el.remove());
    return { el, step(n) { const i = STEPS.indexOf(n); set((i + 1) / (STEPS.length + 1)); label.textContent = t(`load.${n}`); }, done() { set(1); if (ctx.headless) el.remove(); else tw.play(.35); } };
  }
  function deathScreen() {
    const T = h('h2'), by = h('p.by'), wp = h('p.with'), n = h('b'), lab = h('span'), left = h('p.left'), bar = h('i'), figs = h('div.figs'), el = h('div.dead.off', h('div.d-in', T, by, wp, h('div.d-count', lab, n, h('div.track', bar)), left, figs)); let d = null, last = -1;
    const tw = new Tween(.6, (k) => alpha(el, clamp(k * 1.4 - .1)));
    return { el, get on() { return !!d; }, show(x) { d = x; last = -1; const m = ctx.match; T.textContent = t('dead.title'); by.textContent = x.name ? t('dead.by', { name: x.name }) : t('dead.self'); wp.textContent = x.name ? t('dead.with', { weapon: x.weapon, n: Math.round(x.distance) }) : ''; lab.textContent = x.out ? '' : t('dead.in'); show(n, !x.out); show(bar.parentNode, !x.out); left.textContent = m.mode !== 'holdout' ? '' : x.lives === 0 ? t('dead.none') : x.lives === 1 ? t('dead.left1') : t('dead.left', { n: x.lives }); figs.replaceChildren(...[['dead.kills', m.kills], ['dead.acc', t('pct', { n: Math.round(m.accuracy * 100) })], ['dead.streak', m.bestStreak]].map(([k, v]) => h('div.fig', h('b', String(v)), h('span', t(k))))); show(el, true); tw.play(.5); },
      hide() { d = null; tw.stop(); show(el, false); }, update() { if (!d || d.out) return; const s = Math.max(0, (ctx.match.respawnAt || ctx.time) - ctx.time), c = Math.ceil(s); if (c !== last) { last = c; n.textContent = c; } bar.style.transform = `scaleX(${clamp(1 - s / d.wait).toFixed(3)})`; } };
  }
  function scoreSheet() {
    const el = h('div.sheetpop.off'); let on = false; const paint = () => { const m = ctx.match; el.replaceChildren(h('h3', t(`mode.${m.mode}`)), h('div.figs', [['end.score', m.score], ['end.kills', m.kills], ['end.deaths', m.deaths], ['end.head', m.headshots], ['end.acc', t('pct', { n: Math.round(m.accuracy * 100) })], ['end.streak', m.bestStreak]].map(([k, v]) => h('div.fig', h('b', String(v)), h('span', t(k)))))); };
    return { el, update() { const w = ctx.input.held('score') && ctx.match.state === 'playing' && !menus.name; if (w !== on) { on = w; if (w) paint(); show(el, w); } } };
  }

  const api = {
    settings, profile, hud, menus, stage,
    hideMenu() { leave(); dead.hide(); hud.reset(); if (ctx.player && !ctx.player.alive) ctx.player.respawn(); },
    showMenu() { ctx.input.unlock(); ctx.paused = true; ctx.timeScale = 1; if (ctx.match) ctx.match.state = 'menu'; dead.hide(); menus.open('title', null, { root: true }); },
    cover(k) { coverK = k; },                       // black over the game, 0..1
    lift(seconds) { coverK = 0; cutT.dur = seconds; cutT.play(); },
    setHudVisible(v) { hudOn = v; root.style.display = v ? '' : 'none'; },
    setPrompt(p) { hud.setPrompt(p); }, pause, demo: (n, h2) => demo(ctx, api, n, h2), deathScreen: dead,
    update(raw) {
      const dt = Math.min(raw, .1); tick(dt); if (!ctx.match) return; touch.update(); settings.frame();
      const start = menus.pad(dt); if (start) menus.name === 'pause' ? actions.resume() : menus.name || pause();
      if (menus.name) {
        // The world stays alive behind the menus while gameplay is held.
        if (ctx.match.state === 'menu') { ctx.time += dt; ctx.level.update?.(dt); ctx.fx.update(dt); const c = stage.update(dt, ctx.settings.reducedMotion); if (!cutT.on) alpha(cut, c); if (warm < 0) ctx.weapons.viewmodel.root.visible = false; else warmUp(); }
      } else { if (!cutT.on) alpha(cut, coverK); flag(root, 'riding', !!ctx.chase?.active); if (hudOn) { hud.update(dt); dead.update(); sheet.update(); } if (tryAt && performance.now() > tryAt) { tryAt = 0; if (!document.pointerLockElement && ctx.match.state === 'playing') pause('lock'); } }
    },
  };
  onLang(() => { if (!loading.el.isConnected) return; loading.el.querySelector('.pl').textContent = t('load.place'); });
  return api;
}
