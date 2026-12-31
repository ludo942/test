export class Events {
  #m = new Map();
  on(t, f) { if (!this.#m.has(t)) this.#m.set(t, new Set()); this.#m.get(t).add(f); return () => this.#m.get(t).delete(f); }
  emit(t, p) { const s = this.#m.get(t); if (s) for (const f of [...s]) f(p); }
}
