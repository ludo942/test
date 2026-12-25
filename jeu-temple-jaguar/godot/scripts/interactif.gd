class_name Interactif extends Area3D
## Tout ce qui s'active avec « Agir ». Surcharger agit(). Signale sa présence au HUD.
@export var libelle := "Agir"
@export var portee := 1.7
static var courant: Interactif
var actif := true
var _proches: Array[Node3D] = []

func _ready() -> void:
	var f := SphereShape3D.new(); f.radius = portee
	var c := CollisionShape3D.new(); c.shape = f; add_child(c)
	body_entered.connect(func(b: Node3D) -> void: _proches.append(b); _revoit())
	body_exited.connect(func(b: Node3D) -> void: _proches.erase(b); _revoit())
	Signaux.chef_change.connect(func(_a: Aventurier, _b: Aventurier) -> void: _revoit())

func _revoit() -> void:
	var a_portee := actif and _proches.any(func(b: Node3D) -> bool: return b.is_in_group("chef"))
	if a_portee and courant != self:
		courant = self
		survol(true)
		Signaux.action_possible.emit(self, libelle)
	elif not a_portee and courant == self:
		courant = null
		survol(false)
		Signaux.action_possible.emit(null, "")

func desactive() -> void: actif = false; _revoit()
func survol(_oui: bool) -> void: pass
func agit() -> void: pass
func _exit_tree() -> void: if courant == self: courant = null
