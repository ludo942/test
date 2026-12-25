class_name Braise extends Node3D
## Mécanique 2, le relais de braise : une seule flamme pour deux.
## Le porteur qui court la fait faiblir, celui qui attend la ravive. « Changer » la lance à l'autre.
@export var portee_relais := 7.0
var porteur: Aventurier
var chaleur := 1.0
var _vol := false
var _lumiere := OmniLight3D.new()

func _ready() -> void:
	_lumiere.light_color = Color("ffa04d"); _lumiere.omni_attenuation = 1.3
	add_child(_lumiere)
	var s := SphereMesh.new(); s.radius = 0.09; s.height = 0.2
	var m := StandardMaterial3D.new(); m.emission_enabled = true; m.emission = Color("ff9a3c"); m.emission_energy_multiplier = 2.5
	var f := MeshInstance3D.new(); f.mesh = s; f.material_override = m; add_child(f)

func rayon() -> float: return lerpf(2.2, 6.5, chaleur)

func relais(vers: Aventurier) -> bool:
	if _vol or porteur == null or vers == porteur: return false
	if porteur.global_position.distance_to(vers.global_position) > portee_relais: return false
	_vol = true
	var a := global_position
	var t := create_tween()
	t.tween_method(func(u: float) -> void:
		global_position = a.lerp(vers.global_position + Vector3(0.4, 1.5, 0), u) + Vector3.UP * sin(u * PI) * 1.3, 0.0, 1.0, 0.42)
	await t.finished
	porteur = vers; _vol = false
	chaleur = minf(1.0, chaleur + 0.25) # récompense : un relais ravive la flamme
	Retours.vibre(30)
	Signaux.braise_changee.emit(porteur, chaleur)
	return true

func _process(dt: float) -> void:
	if porteur and not _vol:
		global_position = porteur.global_position + Vector3(0.4, 1.5, 0)
		chaleur = clampf(chaleur + dt * (0.35 if porteur.attend else -0.05 * porteur.velocity.length() / 5.0), 0.15, 1.0)
	_lumiere.omni_range = rayon() * 1.5
	_lumiere.light_energy = (0.5 + chaleur * 1.0) * (0.94 + 0.06 * sin(Time.get_ticks_msec() * 0.013))
	for c: CubeGlyphe in get_tree().get_nodes_in_group("glyphes"):
		c.eclaire(1.0 - smoothstep(rayon() * 0.7, rayon(), c.global_position.distance_to(global_position)))
