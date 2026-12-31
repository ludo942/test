import { h, text, show, flag, clamp, lerp, inOut, Tween } from './anim.js';
import { t, num, clock, className, onLang, has, LANGUAGES } from './strings.js';
import { colors, PALETTES, isSecondary } from './settings.js';
import { icon, weaponSvg, mark } from './icons.js';
import { RAMP, SEG, START, STOP, TUNNEL } from '../chase/road.js';
import { drawPlan, drawRoute, zoneColor } from './radar.js';
import { WEAPONS } from '../weapons/defs.js';
import { MODES, DIFFICULTY } from '../game/modes.js';

// Bindings are physical positions, so letters are shown as printed on this keyboard (Z Q S D on AZERTY) where the browser can tell.
let layout = null; globalThis.navigator?.keyboard?.getLayoutMap?.().then((m) => { layout = m; }, () => {});
const cap = (k) => /^[A-Z]$/.test(k) ? (layout?.get(`Key${k}`) || k).toUpperCase() : k;
const arsenal = () => Object.values(WEAPONS).filter((d) => d && d.id && d.mag);
const curve = (v, max) => clamp(Math.pow(Math.max(0, v || 0) / max, .65));
const STATS = [
  ['damage', (d) => (d.damage?.[0] ?? 0) * (d.pellets || 1), 90, (v) => t('u.damage', { n: Math.round(v) })],
  ['rate', (d) => d.rpm, 1000, (v) => t('u.rpm', { n: Math.round(v) })],
  ['range', (d) => d.range?.[1], 110, (v) => t('u.m', { n: Math.round(v) })],
  ['control', (d) => 1 / (1 + (d.recoil?.pitch ?? .012) * 70), 1, (v) => num(Math.round(v * 100))],
  ['handling', (d) => 1 - clamp((d.adsTime ?? .25) / .6), 1, (v, d) => t('u.ms', { n: Math.round((d.adsTime ?? .25) * 1000) })],
  ['mag', (d) => d.mag, 100, (v, d) => t(d.launcher ? 'u.rocket' : 'u.rounds', { n: v })],
];
const TACTICAL = [['c4', 'c4'], ['frag', 'grenade']];
const kbd = (...k) => k.map((x) => h('kbd', x));

