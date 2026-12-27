# M6 REVIEW: soldiers on foot, van chase, Paris at night, phone layout (judged from images only)

Coordinates are pixels x1-x2,y1-y2 in the named frame (860x484, `sq_*` 800x730). Kinds: (a) model, (b) texture, (c) light or image processing, (d) code or layout.
Causes marked "probable" are inferred from the picture. No source was read, and the answer key was not opened.

## 1. Blind table (each line written before the next pair was opened)
| Pair | Better | Sure | LEFT | RIGHT | Why | Small game, recognised by |
|---|---|---|---|---|---|---|
| 1 | LEFT | 97 % | 9.0 | 5.5 | Left: haze, muzzle light on bodies, layered cloth and gear. Right: flat-blue mannequin, plain wall blocks. | Right: HUD, soldier's jeans |
| 2 | LEFT | 62 % | 7.0 | 6.5 | Left: clear warm/cold street with the column as focus. Right: murky and cluttered, but richer effects and creatures. | Left: HUD, uniform lit windows |
| 3 | LEFT | 80 % | 7.5 | 6.5 | Left: ground scatter, filtered sun, dense mech. Right: strong staging, but painted-looking props and a waxy ally. | Right: HUD, ally |
| 4 | LEFT | 88 % | 8.0 | 6.0 | Left: vehicle has weight and contact shadow, camouflage reads. Right: wreck is folded cards behind a badge. | Right: HUD, wreck |
| 5 | RIGHT | 70 % | 6.5 | 7.5 | Left: arches and lanterns are lovely, shop window is cardboard shapes. Right: rock, snow, ice, foliage. | Left: HUD, shop window |
| 6 | RIGHT | 58 % | 6.0 | 6.5 | Left: near-death red blur, hard to read. Right: legible place and wet street, soldiers are pale cut-outs. | Right: HUD |

**Not truly blind: the HUD and rifle gave the small game away in 6 of 6.** By that reading it wins 2 of 6 (pairs 2 and 6). Both opponents are poor moments: a murky, cluttered crowd and a red damage overlay. Neither win is above 62 % sure. Small game mean 6.3, commercial mean 7.4. Last review: 5.4 against 7.4, 1 win of 6. Pairs differ between reviews, so treat that as a direction, not a measurement.

## 2. Full frames (/10, against current console shooters)
| Frame | Score | Main reason |
|---|---|---|
| foe_close | 5.0 | Proportions are fine at about 150 px. Surface is flat blue, he looks away, rifle hangs unread at his belt. |
| foe_aim | 5.0 | Aiming intent reads from the arms only; the weapon cannot be made out. |
| foe_cover | 5.0 | Best pose (left man), but kneeling in the open. The right man dissolves into white scribble. |
| foe_run | 5.0 | Strides are believable. Middle man is an outline drawing. |
| foe_group | 5.0 | Four men, one readable silhouette (the runner). |
| foe_dead | 4.0 | One plausible body, one heap of scraps. |
| combat | 5.5 | Good sight model and brass. The flash covers the target and the men are blurred. |
| chase_open | 6.5 | Dense van, clear staging. |
| chase_moto | 6.5 | Bikes read at once. Riders are noise. |
| chase_suv | 6.5 | Weak-point marker is clear. |
| chase_tunnel | 6.5 | Strongest light in the chase. Drums float like props. |
| chase_wreck | 5.0 | The payoff moment is the weakest chase frame. |
| arcade | 6.5 | Great vault, bad shop window. |
| arrival | 6.0 | Good square, frosted ground. |
| bastille | 6.0 | Office floors now convincing, ground is not. |
| cafe | 6.0 | Bar and tiles good, ceiling and tables bare. |
| courtyard | 6.0 | Lamp and arch hold it together. The rest is repeated wall. |
| crossing | 7.0 | Best frame in the set: depth, column, ironwork, wet asphalt. |
| rivoli | 6.5 | Real leaves and posters, blank white van. |
| sq_start | 6.0 | Clear, but buttons cover the rifle. |
| sq_fire | 6.0 | Large fire button and ammo clear. |
| sq_launcher | 6.0 | Good launcher, buttons over it. |
| sq_c4 | 5.5 | Car close-up has a shaped front; windscreen is mush. |
| sq_street | 6.0 | Best cobbles. Five buttons on or beside the weapon. |
| sq_menu | 5.0 | Handsome title, but two texts printed on each other. |
| sq_pause | 5.0 | Same overlap. |

**Mean 5.7** (26 frames). On-foot soldier frames alone: **4.9**. Chase: **6.2**. Paris without soldiers: **6.3**. Phone captures: **5.6**.
The previous mean was 5.4, from a set without soldiers and without menus. The common subjects have clearly risen; the soldiers and menus pull the average down.

