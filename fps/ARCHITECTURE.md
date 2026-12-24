# BLACKTIDE architecture

First-person shooter, three.js r187 (WebGL2) + Rapier + Recast. Setting: **Dry Dock 9**, a fictional container port and ship-repair yard, late-day low sun just after rain. Everything (names, map, weapons, art, sounds) is original: nothing from any commercial game.

`src/main.js` builds a `ctx` object in order (ui, pipeline, physics, materials, lighting, level, nav, audio, fx, player, weapons, enemies, match) and every module is `async createX(ctx)` returning an object with `update(dt)`. Units are metres, Y up, player yaw 0 looks along -Z.

| Owner | Files | Contract others rely on |
|---|---|---|
| render | `src/render/**` | `ctx.renderer`, `ctx.pipeline.render/resize`, `ctx.lighting.sun`, `.sunDirection` |
| materials | `src/materials/**` | `ctx.materials.get(name)` returns a shared material; UVs in metres |
| world | `src/world/**` | `ctx.level.{root,navMeshes,coverPoints,bounds,playerSpawns,enemySpawns,update}`; every collider tagged with a `surface` |
| player | `src/player/**`, `src/weapons/{system,defs}.js`, `src/core/physics.js` | fields of `ctx.player`, `ctx.weapons` as in the first commit |
| viewmodel | `src/weapons/viewmodel*`, `src/weapons/models/**` | `root,setWeapon,fire,reload,muzzleWorld,update(dt,state)` |
| enemies | `src/enemies/**` | `list,alive,spawn(pos,{frozen,yaw}),clear,raycast(o,d,max)` |
| fx | `src/fx/**` | `explosion(pos,radius)`, listens to events |
| audio | `src/audio/**` | `resume,play,setVolume` |
| ui | `src/ui/**`, `src/game/**` | `hideMenu,showMenu,setHudVisible`; `ctx.match.{state,start,score,kills,wave}` |

Surfaces: `concrete metal wood dirt water glass flesh`.
Events: `weapon:fire{weapon,origin,direction,muzzle,end,ads,ammo}` `weapon:reload{weapon,duration,empty}` `weapon:dry` `weapon:equip` `bullet:impact{point,normal,surface,direction,object,body}` `enemy:hit{enemy,amount,part,point,direction}` `enemy:death` `enemy:fire{enemy,origin,end,hit}` `player:damage{amount,from,health}` `player:death` `player:spawn` `player:jump` `player:land{speed}` `player:footstep{surface,sprinting}` `grenade:throw{origin,velocity}` `explosion{point,radius}` `match:wave{wave}` `match:end` `load:step{name}` `load:done` `input:lock`.

Rules: add to a contract, never rename or remove. World generation uses `makeRng`, not `Math.random`. No allocation in per-frame hot paths. `node tools/smoke.mjs` must pass. `node tools/shot.mjs <shot>` renders named situations from `src/core/shots.js`.
Quality levels: `ctx.settings.quality` = low | medium | high | ultra. Target 60 fps at 1080p on a mid-range desktop GPU at high: at most ~400 draw calls and ~2 M triangles per frame including shadows.
