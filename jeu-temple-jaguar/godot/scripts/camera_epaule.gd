class_name CameraEpaule extends SpringArm3D
## Caméra portrait. Le héros occupe le tiers bas, jamais sous les boutons.
@export var recul := 3.6
var cible: Node3D
var choc := 0.0
var _cam := Camera3D.new()
var _regard: Tween
var _libre := true

func _ready() -> void:
	spring_length = recul; margin = 0.15; top_level = true
	rotation_degrees.x = -12.0
	_cam.fov = 62.0; _cam.h_offset = 0.35; _cam.v_offset = 0.15
	add_child(_cam); _cam.make_current()
	Signaux.enigme_resolue.connect(montre)
	Signaux.degat.connect(func(_o: Vector3) -> void: choc = 0.35)

func suit(n: Node3D) -> void:
	cible = n
	if n is CollisionObject3D: add_excluded_object(n.get_rid())

func _physics_process(dt: float) -> void:
	if cible and _libre:
		global_position = global_position.lerp(cible.global_position + Vector3(0, 1.55, 0), 1.0 - exp(-dt * 9.0))
	choc = maxf(0.0, choc - dt)
	var k := choc * choc * 0.6
	_cam.h_offset = 0.35 + randf_range(-k, k)
	_cam.v_offset = 0.15 + randf_range(-k, k)

## Montre l'objectif 1,1 s puis revient. Les commandes restent actives : jamais de cinématique subie.
func montre(ou: Vector3) -> void:
	if _regard: _regard.kill()
	var dep := global_position
	_libre = false
	_regard = create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
	_regard.tween_property(self, "global_position", Vector3(ou.x, dep.y + 0.5, lerpf(dep.z, ou.z, 0.3)), 0.55)
	_regard.parallel().tween_property(_cam, "fov", 50.0, 0.55)
	_regard.tween_interval(1.1)
	_regard.tween_property(_cam, "fov", 62.0, 0.5)
	_regard.parallel().tween_callback(func() -> void: _libre = true)
