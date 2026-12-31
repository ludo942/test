# BLACKTIDE architecture

First-person shooter, three.js r187 (WebGL2) + Rapier + Recast. Setting: **Dry Dock 9**, a fictional container port and ship-repair yard, late-day low sun just after rain. Everything (names, map, weapons, art, sounds) is original: nothing from any commercial game.

`src/main.js` builds a `ctx` object in order (ui, pipeline, physics, materials, lighting, level, nav, audio, fx, player, weapons, enemies, match) and every module is `async createX(ctx)` returning an object with `update(dt)`. Units are metres, Y up, player yaw 0 looks along -Z.

| Owner | Files | Contract others rely on |
|---|---|---|
| render | `src/render/**` | `ctx.renderer`, `ctx.pipeline.render/resize`, `ctx.lighting.sun`, `.sunDirection` |
| materials | `src/materials/**` | `ctx.materials.get(name)` returns a shared material; UVs in metres |
| world | `src/world/**` | `ctx.level.{root,navMeshes,coverPoints,bounds,playerSpawns,enemySpawns,update}`; every collider tagged with a `surface` |
| player | `src/player/**`, `src/weapons/{system,defs}.js`, `src/core/{physics,input}.js`, `tools/feel*.mjs` | see **Player and weapon fields** |
| viewmodel | `src/weapons/viewmodel*`, `src/weapons/models/**` | `root,setWeapon,fire,reload,muzzleWorld,update(dt,state)` |
| enemies | `src/enemies/**` | `list,alive,spawn(pos,{frozen,yaw}),createSoldier({seat,anchor}),clear,raycast(o,d,max)`; see **Seated soldiers** |
| fx | `src/fx/**` | `explosion(pos,radius)`, listens to events |
| audio | `src/audio/**` | `resume,play,setVolume` |
| ui | `src/ui/**`, `src/game/**` | `hideMenu,showMenu,setHudVisible`; `ctx.match.{state,start,score,kills,wave}` |

Surfaces: `concrete metal wood dirt water glass flesh`.
Events: `weapon:fire{weapon,origin,direction,muzzle,end,ads,ammo}` `weapon:reload{weapon,duration,empty}` `weapon:dry` `weapon:equip` `bullet:impact{point,normal,surface,direction,object,body}` `enemy:hit{enemy,amount,part,point,direction}` `enemy:death` `enemy:fire{enemy,origin,end,hit}` `player:damage{amount,from,health}` `player:death` `player:spawn` `player:jump` `player:land{speed}` `player:footstep{surface,sprinting}` `grenade:throw{origin,velocity}` `explosion{point,radius}` `match:wave{wave}` `match:end` `load:step{name}` `load:done` `input:lock`.

Rules: add to a contract, never rename or remove. World generation uses `makeRng`, not `Math.random`. No allocation in per-frame hot paths. `node tools/smoke.mjs` must pass. `node tools/shot.mjs <shot>` renders named situations from `src/core/shots.js`.
Quality levels: `ctx.settings.quality` = low | medium | high | ultra. On low, `ctx.pipeline.rich` may add a richer phone picture (src/render/rich.js): `rich.on` is live, `rich.textures` is fixed at launch; scene and triangles stay those of low. Target 60 fps at 1080p on a mid-range desktop GPU at high: at most ~400 draw calls and ~2 M triangles per frame including shadows.

## Picture notes for other modules

