class_name RepereAttente extends Sprite3D
## Anneau doré au-dessus du partenaire qui attend. Un repère de jeu : il reste visible derrière un mur.
var _t := 0.0

func _ready() -> void:
	var im := Image.create_empty(96, 96, false, Image.FORMAT_RGBA8)
	for y in 96: for x in 96:
		var d := Vector2(x - 47.5, y - 47.5).length()
		var c := Color(Palette.NUIT, 0.75 * clampf(40.0 - d, 0.0, 1.0))
		if absf(d - 38.0) < 4.0: c = Palette.OR
		if absf(y - 47.5) < 17.0 and absf(absf(x - 47.5) - 9.5) < 4.5: c = Palette.IVOIRE
		im.set_pixel(x, y, c)
	texture = ImageTexture.create_from_image(im)
	billboard = BaseMaterial3D.BILLBOARD_ENABLED; no_depth_test = true; shaded = false; pixel_size = 0.0042
	position.y = 2.15; visible = false
	Signaux.attente_changee.connect(func(q: Aventurier, a: bool) -> void:
		if q == get_parent(): visible = a
		elif a: visible = false)
	Signaux.chef_change.connect(func(_a: Aventurier, b: Aventurier) -> void: visible = b == get_parent() and b.attend)

func _process(dt: float) -> void: _t += dt; position.y = 2.15 + sin(_t * 2.6) * 0.05
