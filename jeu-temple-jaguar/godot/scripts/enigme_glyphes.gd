class_name EnigmeGlyphes extends Node3D
## Relie des cubes à une porte. Résolution : cascade d'or, puis la porte s'ouvre.
@export var cubes: Array[CubeGlyphe] = []
@export var porte: Porte
var resolue := false

func _ready() -> void: Signaux.glyphe_tourne.connect(_verifie)

func _verifie(_c: CubeGlyphe, _j: bool) -> void:
	if resolue or not cubes.all(func(c: CubeGlyphe) -> bool: return c.juste): return
	resolue = true
	for c in cubes: c.desactive()
	await get_tree().create_timer(0.25).timeout # le silence avant la récompense
	for c in cubes:
		Retours.etincelles(c.global_position + Vector3(0, 1.4, 0))
		Retours.vibre(25)
		await get_tree().create_timer(0.16).timeout
	Signaux.enigme_resolue.emit(porte.global_position if porte else global_position)
	if porte: porte.ouvre()
