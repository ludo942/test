class_name Gardien extends Node3D
## Statue brisée. Pierre inerte tant que le duo est loin ; yeux d'ambre quand elle l'a repéré.
@export var portee := 7.0
var eveil := 0.0
var _oeil := StandardMaterial3D.new()

func _ready() -> void:
	var p := Matieres.pierre("pierre", {"mousse": 0.7})
	# volumes provisoires, à remplacer par une tête sculptée au format .glb
	_v(Vector3(1.3, 0.7, 1.4), Vector3(0, 0.35, 0), p); _v(Vector3(1.1, 0.5, 1.5), Vector3(0, 1.25, 0.1), p); _v(Vector3(1.05, 0.6, 0.7), Vector3(0, 0.85, -0.35), p)
	_oeil.albedo_color = Color("2a1608"); _oeil.emission_enabled = true; _oeil.emission = Color("ff9a26"); _oeil.emission_energy_multiplier = 0.0
	for s: float in [-1.0, 1.0]:
		var o := MeshInstance3D.new(); var m := SphereMesh.new(); m.radius = 0.1; m.height = 0.2
		o.mesh = m; o.material_override = _oeil; o.position = Vector3(s * 0.32, 1.32, 0.84); add_child(o)

func _v(t: Vector3, p: Vector3, m: Material) -> void:
	var v := MeshInstance3D.new(); var b := BoxMesh.new(); b.size = t; v.mesh = b; v.material_override = m; v.position = p; add_child(v)

func _process(dt: float) -> void:
	var vu := get_tree().get_nodes_in_group("chef").any(func(h: Node3D) -> bool: return h.global_position.distance_to(global_position) < portee)
	eveil = move_toward(eveil, 1.0 if vu else 0.0, dt / 0.6)
	_oeil.emission_energy_multiplier = eveil * (3.0 + 0.5 * sin(Time.get_ticks_msec() * 0.003))
