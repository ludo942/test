// Original fictional weapons. Seconds, metres, radians unless noted.
// damage falls off linearly between range[0] and range[1]. parts multiplies by body part; headshot is the head multiplier.
// pattern: aim recoil per shot in degrees, [up, right]. Past the end it repeats from `loop`. recover: how fast the view returns (1/s).
// kick: visual only [pitch, roll, back], never moves the point of aim's average.
// bloom: spread added per hip shot, bloomMax its cap, bloomDecay how fast it closes (rad/s).
// pen: penetration power, see SURFACES. stages: fractions of the reload; ammo is added at `commit`, after which the tail can be cancelled.
// Stage fractions follow the viewmodel's reload keys: magazine seated, then bolt closed on an empty weapon.
const stage = (out, take, seat, eOut, eTake, rack, shut) => ({ tactical: [{ name: 'magOut', at: out }, { name: 'magIn', at: take }, { name: 'settle', at: seat }], empty: [{ name: 'magOut', at: eOut }, { name: 'magIn', at: eTake }, { name: 'charge', at: rack }, { name: 'settle', at: shut }], commit: seat, commitEmpty: shut });
const stages = stage(.2, .46, .74, .1, .35, .68, .815), pistolStages = stage(.14, .41, .7, .11, .33, .7, .86);
const PARTS = { torso: 1, arms: .9, legs: .9 };

export const WEAPONS = {
  kestrel: { id: 'kestrel', model: 'kestrel', name: 'KESTREL-5', class: 'Assault rifle', auto: true, modes: ['auto', 'semi'], rpm: 720, damage: [32, 21], range: [22, 55], headshot: 1.6, parts: PARTS, mag: 30, reserve: 180,
    reload: 2.1, reloadEmpty: 2.6, stages, adsTime: .24, adsFov: 50, sprintToFire: .2, raise: .46, lower: .24, move: 1, adsMove: .62, sway: .0008,
    spreadHip: .028, spreadAds: .0012, bloom: .0042, bloomMax: .022, bloomDecay: .11, recoil: { pitch: .0075, yaw: .003 }, recover: 8, kick: [.0022, .0035, .0042], velocity: 800, pen: 1, impulse: 4,
    pattern: [[.5, .02], [.52, .05], [.5, .1], [.46, .16], [.42, .2], [.4, .2], [.38, .16], [.36, .08], [.34, -.04], [.32, -.14], [.3, -.22], [.3, -.26], [.28, -.26], [.28, -.2], [.27, -.12], [.27, 0], [.26, .12], [.26, .2], [.26, .24], [.25, .22], [.25, .14], [.25, .04], [.25, -.08], [.25, -.16], [.25, -.2], [.25, -.16], [.25, -.06], [.25, .06], [.25, .14], [.25, .16]], loop: 16 },
  marten: { id: 'marten', model: 'marten', name: 'MARTEN 9', class: 'Sidearm', auto: false, modes: ['semi'], rpm: 420, damage: [38, 20], range: [12, 35], headshot: 1.7, parts: PARTS, mag: 15, reserve: 75,
    reload: 1.5, reloadEmpty: 1.8, stages: pistolStages, adsTime: .16, adsFov: 58, sprintToFire: .12, raise: .3, lower: .16, move: 1.04, adsMove: .82, sway: .0006,
    spreadHip: .02, spreadAds: .002, bloom: .007, bloomMax: .024, bloomDecay: .1, recoil: { pitch: .0125, yaw: .003 }, recover: 11, kick: [.003, .004, .003], velocity: 400, pen: .45, impulse: 3,
    pattern: [[.72, .06], [.74, -.08], [.72, .1], [.72, -.04], [.7, -.1], [.7, .08]], loop: 0 },
  swift: { id: 'swift', model: 'swift', name: 'SWIFT-11', class: 'Submachine gun', auto: true, modes: ['auto', 'burst', 'semi'], burst: 3, burstDelay: .16, rpm: 900, damage: [27, 15], range: [11, 30], headshot: 1.4, parts: PARTS, mag: 32, reserve: 192,
    reload: 1.75, reloadEmpty: 2.2, stages, adsTime: .19, adsFov: 54, sprintToFire: .13, raise: .36, lower: .19, move: 1.05, adsMove: .78, sway: .0007,
    spreadHip: .024, spreadAds: .0022, bloom: .0026, bloomMax: .018, bloomDecay: .13, recoil: { pitch: .0055, yaw: .0035 }, recover: 9, kick: [.0016, .0032, .003], velocity: 440, pen: .6, impulse: 3,
    pattern: [[.4, -.02], [.4, -.05], [.38, -.1], [.36, -.16], [.34, -.2], [.32, -.18], [.3, -.1], [.28, .02], [.26, .14], [.25, .22], [.24, .26], [.24, .24], [.23, .16], [.23, .04], [.22, -.1], [.22, -.2], [.22, -.24], [.22, -.18], [.22, -.06], [.22, .08], [.22, .18], [.22, .2], [.22, .12], [.22, 0]], loop: 8 },
  heron: { id: 'heron', model: 'heron', name: 'HERON-7', class: 'Marksman rifle', auto: false, modes: ['semi'], rpm: 260, damage: [68, 56], range: [45, 90], headshot: 2, parts: PARTS, mag: 12, reserve: 60,
    reload: 2.4, reloadEmpty: 3, stages, adsTime: .33, adsFov: 19, sprintToFire: .26, raise: .58, lower: .3, move: .95, adsMove: .5, sway: .0032,
    spreadHip: .045, spreadAds: .0003, bloom: .014, bloomMax: .04, bloomDecay: .09, recoil: { pitch: .021, yaw: .004 }, recover: 6.5, kick: [.0042, .006, .008], velocity: 880, pen: 1.7, impulse: 7,
    pattern: [[1.2, .1], [1.16, -.14], [1.18, .16], [1.14, .06], [1.16, -.18], [1.14, -.04]], loop: 0 },
  // Fires a flying round (see ROCKET and rockets.js), never a hitscan one.
  pelican: { id: 'pelican', model: 'pelican', name: 'PELICAN-70', class: 'Launcher', launcher: true, auto: false, modes: ['semi'], rpm: 60, damage: [400, 400], range: [80, 150], headshot: 1, parts: PARTS, mag: 1, reserve: 5,
    reload: 3.1, reloadEmpty: 3.1, stages: stage(.10, .27, .70, .10, .27, .55, .70), adsTime: .36, adsFov: 46, sprintToFire: .32, raise: .72, lower: .40, move: .9, adsMove: .45, sway: .0022,
    spreadHip: .020, spreadAds: .0008, bloom: .03, bloomMax: .05, bloomDecay: .06, recoil: { pitch: .07, yaw: .01 }, recover: 3.6, kick: [.030, .028, .060], velocity: 150, pen: 0, impulse: 20,
    pattern: [[5.2, .9], [5, -1.1]], loop: 0 },
};

