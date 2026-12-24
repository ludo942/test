import { setLang } from './strings.js';
// Single source for user settings. Stored under blacktide.settings, mirrored into ctx.settings, applied live.
const KEY = 'blacktide.settings';
export const DEFAULTS = { quality: 'high', renderScale: 1, fov: 97, sensitivity: 1, adsSensitivity: 1, invertY: false, volume: .8, sfxVolume: 1, musicVolume: .7, voiceVolume: 1, crosshair: 'lines', crosshairColor: 'foam', palette: 'default', reducedMotion: false, hudScale: 1, language: 'en', mode: 'holdout', difficulty: 'regular', primary: 'kestrel', secondary: 'marten' };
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
  const forced = ctx.params.get('q'); Object.assign(s, base, saved); if (forced) s.quality = forced; if (ctx.params.get('lang')) s.language = ctx.params.get('lang');
  const save = () => { const o = {}; for (const k in DEFAULTS) o[k] = s[k]; if (forced && saved.quality) o.quality = saved.quality; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* ignored */ } };
  const root = document.documentElement; let basePR = 0, applied = s.quality;
  const apply = {
    quality() { if (ctx.pipeline?.setQuality) ctx.pipeline.setQuality(s.quality); if (ctx.pipeline) ctx.lighting?.setQuality?.(s.quality); },
    renderScale() { const r = ctx.renderer; if (!r) return; if (ctx.pipeline.setScale) return ctx.pipeline.setScale(s.renderScale); basePR ||= r.getPixelRatio(); const v = basePR * s.renderScale; if (Math.abs(r.getPixelRatio() - v) > .001) { r.setPixelRatio(v); ctx.pipeline.resize(innerWidth, innerHeight); } },
    fov() { ctx.baseFov = 2 * Math.atan(Math.tan(s.fov * Math.PI / 360) * 9 / 16) * 180 / Math.PI; },
    volume() { const a = ctx.audio; if (!a) return; a.setVolume(s.volume); a.setBus?.('sfx', s.sfxVolume); a.setBus?.('music', s.musicVolume); a.setBus?.('voice', s.voiceVolume); },
    palette() { Object.assign(colors, PALETTES[s.palette] || PALETTES.default); for (const k of ['friend', 'hostile', 'amber']) root.style.setProperty('--' + k, colors[k]); },
    crosshairColor() { root.style.setProperty('--cross', colors[s.crosshairColor] || colors.foam); },
    hudScale() { root.style.setProperty('--ui', s.hudScale); },
    reducedMotion() { root.classList.toggle('calm', !!s.reducedMotion); },
    language() { setLang(s.language); },
  };
  apply.sfxVolume = apply.musicVolume = apply.voiceVolume = apply.volume;
  const api = {
    set(k, v) { if (s[k] === v) return; s[k] = v; apply[k]?.(); if (k === 'palette') apply.crosshairColor(); save(); ctx.events.emit('settings:change', { key: k, value: v }); },
    applyAll() { for (const k of ['renderScale', 'fov', 'volume', 'palette', 'crosshairColor', 'hudScale', 'reducedMotion', 'language']) apply[k](); },
    reset() { for (const k in DEFAULTS) if (!['mode', 'difficulty', 'primary', 'secondary', 'language'].includes(k)) api.set(k, base[k]); },
    get needsRestart() { return s.quality !== applied && !ctx.pipeline?.setQuality; },
    // The look axis has no invert hook in the input layer, so mirrored movement is added back here.
    frame() { ctx.input.sensitivity = 1 + (s.adsSensitivity - 1) * (ctx.player?.ads || 0); },
  };
  addEventListener('mousemove', (e) => { if (s.invertY && ctx.input.enabled && !ctx.player?.handlesInvertY && document.pointerLockElement === ctx.canvas) ctx.input.dy -= 2 * e.movementY; });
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
