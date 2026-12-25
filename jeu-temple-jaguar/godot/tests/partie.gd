extends Node
## Partie jouée sans joueur : godot --headless res://tests/partie.tscn
var d: Node3D
var echecs := 0
var photos := "" # dossier des captures, passé après « -- »

func verifie(nom: String, ok: bool) -> void:
	print(("ok      " if ok else "ÉCHEC   ") + nom); if not ok: echecs += 1

func attend(s: float) -> void: await get_tree().create_timer(s).timeout

func photo(n: String) -> void:
	if photos == "": return
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(photos + "/" + n + ".png")

func va(h: Aventurier, x: float, z: float) -> void:
	h.set_meta("auto", true)
	var butee := 6.0
	while butee > 0.0:
		var e := Vector2(x - h.global_position.x, z - h.global_position.z)
		if e.length() < 0.12: break
		h.direction = e.normalized() * clampf(e.length() * 2.0, 0.25, 1.0)
		await get_tree().physics_frame
		butee -= get_physics_process_delta_time()
	h.direction = Vector2.ZERO

func _ready() -> void:
	var a := OS.get_cmdline_user_args(); if a.size(): photos = a[0]
	d = load("res://demo.tscn").instantiate(); add_child(d)
	await attend(0.8); await photo("1_depart")
	var J: Aventurier = d.jaguar; var Q: Aventurier = d.quetzal
	verifie("Jaguar mène", d.duo.chef == J)
	# mécanique 1 : une seule personne ne suffit pas
	d.duo.attends(); await va(J, -2.0, -2.5); await attend(1.0)
	verifie("un seul sur le sceau : rien", d.sceau.charge == 0.0)
	d.duo.change()
	verifie("l'ancien chef garde son poste", J.attend and not Q.attend and d.duo.chef == Q)
	await attend(0.6)
	verifie("la braise suit le relais", d.braise.porteur == Q)
	await va(Q, 2.0, -2.5); await attend(0.7); await photo("2_sceau")
	verifie("à deux : le sceau charge", d.sceau.charge > 0.2)
	await attend(1.6); verifie("sceau scellé", d.sceau.fait)
	# les cubes
	var c: Array[CubeGlyphe] = d.enigme.cubes
	verifie("serpent déjà juste", c[1].juste)
	verifie("un seul repère d'attente visible", J.get_child(2).visible and not Q.get_child(2).visible)
	for n: int in [0, 3, 2]:
		await va(Q, c[n].position.x * 0.72, c[n].position.z + 1.35); await attend(0.3)
		verifie("Agir s'allume devant le cube %d" % n, Interactif.courant == c[n])
		if n == 0: await photo("3_agir")
		var tours := 0
		while not c[n].juste and tours < 5:
			d.hud.agir.emit(); tours += 1; await attend(0.6)
		verifie("cube %d aligné en %d tours" % [n, tours], c[n].juste)
	await attend(1.0); await photo("4_resolue"); await attend(2.0)
	verifie("énigme résolue, porte ouverte", d.enigme.resolue and d.enigme.porte.position.y > 4.5)
	verifie("Agir s'éteint", Interactif.courant == null)
	await va(Q, 0, -8.0); await photo("5_porte"); await va(Q, 0, -11.6)
	verifie("passage franchi", Q.global_position.z < -11.0)
	Signaux.degat.emit(Vector3.ZERO); await get_tree().create_timer(0.03, true, false, true).timeout
	verifie("coup reçu : arrêt sur image", Engine.time_scale < 0.1)
	await get_tree().create_timer(0.2, true, false, true).timeout
	verifie("le temps reprend", Engine.time_scale == 1.0)
	print("%d échec(s)" % echecs); get_tree().quit(echecs)
