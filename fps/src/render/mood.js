import * as THREE from 'three';
const dir = (az, el) => { const a = THREE.MathUtils.degToRad(az), e = THREE.MathUtils.degToRad(el); return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); };
// Everything that changes with the time of day. Light colours are linear; `key` is the one shadow-casting light (sun or moon).
export const MOODS = {
  dusk: { night: 0, key: { dir: dir(115, 25), color: null, intensity: 10 }, fog: { density: .0018, height: 13, sun: .5, indoor: 8, anisotropy: .72, ambient: [.26, .30, .37] },
    ev: [1.18, .42, .8, 6.5], bloom: .055, vignette: .42, toe: 0, streaks: 0, rim: 0, view: { rim: 2.2, fill: 1.8, env: 1.35, rimColor: 0xbcd4ff, fillColor: 0xffd9b0 } },
  night: { night: 1, key: { dir: dir(214, 44), color: [.56, .74, 1], intensity: 1.35 }, fog: { density: .0030, height: 16, sun: .22, indoor: 1, anisotropy: .55, ambient: [.014, .020, .038] },
    ev: [.92, .42, 1.7, 4.6], bloom: .075, vignette: .30, toe: .125, streaks: 1, rim: .055, view: { rim: .75, fill: .55, env: 1.5, rimColor: 0x9fc0ff, fillColor: 0xffdcb8 } },
};