### The soldiers in detail
- **Anatomy:** acceptable. Head, trunk and leg lengths are right (foe_close 400-495,205-475). Feet too small and too pale. Forearms are smooth tubes (foe_aim 290-335,250-280).
- **Pose:** the runner (foe_group 355-415,235-290) and the kneeling man (foe_cover 250-355,250-385) read at once. foe_close is a relaxed stand with his head turned away at a few metres from the player.
- **Cloth:** jeans have a few folds, one saturated blue, no seams, dirt or wet hem. The jacket is a smooth grey-blue shell.
- **Gear:** the vest has pouches and depth, but it is the same grey-blue as the jacket. Red cap and armband are the only quick identifiers, and they work.
- **Weapon:** see defect 2.
- **Distance:** at 60-90 px the plain man in jeans survives; the camouflaged one breaks up.
- **Corpses:** see defect 8.

## 3. The 12 defects of the last review
| # | Old defect | Now | Based on |
|---|---|---|---|
| 1 | Renderer smears detail, jagged gun | **Unchanged** | crossing 480-620,60-290: facade still brushed. foe_close 470-600,290-370: rail and rim still stair-stepped. The orange launcher band is cleaner (sq_launcher 505-530,440-490), but bright cross-shaped specks sit on the gun rim (sq_fire 450-610,425-490). |
| 2 | Facades are flat cards | Better | bastille 510-830,60-260: mullions, desks, ceiling strips. rivoli 0-300,80-260: courses and mouldings. Lit panes still blank (crossing 670-715,130-190). |
| 3 | Pursuing cars are toys | Better | sq_c4 270-478,385-550: shaped bonnet, grille, bumper, mirrors, plate, one paint colour. Windscreen and people still noise (sq_c4 300-420,392-440). |
| 4 | Van interior empty | **Fixed** | chase_open 38-100,225-385 extinguisher with bands, label and hose; 632-728,125-235 chipped first-aid box; 775-860,190-330 laid rope; pressed panels 0-125,80-300. |
| 5 | Ground is blurred paint | Better | crossing 200-480,340-484: grain, wet patches, leaves. sq_street 180-560,350-730: real cobble pattern. Bastille still smooth and frosted (bastille 130-470,370-484). |
| 6 | Companion is clay | Better | chase_wreck 110-245,185-484: pack, straps, belt pouches, ribbed helmet. Sleeve still a smooth balloon, face a black hole, hand and rifle one lump. |
| 7 | Objects do not sit in light | Better | arrival 295-375,365-380 and sq_street 410-530,335-350: barriers now throw shadow. Soldiers do not (defect 3). |
| 8 | Parked vehicles fail up close | Better | sq_street 530-690,240-305: yellow car has tyres, glass, trim. rivoli 295-405,262-312: the van is still one white slab. No old close view of an open red car to compare. |
| 9 | Cover and monument are primitives | Better | sq_street 0-410,355-535: blunt bags with sag and tone changes. bastille 360-460,210-310: moulding, garland, relief. |
| 10 | Trees are painted paper | Better | rivoli 180-600,10-150: separate twigs and leaves with sky between. Far trees still brown lumps on pale sticks (crossing 380-560,190-270). |
| 11 | Cafe and arcade empty, visible polygons | Better | arcade 340-520,90-290: arches smooth. cafe: curtains, stocked bar, poster. Shop window worse than the vault beside it (arcade 625-810,60-484). |
| 12 | Streaks and rubble stuck on | Better | chase_open 395-475,305-480: streak starts under the bumper, breaks up in the grain. Still two equal white columns in chase_suv 380-460,305-480. Rubble small and brown (chase_suv 270-330,300-360). |

**Tally: 1 fixed, 10 better, 1 unchanged, 0 worse.**

## 4. The 10 defects that cost the most NOW

**1. Soldiers are drawn with a pale scribbled outline. (c)**
- Where: foe_cover 560-605,230-325 and 495-530,250-300; foe_run 410-465,230-330; foe_group 445-475,240-320; foe_aim 500-548,225-300; foe_close 400-495,235-345.
- Wrong: every strap, pouch and sleeve edge carries a broken light-grey line one or two pixels wide. Up close it looks like frost. Beyond a few metres the lines join and the man becomes a wire drawing. It is the first thing seen on every soldier, and the scenery does not have it.
- Fix: probable causes are an edge light that is too strong, and sharpening that amplifies it. Test with each off. Then limit edge light to the outer silhouette, lamp side only, at about a third of today's strength, fading to zero by 15 m. Turn it off for gear. Smooth the normals across pouch edges. Clamp the sharpening to the neighbours' range. At distance use a simpler body: pouches merged, gear painted into the texture, fewer than 3k triangles.

