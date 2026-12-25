class_name Duo extends Node
## Changer et Attends. Celui qui attend n'est jamais inutile : il tient un sceau ou éclaire.
var chef: Aventurier
var autre: Aventurier
var braise: Braise

func prepare(a: Aventurier, b: Aventurier) -> void:
	chef = a; autre = b
	Signaux.chef_change.emit(chef, autre)

func change() -> void:
	chef.direction = Vector2.ZERO
	if autre.attend and not chef.attend: # le nouveau chef quitte son poste, l'ancien prend le sien
		autre.attend = false
		chef.attend = true
		Signaux.attente_changee.emit(chef, true)
	var t := chef; chef = autre; autre = t
	if braise: braise.relais(chef)
	Retours.vibre(18)
	Signaux.chef_change.emit(chef, autre)

func attends() -> void:
	autre.attend = not autre.attend
	autre.direction = Vector2.ZERO
	Retours.vibre(12)
	Signaux.attente_changee.emit(autre, autre.attend)

func _physics_process(_dt: float) -> void:
	if autre == null or autre.attend: return
	var e := chef.global_position - autre.global_position; e.y = 0.0
	autre.direction = Vector2(e.x, e.z).normalized() * clampf((e.length() - 1.4) / 1.5, 0.0, 1.0)
