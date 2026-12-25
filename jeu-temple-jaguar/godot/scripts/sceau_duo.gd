class_name SceauDuo extends Node3D
## Mécanique 1, le serment de pierre : deux dalles à tenir ensemble pendant « duree ».
## Le partenaire tient la sienne grâce à « Attends ». S'il lâche, la charge retombe sans repartir de zéro.
signal scelle
@export var duree := 1.6
@export var ecart := 4.0
var charge := 0.0
var fait := false
var _dalles: Array[Area3D] = []
var _mats: Array[StandardMaterial3D] = []

func _ready() -> void:
	for x: float in [-ecart / 2.0, ecart / 2.0]:
		var a := Area3D.new(); a.position = Vector3(x, 0.05, 0)
		var f := BoxShape3D.new(); f.size = Vector3(1.4, 1.2, 1.4)
		var c := CollisionShape3D.new(); c.shape = f; c.position.y = 0.5; a.add_child(c)
		var d := MeshInstance3D.new(); var b := BoxMesh.new(); b.size = Vector3(1.4, 0.12, 1.4)
		d.mesh = b; d.material_override = Matieres.pierre("pierre", {"mousse": 0.1}); a.add_child(d)
		var filet := MeshInstance3D.new(); var o := TorusMesh.new(); o.inner_radius = 0.42; o.outer_radius = 0.5
		filet.mesh = o; filet.position.y = 0.05; filet.scale.y = 0.35
		var m := Matieres.bronze(); m.emission_enabled = true; m.emission = Palette.TURQUOISE
		filet.material_override = m; a.add_child(filet)
		_mats.append(m); _dalles.append(a); add_child(a)

func occupee(i: int) -> bool:
	return _dalles[i].get_overlapping_bodies().any(func(b: Node3D) -> bool: return b is Aventurier)

func _physics_process(dt: float) -> void:
	if fait: return
	var n := int(occupee(0)) + int(occupee(1))
	var avant := charge
	charge = clampf(charge + (dt / duree if n == 2 else -dt * 0.35), 0.0, 1.0)
	for i in 2:
		_mats[i].emission = Palette.TURQUOISE.lerp(Palette.OR, charge)
		_mats[i].emission_energy_multiplier = 0.4 + (1.2 if occupee(i) else 0.0) + charge * 2.0
	if charge != avant: Signaux.sceau_charge.emit(charge)
	if charge >= 1.0:
		fait = true
		Retours.vibre(80)
		for d in _dalles: Retours.etincelles(d.global_position + Vector3(0, 0.3, 0))
		scelle.emit()
