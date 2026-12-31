# Paris by night: campaign opening and map

Decided by the user: Paris at night; the game opens with a car chase on the ring road (boulevard périphérique) where the player only shoots, then the player leaves the vehicle on foot in the streets of Paris. Target device: a phone (touch, quality `low`, about 800x730 CSS px).

## Flow
1. Menu → **Mission** (first entry of the play screen) starts `chase`. Holdout, Skirmish and Anchorage stay available on every map.
2. `chase` (about 2 min 30): the player is the gunner in the back of a fictional armoured pick-up / van with open rear doors, looking backwards and sideways. The vehicle drives itself. No walking: stick unused, look + fire + aim + reload + swap + grenade remain. Enemy cars and motorbikes catch up, weave, ram, and carry shooters. Tyres, engine, driver and passengers can be hit; cars spin, hit walls, roll and explode.
3. Exit ramp, short run through streets, stop at the edge of the Bastille square. Fade of at most 0.6 s hides the change of map, the player steps out with a short scripted camera move and gets control within 3 s. Then a street fight on foot on map `paris` with objectives: clear the square, reach the arcades, hold the café.
4. Death in the chase restarts from the last of its three checkpoints. The chase can be skipped after it has been seen once.

## Modules and ownership
- `src/chase/` (new): road treadmill, traffic, enemy vehicles, player vehicle, director, checkpoints. Exposes `createChase(ctx)` with `load()`, `start(checkpoint)`, `update(dt)`, `dispose()`, `state`.
- `src/world/maps/paris.js`: map, plus `ctx.level.arrival = { position, yaw, vehicle }` where the player's vehicle stops.
- `src/world/kit/vehicles*.js`: shared fictional vehicles, used by both.
- `src/render/`: night preset, chosen by `ctx.level.mood` (`dusk` for the port, `night` for Paris and the chase).
- `ctx.level.lamps = [{ position, color, intensity, range, kind }]`: every practical light. Render decides how many are real, baked or sprites. Budget on `low`: no more than 4 dynamic lights at once.

## Look of the night
Deep blue sky with warm city glow on low clouds, not black. Wet ground carrying long streaks of light. Sodium-warm street lanterns against cold moon fill, red tail lights, white headlights, green pharmacy cross, café and shop windows. **Hostiles must stay readable on a phone**: light pools behind them, rim light, value contrast; check every lane at arm's length size (400 px wide capture).

## The ring road
Two carriageways of four lanes, concrete central barrier, orange tunnel sections with tiled walls and rhythmic lamps, overpasses, gantry signs in white on blue ("Porte de Bercy", "Porte de Vincennes", "Porte Dorée", "Bastille"), apartment blocks and lit billboards of invented brands, distant Eiffel Tower with its beam. Speed must be felt: lamp rhythm, road spray, camera vibration, wind, light civilian-free traffic of parked or abandoned vehicles only.

## Rules
No real shop, car, film, game or product brand. No civilians. No reference to any real attack or police force: hostiles are the fictional group already in the game. Budgets on `low`: < 150 draw calls, < 500 k triangles, < 150 MB of textures, for the chase as for the map.

## Tone requested by the user
Reference: a blockbuster console chase through Paris, "like an action film". Our scenes, characters, dialogue and layout stay original. What to take from the genre:
- **Open mid-chase.** First frame: already moving, already under fire, a companion shouting next to you, glass breaking. No introduction.
- **Close and physical.** Door frame, broken window edge and a companion's arm or weapon in view; the vehicle jolts, scrapes walls and clips parked cars; sparks, glass and debris fly past the camera.
- **Change of rhythm every 30 to 40 s**: tight street, tunnel, ring road, then the crash or hard stop that puts the player on foot.
- **Two firing positions if time allows**: leaning out of the side window in the streets, then the back of the van on the ring road. Van first; the window is the second step.
- **On foot**: long tree-lined street, wet cobbles covered with yellow leaves, wrecked and bullet-riddled cars as cover, vans with open doors, cornices and balconies above, one distant explosion as a landmark, an emplaced gun or armoured car further down, an ammunition stop in an open van.
- Hostile vehicles are unmarked or carry the fictional group's colours, never police.