**2. The enemy's weapon cannot be read, so neither can the threat. (a)**
- Where: foe_aim 270-335,235-275; foe_cover 240-325,262-292; foe_close 455-500,290-345; foe_run 385-425,235-260.
- Wrong: in foe_aim and foe_cover you see a stretched arm and a hand, with a dark smudge where the rifle should be. In foe_close the gun hangs at the belt, half merged with the vest. No stock at the shoulder, no cheek on the stock, no clear barrel line. Only foe_run 310-335,265-280 shows a barrel.
- Fix: one enemy rifle of 2-3k triangles with an exaggerated outline: long barrel, curved magazine, visible stock. Two tones, warm wood or tan furniture against dark steel, lighter than the vest. Lock both hands to the grips and the stock to the shoulder in every armed pose. Head turned to the player when alert. Make it 10-15 % larger than real beyond 20 m.

**3. Soldiers do not stand on the street or in its light. (c)**
- Where: foe_aim 322-380,385-430; foe_close 395-425,445-478; foe_cover 275-360,340-385; foe_run 285-300,300-325.
- Wrong: no dark contact under any boot. The pale boot has the same colour as the lit paving, so the leg ends in nothing. Jeans stay the same cold blue whether the man stands in a gold lamp pool or in the dark. They look pasted on.
- Fix: one instanced soft oval under each foot plus one longer body blob pointing away from the nearest lamp: 1 draw call. Dark boots with a thin wet highlight. Darken and dirty the trouser hem. Sample a small warm/cool light table by position and tint the body with it, with darker legs than chest. Drop jeans saturation by about 40 %.

**4. Firing hides the man you are shooting at. (c)**
- Where: combat 385-477,215-285 (flash in the sight), 555-622,270-385 (cartridge), 335-362,250-330 (blurred soldier).
- Wrong: an orange flame fills the lower half of the sight window. The cartridge is larger than the soldiers. The men outside the sight are as blurred as the houses, and neither shows a hit reaction or enough contrast to aim at. The flash throws little visible light on the gun or the walls.
- Fix: when aiming, keep the flash below the lower third of the window, 1 frame, 40 % smaller, with a short warm light on the gun and near paving. Cartridges half the size, thrown right, leaving the view in 0.2 s, with motion blur. Keep soldiers out of the background blur, or limit the blur to the gun and the frame edge. Add dust or cloth puff on hits.

**5. The world is brushed over; the gun is saw-toothed. (c)**
- Where: crossing 380-640,60-340; foe_run 280-330,225-325; chase_moto 285-400,140-200; gun edges chase_open 460-600,285-345 and foe_close 610-720,265-345.
- Wrong: leaves, windows, faces and riders turn into short paint strokes with hard borders, as if a paint filter ran over them. The gun on top has black stair-steps. This hides detail that was paid for. Only the 860x484 frames are used here; the test-machine softness in `sq_*` is not counted.
- Fix: replace the edge-seeking upscaler or sharpener by plain bilinear plus a mild clamped sharpen, and compare. World at 0.85 of screen or more. FXAA or SMAA before sharpening, 4x multisampling on the gun pass only. Mipmaps and anisotropy 4. Check on the real phone.

**6. Menu text is printed on menu text. (d)**
- Where: sq_menu 110-296,353-382 ("Le périphérique, la nuit..." over "Commandes"); sq_pause 110-180,326-350 ("Retour au combat" over "Quitter la partie").
- Wrong: both are unreadable, on the first screen a player sees and on every pause. No visual upgrade survives that first impression.
- Fix: put the hint line in the normal flow under the list, or fix it below the ruler at 16 px distance. Test with 5 and 6 entries at 800x730 and in landscape. An hour of work at most, so do it first.

**7. The wreck is folded black cards. (a)**
- Where: chase_wreck 440-475,122-180, 560-615,112-150, 455-505,170-215 (sheets); 500-555,190-270 (body).
- Wrong: large flat dark rectangles hang in the sky without thickness, bend or motion. The car behind them is an upright dark box; nose, roof or wheels cannot be told apart. No fire, smoke, sparks or dust. The badge covers it as well (345-510,165-210).
- Fix: keep the real car shell and crush it: 2 damaged versions at 6k triangles with bent bonnet, open door, broken glass, visible wheels. Replace sheets with 6-8 small curved parts under 60 cm, spinning and gone in 1 s. One smoke sheet, one spark burst, tyre marks, a warm flash on the road. Move the badge up to the kill list or delay it by 1.5 s.