- **Sight picture stays sharp.** While aiming, the depth of field blurs viewmodel pixels nearer than `pipeline.dof.focus`. A magnified optic marks the object whose disc shows the world with `object.userData.sightPicture = radiusInMetres` (local units, disc centred on the object's origin). Everything inside that circle is left sharp while the tube around it softens. A mesh with `material.colorWrite === false` and a `CircleGeometry` is recognised without the flag.
- **Temporal anti-aliasing.** The world pass is jittered and accumulated; the viewmodel is drawn afterwards and never smeared. Skinned meshes and blended `ShaderMaterial` particles count as moving through the alpha channel of the world target, so a custom opaque `ShaderMaterial` should write alpha 0 if it is static and about .8 if it moves on its own.
- `pipeline.converge` is the number of extra accumulation passes after a camera cut in headless captures only.
- `pipeline.warm.begin()/finish()` compile every program behind the loading screen; add new effects to the scene before `load:done` so they are covered (test headless with `?warm`).

## Player and weapon fields
Movement runs at a fixed 120 Hz and is interpolated; read these, do not write them, except where noted.
- `ctx.player`: `position` (feet) `velocity` `localVelocity{x right,y forward}` `speed` `yaw` `pitch` `eye` `eyePosition(o)` `aimDirection(o)` `stance` (stand, crouch, prone) `grounded` `airTime` `surface` `sprinting` `tacSprinting` `stamina` 0..1 `sliding` `slideTime` `crouching` `prone` `canMantle` `mantling` `mantle{t 0..1,duration,height,vault}` `ads` 0..1 linear `sway{x,y}` and `recoil{pitch,yaw}` radians, both part of the aim `lookDelta` `bob{phase,amp}` `landing` metres of dip `landSpeed` `breath` 0..1 `holdingBreath` `health` `maxHealth` `lastHurt` `alive` `invulnerable` (writable). Calls: `teleport(pos,yaw,pitch)` `respawn()` `damage(amount,from,kind)` `addShake(0..1)`. `ctx.fx.shake.{position,rotation}` is added to the camera.
- `ctx.weapons`: `slots[{def,ammo,reserve,mode}]` `index` `current` `state` (ready, lower, raise, reload, melee, grenade) `t` `duration` `switching` `spread` radians, half angle `bloom` `heat` `sprintBlend` `wallNear` 0..1 `fireMode` `reloading` `reloadStage` (magOut, magIn, charge, settle) `reloadProgress` `reloadCommitted` `reloadEmpty` `grenades` `grenadePhase` (pull, cook, throw) `cooking` `cook` 0..1 of the fuse `cookTime` `frags.live`. Calls: `equip(i)` `setLoadout(ids)` `resupply()` `reload()` `cancelReload()` `melee()` `explode(pos,{radius,inner,damage,source})`. `explode` does damage by distance and line of sight, calls `fx.explosion` and emits `explosion`.
- `viewmodel.update(dt, state)` receives all of the above that describe pose, plus `ads` eased, `strafe` -1..1, `firing`, `tacSprint`, `dx`, `dy`, `def`, `ammo`.
- Weapon ids: `kestrel marten swift heron`; `def.model` names the viewmodel. Numbers and their units are documented in `defs.js`, movement in `src/player/tuning.js`.
- Physics groups: `STATIC PLAYER ENEMY PROP DEBRIS CLIP`. Tagging a collider `kind:'clip'` makes it stop bodies while rays, bullets and grenades pass.
- Extra actions: `prone Z` `firemode B` `inspect I` `weapon1..4` `next/prev` wheel; double-tap sprint for tactical sprint; hold sprint while aiming to hold breath. Settings read: `sensitivity invertY adsToggle crouchToggle autoSprint aimAssist padSensitivity headBob cameraShake reducedMotion`.
- Extra events: `player:stance{stance}` `player:slide{active,speed}` `player:mantle{vault,height,duration}` `player:footstep{surface,gait,foot,loudness,sprinting,point}` `player:land{speed,height,surface,damage}` `weapon:lower` `weapon:reloadStage{stage}` `weapon:reloadCancel{committed}` `weapon:reloadEnd` `weapon:firemode{mode}` `weapon:melee{duration}` `melee:hit` `melee:impact` `grenade:pin{fuse}` `grenade:bounce{point,speed,surface}`; `grenade:throw` also has `object body fuse`, `bullet:impact` also has `exit energy weapon`.

## Opening chase
`src/chase` (owner: player). The van really drives a road far from the level; the level stays loaded and hidden, then the player steps out at `level.arrival.exit`. All characters, lines and places are original. `trim.js` lays small parts and number plates on the pursuers by casting rays at the finished shell; `clutter.js` fills the hold and is merged into the cabin mesh. A car has `out` (bit 0 left, bit 1 right headlamp shot out), `glow` (share of light per headlamp) and part 4, the front bumper.
- `road.js` path and pooled segments; `cars.js` driving, damage zones, crashes; `van.js`, `mate.js` the van and the companion (Sarcelle); `dress.js` plain clothes of crews and riders, by rest pose; `skids.js` rubber left by sliding wheels (one mesh); a burnt car keeps its shell, crushed and scorched in the shader of `../vehicles/panels.js`, which also throws the small parts; `sound.js`; `index.js` director, gunmen, scripted jolts (`CUES`, by distance), handover.
- `ctx.chase`: `active` `state` `beat` (= checkpoint 0..2) `progress` `left` (m) `tunnel` 0..1 `van` `mount` `marks` (living gunmen, with `aim`) `cars.list` `stats`; `start(checkpoint)` `skip()` `stop()` `raycast(o,d,max)`.
- `ctx.player.mount` = `{ position, velocity, yaw, roll, pitch, limit }`, set with `player.mountOn(m)`, cleared by `teleport()`.
- Events: `chase:start` `chase:beat{beat}` `chase:say{who,key}` (text `say.<key>`) `chase:hit` `chase:damage{car,zone}` `chase:tyre` `chase:fire` `chase:skid` `chase:crash{point,speed}` `chase:ram` `chase:wreck{car,why}` `chase:done`; `mission:goal{phase}`.
- Mission: `match.start({ mode: 'mission', checkpoint })`, phases chase, square, arcades, hold; `match.goal` feeds the HUD. `node tools/chase.mjs` plays it.

## Outskirts kit
`src/world/kit/outskirts.js` (owner: world): eight upright buildings for the sides of the ring road, 200 to 1100 triangles each, all in one `BatchedMesh` = one draw call, one material, two 768x576 textures on low.
- `const town = createOutskirts(low, { capacity = 48, variants = 2 })`; `scene.add(town.mesh)`; `town.dispose()` detaches and frees everything (safe to call twice, in any order).
- `town.along(first, count, SEG, kindAt, place)` fills both sides of the road for `count` slots from slot `first`: `kindAt(i)` returns the section name (`tunnel` gets nothing, `street` gets joined-up stone fronts at x = +-17.8), `place(s, x, y, ry)` returns the Matrix4 at distance s. Call it whenever the window of road moves; the choice of building depends on the slot only, so nothing pops.
- By hand: `town.begin(); town.put(kind, matrix, seed); town.end()`. Kinds (`OUTSKIRTS`): `dalle` `tour` (1970s, balconies), `brique` `angle` (brick, mansard), `verre` `bureaux` (glass offices, whole floors lit), `pignon` (blind gables with an invented painted advertisement), `rue` (24 m street front). `town.info[kind] = { w, d, h, tris, lit }`. The front faces +Z, the back is plain.
- Vertex alpha carries the sodium light of the road on the lowest storeys; it needs no lamp.

## Paris on the low tier
- `src/world/assets/vis-paris.bin` removes triangles no reachable eye can see and hides whole meshes per 6 m zone (`level.visibility`). After ANY change to Paris geometry run `node src/world/tools/visibility.mjs paris` (about 10 minutes); a stale file is ignored, the map is drawn whole and the audit fails on `visibility set matches the map`. `?vis=0` switches it off.
- Shadows come from plain stand-ins: `b.cast(draw, stand)` with `src/world/kit/casters.js`.

Street detail between ankle and arm's reach (shop doors, handles, letter boxes, pipes, bills, chips, damp) comes from `src/world/kit/detail.js`, called by `facade()` and `arcade()`; the cafe from `kit/cafe.js`. `builder.nearby(fn)` puts small parts into meshes that the low tier switches off beyond 11 to 16 m. Hero props and their footprints are listed at the top of `kit/street.js`.

### Scanned surfaces and rooms (Paris page)
- `public/assets/textures/*.webp` holds seven sets composed from CC0 scans (`src/materials/build/scans.py SRC OUT [names]`, sources in CREDITS.md): road, setts, slab, ashlar, bark, cast, burlap. `NAME_c` is colour; `NAME_d` is grey, slopes x and y above, roughness, occlusion and height below. `SETS[..].scan` in `src/materials/manifest.js` binds them. They load only when the map is `paris` (the chase included); `?scans=0` falls back to the painted sets.
- `src/world/kit/rooms.js` draws residential, office and foyer rooms behind lit window panes; `pane(b, cell, p, off)` in `kit/haussmann.js` picks the room.
- Paris vehicles are the `PARK` list in `src/world/maps/paris.js`; `src/world/kit/sight.js` keeps only the instances in view (houses in `MASS` hide them). `level.blobs` is filled by `Builder.blob(x, y, z, w, l, dark, ry)` inside the props.
- `archPrim` and `stripPrim` (`kit/haussmann.js`) use `{ uv: 'keep' }`, so stone joints follow the arch or the moulding.

## Render: moods, lamps and the chase

- `ctx.level.mood` is `dusk` (default) or `night`; `?mood=` overrides it for tests. Values live in `src/render/mood.js`. The renderer notices a new `level.mood`, `level.lamps` array or `level.id` by itself, but behind a fade call `await ctx.lighting.mapChanged()` after swapping `ctx.level`: it adopts mood and lamps, rescans materials, loads the bake and snaps the exposure.
- `ctx.level.lamps = [{ position, color, intensity, range, kind, direction?, size?, glow? }]`. Irradiance at distance d is `intensity / (d² + 0.6)`, faded to zero at `range`; a street lantern is about 70 over 17 m, a sign 25 over 12 m. `kind: 'window'` lights and streaks more softly. `direction` limits a lamp to one side (signs, shop fronts). `glow: false` hides its sprite. Do not add PointLights for these.
- Static lamps are baked with occlusion into `src/render/assets/ambient-<level.id>.bin` by `node src/render/bake/ambient.mjs <id>` (opens `?map=<id>`; `level.id` must match). Rebake after changing geometry, base colours or lamps; only colliders and lamps are checked, so a purely visual change is not noticed. A stale or missing file falls back to a live bake, unshadowed for lamps on low. Characters and the viewmodel sample the same volume.
- Moving lights: `const l = ctx.lighting.lamps.add({ position, direction, color, intensity, range, angle })`, change the fields in place, `l.remove()` at the end. Any number may exist; the most important 4 (low) or 8 are lit, without shadows. `angle` is the half cone in radians. Headlights are about 900 over 45 m with angle .5, tail lights 14 over 9 m.
- Endless lamps: `const r = ctx.lighting.lamps.setRhythm({ origin, axis, spacing, offset, rows: [{ x, y, color, intensity, range }] })`, at most two rows; move `r.offset` with the road and fade with `r.gain`; `setRhythm(null)` ends it.
- `ctx.lighting.chase = { speed 0..1, spray 0..1, ground (road height), tunnel 0..1, velocity (Vector3) }`. `velocity` is how the static world slides past a still camera in m/s; it must be set on a treadmill, or temporal smoothing ghosts. Set everything back to 0 afterwards. `ctx.pipeline.rush.x/y` is the vanishing point of the edge smear in screen units.
- `mesh.userData.moving = true` before `mapChanged()` marks rigid movers (cars): no temporal ghosting, and a night rim light. Skinned meshes have both already.
- Soft contact shadows: give the level `blobs = [{ x, y, z, w, l, yaw, dark }]`, one entry per thing standing on the ground (each leg, tyre, bag heap, bin, crate). `y` is the height of the surface it stands on, `w` and `l` the full size of the dark patch in metres along local x and z (about 1.3 times the footprint; the edge fades by itself), `yaw` in radians, `dark` 0..0.92 (default 0.6; .8 under a tyre or a sill, .4 under something thin or raised). Everything is drawn in one call, together with the warm pools under street lamps, so use many small ones: up to 1300 per level, only those within 60 m show. Put them in when the level is built; the renderer notices a new `level.blobs` array by itself.
- Contacts that move: `const c = ctx.lighting.blobs.add({ x, y, z, w, l, yaw, dark })`, change the fields in place, `c.remove()` at the end. 64 at once, soldiers on foot included (they already have theirs, as do the chase cars).
- Street lamps (`kind` post, lantern or metro) light a warm pool on the ground below them without setup. Keep the paving under a lamp free of painted light.
- Wet streaks need no setup: up-facing materials under open sky reflect the strongest lamps, tighter as roughness falls (asphalt .35 to .6 reads best).

## Seated soldiers
`const e = ctx.enemies.createSoldier({ kind, seat, anchor, position, yaw, difficulty })` puts one soldier in a vehicle. `anchor` is any `Object3D`; the soldier follows its full transform (roll and pitch included), so update the vehicle before `ctx.enemies.update`. `position` is the seat in the anchor's frame: the top of the cushion under the pelvis, -Z towards the front of the vehicle (use `yaw` when the seat faces elsewhere). `kind` is `rifle`, `breach` or `marks`.

| `seat` | Pose | On death |
|---|---|---|
| `driver` | hands on the wheel (centre .40 up, .47 ahead of the seat), no rifle | slumps in place |
| `passenger` | rifle in the lap, shouldered while aiming | slumps in place |
| `leanL`, `leanR` | hips on the window edge, upper body outside once aiming; the head is about .8 m to the side of the seat | falls out |
| `rider` | motorcycle, hands on bars (.33 to each side, .30 up, .60 ahead), feet on pegs (.36 down) | falls off |
| `pillion` | behind the rider, aims past him | falls off |

- `e.setSeat(name, anchor?, { position, yaw }?)` changes seat at any time; `e.dismount(position, yaw)` puts him on foot and hands him to the squad AI.
- `e.aimAt(point | null)` raises or lowers the rifle (about .4 s) and tracks a world point. `e.fire(end?, hit?, damage?)` fires one round: emits `enemy:fire` from the real muzzle and wounds the player when `hit` is true; returns false while the rifle is not up. `e.reload()`, `e.steer(-1..1)` for drivers and riders (call each frame).
- `enemies.raycast`, `e.damage(amount, hit)` and the events work as on foot. Falls take the vehicle's velocity. `e.eject(velocity)` throws a living or slumped soldier out (crash, explosion). A slumped soldier stays until `e.remove()` or `enemies.clear()`.
- Detail level, shadow hull and budgets are the same as on foot. These soldiers never use the navmesh or cover, so they need no level.

## Arsenal and vehicle damage
Plan, ownership and contract: `docs/ARSENAL.md`.

### Parked vehicles (published, for the world)
`import { parked, PARKED } from './vehicles/parked.js'` → `parked(ctx, [{ kind, x, y, z, yaw, color }])` returns `{ root, update(), dispose() }`; add `root` to the scene, call `update()` once per frame (it only works four times a second), call it after `ctx.carModels` is loaded (it is, before `createLevel`). Origin on the road under the middle, nose along -Z before `yaw`; `color` is optional.
| kind | L x W x H, metres | triangles | 
|---|---|---|
| `hatch` | 3.95 x 1.76 x 1.53 | 9.4k for the 2 nearest within 16 m, otherwise 1.6k; glass 416 |
| `van` | 5.31 x 2.02 x 2.25 | 6.0k, glass 256 |
| `moped` | 1.84 x 0.70 x 1.29 | 2.7k, stands upright |
At most 8 draw calls for any number of them, two texture sets shared with the chase. It draws only: solids, cover and contact shadow stay with the map (`carSolid`, `A.ground`). `PARKED[kind]` holds the sizes.
Baked models: `src/vehicles/build` (cars, bike, street), `src/chase/build` (companion, van interior); the scripts name their inputs. `ctx.carModels` is filled once by `loadChaseModels`.

### ctx.vehicles (published)
`src/vehicles/index.js`, exactly the contract of `docs/ARSENAL.md`, plus: `ctx.vehicles.release(anchor)`; `blast` also takes `kind` (gives `by` in `chase:wreck`); `ctx.weapons.explode(point, { ..., kind, direct })` calls `blast` once by itself, so callers never do. `car.motion` ('drive', 'loose', 'spin', 'roll', 'wreck') is how it moves, `car.state` its health. `anchor.velocity` is in m/s from the last step. Numbers: `node tools/vehicles.mjs`.

### Effects, staging and sound of the arsenal
- `src/fx/effects.js` `BLASTS`: one row per explosion kind (`frag`, `rocket`, `c4`, `vehicle`); unknown kinds play as `frag`. The `explosion` event draws the blast; a direct `ctx.fx.explosion(p, r)` at the same point is merged with it. A nearby car lends its velocity.
- `src/fx/arsenal.js` answers `rocket:fire/hit`, `c4:beep/stick`, `vehicle:glass/hit`. The rocket trail follows `rocket.position` (or `rocket.object.position`) until `rocket.alive === false`, the object leaves the scene, or `rocket:hit`.
- `ctx.cinematics`: `kick(degrees, time)`, `slowmo(scale, time)` (returns whether it started), `flash(strength)`, `shake(amount, distance)`, `stop()`, `active`. `tick(raw)` runs before the step is scaled, `view(raw)` between player and weapons because the kick is added to `player.fovKick`. Slow motion gives way to whoever else writes `ctx.timeScale`. `settings.slowmo === false` or reduced motion turns it off.
- `ctx.audio`: `setMuted(on)`, `muted` (starts from `settings.muted`), `setPace(0..1)`. `src/audio/standin.js` covers sounds the worker has not delivered. Phones get the compact set (`LITE` in `synth/bank.js`). Write AudioParams through `aim()` in `engine.js`: a non-finite value throws.

## Guns of the dead

`src/game/pickups.js` (`ctx.pickups`). On foot, `enemy:death` puts the soldier's gun on offer: `ctx.pickups.prompt` feeds the HUD line, `interact` takes it. `weapons.swap(id, ammo, reserve)` replaces the gun in hand and returns it; it is laid on the same spot as a mesh (`laidGun`, one coarse geometry per weapon). A body's gun becomes such a mesh when the body starts to fade. At most 8 lie around, 60 s each. Standing on a gun already carried feeds its rounds. The replaced weapon is kept as `slot.home` and returns at the next `player:spawn`.
`FOUND` in `defs.js` holds TERN-7, BOLLARD 12 (`pellets`, `cone`; one damage event per soldier per shot) and LONGLINE; their models share `models/found.js` and match `src/enemies/build/guns.py`. Check: `node tools/pickup.mjs`.

The launcher sits in a slot of its own after the two guns, in every mode (`match.equip`). `weapons.launcher()` / action `launcher` (3, H, named touch button) brings it up or goes back to the last gun; `swap` only alternates the guns, and a pickup never trades the launcher away.
