class_name Frise extends Node3D
## Glyphes cibles au-dessus de la porte : éteints, puis dorés quand le cube correspondant est juste.
@export var cubes: Array[CubeGlyphe] = []
var _mats: Array[ShaderMaterial] = []

func _ready() -> void:
	for i in cubes.size():
		var v := MeshInstance3D.new(); var b := BoxMesh.new(); b.size = Vector3.ONE
		var m := Matieres.glyphe()
		m.set_shader_parameter("allume", 0.12); m.set_shader_parameter("lueur", Palette.OR)
		v.mesh = b; v.material_override = m; v.scale = Vector3.ONE * 0.62
		v.position.x = (i - (cubes.size() - 1) / 2.0) * 0.74
		v.rotation.y = -cubes[i].attendu * PI / 2.0
		add_child(v); _mats.append(m)
	Signaux.glyphe_tourne.connect(func(_c: CubeGlyphe, _j: bool) -> void: _maj())
	_maj()

func _maj() -> void:
	for i in cubes.size():
		create_tween().tween_property(_mats[i], "shader_parameter/allume", 1.0 if cubes[i].juste else 0.12, 0.3)
