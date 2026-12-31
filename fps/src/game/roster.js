// Who comes next. Hostiles arrive as groups with an idea behind them; the same group never comes twice running and no more than two of one sort follow each other.
const GROUPS = {
  patrol: ['rifle', 'runner', 'rifle'],                    // hold and go round
  storm: ['breach', 'runner', 'breach', 'rifle'],          // close the distance
  nest: ['marks', 'rifle', 'marks', 'runner'],             // pinned from far away
  siege: ['heavy', 'rifle', 'runner', 'rifle'],            // the armoured one with escorts
};
const CAP = { heavy: 1, marks: 2, runner: 3, breach: 3 };
export function createRoster(rnd = Math.random) {
  let group = '', queue = [], run = [];
  const pick = (level) => { const open = ['patrol', 'storm', ...(level > 1 ? ['nest'] : []), ...(level > 2 ? ['siege'] : [])].filter((g) => g !== group); group = open[Math.floor(rnd() * open.length)]; queue = [...GROUPS[group]]; };
  return {
    get group() { return group; },
    script(list) { queue = [...list]; run = []; group = ''; },
    // level: 1 and up, how much of the cast is allowed. alive: the hostiles still standing.
    next(level, alive) {
      if (!queue.length) pick(level); let k = queue.shift(); const n = alive.filter((e) => e.type === k).length; if (n >= (CAP[k] ?? 99) + (level > 7 && k === 'heavy' ? 1 : 0)) k = 'rifle';
      if (run.length > 1 && run.every((q) => q === k)) k = k === 'rifle' ? 'runner' : 'rifle'; run.push(k); if (run.length > 2) run.shift(); return k;
    },
  };
}