**8. Bodies on the ground are scraps. (a)**
- Where: foe_dead 470-548,262-298 and 245-392,275-322.
- Wrong: the right body is a pile of grey-white flakes without head, limb or weapon. The left one reads as a man, but he lies stiff in two flat straight legs, outlined in white crumbs, with no shadow and no dropped rifle.
- Fix: 3 authored final poses, one leg bent, one arm under the body, head on the ground. Settle to the ground plane, then swap to one merged mesh. Fix the outline first (defect 1). Add a soft dark patch, a dropped rifle beside the hand and a dull wet stain that does not shine. Limit to 6 bodies.

**9. The companion and the vehicle crews are still modelling clay. (a)**
- Where: chase_wreck 175-250,185-275; chase_open 180-250,210-320; crews chase_moto 355-398,240-290 and 520-565,245-300; chase_open 400-475,250-275.
- Wrong: he is always on screen. The sleeve is a smooth balloon with brown smears, the head a black hole between ear cups, the hand and rifle one beige lump. Riders and passengers are speckled heaps with a red dot.
- Fix: keep the good pack and belt. New upper body only: 4-5k triangles with real elbow folds, rolled cuff, glove seams, jaw and balaclava edge, and a rifle outline separated by a dark gap. One 1024 set. Crews: plain dark jacket, light helmet or face, one bold gun outline, no camouflage texture below 80 px.

**10. Shop windows and lit rooms are empty boxes. (a)/(b)**
- Where: arcade 625-810,60-484; arrival 765-860,75-330; bastille 560-860,255-345; crossing 670-715,130-190; courtyard 160-350,60-320.
- Wrong: the arcade window takes a quarter of the picture and shows two single-colour paper dummies, a blank striped wall and a red stick, with no glass, hats or light. The modern ground floor is one plain orange sheet. Most lit flats are one flat yellow.
- Fix: one 1024 interior atlas of 8 rooms and 4 shop displays, applied with a cheap depth shader: 1 draw call. In the arcade bay, 3 rounded busts with cloth texture, 5 hats on two shelves, a rail with coats, a price card, a small lamp from above, and a faint street reflection on glass: about 6k triangles. Vary lit panes: curtain, lamp, blind, silhouette, off.

### Smaller faults
- bastille 130-470,370-484 and arrival 180-480,320-484: ground looks frosted in pale blue, with a hard straight edge at sq_street 540-700,330-440. Cut the blue sky light and soften that edge. (c)
- sq_start 590-660,480-545; sq_street 578-740,480-650: buttons sit on the gun or launcher. Move the weapon left and down or open the arc. (d)
- cafe 310-390,330-368: the overturned table reads as a dumbbell with an egg. Show the plate, foot and column clearly or stand it up. (a)
- cafe and courtyard show "Off the road!" from the chase during Holdout. This may come from the capture run; check that the subtitle queue is cleared on level change. (d)
- chase_tunnel 468-518,128-178: a plain drum hangs at ceiling height, with no blur or shadow. (a)
- rivoli 412-458,185-410: trunk patches look like army camouflage. Needs finer peeling bark. (b)
- foe_close 0-175,80-320: the wall beside the player is one yellow slab with drawn joints. Add chipped edges and dirt near the ground. (b)
- sq_street 28-52,285-297: the "44 m" distance label is unreadable on the ground. Add a dark plate. (d)

## 5. KEEP
- Crossing: column with golden figure closing the street, balcony ironwork, three-globe lamps, warm shopfronts against blue sky.
- Wet asphalt with grain (crossing 230-420,340-470) and the orange road light (sq_launcher 450-570,500-730).
- Van props: extinguisher, chipped first-aid box, rope, radio. They set the detail level for everything else.
- Chase framing: hazard-striped doorway, vanishing point at the crosshair, row of sodium lamps, tunnel light.
- Arcade vault: receding lanterns, slanting shadows, hat sign.
- Bastille office floors with desks and ceiling strips.
- Kestrel rifle and sight model, stitched glove, detonator, launcher paint.
- Soldier proportions, run and kneel poses, red cap and armband as identifiers.
- Leaves on the near tree, cobble pattern and fallen leaves, torn posters.
- Cafe tiles, back-lit bottles, curtains.
- HUD type, green speaker name, clear ammo block and large fire button.

## 6. Order of work
6 first (small job). Then 1, 3 and 4: light, image and effect work that lifts all seven soldier frames without a new soldier model. Then 2 and 8. Then 7, 9, 10. Test 5 alongside 1, because the same sharpening probably feeds both.
Budget: these fixes add few draw calls (foot shadows 1, room atlas 1, smoke and sparks 2) and replace geometry rather than add it. Current counts cannot be read from an image.
