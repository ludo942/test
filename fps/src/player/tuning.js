// Metres, seconds, radians. Everything that decides how the player moves is here.
export const T = {
  step: 1 / 120, radius: .35, skin: .02,
  gravity: 20.3, jumpHeight: .98, jumpTired: .22, coyote: .1, jumpBuffer: .13,
  // half = cylinder half height of the capsule, eye = camera height above the feet, blend = stance change rate (1/s)
  stance: {
    stand: { half: .55, eye: 1.62, speed: 4.7, blend: 11 },
    crouch: { half: .25, eye: 1.05, speed: 2.5, blend: 12 },
    slide: { half: .25, eye: .82, speed: 2.5, blend: 13 },
    prone: { half: .01, eye: .4, speed: 1.05, blend: 7 },
  },
  sprint: 6.5, tac: 7.8, strafe: .94, back: .86,
  accel: 46, accelSprint: 16, brake: 38, lateral: 42, airAccel: 11, airLateral: 5,
  tacTime: 4, tacRecover: 5, tacDelay: 1, tacMin: .15, doubleTap: .34,
  slide: { minSpeed: 5.4, boost: 1.12, min: 7.6, max: 9.2, hold: .14, drag: 6.2, end: 3.1, steer: 1.25, cancel: .18, cooldown: 1.1, maxTime: 1.6 },
  mantle: { min: .42, max: 2.1, airMin: .15, airMax: 1.55, reach: .42, vaultHeight: 1.35, vaultDepth: .95 },
  fall: { safe: 4.4, lethal: 11 },
  stride: { walk: 1.85, sprint: 2.3, tac: 2.55, crouch: 1.45, prone: 1.1 },
  regenDelay: 4.5, regenRate: 40,
};
