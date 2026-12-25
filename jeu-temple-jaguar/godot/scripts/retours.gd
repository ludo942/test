extends Node
## Autoload « Retours » : vibration, particules, ralenti. Une fonction par sensation.
var haptique := true
var _reserve := {} # particules réutilisées : aucune allocation en pleine action

func _ready() -> void:
	Signaux.degat.connect(func(_o: Vector3) -> void: vibre(60); fige())

func vibre(ms: int, force := 0.5) -> void:
	if haptique: Input.vibrate_handheld(ms, force)

func fige(duree := 0.06) -> void: # arrêt sur image d'un coup reçu
	Engine.time_scale = 0.05
	await get_tree().create_timer(duree, true, false, true).timeout
	Engine.time_scale = 1.0

func poussiere(ou: Vector3, n := 14) -> void:
	_jette("poussiere", ou, n, Color(0.62, 0.52, 0.42, 0.35), 0.28, Vector3(0, -0.4, 0), 1.1, false)

func etincelles(ou: Vector3, n := 24) -> void:
	_jette("etincelles", ou, n, Palette.OR, 0.05, Vector3(0, -3.5, 0), 3.2, true)

func _jette(type: String, ou: Vector3, n: int, col: Color, taille: float, grav: Vector3, vit: float, brille: bool) -> void:
	var cle := "%s%d" % [type, n]
	var file: Array = _reserve.get_or_add(cle, [])
	var p: GPUParticles3D = null
	for q: GPUParticles3D in file:
		if not q.emitting: p = q; break
	if p == null:
		p = GPUParticles3D.new(); p.one_shot = true; p.emitting = false; p.explosiveness = 0.9
		p.amount = n; p.lifetime = 0.9
		var m := ParticleProcessMaterial.new()
		m.direction = Vector3.UP; m.spread = 75.0; m.gravity = grav
		m.initial_velocity_min = vit * 0.4; m.initial_velocity_max = vit
		m.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_SPHERE; m.emission_sphere_radius = 0.4
		m.scale_min = 0.5; m.scale_max = 1.3
		var fondu := Gradient.new(); fondu.set_color(0, col); fondu.set_color(1, Color(col, 0.0))
		var g := GradientTexture1D.new(); g.gradient = fondu; m.color_ramp = g
		p.process_material = m
		var rond := GradientTexture2D.new(); rond.fill = GradientTexture2D.FILL_RADIAL; rond.fill_from = Vector2(0.5, 0.5); rond.width = 32; rond.height = 32
		rond.gradient = Gradient.new(); rond.gradient.set_color(0, Color.WHITE); rond.gradient.set_color(1, Color(1, 1, 1, 0))
		var v := StandardMaterial3D.new()
		v.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; v.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		v.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES; v.vertex_color_use_as_albedo = true; v.albedo_texture = rond
		if brille: v.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
		var q := QuadMesh.new(); q.size = Vector2.ONE * taille; q.material = v
		p.draw_pass_1 = q
		file.append(p); add_child(p)
	p.global_position = ou
	p.restart()
