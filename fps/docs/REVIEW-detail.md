# M5 REVIEW: van chase and Paris on foot, phone low tier (judged from images only)

## 1. Blind table (written before any other file was opened)
| Pair | Better | Sure | LEFT | RIGHT | Why |
|---|---|---|---|---|---|
| 1 | RIGHT | 95 % | 5.0 | 8.0 | Left: flat van walls, clay ally, jagged gun rim. Right: real foliage, rutted ground, layered metal. |
| 2 | RIGHT | 97 % | 5.0 | 8.5 | Right: dense armoured vehicle with dirt and contact shadow. Left: toy cars, empty walls. |
| 3 | LEFT | 70 % | 7.0 | 5.5 | Left is murky but dense, with convincing effects. Right is cleaner and more readable, materials plain. |
| 4 | LEFT | 55 % | 6.0 | 5.5 | Right is spoiled by damage overlay, blur and compression. Left is well lit but simple. Near coin-flip. |
| 5 | RIGHT | 92 % | 5.5 | 8.5 | Left: bare room, plain walls. Right: scanned rock, snow, conifers, painted crates. |
| 6 | RIGHT | 65 % | 5.5 | 7.0 | Left: good composition, flat facades. Right: effects, crowd, density. |

Not truly blind: the recurring rifle and HUD gave the small project away in all six pairs (pairs 1-2 left, 3 right, 4-6 left).
From that reading: **1 win of 6 (pair 4), and it is against a damage-blurred frame.** Small project mean 5.4, commercial mean 7.4. Not checked against the answer file.

## 2. Scores (/10, against current console shooters)
| Frame | Score | | Frame | Score |
|---|---|---|---|---|
| chase_open | 5.5 | | bastille | 5.5 |
| chase_suv | 5.5 | | rivoli | 5.5 |
| chase_c4_bend | 5.5 | | arcade | 6.0 |
| sq_start | 4.5 | | cafe | 5.5 |
| sq_fire | 4.0 | | crossing | 6.0 |
| sq_launcher | 5.5 | | arrival | 5.5 |
| sq_street | 5.5 | | courtyard | 5.0 |

**Mean 5.4.** The M4 mean of 5.2 came from other frames, mostly high quality, so the two are not directly comparable. As a phone game this is about 6.5.

## 3. The 14 defects of M4
| # | M4 defect | Now | What the frames show |
|---|---|---|---|
| 1 | Milky veil | Looks fixed in calm frames | Rifle blacks are back at 1-4/255 in chase_open and chase_suv. No explosion or wreck frame supplied, which is where the veil was worst. |
| 2 | Clay fireball | Cannot judge | No explosion in the set. |
| 3 | Chalk cracks on windscreens | Cannot confirm | No white asterisks visible, but the windscreens are 30-50 px of grey-green mush. |
| 4 | Identical towers | Better | Slab with balconies, brick block with mansard, glass office, painted gable. Glass is still saturated flat blue. |
| 5 | Companion smeared | Better | No blur, headset, pack, straps. Still smooth clay. See 6. |
| 6 | Headlight reflections as stickers | Better | Longer, ragged, taper out. Still two identical streaks with a dry gap. See 12. |
| 7 | Halo leaves the lamp | Looks fixed | Glow sits on the lens in every chase frame. |
| 8 | Damage does not deform | Mostly cannot judge; one part unchanged | The two-tone car remains: chase_c4_bend 460-480,170-225 and sq_fire 260-280,425-475, grey side on a red car. No bent panel visible. |
| 9 | Launcher is a grey pipe | Better, nearly fixed | Olive tube, yellow band, stencils, coloured warhead. State after firing not shown. |
| 10 | Detonator is a toy | Looks fixed | Hinged orange guard, red button, green LED, stitched glove. Thumb rests beside the button, not on it. |
| 11 | Van is a shoebox | Better | Ribs, rivets, plywood, cable, bullet holes with light shafts. Large flat fields remain. See 4. |
| 12 | Phone panel fights the weapon | Half fixed | Ammo is now clear at bottom centre. Buttons still sit on the warhead and tube (sq_launcher 560-660,480-700; sq_street 575-705,480-620). |
| 13 | Dirty phone image | Partly better | Van and ally no longer smear. World still soft, gun edge stair-stepped. See 1. |
| 14 | Cafe and Rivoli lack grounding | Better | Bottle labels, shelf light, window reflections, coats, menus, bark flakes, posters. Weight and wear still missing. |