// Weapons that belong to a place, never to a loadout. belt: no magazine, the barrel heats instead [share per shot, share lost per second, s before it starts to cool, share at which a gun that locked up fires again].
export const MOUNTED = {
  bittern: { id: 'bittern', model: 'bittern', name: 'BITTERN-60', class: 'Machine gun', auto: true, modes: ['auto'], rpm: 780, damage: [31, 24], range: [24, 60], headshot: 1.5, parts: PARTS, mag: 20, reserve: 0, belt: { heat: .0125, cool: .30, wait: .25, ready: .3 },
    reload: 1, reloadEmpty: 1, stages, adsTime: .30, adsFov: 58, sprintToFire: .3, raise: .7, lower: .24, move: .8, adsMove: .4, sway: .0010,
    spreadHip: .019, spreadAds: .0055, bloom: .0011, bloomMax: .013, bloomDecay: .05, recoil: { pitch: .005, yaw: .004 }, recover: 7, kick: [.0030, .0050, .0060], velocity: 840, pen: 1.3, impulse: 6,
    pattern: [[.34, .04], [.32, -.12], [.3, .14], [.26, -.08], [.24, .18], [.22, -.2], [.2, .1], [.2, -.06], [.19, .2], [.19, -.22], [.18, .08], [.18, -.1]], loop: 4 },
};

