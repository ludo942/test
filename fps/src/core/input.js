// Actions, not keys, are what gameplay code reads. Tests drive the same actions through set().
const KEYS = { KeyW: 'forward', KeyS: 'back', KeyA: 'left', KeyD: 'right', ArrowUp: 'forward', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right',
  Space: 'jump', ShiftLeft: 'sprint', KeyC: 'crouch', ControlLeft: 'crouch', KeyZ: 'prone', KeyR: 'reload', KeyG: 'tactical', KeyT: 'grenade', KeyX: 'detonate', KeyV: 'melee', KeyF: 'interact', KeyE: 'seat', KeyB: 'firemode', KeyI: 'inspect',
  Digit1: 'weapon1', Digit2: 'weapon2', Digit3: 'weapon3', Digit4: 'tactical', KeyH: 'launcher', KeyQ: 'swap', Tab: 'score', Escape: 'pause' };
const MOUSE = ['fire', 'interact', 'ads', 'melee', 'grenade'];
// Standard-mapping gamepad buttons. 6/7 are the analogue triggers.
const PAD = { 0: 'jump', 1: 'crouch', 2: 'reload', 3: 'swap', 4: 'firemode', 5: 'grenade', 6: 'ads', 7: 'fire', 8: 'score', 9: 'pause', 10: 'sprint', 11: 'melee', 12: 'weapon1', 13: 'prone', 14: 'tactical', 15: 'detonate' };
const DEAD = .12, HOLD_TO_PRONE = .45;

export class Input {
  constructor(el, events) {
    this.el = el; this.events = events; this.down = new Set(); this.edge = new Set(); this.dx = 0; this.dy = 0; this.sensitivity = 1; this.enabled = false;
    // pad.move/look are -1..1 after dead zone and response curve. device flips to whichever was used last.
    this.useTouch = false; this.touch = { x: 0, y: 0 };
    this.device = 'mouse'; this.pad = { connected: false, moveX: 0, moveY: 0, lookX: 0, lookY: 0, buttons: new Set(), ramp: 0, sprintLatch: false, crouchAt: 0 };
    addEventListener('keydown', (e) => { const a = KEYS[e.code]; if (!a) return; if (this.enabled) e.preventDefault(); this.device = 'mouse'; if (!e.repeat) this.set(a, true); });
    addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.set(a, false); });
    el.addEventListener('mousedown', (e) => { if (this.enabled) { this.device = 'mouse'; this.set(MOUSE[e.button], true); } });
    addEventListener('mouseup', (e) => this.set(MOUSE[e.button], false));
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (!this.enabled || document.pointerLockElement !== el || Math.abs(e.movementX) > 700 || Math.abs(e.movementY) > 700) return;   // browsers report rare bogus jumps right after locking
      this.dx += e.movementX; this.dy += e.movementY; if (e.movementX || e.movementY) this.device = 'mouse';
    });
    addEventListener('wheel', (e) => { if (this.enabled && e.deltaY) this.edge.add(e.deltaY > 0 ? 'next' : 'prev'); }, { passive: true });
    addEventListener('blur', () => { this.down.clear(); this.pad.buttons.clear(); this.pad.sprintLatch = false; });
    document.addEventListener('pointerlockchange', () => events.emit('input:lock', { locked: document.pointerLockElement === el }));
  }
  lock() {
    this.enabled = true; if (this.useTouch) return; let p; try { p = this.el.requestPointerLock?.({ unadjustedMovement: true }); } catch { /* option unsupported */ }
    p?.catch?.((e) => { if (e?.name === 'NotSupportedError') this.el.requestPointerLock()?.catch?.(() => {}); });
  }
  unlock() { this.enabled = false; this.down.clear(); if (document.pointerLockElement) document.exitPointerLock(); }
  set(a, on) { if (!a) return; if (on) { if (!this.down.has(a)) this.edge.add(a); this.down.add(a); } else this.down.delete(a); }
  held(a) { return this.down.has(a); }
  pressed(a) { return this.edge.has(a); }   // true for the single frame in which the action began
  axis(neg, pos) { return (this.held(pos) ? 1 : 0) - (this.held(neg) ? 1 : 0); }
  // Analogue movement: x right, y forward, length <= 1.
  move(out) {
    let x = this.axis('left', 'right'), y = this.axis('back', 'forward'); const p = this.pad;
    if (!x && !y && this.enabled) { x = p.moveX || this.touch.x; y = p.moveY || this.touch.y; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } out.x = x; out.y = y; return out;
  }
  poll(dt) {
    const p = this.pad, pads = globalThis.navigator?.getGamepads?.(); let g = null;
    if (pads) for (const c of pads) if (c?.connected && c.mapping === 'standard') { g = c; break; }
    p.connected = !!g; if (!g) { p.moveX = p.moveY = p.lookX = p.lookY = 0; return; }
    const stick = (x, y, pow) => { const l = Math.hypot(x, y); if (l < DEAD) return [0, 0]; const k = Math.pow(Math.min(1, (l - DEAD) / (1 - DEAD - .04)), pow) / l; return [x * k, y * k]; };
    const m = stick(g.axes[0], g.axes[1], 1), l = stick(g.axes[2], g.axes[3], 1.9);
    p.moveX = m[0]; p.moveY = -m[1]; p.lookX = l[0]; p.lookY = l[1];
    if (p.moveX || p.moveY || p.lookX || p.lookY) this.device = 'gamepad';
    // full deflection ramps up for fast turns without hurting fine aim
    p.ramp = Math.hypot(l[0], l[1]) > .95 ? Math.min(1, p.ramp + dt / .25) : 0;
    if (!this.enabled) return;
    for (const i in PAD) {
      const b = g.buttons[i]; if (!b) continue; const a = PAD[i], on = b.pressed || b.value > .35, was = p.buttons.has(a); if (on === was) continue;
      this.device = 'gamepad'; if (on) p.buttons.add(a); else p.buttons.delete(a);
      if (a === 'sprint') { if (on) { this.edge.add('sprint'); p.sprintLatch = true; } }
      else this.set(a, on);
      if (a === 'crouch') p.crouchAt = on ? performance.now() : 0;
    }
    if (p.crouchAt && performance.now() - p.crouchAt > HOLD_TO_PRONE * 1000) { p.crouchAt = 0; this.set('crouch', false); this.edge.add('prone'); }
    if (p.sprintLatch) { if (p.moveY < .5) { p.sprintLatch = false; this.down.delete('sprint'); } else this.down.add('sprint'); }
  }
  endFrame() { this.edge.clear(); this.dx = this.dy = 0; }
}