Tally: 3 look fixed (1 with a caveat, 7, 10), 8 better (4, 5, 6, 9, 11, 12, 13, 14), 1 unchanged where visible (8), 2 cannot be judged (2, 3).

## 4. The 12 defects that cost the most, ranked
Kinds: (a) denser or scanned-looking model, (b) better textures, (c) lighting or image processing, (d) code or layout.
Coordinates are pixels in the named frame. Triangle figures are proposed targets; current counts cannot be read from an image.

**1. The renderer throws away the detail already there. (c)**
- Where: every frame. Gun: sq_start 440-520,420-470; crossing 660-740,400-450; sq_launcher 480-560,430-480. World: sq_start 345-435,370-450; sq_fire whole scene.
- Wrong: two images glued together. The world is soft and low-resolution; the gun on top has hard 2-px stair-steps, black rims, and a cyan sharpening fringe beside the orange warhead band. Tower windows and car faces dissolve at the distance where you aim.
- Fix: draw gun and hands with 4x MSAA, or resolve them with SMAA/FXAA before sharpening; clamp sharpening to the local min/max of the 4 neighbours so it cannot ring; never sharpen across the gun mask. Render scale floor 0.85 of screen size; pay for it by switching off grain and half the bloom chain. Mipmaps plus anisotropy 4 on road, paving and facades.
- Caveat: these captures are 800x730 and 860x400. Confirm on the real phone at its real pixel ratio.

**2. Building facades are flat cards. (b)**
- Where: bastille 0-340,130-510 and 520-800,160-500; arrival 40-360,150-470 and 450-800,120-460; courtyard 230-800,30-530; crossing 0-240,0-490; rivoli 0-230,0-450.
- Wrong: 40-60 % of each Paris frame. One beige, faint joints, no chipped edges, no soot under sills, no drainpipes. Windows are flat navy or flat orange; nobody lives there. The modern block in bastille is worst: plain blue, pale and yellow rectangles with no frames, floor slabs or interiors.
- Fix: one shared 2048 facade trim sheet (colour + normal + roughness/AO): cut stone with 3-4 mm joints, cornice, sill, shutter, zinc, stone soot. Vertex-colour grime: dark under each sill and on the lowest 1.5 m. Lit windows from an 8-cell interior atlas with a parallax shader (lamp, bookcase, curtain, half blind, silhouette). Modern block: mullions, spandrels, slab edges, ceiling strips. One instanced batch each for drainpipes, vents and shutters: +3-5 draw calls, +15-25k triangles.

**3. The pursuing cars are toys. (a)**
- Where: chase_open 405-465,205-250 and 485-535,200-232; chase_c4_bend 472-550,170-230; chase_suv 385-450,190-250; sq_fire 258-352,418-480.
- Wrong: the thing you stare at all mission. Featureless hood, one-piece bumper, no grille depth, no door gaps, white disc lamps, windscreen as noise with unreadable occupants, and a grey side on a red body.
- Fix: one dense hatchback, one SUV and one bike at 10-14k triangles near, 3k beyond 40 m; max 3 near at once. Real panel gaps, grille cavity, mirrors, wipers, arches with dark gaps, lamps with reflector and lens. One 1024 atlas each with baked AO, dust on the lower third and scratches. Same paint colour on every panel. Two occupants of 1.5k triangles with a clear head and gun outline and a faint dash light.

**4. The van interior is an empty frame around the action. (a)**
- Where: chase_open 0-185,0-400 and 600-860,0-400; chase_suv 0-200,0-400; sq_fire 560-800,60-440; chase_c4_bend 570-860,0-400.
- Wrong: around 40 % of every chase frame, closest to the eye, with the least detail. Left wall flat khaki, right wall flat navy. The rope is four smooth brown rings with a box stuck on it. The first-aid box is a bare block with a green stripe. The red cylinder at 92-135,345-400 says nothing.
- Fix: 12-15k triangles for the whole interior in 2 draw calls: pressed panels with a normal map, wheel-arch box, cargo track, seat belt, straps, real twisted rope with lay and frayed end, metal cabinet with hinges, latch, label and chips, extinguisher with valve, hose and label. One 2048 atlas with baked AO, dents, rust at rivets, boot scuffs. Keep the bullet holes.

