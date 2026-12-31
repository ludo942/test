import { slug } from './strings.js';
// Weapon outlines, muzzle to the right, in a 160 x 48 box.
const W = {
  rifle: 'M4 17 26 15 40 16V22L30 23 22 25 10 31H4ZM40 14H88V25H72L70 27H42L40 24ZM44 11.4H122V13.2H44ZM52 4H66L68 6V11H50V6ZM89 14.4H123V22.6H89ZM93 17H100V19.4H93ZM104 17H111V19.4H104ZM114 17H120V19.4H114ZM123 17H139V15.4H151V21.2H139V19.8H123ZM71 26H82C83 33 86 39 89 43L78 46C74 40 71 33 71 26ZM49 28H58L55 43H45ZM59 28H69V33.6H59ZM60.6 29.4H67.4V32H60.6ZM102 23H108L107 32H101ZM115 8.6H118V12H115Z',
  smg: 'M16 16H40V19H20V30H16ZM40 13H96V25H80L78 27H42L40 24ZM46 10.4H104V12.4H46ZM60 5H72V10H60ZM97 14.5H114V22.5H97ZM100 17H105V19.4H100ZM108 17H112V19.4H108ZM114 16.6H128V20.6H114ZM76 27H86L87 46H77ZM52 28H61L58 43H48ZM62 28H73V33.6H62ZM63.6 29.4H71.4V32H63.6ZM99 23H105V33H99Z',
  shotgun: 'M4 20 36 15 48 15V23L36 25 14 34H4ZM48 13H84V25H50L48 23ZM84 13H152V16.4H84ZM84 18.4H146V21.6H84ZM96 17.4H124V25.4H96ZM99 19.6H101V24H99ZM104 19.6H106V24H104ZM109 19.6H111V24H109ZM114 19.6H116V24H114ZM119 19.6H121V24H119ZM148 10.6H151V13H148ZM52 26H62L56 38H47ZM62 26H74V31.6H62ZM63.6 27.4H72.4V30H63.6Z',
  sniper: 'M2 18 28 15 44 16V24L28 25 14 32H2ZM44 15H86V24H44ZM52 12H78V14H52ZM46 4.4H56V11H46ZM56 5.6H76V9.8H56ZM76 3H88V12.4H76ZM86 16H112V22.6H86ZM112 17H147V19.8H112ZM147 15.4H157V21.4H147ZM70 24H81L79 36H69ZM52 25H61L56 40H47ZM98 22.6H101L95 40H92ZM102 22.6H105L112 40H109Z',
  lmg: 'M4 16H34V27L20 29 10 33H4ZM36 13H92V26H36ZM42 10.4H92V12.4H42ZM54 4H68V10H54ZM92 14.4H122V22.6H92ZM96 17H102V19.4H96ZM106 17H112V19.4H106ZM122 16.8H142V20H122ZM142 15H154V21.8H142ZM66 27H88V44H64ZM46 27H56L52 42H42ZM57 27H64V32H57ZM112 22.6H115L108 42H105ZM116 22.6H119L126 42H123Z',
  pistol: 'M46 12H112L114 14V22H46ZM50 14H52V20H50ZM54 14H56V20H54ZM58 14H60V20H58ZM48 23H106V26H82C81 32 78 33 72 33H66L60 46H44L50 28 47 25ZM69 26.6H79C78.4 30.4 77 31 73 31H67.4ZM107 9.4H110V12H107ZM48 9.4H53V12H48Z',
  launcher: 'M4 9 20 14V25L4 30ZM21 14H118V25H21ZM48 11.500H94V13H48ZM119 16.500 126 12H138L154 19.500 138 27H126L119 22.500ZM56 5H66V11.500H56ZM50 26H59L55 40H46ZM84 26H92L90 38H82ZM60 26H70V31.500H60ZM61.600 27.400H68.400V30H61.600ZM26 26H38L34 32H28Z',
  c4: 'M50 10H78V38H50ZM82 10H110V38H82ZM66 16H94V32H66ZM90 6H92V16H90Z',
  grenade: 'M72 12H84V8H78V5H92L99 14 96 16 91 11H88V14C98 16 104 23 104 31 104 40 96 46 82 46 68 46 60 40 60 31 60 23 66 16 72 14ZM66 28H98V30H66ZM68 36H96V38H68Z',
  strike: 'M78 3H84V20L118 34V38L84 32V40L94 44V46H68V44L78 40V32L44 38V34L78 20Z',
  knife: 'M22 20H64V17H68V32H64V29H22L18 26V23ZM70 20H128C136 21 142 24 146 28H70Z',
};
const KIND = { launcher: 'launcher', c4: 'c4', charge: 'c4', 'assault-rifle': 'rifle', 'battle-rifle': 'rifle', carbine: 'rifle', 'submachine-gun': 'smg', smg: 'smg', shotgun: 'shotgun', 'marksman-rifle': 'sniper', 'sniper-rifle': 'sniper', 'light-machine-gun': 'lmg', lmg: 'lmg', 'machine-gun': 'lmg', sidearm: 'pistol', pistol: 'pistol', grenade: 'grenade', strike: 'strike', melee: 'knife' };
export const weaponKind = (d) => W[d?.id] ? d.id : KIND[slug(d?.class)] || KIND[d?.id] || 'rifle';
const baked = {};
export const setSilhouettes = (o) => Object.assign(baked, o);
export const weaponSvg = (d) => baked[d?.id] ? `<i class="wm" style="-webkit-mask-image:url(${baked[d.id]});mask-image:url(${baked[d.id]})"></i>` : `<svg viewBox="0 0 160 48" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${W[weaponKind(d)]}"/></svg>`;