export function createMenus(ctx, { settings, profile, stage, chart, actions }) {
  const S = ctx.settings, el = h('div.menus.off'), scrim = h('div.scrim'), host = h('div.host'); el.append(scrim, host);
  let name = null, stack = [], data = null, screen = null, water = null, tweens = [];
  const sound = (n) => ctx.audio?.play?.(n);
  const focusables = () => [...host.querySelectorAll('[data-f]')].filter((e) => !e.disabled && e.offsetParent);

  const btn = (cls, label, fn, desc) => h(`button.${cls}`, { type: 'button', 'data-f': '', onclick: (e) => { sound('ui_click'); fn(e); }, _d: desc }, label);
  const muteBtn = () => { const b = h('button.mute', { type: 'button', 'data-f': '', onclick: () => { actions.mute(); sound('ui_click'); } }); b._paint = () => { b.replaceChildren(h('span', { html: icon(S.muted ? 'mute' : 'sound') }), t(S.muted ? 'pause.unmute' : 'pause.mute'), h('kbd', 'M')); flag(b, 'on', S.muted); }; b._paint(); return b; };
  ctx.events.on('settings:change', ({ key }) => { if (key !== 'muted') return; host.querySelector('.mute')?._paint(); for (const r of host.querySelectorAll('.row')) if (r._d?.[0] === 'set.mute') r._paint(); });
  const foot = (...items) => h('footer', items.map(([k, label, fn]) => h(fn ? 'button.fk' : 'span.fk', { onclick: fn, type: fn ? 'button' : null, tabIndex: -1 }, kbd(...[].concat(k)), label)));
  const back = () => [[t('k.esc')], t('back'), () => api.back()];
  const nav = () => [['↑', '↓'], t('move')], ok = () => [t('k.enter'), t('select')];

  // List with a hull draught scale: the waterline settles on the focused entry.
  function drafts(items, d) {
    const wl = h('i.wl'), list = h('div.drafts', h('div.scale', Array.from({ length: 25 }, (_, i) => h(i % 4 ? 'i' : 'i.n', i % 4 ? '' : h('b', String(24 - i))))), wl, h('div.items', items), d); water = wl; return list;
  }
  const settle = (e) => { if (!water || !e.closest('.items')) return; const y = e.offsetTop + e.offsetHeight / 2 - water.offsetHeight / 2; water.style.transform = `translateY(${y}px)`; };

  const seenChase = () => { try { return !!localStorage.getItem('blacktide.chase'); } catch { return false; } };
  const screens = {
    title() {
      const d = h('p.desc'), r = profile.rank;
      const it = (k, to) => btn('item', t(`title.${k}`), () => api.open(to || k), t(`title.${k}.d`));
      return h('section.title', h('header.word', h('span.emblem', { html: mark }), h('h1', 'BLACKTIDE')), drafts([btn('item', t('title.mission'), () => actions.mission(), t('title.mission.d')), it('play'), it('loadout'), it('settings'), it('controls')], d),
        h('div.rank', h('div.rk-row', h('b', t('level', { n: r.rank })), h('span', t('level.next', { n: r.need - r.into, m: r.rank + 1 }))), h('div.xp', h('i', { style: `transform:scaleX(${r.k.toFixed(3)})` }))),
        h('div.place', t('title.place')), foot(nav(), ok()));
    },
    pause() {
      const d = h('p.desc'), m = ctx.match, cv = h('canvas.plan');
      const s = h('section.pause', h('h2', t('pause.title')), h('p.sub', `${t(`mode.${m.mode}`)}, ${t(`diff.${m.difficulty.id}`)}`),
        drafts([btn('item', t('pause.resume'), () => actions.resume(), t('pause.resume.d')), ...(ctx.chase?.active && seenChase() ? [btn('item', t('pause.skip'), () => actions.skip(), t('pause.skip.d'))] : []), btn('item', t('title.settings'), () => api.open('settings'), t('title.settings.d')), btn('item', t('title.controls'), () => api.open('controls'), t('title.controls.d')), btn('item', t('pause.restart'), () => actions.restart(), t('pause.restart.d')), btn('item', t('pause.quit'), () => actions.quit(), t('pause.quit.d'))], d), muteBtn(),
        h('div.pl', cv, h('div.pl-s', stat('end.score', num(m.score)), stat('end.kills', num(m.kills)), stat('end.acc', pct(m.accuracy)), stat('end.deaths', num(m.deaths)))), foot(nav(), ok(), [t('k.esc'), t('pause.resume'), () => actions.resume()]));
      if (ctx.chase?.active) after(() => { const k = (s) => (s - START) / (STOP - START); drawRoute(cv, k(ctx.chase.van.s), TUNNEL.map((i) => k(i * SEG)), k(RAMP * SEG)); });
      else after(() => drawPlan(cv, chart(), (g, at, r, k) => { const p = ctx.player, [x, y] = at(p.position.x, p.position.z); if (m.zone) { const [a, b] = at(m.zone.position.x, m.zone.position.z); g.strokeStyle = zoneColor(m.zone.state); g.lineWidth = 2 * r; g.beginPath(); g.arc(a, b, m.zone.radius * k, 0, 7); g.stroke(); } g.save(); g.translate(x, y); g.rotate(-p.yaw); g.fillStyle = colors.friend; g.beginPath(); g.moveTo(0, -9 * r); g.lineTo(6.5 * r, 7 * r); g.lineTo(0, 3 * r); g.lineTo(-6.5 * r, 7 * r); g.fill(); g.restore(); }));
      return s;
    },
    play() {
      const cards = h('div.modes'), diffs = h('div.seg.diff', { 'data-f': '', tabIndex: 0, role: 'slider', 'aria-label': t('play.difficulty') }), dd = h('p.dd'), planned = [];
      const paint = () => { for (const c of cards.children) flag(c, 'on', c.dataset.id === S.mode); diffs.replaceChildren(...DIFFICULTY.map((q) => h(q.id === S.difficulty ? 'span.on' : 'span', { onclick: () => { settings.set('difficulty', q.id); sound('ui_click'); paint(); } }, t(`diff.${q.id}`)))); diffs.setAttribute('aria-valuetext', t(`diff.${S.difficulty}`)); text(dd, t(`diff.${S.difficulty}.d`)); };
      diffs._step = (s) => { const i = clamp(DIFFICULTY.findIndex((q) => q.id === S.difficulty) + s, 0, DIFFICULTY.length - 1); settings.set('difficulty', DIFFICULTY[i].id); paint(); };
      for (const m of MODES) { const cv = h('canvas'); planned.push([cv, m.id]); const best = profile.data.best[m.id];
        cards.append(h('button.mode', { type: 'button', 'data-f': '', 'data-id': m.id, onfocus: () => { if (S.mode !== m.id) { settings.set('mode', m.id); paint(); } }, onclick: () => { sound('ui_click'); settings.set('mode', m.id); actions.deploy(); } }, cv, h('div.md', h('h3', t(`mode.${m.id}`)), h('p.md-r', t(`mode.${m.id}.r`)), h('p.md-d', t(`mode.${m.id}.d`)), h('p.md-b', best ? t('play.best', { v: num(best) }) : t('play.nobest'))))); }
      paint(); after(() => planned.forEach(([cv, id]) => drawPlan(cv, chart(), planMarks[id])));
      return h('section.play', h('h2', t('play.title')), cards, h('div.p-bot', h('div.p-diff', h('h4', t('play.difficulty')), diffs, dd), btn('big', t('play.deploy'), () => actions.deploy())), foot([['←', '→'], t('change')], [t('k.enter'), t('play.deploy')], back()));
    },
    loadout() {
      const all = arsenal(), eq = (d) => (isSecondary(d) ? S.secondary : S.primary) === d.id, title = h('h3'), cls = h('p.cls'), cmp = h('p.cmp'), note = h('p.tq-d'), bars = h('div.stats'), modeT = h('p.fm'), eqB = btn('big.eq', t('loadout.equip'), () => (curT ? equipT(curT) : equip(cur))); let cur = null, curT = null;
      const rows = STATS.map(([k]) => { const v = h('b'), i = h('i'), g = h('u'); bars.append(h('div.st', h('span', t(`stat.${k}`)), v, h('div.track', i, g))); return { v, i, g }; });
      const item = (d) => h('button.wp', { type: 'button', 'data-f': '', 'data-id': d.id, onfocus: () => pick(d), onclick: () => { pick(d); equip(d); } }, h('span.wp-i', { html: weaponSvg(d) }), h('b', d.name), h('em', className(d.class)));
      const lists = h('div.arsenal', h('h4', t('loadout.primary')), all.filter((d) => !isSecondary(d)).map(item), h('h4', t('loadout.secondary')), all.filter(isSecondary).map(item), h('h4', t('loadout.tactical')), TACTICAL.map(([id, ic]) => h('button.wp.tq', { type: 'button', 'data-f': '', 'data-t': id, onfocus: () => tac(id), onclick: () => { tac(id); equipT(id); } }, h('span.wp-i', { html: icon(ic) }), h('b', t(`w.${id}`)), h('em', t(`class.${id}`)))));
      const mine = (d) => WEAPONS[isSecondary(d) ? S.secondary : S.primary] || d;
      const paint = () => { for (const b of lists.querySelectorAll('.tq')) { flag(b, 'eq', b.dataset.t === S.tactical); flag(b, 'cur', b.dataset.t === curT); } flag(bars, 'off', !!curT); flag(cmp, 'off', !!curT); flag(note, 'off', !curT);
        if (curT) { for (const b of lists.querySelectorAll('.wp:not(.tq)')) flag(b, 'cur', false); const on = S.tactical === curT; text(title, t(`w.${curT}`)); text(cls, t(`class.${curT}`)); text(modeT, ''); text(note, t(`tac.${curT}.d`)); text(eqB, t(on ? 'loadout.equipped' : 'loadout.equip')); eqB.disabled = on; return; }
        for (const b of lists.querySelectorAll('.wp:not(.tq)')) { const d = WEAPONS[b.dataset.id]; flag(b, 'eq', eq(d)); flag(b, 'cur', d === cur); } if (!cur) return; const m = mine(cur); text(title, cur.name); text(cls, className(cur.class)); text(modeT, (cur.modes || [cur.auto ? 'auto' : 'semi']).map((q) => t(`fire.${q}`)).join(', ')); text(cmp, m === cur ? '\u00a0' : t('loadout.compare', { name: m.name })); text(eqB, t(m === cur ? 'loadout.equipped' : 'loadout.equip')); eqB.disabled = m === cur;
        STATS.forEach(([, get, max, fmt], i) => { const a = curve(get(cur), max), b = curve(get(m), max), r = rows[i]; text(r.v, fmt(get(cur) ?? 0, cur)); r.i.style.transform = `scaleX(${a})`; r.g.style.transform = `translateX(${b * 100}%)`; flag(r.v, 'gain', a > b + .01); flag(r.v, 'loss', a < b - .01); }); };
      const tac = (id) => { curT = id; paint(); }, equipT = (id) => { settings.set('tactical', id); sound('ui_click'); paint(); };
      const pick = (d) => { if (d === cur && !curT) return; curT = null; cur = d; stage.weapon(d); paint(); };
      const equip = (d) => { settings.set(isSecondary(d) ? 'secondary' : 'primary', d.id); sound('ui_click'); paint(); };
      const start = WEAPONS[data?.id] || WEAPONS[S.primary] || all[0]; pick(start); first = () => lists.querySelector(`[data-id="${start.id}"]`);
      const drag = h('div.turn', { onpointerdown: (e) => { drag.setPointerCapture(e.pointerId); drag._x = e.clientX; }, onpointermove: (e) => { if (drag._x != null) { stage.turn((e.clientX - drag._x) / innerWidth * 6); drag._x = e.clientX; } }, onpointerup: () => { drag._x = null; } }, h('span', t('loadout.turn')));
      return h('section.loadout', h('h2', t('loadout.title')), lists, drag, h('div.sheet', title, h('div.sh', cls, modeT), bars, cmp, note, eqB), foot(nav(), [t('k.enter'), t('loadout.equip')], back()));
    },
    settings() {
      const hd = h('h3'), hp = h('p'), pv = h('div.pv'), rows = h('div.rows'), tabs = h('nav');
      const pc = (v) => t('pct', { n: Math.round(v * 100) });
      const slider = (k, lb, min, max, step, fmt, desc) => { const v = h('b'), i = h('i'), kn = h('u'), tr = h('div.track', i, kn), row = h('div.row', { 'data-f': '', tabIndex: 0, role: 'slider', 'aria-label': t(lb), 'aria-valuemin': min, 'aria-valuemax': max }, h('span', t(lb)), tr, v);
        const paint = () => { const q = (S[k] - min) / (max - min); i.style.transform = `scaleX(${q})`; kn.style.transform = `translateX(${q * 100}%)`; text(v, fmt(S[k])); row.setAttribute('aria-valuenow', S[k]); row.setAttribute('aria-valuetext', fmt(S[k])); };
        const put = (n) => { settings.set(k, +clamp(Math.round(n / step) * step, min, max).toFixed(3)); paint(); }; row._step = (s) => put(S[k] + s * step); const at = (e) => { const b = tr.getBoundingClientRect(); put(min + clamp((e.clientX - b.left) / b.width) * (max - min)); };
        tr.addEventListener('pointerdown', (e) => { tr.setPointerCapture(e.pointerId); tr._d = true; row.focus(); at(e); }); tr.addEventListener('pointermove', (e) => tr._d && at(e)); tr.addEventListener('pointerup', () => { tr._d = false; sound('ui_click'); }); paint(); row._d = [lb, desc]; return row; };
      const seg = (k, lb, opts, desc) => { const g = h('div.seg'), row = h('div.row', { 'data-f': '', tabIndex: 0, role: 'slider', 'aria-label': t(lb) }, h('span', t(lb)), g);
        const paint = () => { g.replaceChildren(...opts.map(([v, l]) => h(v === S[k] ? 'span.on' : 'span', { onclick: () => { sound('ui_click'); settings.set(k, v); paint(); help(row); } }, l))); row.setAttribute('aria-valuetext', opts.find((o) => o[0] === S[k])?.[1] || ''); };
        row._step = (s) => { const i = opts.findIndex((o) => o[0] === S[k]); settings.set(k, opts[clamp(i + s, 0, opts.length - 1)][0]); paint(); help(row); }; row._flip = opts.length === 2; row._paint = paint; paint(); row._d = [lb, desc]; return row; };
      const yes = (k, lb, desc) => seg(k, lb, [[false, t('off')], [true, t('on')]], desc);
      const tog = (k, lb) => seg(k, lb, [[false, t('hold')], [true, t('toggle')]], 'set.holdToggle.d');
      const TABS = {
        video: () => [seg('quality', 'set.quality', ['low', 'medium', 'high', 'ultra'].map((q) => [q, t(`q.${q}`)]), 'set.quality.d'), ...(S.quality === 'low' || ctx.input.useTouch ? [seg('phoneDetail', 'set.rich', [['auto', t('auto')], ['off', t('off')], ['on', t('on')]], 'set.rich.d')] : []), slider('renderScale', 'set.scale', .5, 1.5, .05, pc, 'set.scale.d'), slider('fov', 'set.fov', 80, 120, 1, (v) => t('deg', { n: v }), 'set.fov.d'), yes('dynamicResolution', 'set.dynres', 'set.dynres.d'), yes('motionBlur', 'set.blur', 'set.blur.d'), yes('slowmo', 'set.slowmo', 'set.slowmo.d'), yes('reducedMotion', 'set.motion', 'set.motion.d')],
        input: () => [slider('sensitivity', 'set.sens', .1, 4, .05, (v) => num(+v.toFixed(2)), 'set.sens.d'), slider('adsSensitivity', 'set.ads', .3, 2, .05, (v) => num(+v.toFixed(2)), 'set.ads.d'), yes('invertY', 'set.invert', 'set.invert.d'), tog('adsToggle', 'set.adsToggle'), tog('crouchToggle', 'set.crouchToggle'), yes('autoSprint', 'set.autoSprint', 'set.autoSprint.d')],
        audio: () => [['volume', 'master'], ['sfxVolume', 'sfx'], ['musicVolume', 'music']].map(([k, l]) => slider(k, `set.${l}`, 0, 1, .05, pc, 'set.volume.d')).concat(yes('muted', 'set.mute', 'set.mute.d')),
        hud: () => [seg('crosshair', 'set.crosshair', ['lines', 'dot', 'ring', 'off'].map((q) => [q, t(`x.${q}`)]), 'set.crosshair.d'), seg('crosshairColor', 'set.crossColor', ['foam', 'friend', 'amber', 'cyan'].map((q) => [q, t(`xc.${q}`)]), 'set.crosshair.d'), seg('palette', 'set.palette', Object.keys(PALETTES).map((q) => [q, t(`p.${q}`)]), 'set.palette.d'), slider('hudScale', 'set.hudScale', .8, 1.3, .05, pc, 'set.hudScale.d'), seg('language', 'set.language', LANGUAGES, 'set.language.d')],
      };
      const help = (row) => { if (!row?._d) return; text(hd, t(row._d[0])); text(hp, t(row._d[1])); pv.replaceChildren(...(/rosshair|rossColor/.test(row._d[0]) ? [h('div.pv-x', h(`div.cross.${S.crosshair}`, h('i', { style: 'transform:translate(-50%,-14px) translateY(-100%)' }), h('i', { style: 'transform:translate(-50%,14px)' }), h('i', { style: 'transform:translate(-14px,-50%) translateX(-100%)' }), h('i', { style: 'transform:translate(14px,-50%)' }), h('u'), h('s', { style: 'transform:translate(-50%,-50%) scale(.34)' })))] : row._d[0] === 'set.palette' ? [h('div.pv-p', ['friend', 'hostile', 'amber'].map((c, i) => h('div', h('i', { style: `background:var(--${c})` }), t(['p.you', 'p.hostile', 'p.objective'][i]))))] : row._d[0] === 'set.quality' && settings.needsRestart ? [h('p.warn', t('set.restart'))] : [])); };
      screen_help = help; let tab = data?.tab || 'video';
      const go = (id, focus) => { tab = id; for (const b of tabs.children) { flag(b, 'on', b.dataset.id === id); } rows.replaceChildren(...TABS[id]()); help(rows.firstChild); data = { ...data, tab: id }; if (focus) rows.firstChild.focus(); };
      for (const id of Object.keys(TABS)) tabs.append(h('button', { type: 'button', 'data-f': '', 'data-id': id, onclick: () => { sound('ui_click'); go(id); }, onfocus: (e) => { if (!e.target.matches(':hover') && tab !== id) go(id); } }, t(`set.${id}`)));
      go(tab); first = () => rows.children[data?.row ?? 0] || rows.firstChild;
      return h('section.settings', h('h2', t('set.title')), tabs, rows, h('aside', hd, hp, pv), foot(nav(), [['←', '→'], t('change')], back()), h('button.rst', { type: 'button', 'data-f': '', onclick: () => { settings.reset(); go(tab); } }, t('set.reset')));
    },
    controls() {
      if (ctx.input.useTouch) return h('section.controls', h('h2', t('ctl.title')), h('div.cols', [['move', ['walk', 'sprint', 'jump', 'crouch', 'prone', 'look']], ['fight', ['fire', 'ads', 'reload', 'melee', 'swap', 'launcher', 'seat']], ['boom', ['tactical', 'detonate', 'sequence', 'grenade']]].map(([g, r]) => h('div', h('h4', t(`ctl.${g}`)), r.map((l) => h('div.cr', h('span', t(g === 'boom' && has(`touch.${l}`) && l !== 'detonate' ? `touch.${l}` : `c.${l}`)), h('div', t(`touch.how.${l}`))))))), btn('big', t('back'), () => api.back()), foot(back()));
      const M = t('k.mouse'), G = [['move', [['c.walk', ['W', 'A', 'S', 'D']], ['c.sprint', [t('k.shift')]], ['c.tac', [t('k.shift'), t('k.shift')]], ['c.jump', [t('k.space')]], ['c.crouch', ['C']], ['c.prone', ['Z']], ['c.look', [M]]]], ['fight', [['c.fire', [t('k.lmb')]], ['c.ads', [t('k.rmb')]], ['c.breath', [t('k.shift')]], ['c.reload', ['R']], ['c.mode', ['B']], ['c.swap', ['Q', t('k.wheel')]], ['c.slot', ['1', '2']], ['c.launcher', ['3', 'H']], ['c.melee', ['V']], ['c.tactical', ['G', '4']], ['c.detonate', ['X']], ['c.sequence', ['X', t('k.hold')]], ['c.dethand', [t('k.rmb')]], ['c.grenade', ['T', t('k.m5')]]]], ['other', [['c.interact', ['F']], ['c.seat', ['E']], ['c.inspect', ['I']], ['c.recon', ['5']], ['c.strike', ['6']], ['c.score', [t('k.tab')]], ['c.mute', ['M']], ['c.pause', [t('k.esc')]]]]];
      return h('section.controls', h('h2', t('ctl.title')), h('div.cols', G.map(([g, r]) => h('div', h('h4', t(`ctl.${g}`)), r.map(([l, k]) => h('div.cr', h('span', t(l)), h('div', kbd(...k.map(cap)))))))), btn('big', t('back'), () => api.back()), foot(back()));
    },
    summary() {
      const s = data, res = h(`h2.${s.result}`, t(s.mode === 'mission' ? 'end.mission' : `end.${s.result}`)), xpI = h('i'), xpG = h('i.g'), xpR = h('b'), xpN = h('span'), xpT = h('b.xp-t');
      const medals = Object.entries(s.medals).sort((a, b) => b[1] - a[1]).slice(0, 8), a = profile.at(s.xpFrom), b = profile.at(s.xpTo), span = b.rank - a.rank;
      const step = (k) => { const e = inOut(k), xp = lerp(s.xpFrom, s.xpTo, e), q = profile.at(xp); xpI.style.transform = `scaleX(${q.k.toFixed(4)})`; text(xpR, t('level', { n: q.rank })); text(xpN, t('level.next', { n: Math.max(0, Math.round(q.need - q.into)), m: q.rank + 1 })); text(xpT, `+${t('xp', { n: Math.round((s.xpTo - s.xpFrom) * e) })}`); if (q.rank > a.rank) show(up, true); };
      const up = h('em.up.off', t('end.up')), tw = new Tween(1.6 + span * .5, step); tweens.push(tw); xpG.style.transform = `scaleX(${a.k.toFixed(4)})`; if (S.reducedMotion) step(1); else tw.play(.35);
      return h('section.summary', h('header', res, h('p.sub', `${t(`mode.${s.mode}`)}, ${t(`diff.${s.difficulty}`)}`, h('b', s.mode === 'holdout' ? t('end.r.holdout', { n: s.wave, m: s.waves }) : s.mode === 'mission' ? '' : t('end.r.score', { a: s.you, b: s.them }))), s.record && h('em.rec', t('end.record'))),
        h('div.s-main', h('div.s-score', h('b', num(s.score)), h('span', t('end.score'))), h('div.s-grid', stat('end.kills', num(s.kills)), stat('end.deaths', num(s.deaths)), stat('end.streak', num(s.bestStreak)), stat('end.time', clock(s.time)), stat('end.acc', pct(s.accuracy), t('end.shots', { a: s.hits, b: s.shots }), s.accuracy), stat('end.head', num(s.headshots), s.kills ? t('end.of', { n: pct(s.headshots / s.kills) }) : '', s.kills ? s.headshots / s.kills : 0)),
          s.weapon && h('div.s-wp', h('span', { html: weaponSvg(s.weapon) }), h('div', h('b', has(`w.${s.weapon.id}`) ? t(`w.${s.weapon.id}`) : s.weapon.name), h('em', t('end.weapon'))))),
        h('div.s-medals', h('h4', t('end.medals')), medals.length ? h('div.mm', medals.map(([id, n]) => h('div.mdl', { title: t(`m.${id}.d`) }, h('i', { html: icon(id) }), h('b', t(`m.${id}`)), h('span', `×${num(n)}`)))) : h('p', t('end.nomedals'))),
        h('div.s-xp', h('div.x-row', xpR, up, xpN, xpT), h('div.xp', xpI, xpG), h('div.x-parts', s.parts.map(([k, v]) => h('span', t(`end.xp.${k}`), h('b', `+${num(v)}`))))),
        h('div.s-btn', btn('big', t('end.again'), () => actions.again()), btn('big.ghost', t('end.menu'), () => actions.quit())), foot([['←', '→'], t('move')], ok()));
    },
    lock() { return h('section.lock', { onclick: () => actions.resume() }, h('div', h('span.emblem', { html: mark }), h('h2', t('lock.title')), h('p', t('lock.sub')))); },
  };
  const stat = (k, v, sub, bar) => h('div.fig', h('b', v), h('span', t(k)), bar != null && h('div.track', h('i', { style: `transform:scaleX(${clamp(bar)})` })), sub && h('em', sub));
  const pct = (v) => t('pct', { n: Math.round((v || 0) * 100) });
  const sp = () => ctx.level.enemySpawns.map((q) => q.position || q), home = () => ctx.level.playerSpawns.map((q) => q.position || q);
  const planMarks = {
    holdout(g, at, r) { const [hx, hy] = at(home()[0].x, home()[0].z); g.lineWidth = 1.6 * r; for (const s of sp()) { const [x, y] = at(s.x, s.z), a = Math.atan2(hy - y, hx - x), L = Math.min(Math.hypot(hx - x, hy - y) * .42, 70 * r), ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L; g.strokeStyle = g.fillStyle = colors.hostile; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); g.beginPath(); g.moveTo(ex + Math.cos(a) * 7 * r, ey + Math.sin(a) * 7 * r); g.lineTo(ex + Math.cos(a + 2.2) * 6 * r, ey + Math.sin(a + 2.2) * 6 * r); g.lineTo(ex + Math.cos(a - 2.2) * 6 * r, ey + Math.sin(a - 2.2) * 6 * r); g.fill(); g.beginPath(); g.arc(x, y, 3.2 * r, 0, 7); g.fill(); } g.fillStyle = colors.friend; g.beginPath(); g.arc(hx, hy, 6 * r, 0, 7); g.fill(); g.strokeStyle = colors.friend; g.beginPath(); g.arc(hx, hy, 12 * r, 0, 7); g.stroke(); },
    skirmish(g, at, r) { sp().forEach((s, i) => { for (let k = 0; k < 2; k++) { const [x, y] = at(s.x * (.9 - k * .45) + Math.sin(i * 5 + k * 2) * 7, s.z * (.9 - k * .5) + Math.cos(i * 3 + k) * 6); g.fillStyle = colors.hostile; g.beginPath(); g.arc(x, y, 4 * r, 0, 7); g.fill(); } }); const [x, y] = at(home()[0].x * .4, home()[0].z * .4); g.fillStyle = colors.friend; g.beginPath(); g.arc(x, y, 6 * r, 0, 7); g.fill(); },
    anchorage(g, at, r, k) { const Z = ctx.match?.zones || []; g.lineWidth = 2 * r; Z.forEach((z, i) => { const [x, y] = at(z.x, z.z), q = i === 0; g.strokeStyle = g.fillStyle = colors.amber; g.globalAlpha = q ? .3 : .12; g.beginPath(); g.arc(x, y, Math.max(6 * k, 11 * r), 0, 7); g.fill(); g.globalAlpha = q ? 1 : .55; g.stroke(); g.globalAlpha = 1; if (i) { const [a, b] = at(Z[i - 1].x, Z[i - 1].z); g.setLineDash([4 * r, 5 * r]); g.globalAlpha = .5; g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; } }); },
  };
  let first = null, screen_help = null; const post = []; const after = (f) => post.push(f);

  function render(focusIx) {
    for (const w of tweens) w.stop(); tweens = []; water = first = screen_help = null; post.length = 0; screen = screens[name](); host.replaceChildren(screen); el.className = `menus on-${name}`; el._on = true; for (const f of post) f();
    const fs = focusables(), e = focusIx != null ? fs[focusIx] : first?.() || fs[0]; e?.focus({ preventScroll: true }); if (e) focused(e);
  }
  function focused(e) { settle(e); const d = host.querySelector('.desc'); if (d && e._d) text(d, e._d); if (e._d && Array.isArray(e._d)) screen_help?.(e); }
  host.addEventListener('focusin', (e) => { const f = e.target.closest?.('[data-f]'); if (f) { focused(f); f.scrollIntoView({ block: 'nearest' }); } });
  host.addEventListener('pointerover', (e) => { const f = e.target.closest?.('[data-f]'); if (f && document.activeElement !== f && !e.buttons && name !== 'loadout') { f.focus({ preventScroll: true }); sound('ui_hover'); } });
  // Moves focus to the nearest control in a direction; left and right first adjust the focused control.
  function dir(dx, dy) {
    const cur = document.activeElement?.closest?.('[data-f]'), all = focusables(); if (!cur || !host.contains(cur)) { all[0]?.focus(); return; }
    if (dx && cur._step) { cur._step(dx); sound('ui_click'); return; }
    const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = 1e9;
    for (const e of all) { if (e === cur) continue; const b = e.getBoundingClientRect(), gx = dx ? (dx > 0 ? b.left - a.right : a.left - b.right) : 0, gy = dy ? (dy > 0 ? b.top - a.bottom : a.top - b.bottom) : 0; if ((dx ? gx : gy) < -4) continue; const ox = Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right)), oy = Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)); const s = dx ? Math.max(0, gx) + oy * 4 + Math.abs(b.top + b.height / 2 - ay) * .3 : Math.max(0, gy) + ox * 4 + Math.abs(b.left + b.width / 2 - ax) * .1; if (s < bs) { bs = s; best = e; } }
    if (best) { best.focus(); sound('ui_hover'); } else if (dy) { const col = all.filter((e) => e.parentNode === cur.parentNode); if (col.length > 1 && (dy > 0 ? cur === col.at(-1) : cur === col[0])) { col[dy > 0 ? 0 : col.length - 1].focus(); sound('ui_hover'); } }
  }
  const activate = () => { const e = document.activeElement; if (!e || !host.contains(e)) { focusables()[0]?.focus(); return; } if (e.tagName === 'BUTTON') e.click(); else if (e._flip) e._step(e.querySelector('.seg').lastChild.classList.contains('on') ? -1 : 1); else if (name === 'play') actions.deploy(); };
  let padT = 0, held = false, padPrev = [];
  const api = {
    el, get name() { return name; },
    open(n, d, { root = false } = {}) { if (root || !name) stack = []; else stack.push([name, data, focusables().indexOf(document.activeElement)]); name = n; data = d ?? null; actions.changed(n); render(); },
    back() { const p = stack.pop(); if (!p) { if (name === 'pause') actions.resume(); return; } sound('ui_back'); [name, data] = p; actions.changed(name); render(Math.max(0, p[2])); },
    close() { for (const w of tweens) w.stop(); tweens = []; name = null; stack = []; screen = null; host.replaceChildren(); el.className = 'menus off'; el._on = false; },
    key(e) { const c = e.code; const D = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[c]; if (D) { e.preventDefault(); dir(...D); } else if (c === 'Escape' && !e.repeat) { e.preventDefault(); api.back(); } else if ((c === 'Enter' || c === 'Space' || c === 'NumpadEnter') && !e.repeat) { e.preventDefault(); if (name === 'lock') actions.resume(); else activate(); } },
    pad(dt) { const g = navigator.getGamepads?.()?.find?.((q) => q?.connected); if (!g) return null; const b = g.buttons.map((q) => q.pressed), hit = (i) => b[i] && !padPrev[i]; const x = (b[15] ? 1 : 0) - (b[14] ? 1 : 0) || (Math.abs(g.axes[0]) > .55 ? Math.sign(g.axes[0]) : 0), y = (b[13] ? 1 : 0) - (b[12] ? 1 : 0) || (Math.abs(g.axes[1]) > .55 ? Math.sign(g.axes[1]) : 0); const start = hit(9); if (name) { if (!x && !y) held = false; else if (!held) { held = true; padT = .34; dir(y ? 0 : x, y); } else if ((padT -= dt) <= 0) { padT = .11; dir(y ? 0 : x, y); } if (hit(0)) activate(); if (hit(1)) api.back(); } padPrev = b; return start; },
    refresh() { if (!name) return; const i = focusables().indexOf(document.activeElement); render(Math.max(0, i)); },
    relayout() { if (name === 'play' || name === 'pause') api.refresh(); else { const a = document.activeElement; if (a && host.contains(a)) settle(a); } },
  };
  onLang(() => api.refresh());
  return api;
}
