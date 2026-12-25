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
| enemies | `src/enemies/**` | `list,alive,spawn(pos,{frozen,yaw}),clear,raycast(o,d,max)` |
| fx | `src/fx/**` | `explosion(pos,radius)`, listens to events |
| audio | `src/audio/**` | `resume,play,setVolume` |
| ui | `src/ui/**`, `src/game/**` | `hideMenu,showMenu,setHudVisible`; `ctx.match.{state,start,score,kills,wave}` |

Surfaces: `concrete metal wood dirt water glass flesh`.
Events: `weapon:fire{weapon,origin,direction,muzzle,end,ads,ammo}` `weapon:reload{weapon,duration,empty}` `weapon:dry` `weapon:equip` `bullet:impact{point,normal,surface,direction,object,body}` `enemy:hit{enemy,amount,part,point,direction}` `enemy:death` `enemy:fire{enemy,origin,end,hit}` `player:damage{amount,from,health}` `player:death` `player:spawn` `player:jump` `player:land{speed}` `player:footstep{surface,sprinting}` `grenade:throw{origin,velocity}` `explosion{point,radius}` `match:wave{wave}` `match:end` `load:step{name}` `load:done` `input:lock`.

Rules: add to a contract, never rename or remove. World generation uses `makeRng`, not `Math.random`. No allocation in per-frame hot paths. `node tools/smoke.mjs` must pass. `node tools/shot.mjs <shot>` renders named situations from `src/core/shots.js`.
Quality levels: `ctx.settings.quality` = low | medium | high | ultra. Target 60 fps at 1080p on a mid-range desktop GPU at high: at most ~400 draw calls and ~2 M triangles per frame including shadows.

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