const s = (d, extra = '') => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" ${extra}/>`;
const f = (d) => `<path d="${d}" fill="currentColor"/>`;
const wave = (y) => `M7 ${y}c3-3.4 6-3.4 9 0s6 3.4 9 0`;
const G = {
  nest: s('M16 6v6M16 20v6M6 16h6M20 16h6') + f('M16 13.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2Z'),
  double: s('M9 11l5 5-5 5M17 11l5 5-5 5'),
  triple: s('M6 11l5 5-5 5M13 11l5 5-5 5M20 11l5 5-5 5'),
  multi: s(wave(10)) + s(wave(16)) + s(wave(22)),
  far: s('M5 20h22M9 24h14') + f('M9 17a7 7 0 0 1 14 0Z'),
  close: s('M5 16h7M27 16h-7M9 12l4 4-4 4M23 12l-4 4 4 4'),
  blast: s('M16 5v5M16 22v5M5 16h5M22 16h5M8.4 8.4l3.4 3.4M20.2 20.2l3.4 3.4M23.6 8.4l-3.4 3.4M11.8 20.2l-3.4 3.4'),
  low: s('M9 6v20M23 6v20M9 11h4M9 16h4') + f('M9 21h14v5H9Z'),
  first: s('M16 9v8l5 3') + s('M6 16a10 10 0 1 0 4-8'),
  dry: s('M11 8v14h10V8M11 26h10') + s('M8 25 24 7'),
  blade: s('M8 24 22 10l2-4-4 2L6 22M8 17l7 7'),
  run5: s('M16 25V8M9 14l7-7 7 7') + s('M8 26h16'),
  run10: f('M18 4 8 18h6l-2 10 12-15h-7Z'),
  anchor: s('M16 11v15M10 15h12M7 19c1 5 5 7 9 7s8-2 9-7') + s('M16 11a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6Z'),
  clean: s('M7 9h18v7c0 6-5 9-9 11-4-2-9-5-9-11Z') + s('M12 15l3 3 5-5'),
  recon: s('M16 16 24 8') + s('M16 6a10 10 0 1 0 10 10M16 11a5 5 0 1 0 5 5') + f('M16 14.4a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4Z'),
  strike: f('M15 4h2v9l10 5v2l-10-2v5l3 2v1h-8v-1l3-2v-5L5 20v-2l10-5Z'),
  grenade: f('M13 8h4V6h-2V4h6l4 5-1.6 1.2L21 7.6V9c4 1 6 4 6 8 0 6-4 10-9 10s-9-4-9-10c0-4 2-7 4-8Z'),
  launcher: '<path fill="currentColor" d="M2 12l5 1.500h15V10l7 5-7 5v-3.500h-6V22h-3v-5.500H7L2 18z"/>', c4: s('M5 10h22v15H5ZM11 10v15M21 10v15M19 10V4') + f('M14 15h4v5h-4Z'),
  detonator: s('M11 13h10v14H11ZM13 13V9h6v4M21 8V4') + f('M14 5h4v3h-4ZM14 17h4v1.600h-4ZM14 21h4v1.600h-4Z'),
  engine: s('M7 12h4l2-3h7v3h4v11H12l-5-4ZM24 15h3v6h-3M14 6h5M4 13v5') ,
  sound: s('M5 13v6h4l6 5V8l-6 5ZM19 12c2 2 2 6 0 8M22.500 9c4 4 4 10 0 14'),
  mute: s('M5 13v6h4l6 5V8l-6 5ZM20 13l6 6M26 13l-6 6'),
  crate: s('M6 12h20v13H6ZM10 12V8h12v4M6 17h20M16 15v4'),
  skull: f('M16 5c-6 0-9 4-9 9 0 4 2 6 4 7v4h10v-4c2-1 4-3 4-7 0-5-3-9-9-9Zm-4 8a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm8 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm-4 5 1.4 3h-2.8Z'),
};
export const icon = (id) => `<svg viewBox="0 0 32 32" aria-hidden="true">${G[id] || ''}</svg>`;
// Load-line mark: the emblem of the game. The filled half is the tide.
export const mark = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15.5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M8.5 24a15.5 15.5 0 0 0 31 0Z" fill="currentColor"/><path d="M1 24h46" stroke="currentColor" stroke-width="3"/></svg>`;
