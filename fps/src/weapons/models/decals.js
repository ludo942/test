import * as THREE from 'three';
import { makeRng } from '../../core/rng.js';
// Laser-etched markings: one atlas per weapon, one quad batch per moving part.
const ICON = {
  chevrons: (x, h) => { for (let i = 0; i < 3; i++) { x.beginPath(); const o = i * h * .5; x.moveTo(o + h * .4, 0); x.lineTo(o, h / 2); x.lineTo(o + h * .4, h); x.lineTo(o + h * .62, h); x.lineTo(o + h * .22, h / 2); x.lineTo(o + h * .62, 0); x.fill(); } return h * 1.7; },
  laser: (x, h) => { x.beginPath(); x.moveTo(h * .56, 0); x.lineTo(h * 1.12, h); x.lineTo(0, h); x.closePath(); x.lineWidth = h * .08; x.stroke(); x.beginPath(); x.arc(h * .56, h * .66, h * .1, 0, 7); x.fill(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.beginPath(); x.moveTo(h * .56 + Math.cos(a) * h * .15, h * .66 + Math.sin(a) * h * .15); x.lineTo(h * .56 + Math.cos(a) * h * .25, h * .66 + Math.sin(a) * h * .25); x.lineWidth = h * .04; x.stroke(); } return h * 1.12; },
  mark: (x, h) => { x.lineWidth = h * .1; x.beginPath(); x.arc(h / 2, h / 2, h * .44, 0, 7); x.stroke(); x.beginPath(); x.moveTo(h * .2, h * .62); x.quadraticCurveTo(h * .35, h * .4, h * .5, h * .62); x.quadraticCurveTo(h * .65, h * .84, h * .8, h * .62); x.stroke(); x.fillRect(h * .45, h * .14, h * .1, h * .34); return h; },
};
export function buildDecals(list, seed = 5) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), rng = makeRng(seed); x.fillStyle = x.strokeStyle = '#fff'; let px = 4, py = 4, row = 0; const groups = {};
  for (const d of list) { const H = Math.round(THREE.MathUtils.clamp(d.h * 9, 22, 84)); x.font = `600 ${H}px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif`; const w0 = d.icon ? H * 1.8 : x.measureText(d.t).width + H * .06 * d.t.length, W = Math.ceil(w0) + 6; if (px + W > S - 4) { px = 4; py += row + 6; row = 0; }
    x.save(); x.translate(px + 2, py); let w = W; if (d.icon) w = ICON[d.icon](x, H) + 6; else { x.textBaseline = 'alphabetic'; x.letterSpacing = `${H * .06}px`; x.fillText(d.t, 0, H * .86); } x.restore();
    const k = d.h / H, hw = w * k / 2, hh = d.h / 2, s = d.s === 'L' ? -1 : 1, X = s * ((d.d ?? 15.35) + .06), q = [[-hw, -hh, px, py + H], [hw, -hh, px + w, py + H], [hw, hh, px + w, py], [-hw, hh, px, py]], g = groups[d.part || 'body'] ||= { p: [], n: [], u: [], i: [] }, b = g.p.length / 3;
    for (const v of q) { if (d.s === 'T') { g.p.push(v[0] * .001, d.v * .001, -(d.u + v[1]) * .001); g.n.push(0, 1, 0); } else { g.p.push(X * .001, (d.v + v[1]) * .001, (-d.u - s * v[0]) * .001); g.n.push(s, 0, 0); } g.u.push(v[2] / S, 1 - v[3] / S); } g.i.push(b, b + 1, b + 2, b, b + 2, b + 3); px += W + 8; row = Math.max(row, H); }
  const im = x.getImageData(0, 0, S, S); for (let i = 3; i < im.data.length; i += 4) if (im.data[i]) im.data[i] *= .55 + rng() * .4; x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, color: 0x8f9394, roughness: .55, metalness: .15, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const out = {}; for (const k in groups) { const g = groups[k], G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); G.setIndex(g.i); out[k] = new THREE.Mesh(G, m); out[k].receiveShadow = true; }
  return out;
}
