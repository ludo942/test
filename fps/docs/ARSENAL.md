# Arsenal, vehicle damage and chase staging

The user's brief, condensed without loss, then the contract between the three builders. The game is played on a phone, in French. **No regression**: HUD, FPS camera, chase and tunnel loop, port, Paris, loadout, medals, killfeed, downed and respawn all keep working.

## The user's brief
**1. Priority fixes seen on the phone**
- Headlights: less bloom and smaller white halos on the asphalt and the bonnet; bodywork keeps its contrast and radial windscreen cracks are clearly visible.
- When Sarcelle calls an armoured car ("Un blindé ! Visez le moteur !"), show a discreet readable marker on the engine / armour zone without cluttering the screen.
- "Véhicule détruit" gets a brief flash, thrown debris, a distinct hitmarker and a calibrated shake, beyond the text.
- Touch: weapon / equipment switch plus a contextual **C4 detonator** button, visible only while at least one charge is stuck, never in the way of the right thumb nor over "À couvert !" or "Munitions faibles".

**2. Dynamic impacts and cracks on vehicles**
- Windscreen and windows: ballistic hits with glass splinters and a brief flash, then cumulative **radial spider-web cracks** until the pane breaks; headlights and beacons diffuse slightly through the cracks.
- Bodywork: limited decals, sparks along the surface normal, light smoke.
- Zones and states: engine/bonnet (critical, flames, loss of speed), tyres (swerves), doors/boot. `Intact -> Damaged -> Critical -> Wreck / Explosion`.

**3. Arsenal**
- Slot 1: the current primary (KESTREL-5 / SMG), recoil, spread, hitmarkers (white / critical / destruction).
- Slot 2: **rocket launcher** (ADS, heavy recoil, launch smoke, trail, impact and area damage).
- Tactical equipment (`G` / `4` / touch button): **sticky C4** that snaps to a vehicle and follows its position and rotation while it moves (tunnel included), blinking LED, accelerating beep, discreet distance readout.
- Detonator (right click / dedicated key / contextual button): all together or in sequence with a micro-delay.
- Swap times, weapon sway, icons in the loadout and bottom right.

**4. Explosions, staging, audio**
- Layered explosion: flash, shock wave, fireball, thrown parts (doors, wheels, sparks), lasting smoke column, splash damage on nearby vehicles, clean wreck handling.
- Ring road and tunnel: alternating shadow and lamp light, echo in the tunnel, FOV kick on a rocket shot, shake by distance, short slow motion that can be turned off, on C4 or point-blank destruction.
- Procedural Web Audio fallback (shots, rocket launch, C4 beep, breaking glass, deep explosion) with a **Mute** button.

**Rules**: isolated modules, 60 fps on a phone, object pools for particles and debris, hard caps on active impacts and cracks, no heavy allocation in the frame loop. Tuning constants at the top of each file. The launcher and C4 must be usable straight away in the chase while the loadout keeps working.
**Deliverables**: integration plan, code, shortcuts (keyboard, mouse, touch), and a test list: windscreen cracks, C4 stuck in a bend, rocket in the tunnel, no HUD overlap.

## Who owns what
| Builder | Files | Delivers |
|---|---|---|
| **Vehicles** | `src/chase/**`, `src/vehicles/**` (new), `src/player/**`, `src/game/**`, `tools/chase.mjs`, `tools/mission.mjs` | states, zones, cracks, body marks, `ctx.vehicles`, C4 anchoring on cars, pacing with the new weapons, engine marker data, splash on neighbours |
| **Weapons and UI** | `src/weapons/**`, `src/c4/**` (new), `src/ui/**`, `src/core/input.js`, `tools/touch*.mjs` | launcher and C4 in hand, rockets, charges, detonator, touch buttons, HUD markers and hitmarkers, icons, loadout, Mute and slow-motion settings |
| **Effects, staging, sound** | `src/fx/**`, `src/audio/**`, `src/cinematics/**` (new), `src/render/**` | layered explosion, rocket trail, thrown parts, crack glow, headlight balance, FOV kick, slow motion, tunnel echo, all new sounds, mute |

Shared files (`src/main.js`, `src/core/shots.js`, `src/ui/strings.js`, `ARCHITECTURE.md`): smallest possible additions, merged by hand. Code defensively against the other two (`ctx.vehicles?.`, `ctx.cinematics?.`), with a stub if you need one to test, not committed over their files.

## Contract
```js
// Vehicles: works on moving pursuers (chase) and answers null elsewhere
ctx.vehicles.raycast(origin, dir, max) // nearest { vehicle, zone, point, normal, distance, surface } | null
ctx.vehicles.attach(vehicle, point, normal) // -> anchor { vehicle, alive, position: Vector3, quaternion: Quaternion, velocity: Vector3 }: live world transform, updated every step before weapons; alive false once the car is removed
ctx.vehicles.blast(point, { radius, inner, damage, source, direct }) // area damage on cars; `direct` is the vehicle struck. Called by weapons.explode, once
vehicle.state // 'intact' | 'damaged' | 'critical' | 'wreck'; vehicle.kind, vehicle.spec.boss, vehicle.pos, vehicle.vel
ctx.vehicles.weakSpot() // { position: Vector3, health: 0..1, kind: 'engine' } | null: what the marker follows (armoured car on screen, engine still alive)

// Weapons
WEAPONS.pelican // launcher, invented name PELICAN-70, slot 2; ctx.weapons.setLoadout(['kestrel', 'pelican']) by default in the mission
ctx.c4 // { count, charges: [{ anchor, position, distance }], arm(), throw(), detonate(mode = 'all' | 'sequence'), clear() }
ctx.weapons.explode(point, { radius, inner, damage, source, kind: 'frag' | 'rocket' | 'c4' | 'vehicle', direct }) // the only entry to blast damage

// Staging
ctx.cinematics // { kick(degrees, time), slowmo(scale = .35, time = .55), flash(strength) }: honours settings.slowmo and reduced motion; never stacks; restores ctx.timeScale even on death, pause, quit
ctx.audio.setMuted(on), ctx.audio.muted
```
Events: `vehicle:state {vehicle, state, previous}`, `vehicle:hit {vehicle, zone, point, normal, critical, surface}`, `vehicle:glass {vehicle, point, normal, velocity, broken}`, `chase:wreck {car, why, point, by}` (`by`: 'rocket' | 'c4' | 'bullet' | 'crash' | 'explosion', plus `close` when under 9 m), `rocket:fire {origin, direction, muzzle, rocket}`, `rocket:hit {point, normal, vehicle}`, `c4:throw`, `c4:stick {charge, vehicle, point}`, `c4:beep {charge, position, rate}`, `c4:detonate {charge, position, index}`, `explosion {point, radius, damage, source, kind}` (exists).

Controls: `G` or `4` throws C4 (action `tactical`), `X` detonates (action `detonate`), right click detonates **only while the C4 / detonator is in hand**, otherwise it aims as before; the frag moves to `T` and mouse button 5. `M` mutes. On a phone: tactical button, swap, detonator button near the top of the right cluster, only with a live charge.
Chase supply: launcher 1 loaded + 5 in reserve, 4 C4, topped up at each checkpoint; the armoured car needs about two rockets, or two C4, or sustained engine fire.
Caps on `low`: 6 cracks per windscreen and 3 per side window, 24 body marks in total, 12 thrown parts, 4 rockets, 6 charges, chase still under 150 draw calls and 500 k triangles.
