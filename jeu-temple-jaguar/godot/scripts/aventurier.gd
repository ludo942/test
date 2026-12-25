class_name Aventurier extends CharacterBody3D
## Un des deux héros. Le Duo décide qui est piloté, qui suit et qui attend.
@export var nom := "Jaguar"
@export var vitesse := 5.2
var direction := Vector2.ZERO
var attend := false
var _roule := 0.0
var invulnerable: bool:
	get: return _roule > 0.0

func roule() -> void:
	if _roule <= 0.0 and is_on_floor(): _roule = 0.45

func saute() -> void:
	if is_on_floor(): velocity.y = 6.2

func _physics_process(dt: float) -> void:
	_roule = maxf(0.0, _roule - dt)
	var v := Vector3(direction.x, 0.0, direction.y) * vitesse * (1.7 if _roule > 0.0 else 1.0)
	var k := 1.0 - exp(-dt * (14.0 if direction else 18.0)) # départ vif, arrêt net
	velocity.x = lerpf(velocity.x, v.x, k)
	velocity.z = lerpf(velocity.z, v.z, k)
	velocity.y -= 18.0 * dt
	move_and_slide()
	if direction.length() > 0.1:
		rotation.y = lerp_angle(rotation.y, atan2(-direction.x, -direction.y), 1.0 - exp(-dt * 12.0))
