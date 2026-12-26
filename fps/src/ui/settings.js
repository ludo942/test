import { setLang } from './strings.js';
import { prefersTouch } from './touch.js';
import { WEAPONS } from '../weapons/defs.js';
// Single source for user settings. Stored under blacktide.settings, mirrored into ctx.settings, applied live.
const KEY = 'blacktide.settings';
export const DEFAULTS = { touchInit: false, quality: 'high', renderScale: 1, fov: 97, sensitivity: 1, adsSensitivity: 1, invertY: false, adsToggle: false, crouchToggle: false, autoSprint: false, phoneDetail: 'auto', motionBlur: true, dynamicResolution: true, volume: .8, sfxVolume: 1, musicVolume: .7, crosshair: 'lines', crosshairColor: 'foam', palette: 'default', reducedMotion: false, hudScale: 1, language: 'en', mode: 'holdout', difficulty: 'regular', primary: 'kestrel', secondary: 'marten', tactical: 'c4', slowmo: true, muted: false };
// Slot two takes a sidearm or a launcher; everything else is a primary.
export const isSecondary = (d) => !!d?.launcher || /sidearm|pistol/i.test(d?.class || '');
export const PALETTES = {
  default: { friend: '#46e3a6', hostile: '#ff5145', amber: '#ffba3f' },
  deutan: { friend: '#58b8ff', hostile: '#ff8a1c', amber: '#fff06b' },
  protan: { friend: '#4fc3ff', hostile: '#ffa51f', amber: '#fff9c2' },
  tritan: { friend: '#34e0e0', hostile: '#ff4470', amber: '#ffffff' },
};
export const colors = { ...PALETTES.default, foam: '#eef4f0', cyan: '#6fe8ff', ink: '#071013' };
export function createSettings(ctx) {
  const s = ctx.settings; let saved = {}; try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* storage blocked: session-only settings */ }
  const base = { ...DEFAULTS, language: (navigator.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en', reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches };
  // Phones start light, with tap-to-crouch. Applied once over settings saved before touch controls existed.
  const phone = prefersTouch() || ctx.params.has('touch'), light = { quality: 'low', crouchToggle: true, touchInit: true };
  if (phone) { Object.assign(base, light); if (!saved.touchInit) Object.assign(saved, light); }
  const forced = ctx.params.get('q'); Object.assign(s, base, saved); if (forced) s.quality = forced; if (ctx.params.get('lang')) s.language = ctx.params.get('lang');
  // A save can name a weapon that no longer exists or sits in the other slot now.
  if (!WEAPONS[s.primary] || isSecondary(WEAPONS[s.primary])) s.primary = DEFAULTS.primary; if (!WEAPONS[s.secondary] || !isSecondary(WEAPONS[s.secondary])) s.secondary = DEFAULTS.secondary; if (!['c4', 'frag'].includes(s.tactical)) s.tactical = DEFAULTS.tactical;
  const save = () => { const o = {}; for (const k in DEFAULTS) o[k] = s[k]; if (forced && saved.quality) o.quality = saved.quality; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* ignored */ } };
  const root = document.documentElement; let basePR = 0, applied = s.quality;
  const apply = {
    quality() { ctx.pipeline?.setQuality?.(s.quality); },
    phoneDetail() { ctx.pipeline?.rich?.choose(); },
    renderScale() { const r = ctx.renderer; if (!r) return; if (ctx.pipeline.setScale) return ctx.pipeline.setScale(s.renderScale); basePR ||= r.getPixelRatio(); const v = basePR * s.renderScale; if (Math.abs(r.getPixelRatio() - v) > .001) { r.setPixelRatio(v); ctx.pipeline.resize(innerWidth, innerHeight); } },
    fov() { ctx.baseFov = 2 * Math.atan(Math.tan(s.fov * Math.PI / 360) * 9 / 16) * 180 / Math.PI; },
    volume() { const a = ctx.audio; if (!a) return; a.setVolume(s.volume); if (a.setBusVolume) { for (const b of ['weapon', 'enemy', 'world', 'foley', 'amb', 'self']) a.setBusVolume(b, s.sfxVolume); a.setBusVolume('music', s.musicVolume); } apply.muted(); },
    muted() { const a = ctx.audio; if (!a) return; if (a.setMuted) a.setMuted(!!s.muted); else a.setVolume(s.muted ? 0 : s.volume); },
    palette() { Object.assign(colors, PALETTES[s.palette] || PALETTES.default); for (const k of ['friend', 'hostile', 'amber']) root.style.setProperty('--' + k, colors[k]); },
    crosshairColor() { root.style.setProperty('--cross', colors[s.crosshairColor] || colors.foam); },
    hudScale() { root.style.setProperty('--ui', s.hudScale); },
    reducedMotion() { root.classList.toggle('calm', !!s.reducedMotion); },
    language() { setLang(s.language); },
  };
  apply.sfxVolume = apply.musicVolume = apply.volume;
  const api = {
    set(k, v) { if (s[k] === v) return; s[k] = v; apply[k]?.(); if (k === 'palette') apply.crosshairColor(); save(); ctx.events.emit('settings:change', { key: k, value: v }); },
    applyAll() { for (const k of ['renderScale', 'fov', 'volume', 'palette', 'crosshairColor', 'hudScale', 'reducedMotion', 'language']) apply[k](); },
    reset() { for (const k in DEFAULTS) if (!['mode', 'difficulty', 'primary', 'secondary', 'tactical', 'language'].includes(k)) api.set(k, base[k]); },
    get needsRestart() { return s.quality !== applied && !ctx.pipeline?.setQuality; },
    frame() { ctx.input.sensitivity = 1 + (s.adsSensitivity - 1) * (ctx.player?.ads || 0); },
  };
  apply.palette(); apply.crosshairColor(); apply.hudScale(); apply.reducedMotion(); apply.language(); apply.fov();
  return api;
}
// Career totals live next to the settings but in their own key.
const PKEY = 'blacktide.profile', need = (r) => 900 + r * 350;
export function createProfile() {
  let p = { xp: 0, best: {}, matches: 0 }; try { p = { ...p, ...JSON.parse(localStorage.getItem(PKEY) || '{}') }; } catch { /* ignored */ }
  const at = (xp) => { let r = 1; while (xp >= need(r)) { xp -= need(r); r++; } return { rank: r, into: xp, need: need(r), k: xp / need(r) }; };
  return { data: p, at, get rank() { return at(p.xp); },
    add(xp, id, best) { const before = p.xp; p.xp += xp; p.matches++; const record = best > (p.best[id] ?? 0); if (record) p.best[id] = best; try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch { /* ignored */ } return { before, after: p.xp, record }; } };
}
