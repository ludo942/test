class_name CubeGlyphe extends Interactif
## Stèle tournante. 0 soleil, 1 serpent, 2 jaguar, 3 lune.
@export_range(0, 3) var attendu := 0
@export_range(0, 3) var montre := 3
var juste: bool:
	get: return montre == attendu
var _mat := Matieres.glyphe()
var _cube := MeshInstance3D.new()
var _tours := 0
var _anim: Tween

func _ready() -> void:
	libelle = "Tourner"
	super()
	var b := BoxMesh.new(); b.size = Vector3.ONE
	_cube.mesh = b; _cube.material_override = _mat; _cube.position.y = 1.35
	_tours = montre
	_cube.rotation.y = -_tours * PI / 2.0
	add_child(_cube)
	_lueur(false)

func agit() -> void:
	if _anim and _anim.is_running(): return
	_tours += 1
	montre = posmod(_tours, 4)
	_anim = create_tween()
	# la pierre résiste, tourne, puis s'enclenche
	_anim.tween_property(_cube, "rotation:y", -(_tours - 1.05) * PI / 2.0, 0.07).set_ease(Tween.EASE_OUT)
	_anim.tween_property(_cube, "rotation:y", -_tours * PI / 2.0, 0.34).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	Retours.vibre(15)
	await _anim.finished
	_lueur(true)
	Retours.poussiere(global_position + Vector3(0, 0.85, 0))
	Retours.vibre(45 if juste else 20)
	Signaux.glyphe_tourne.emit(self, juste)

func survol(oui: bool) -> void:
	create_tween().tween_property(_mat, "shader_parameter/allume", 0.9 if oui or juste else 0.35, 0.18)

func eclaire(v: float) -> void: _mat.set_shader_parameter("lisible", v)

func _lueur(anime: bool) -> void:
	var c := Palette.OR if juste else Palette.TURQUOISE
	var a := 1.0 if juste else 0.5
	if anime:
		var t := create_tween().set_parallel()
		t.tween_property(_mat, "shader_parameter/lueur", c, 0.25)
		t.tween_property(_mat, "shader_parameter/allume", a, 0.25)
	else:
		_mat.set_shader_parameter("lueur", c); _mat.set_shader_parameter("allume", a)