**5. Ground surfaces are blurred paint. (b)**
- Where: crossing 0-460,500-730; bastille 0-480,540-730; arcade 60-480,430-730; courtyard 0-480,540-730; arrival 160-480,560-700.
- Wrong: crossing asphalt is a cloudy grey smear without aggregate, patches or gutter. Bastille is a blue sheet with ruler-straight markings and one white streak. Arcade slabs have the same smooth finish. Cobbles are tidy printed scales without height or dirt in the joints.
- Fix: three 1024 scanned-look sets (asphalt, setts, limestone slab) with normal and roughness, plus one 512 fine-detail normal repeated every 0.5 m within 6 m. A low-frequency mask for puddles, tyre polish and oil. One decal atlas in a single instanced call: cracks, tar seams, manhole, drain, gum, worn paint, cigarette ends, leaf drifts at kerbs. Break the bastille streak with puddle and grain roughness.

**6. The companion is a clay figure. (a)**
- Where: chase_open 185-285,175-400; chase_suv 200-285,165-400; sq_start 0-130,310-730.
- Wrong: always on screen in the chase. Head, sleeve, gloves and trousers read as one smooth material. The face is a blank slope, the upper arm a sausage, legs fade into blue. His rifle disappears into his hand.
- Fix: one 12-15k model with a scanned-look 1024 set: cloth folds at elbow and knee, webbing with thickness, ribbed helmet cover, ear cup, jaw and balaclava seam, full rifle outline. Cool rim light along the left contour, warm road light on the right arm, dark contact patch under each boot.

**7. Objects do not sit in the light. (c)**
- Where: bastille 75-290,535-600; cafe 30-370,500-730; crossing 365-460,480-515; rivoli 0-210,455-730; courtyard whole wall; sq_street 180-640,340-480.
- Wrong: even blue fill flattens everything. Sandbags end on a clean straight line, table legs leave almost no shadow, the fallen scooter hovers. Lamps are bright globes but the ground under them stays barely lit; the courtyard lamp lights the arch and little else.
- Fix: bake AO to vertex colours for static props and building bases. One instanced soft blob decal under every leg, tyre, bag and bin (1 draw call). Cut sky fill about 30 %. Additive warm pool decal, 4-5 m wide, under each lamp, matching wall gradient in the lightmap or vertex colour. No new real-time light needed.

**8. Parked vehicles fail up close. (a)**
- Where: rivoli 0-210,455-690 and 195-362,400-472; sq_street 532-690,240-305; crossing 290-345,445-475 and 365-460,480-515.
- Wrong: the red car opens onto pale blue boxes for seats, with no glass, no seals, a white smear for a wheel and almost no reflection on the paint. The van is one white slab. The white moped in crossing is a kit of cylinders.
- Fix: reuse the hatchback of item 3 with 4 colours and baked dirt, instanced. Tinted glass at 60-70 % darkness with one small reflection cubemap hides the interior. Seat backs with headrests, dashboard, door seals, plate, wheels with tyre wall and disc. One moped at 4k and one van at 6k triangles, only two texture sets in total.

**9. Cover and monument look like primitives. (a)**
- Where: arrival 0-340,590-730 and 205-310,505-570; sq_street 0-350,360-515 and 215-315,287-345; bastille 185-480,325-540; crossing 0-130,490-565.
- Wrong: sandbags are pointed flat leaves with knife edges and no weave, seam or sag, and they fill the foreground. Concrete blocks are plain boxes. The column plinth is bare with one flat relief and a wire garland; the drum is stretched masonry.
- Fix: 3 sculpted bag shapes of 350-500 triangles, blunt tied ends, burlap 512 set, sagging under load, instanced (30-40 bags about 15k). Concrete block with chamfer, lifting slots, chips, rust stain. Plinth: real mouldings, swag, bronze lion relief with normal map, lettering, green copper streaks.

