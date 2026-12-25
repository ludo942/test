extends Node3D
## Salle témoin construite par code : quatre cubes et leur frise, un sceau à deux, une braise, un gardien, une porte.
var duo := Duo.new()
var hud := Hud.new()
var camera := CameraEpaule.new()
var braise := Braise.new()
var sceau := SceauDuo.new()
var enigme := EnigmeGlyphes.new()
var jaguar := Aventurier.new()
var quetzal := Aventurier.new()

func _ready() -> void:
	_ambiance()
	var mur := Matieres.pierre("pierre", {"mousse": 0.5, "teinte": Color(0.95, 0.86, 0.76)})
	_bloc(Vector3(9, 0.4, 20), Vector3(0, -0.2, -4), Matieres.pierre("sol", {"mousse": 0.3, "echelle": 0.3}))
	_bloc(Vector3(0.6, 5, 20), Vector3(-4.6, 2.5, -4), mur); _bloc(Vector3(0.6, 5, 20), Vector3(4.6, 2.5, -4), mur)
	_bloc(Vector3(3.2, 5, 0.8), Vector3(-2.9, 2.5, -10), mur); _bloc(Vector3(3.2, 5, 0.8), Vector3(2.9, 2.5, -10), mur)
	_bloc(Vector3(2.6, 1.6, 0.8), Vector3(0, 4.2, -10), mur)
	var piege := Matieres.pierre("pierre", {"danger": 1.0, "mousse": 0.0})
	_bloc(Vector3(1.5, 0.06, 1.5), Vector3(3.3, 0.03, 1.2), piege)
	var porte := Porte.new(); porte.position = Vector3(0, 1.7, -10); _garnit(porte, Vector3(2.6, 3.4, 0.5), Matieres.pierre("pierre", {"teinte": Color(0.8, 0.95, 0.9), "mousse": 0.2})); add_child(porte)
	enigme.porte = porte
	for i in 4: # deux de chaque côté : la porte reste visible
		var c := CubeGlyphe.new(); c.position = Vector3([-3.3, -1.95, 1.95, 3.3][i], 0, [-5.4, -8.2, -8.2, -5.4][i])
		c.attendu = [0, 1, 3, 2][i]; c.montre = [3, 1, 2, 1][i]; c.add_to_group("glyphes") # soleil, serpent, lune, jaguar
		_bloc(Vector3(0.8, 0.8, 0.8), c.position + Vector3(0, 0.4, 0), mur)
		add_child(c); enigme.cubes.append(c)
	add_child(enigme)
	var frise := Frise.new(); frise.cubes = enigme.cubes; frise.position = Vector3(0, 3.85, -9.62); add_child(frise)
	var gardien := Gardien.new(); gardien.position = Vector3(-3.4, 0, -0.6); gardien.rotation.y = 0.7; add_child(gardien)
	sceau.position = Vector3(0, 0, -2.5); add_child(sceau)
	_heros(jaguar, "Jaguar", 5.6, 1.8, Color("2a2a30"), Vector3(-0.7, 0.1, 2)); _heros(quetzal, "Quetzal", 5.0, 1.69, Color("7f9db3"), Vector3(0.8, 0.1, 2.6))
	add_child(camera); add_child(hud); add_child(braise); add_child(duo)
	braise.porteur = jaguar; duo.braise = braise
	Signaux.chef_change.connect(func(a: Aventurier, b: Aventurier) -> void:
		a.add_to_group("chef"); b.remove_from_group("chef"); camera.suit(a))
	hud.changer.connect(duo.change); hud.attendre.connect(duo.attends)
	hud.sauter.connect(func() -> void: duo.chef.saute()); hud.rouler.connect(func() -> void: duo.chef.roule())
	hud.agir.connect(func() -> void: if Interactif.courant: Interactif.courant.agit())
	duo.prepare(jaguar, quetzal)
	camera.global_position = jaguar.global_position + Vector3(0, 1.5, 0)
	Signaux.vie_changee.emit(5, 5); Signaux.jade_trouve.emit(1)

func _physics_process(_dt: float) -> void:
	var d := hud.direction + Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	if d != Vector2.ZERO or not duo.chef.has_meta("auto"): duo.chef.direction = d.limit_length(1.0)

func _bloc(t: Vector3, p: Vector3, m: Material) -> void:
	var b := StaticBody3D.new(); b.position = p; _garnit(b, t, m); add_child(b)

func _garnit(b: Node3D, t: Vector3, m: Material) -> void:
	var v := MeshInstance3D.new(); var q := BoxMesh.new(); q.size = t; v.mesh = q; v.material_override = m; b.add_child(v)
	var c := CollisionShape3D.new(); var f := BoxShape3D.new(); f.size = t; c.shape = f; b.add_child(c)

func _heros(h: Aventurier, nom: String, vit: float, taille: float, col: Color, p: Vector3) -> void: # silhouette provisoire : à remplacer par votre modèle
	h.nom = nom; h.vitesse = vit; h.position = p
	var f := CapsuleShape3D.new(); f.radius = 0.3; f.height = taille
	var c := CollisionShape3D.new(); c.shape = f; c.position.y = taille / 2.0; h.add_child(c)
	var m := CapsuleMesh.new(); m.radius = 0.28; m.height = taille
	var s := StandardMaterial3D.new(); s.albedo_color = col; s.roughness = 0.9
	var v := MeshInstance3D.new(); v.mesh = m; v.material_override = s; v.position.y = taille / 2.0; h.add_child(v); h.add_child(RepereAttente.new()); add_child(h)

func _ambiance() -> void:
	var e := Environment.new(); e.background_mode = Environment.BG_COLOR; e.background_color = Color("241a26")
	e.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR; e.ambient_light_color = Color("8d7fa0"); e.ambient_light_energy = 0.4
	e.tonemap_mode = Environment.TONE_MAPPER_AGX; e.glow_enabled = true; e.glow_intensity = 0.6; e.glow_hdr_threshold = 1.1
	e.fog_enabled = true; e.fog_light_color = Color("5a4052"); e.fog_density = 0.018
	var w := WorldEnvironment.new(); w.environment = e; add_child(w)
	for x: float in [-3.9, 3.9]:
		var l := OmniLight3D.new(); l.position = Vector3(x, 2.8, -4.0); l.light_color = Color("ff9d52"); l.light_energy = 1.5; l.omni_range = 9.0; add_child(l)
	var s := DirectionalLight3D.new(); s.rotation_degrees = Vector3(-52, 28, 0); s.light_color = Color("ffb9a0"); s.light_energy = 0.35; s.shadow_enabled = true; add_child(s)
