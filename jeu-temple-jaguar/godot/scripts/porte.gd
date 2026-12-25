class_name Porte extends AnimatableBody3D
@export var hauteur := 3.2
var ouverte := false

func ouvre() -> void:
	if ouverte: return
	ouverte = true
	Retours.vibre(120)
	Retours.poussiere(global_position, 40)
	var t := create_tween()
	t.tween_property(self, "position:y", position.y - 0.06, 0.12)
	t.tween_property(self, "position:y", position.y + hauteur, 1.5).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN_OUT)
