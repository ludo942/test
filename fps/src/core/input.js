// Actions, not keys, are what gameplay code reads. Tests drive the same actions through set().
const KEYS = { KeyW: 'forward', KeyS: 'back', KeyA: 'left', KeyD: 'right', ArrowUp: 'forward', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right',
  Space: 'jump', ShiftLeft: 'sprint', KeyC: 'crouch', ControlLeft: 'crouch', KeyR: 'reload', KeyG: 'grenade', KeyV: 'melee', KeyF: 'interact',
  Digit1: 'weapon1', Digit2: 'weapon2', Digit3: 'weapon3', KeyQ: 'swap', Tab: 'score', Escape: 'pause' };
export class Input {
  constructor(el, events) {
    this.el = el; this.events = events; this.down = new Set(); this.edge = new Set(); this.dx = 0; this.dy = 0; this.sensitivity = 1; this.enabled = false;
    addEventListener('keydown', (e) => { const a = KEYS[e.code]; if (!a) return; if (this.enabled) e.preventDefault(); if (!e.repeat) this.set(a, true); });
    addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.set(a, false); });
    el.addEventListener('mousedown', (e) => { if (this.enabled) this.set(['fire', 'interact', 'ads'][e.button], true); });
    addEventListener('mouseup', (e) => this.set(['fire', 'interact', 'ads'][e.button], false));
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (this.enabled && document.pointerLockElement === el) { this.dx += e.movementX; this.dy += e.movementY; } });
    addEventListener('wheel', (e) => { if (this.enabled && e.deltaY) this.edge.add('swap'); }, { passive: true });
    addEventListener('blur', () => this.down.clear());
    document.addEventListener('pointerlockchange', () => events.emit('input:lock', { locked: document.pointerLockElement === el }));
  }
  lock() { this.enabled = true; const p = this.el.requestPointerLock?.(); p?.catch?.(() => {}); }
  unlock() { this.enabled = false; this.down.clear(); if (document.pointerLockElement) document.exitPointerLock(); }
  set(a, on) { if (!a) return; if (on) { if (!this.down.has(a)) this.edge.add(a); this.down.add(a); } else this.down.delete(a); }
  held(a) { return this.down.has(a); }
  pressed(a) { return this.edge.has(a); }   // true for the single frame in which the action began
  axis(neg, pos) { return (this.held(pos) ? 1 : 0) - (this.held(neg) ? 1 : 0); }
  endFrame() { this.edge.clear(); this.dx = this.dy = 0; }
}
