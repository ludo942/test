// Low tier shadow stand-ins: a few boxes and bars that throw the same shadow as the modelled prop. Local origins and headings are those of the props.
import { wheelSpots } from './cars.js';

const HP = Math.PI / 2;
export const car = (b, spec) => wheels(b, wheelSpots(spec));
export const post = (b, h = 4.1, twin = true) => { b.shadowBox(.42, .6, .42, [0, 0, 0]); b.shadowBox(.15, h - .5, .15, [0, .6, 0]); if (twin) b.shadowBox(1, .07, .07, [0, h - .72, 0]); for (const s of twin ? [-.5, 0, .5] : [0]) b.shadowBox(.34, .46, .34, [s, s ? h - .42 : h, 0]); };
export const column = (b) => { const r = (R, y, h) => { for (const a of [0, HP / 2]) b.shadowBox(R * 1.72, h, R * 1.72, [0, y, 0], { ry: a }); }; r(6, 0, .5); r(4.8, .5, 2); b.shadowBox(4.1, 4, 4.1, [0, 2.5, 0]); b.shadowBox(4.8, .4, 4.8, [0, 6.4, 0]); r(1.62, 6.8, 9); r(1.42, 15.8, 9.6); b.shadowBox(3.6, .9, 3.6, [0, 25.2, 0]); b.shadowBox(.7, 6, .7, [0, 26, 0]); b.shadowBox(3.4, .7, .2, [0, 31, -.4]); };
export const metroGate = (b, L, w) => { const W = w / 2 + .12; for (const s of [-1, 1]) { b.shadowBox(L + .3, .34, .24, [L / 2, 0, s * W]); b.shadowBox(L, .07, .05, [L / 2, 1.13, s * W]); b.shadowBox(L, .05, .03, [L / 2, .7, s * W]); for (let i = 0; i <= 6; i++) b.shadowBox(.05, .84, .05, [i * L / 6, .32, s * W]); b.shadowBox(.13, 3.5, .13, [0, 0, s * W]); b.shadowBar([0, 3.45, s * W], [-.8, 3.6, s * W * .84], .12); } b.shadowBox(.24, .34, w + .4, [L + .12, 0, 0]); b.shadowBox(.05, .07, w, [L + .12, 1.13, 0]); b.shadowBox(.08, .62, w, [.1, 2.62, 0]); };
export const scooter = (b) => { b.shadowBox(.3, .42, 1, [0, .36, .3]); b.shadowBox(.36, .66, .1, [0, .26, -.5]); for (const z of [-.72, .56]) b.shadowBox(.1, .44, .44, [0, .02, z]); b.shadowBox(.62, .05, .05, [0, 1.02, -.5]); };
export const crate = (b, w, h, d) => b.shadowBox(w - .02, h, d - .02, [0, 0, 0]);
// the body boxes come from the car itself
export const wheels = (b, at) => { for (const [x, r, z] of at) b.shadowBox(.2, r * 1.8, r * 1.8, [x, .02, z]); };
