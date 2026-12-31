// Maps share one contract: root, navMeshes, bounds, spawns, zones, coverPoints, audioZoneAt, fxPoints, cameraShots, lamps, mood, update.
export const MAPS = { paris: () => import('./maps/paris.js'), port: () => import('./maps/port.js') };
export const mapId = (ctx) => { const id = ctx.params?.get('map') || ctx.settings?.map; return MAPS[id] ? id : 'paris'; };
export async function createLevel(ctx) { const id = mapId(ctx), m = await MAPS[id](), level = await m.createMap(ctx); level.id = id; return level; }