// Taken from the dead, never chosen before a match. pellets leave together inside `cone` (rad, on top of the spread); damage is per pellet. found: rounds a body carries besides the magazine.
export const FOUND = {
  tern: { id: 'tern', model: 'tern', name: 'TERN-7', class: 'Assault rifle', audio: 'hostile', auto: true, modes: ['auto', 'semi'], rpm: 600, damage: [41, 29], range: [26, 62], headshot: 1.6, parts: PARTS, mag: 30, reserve: 120, found: 60,
    reload: 2.35, reloadEmpty: 2.9, stages, adsTime: .28, adsFov: 50, sprintToFire: .22, raise: .5, lower: .24, move: .98, adsMove: .58, sway: .0010,
    spreadHip: .031, spreadAds: .0018, bloom: .0052, bloomMax: .026, bloomDecay: .10, recoil: { pitch: .010, yaw: .004 }, recover: 7, kick: [.0028, .0044, .0054], velocity: 715, pen: 1.2, impulse: 5,
    pattern: [[.68, .05], [.7, .12], [.66, .2], [.6, .26], [.54, .24], [.5, .14], [.46, -.02], [.43, -.18], [.4, -.3], [.38, -.34], [.36, -.28], [.35, -.12], [.34, .08], [.33, .24], [.33, .32], [.32, .28], [.32, .12], [.32, -.08], [.32, -.24], [.32, -.28], [.32, -.16], [.32, .04], [.32, .2]], loop: 10 },
  bollard: { id: 'bollard', model: 'bollard', name: 'BOLLARD 12', class: 'Shotgun', auto: false, modes: ['semi'], rpm: 170, damage: [19, 4], range: [7, 22], headshot: 1.25, parts: PARTS, pellets: 8, cone: .040, mag: 8, reserve: 40, found: 16,
    reload: 2.5, reloadEmpty: 3.1, stages, adsTime: .27, adsFov: 54, sprintToFire: .2, raise: .54, lower: .26, move: .97, adsMove: .62, sway: .0009,
    spreadHip: .016, spreadAds: .002, bloom: .008, bloomMax: .02, bloomDecay: .08, recoil: { pitch: .03, yaw: .006 }, recover: 6, kick: [.0070, .0090, .0140], velocity: 400, pen: .3, impulse: 3,
    pattern: [[2.3, .3], [2.2, -.4], [2.3, .2], [2.2, -.2]], loop: 0 },
  longline: { id: 'longline', model: 'longline', name: 'LONGLINE', class: 'Marksman rifle', auto: false, modes: ['semi'], rpm: 130, damage: [102, 88], range: [60, 120], headshot: 2, parts: PARTS, mag: 10, reserve: 40, found: 20,
    reload: 2.6, reloadEmpty: 3.2, stages, adsTime: .38, adsFov: 16, sprintToFire: .3, raise: .64, lower: .32, move: .93, adsMove: .45, sway: .0036,
    spreadHip: .055, spreadAds: .0002, bloom: .02, bloomMax: .05, bloomDecay: .08, recoil: { pitch: .03, yaw: .005 }, recover: 5.6, kick: [.0058, .0076, .0110], velocity: 830, pen: 2.1, impulse: 9,
    pattern: [[1.9, .2], [1.85, -.24], [1.9, .1], [1.85, -.1]], loop: 0 },
};

// depth: metres a pen-1 round can cross. keep: damage kept after using all of it (linear in depth used).
export const SURFACES = {
  glass: { depth: .6, keep: .85 }, wood: { depth: .4, keep: .35 }, flesh: { depth: .7, keep: .3 }, metal: { depth: .09, keep: .3 }, concrete: { depth: .16, keep: .2 }, dirt: { depth: .12, keep: .1 }, water: { depth: 0, keep: 0 },
};

export const MELEE = { damage: 60, back: 150, range: 2.1, lunge: 3.2, hitAt: .16, duration: .62 };
export const FRAG = { fuse: 3.6, pull: .36, throwTime: .5, release: .17, speed: 15.5, lift: 2.6, radius: 7, inner: 1.4, damage: 185, carry: 2 };
// Rocket flight. launch: speed at the mouth, boosted to `speed`; drop: gravity share. pool: rounds in the air at once, the oldest bursts first.
export const ROCKET = { launch: 62, speed: 145, boost: 260, drop: 2.2, life: 3.2, pool: 4, radius: 7.5, inner: 2.4, damage: 320, shake: .85, kick: 7, kickTime: .4, push: 1.6, converge: 140, autoload: .55 };
