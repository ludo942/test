// Match rules. `score` limits are in points of the mode, times in seconds.
export const MODES = [
  { id: 'holdout', waves: 10, lives: 3, intermission: 16 },
  { id: 'skirmish', limit: 30, time: 360, bots: 6, downCost: 3 },
  { id: 'anchorage', limit: 120, time: 360, bots: 6, move: 60, radius: 6 },
];
// count: bots, health: bot health (aim and reaction are the enemy module's, keyed by the same id), xp: reward factor
export const DIFFICULTY = [
  { id: 'recruit', count: .75, health: .85, xp: .8 },
  { id: 'regular', count: 1, health: 1, xp: 1 },
  { id: 'hardened', count: 1.25, health: 1.1, xp: 1.25 },
  { id: 'blacktide', count: 1.4, health: 1.15, xp: 1.6 },
];
export const CALLSIGNS = ['Gannet', 'Skua', 'Fulmar', 'Petrel', 'Shrike', 'Cormorant', 'Bosun', 'Fathom', 'Sprocket', 'Marlin', 'Bollard', 'Halyard', 'Kelp', 'Lamprey', 'Conger', 'Pilot', 'Stoker', 'Rigger', 'Grapnel', 'Burgee', 'Capstan', 'Tern', 'Drogue', 'Sounder', 'Bulwark', 'Osprey'];
export const waveSize = (n, d) => Math.round((4 + n * 1.8) * d.count);
export const waveCap = (n, d) => Math.min(12, Math.round((5 + n * .6) * d.count));