**10. Trees are painted paper. (a)**
- Where: rivoli 150-640,0-200 (canopy) and 370-440,80-620 (trunk); arrival 30-240,340-480; crossing 325-410,300-440; bastille 565-675,370-500.
- Wrong: the near canopy is confetti smeared on one large curved sheet with a hard border. Trunk flakes look like stick-on paint. Distant trees are brown cauliflower on pale coral branches.
- Fix: 60-90 crossed cards per near tree, each with a real twig and 15-25 plane leaves in alpha-tested 1024, sizes varied, normals bent outward from the crown, 15-20 % gaps showing sky. Bark: scanned plane-tree set with peeling edges. Lamp light from below on the nearest cards. Near tree 4-5k triangles, far tree a 2-card imposter in the same atlas.

**11. Cafe and arcade are empty shells with visible polygons. (a)**
- Where: cafe 0-800,0-470 (walls, ceiling, beams), 250-335,497-555 and 250-335,660-705 (table, seats); arcade 80-560,0-480 (arches), 665-800,0-410 (shopfront).
- Wrong: ceiling and upper wall take half the cafe frame with nothing on them. Table tops and seats show their corners, coats are flat bibs. Arcade arches are 8-10 straight segments; the shopfront at right is a black post and a blue plane.
- Fix: arches 24 segments with separate keystone and voussoirs and a 1 cm bevel; round tops 28-32 segments with brass edge. Cafe: moulded cornice, picture rail, framed posters, mirror, wall lamps, radiator, curtains, coffee machine with real shape, tap, stacked glasses, till. Shopfront: glazed bay with 20 cm depth, shelf and hats, sign lit from above. About 20k triangles, 3-4 merged calls per room.

**12. Headlight streaks and flying rubble are stuck on. (c)**
- Where: sq_fire 270-360,480-660; sq_start 338-432,458-600; chase_suv 385-450,255-400 (streaks); chase_suv 295-365,240-330 (rubble).
- Wrong: two grey feather boas of equal width and brightness start below the bumper with a dry gap, no lamp colour, no lane-paint interruption. The rubble is five clean pink polyhedra of similar size, without dust, blur or shadow.
- Fix: start streaks at the tyre line, 15-20 % overlap under the bumper, modulate with the asphalt normal and puddle mask, warm-white tint, one lamp 20-30 % dimmer, fade at 8 m; add a soft low-beam pool. Rubble: 3 rough chunk shapes, 80 % under 5 cm, grey-brown broken faces, spin, one soft dust sprite each, gone in 0.8 s.

### Smaller faults, quick to correct
- rivoli 265-305,455-500: a pale translucent rectangle hangs in front of the van. Looks like an object caught half-faded. (d)
- Buttons over the launcher: shift the weapon 8 % right and down or open the button arc. (d)
- chase_suv 210-365,290-310: subtitle runs over rubble and beside the ally; chase_open 700-830,275-350: weapon panel sits on the lit radio. Move the radio. (d)
- crossing 0-240,340-365: shop names good, but all fascias share one blue. (b)
- No enemy is visible in any on-foot frame, so characters on foot are not judged.

## 5. KEEP
- Kestrel rifle model and stitched glove: densest assets here. Only their edges need work.
- Wet orange lamp reflections with asphalt grain (sq_launcher 400-560,420-700): best surface in the set. Use it as the bar for item 5.
- Chase composition: door frame, vanishing point near the crosshair, sodium lamp row, warm against blue.
- Varied skyline, painted SAVON SARCELLE gable, lit motorway signs, concrete overpass.
- Bullet holes with light shafts in the van wall; hazard-striped door frame.
- New detonator and launcher paint scheme.
- Arcade: receding lanterns, warm vault, slanting shadows, hanging signs. Strongest on-foot frame.
- Crossing: column with golden figure closing the street, balcony ironwork, three-globe lamps, shop names, fallen leaves.
- Cafe cement tiles, back-lit bottles, lamp reflections in the windows.
- HUD typography, compass, green speaker name, clear ammo block at bottom centre, large fire button.

## 6. Order of work
Item 1 first, otherwise new detail will not survive to the screen. Then 3, 4 and 6 for the chase, and 2 and 5 for Paris: those five cover most pixels. Item 7 is cheap and should go in with 2 and 5. The rest after that.
Budget check for the new assets, per view: chase about 14k van interior + 15k ally + 3 x 14k cars = 71k triangles. Paris on foot about 25k facade add-ons + 15k sandbags + 25k vehicles + 20k trees = 85k triangles. Both fit under 500k only if they replace the present models instead of adding to them.
