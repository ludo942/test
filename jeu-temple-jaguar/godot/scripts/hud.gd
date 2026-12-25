class_name Hud extends CanvasLayer
## HUD portrait : état en haut à gauche, pause à droite, pouce gauche libre, « Agir » au centre du pouce droit.
signal agir
signal sauter
signal rouler
signal changer
signal attendre
const BAS := 40.0
var _coeurs := Label.new()
var _compte := Label.new()
var _sceau := ProgressBar.new()
var _btn := {}
var _pouls: Tween
var _manche := Vector2.ZERO
var _doigt := -1
var _depart := Vector2.ZERO
var direction: Vector2:
	get: return _manche

func _ready() -> void:
	var r := Control.new(); r.set_anchors_preset(Control.PRESET_FULL_RECT); r.mouse_filter = Control.MOUSE_FILTER_IGNORE; add_child(r)
	var haut := VBoxContainer.new(); haut.position = Vector2(28, 28 + _encoche()); r.add_child(haut)
	for l: Label in [_coeurs, _compte]:
		l.add_theme_font_size_override("font_size", 34); l.add_theme_color_override("font_color", Palette.IVOIRE)
		l.add_theme_color_override("font_outline_color", Palette.NUIT); l.add_theme_constant_override("outline_size", 10); haut.add_child(l)
	_coeurs.add_theme_font_size_override("font_size", 44); _coeurs.add_theme_color_override("font_color", Color("e8557a"))
	_sceau.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP); _sceau.custom_minimum_size = Vector2(300, 14); _sceau.position = Vector2(-150, 190)
	_sceau.show_percentage = false; _sceau.max_value = 1.0; _sceau.visible = false
	_sceau.add_theme_stylebox_override("fill", _fond(Palette.OR, 7)); _sceau.add_theme_stylebox_override("background", _fond(Color(Palette.NUIT, 0.6), 7)); r.add_child(_sceau)
	# rayon, décalage du centre depuis le coin bas droit
	_bouton(r, "Sauter", 74, Vector2(-104, -126), sauter)
	_bouton(r, "Agir", 62, Vector2(-262, -96), agir)
	_bouton(r, "Rouler", 50, Vector2(-94, -278), rouler)
	_bouton(r, "Changer", 46, Vector2(-226, -238), changer)
	_bouton(r, "Attends", 46, Vector2(-94, -396), attendre)
	Signaux.action_possible.connect(_action)
	Signaux.vie_changee.connect(func(v: int, m: int) -> void: _coeurs.text = "♥".repeat(v) + "♡".repeat(m - v))
	Signaux.jade_trouve.connect(func(n: int) -> void: _jades = n; _ecrit())
	Signaux.pieces_changees.connect(func(n: int) -> void: _pieces = n; _ecrit())
	Signaux.sceau_charge.connect(func(x: float) -> void: _sceau.value = x; _sceau.visible = x > 0.0 and x < 1.0)
	Signaux.attente_changee.connect(func(_q: Aventurier, a: bool) -> void: _btn["Attends"].text = "Viens" if a else "Attends")
	_ecrit(); _action(null, "")

var _jades := 0
var _pieces := 0
func _ecrit() -> void: _compte.text = "Jades %d/7   Pièces %d" % [_jades, _pieces]

func _encoche() -> float:
	var e := DisplayServer.get_display_safe_area(); var f := DisplayServer.window_get_size()
	return float(e.position.y) / maxf(1.0, f.y) * 1280.0 if OS.has_feature("mobile") else 0.0

func _fond(c: Color, r: int, bord := Color.TRANSPARENT, ep := 0) -> StyleBoxFlat:
	var s := StyleBoxFlat.new(); s.bg_color = c; s.set_corner_radius_all(r); s.border_color = bord; s.set_border_width_all(ep); s.anti_aliasing = true; return s

func _bouton(r: Control, nom: String, ray: float, o: Vector2, s: Signal) -> void:
	var b := Button.new(); b.text = nom; b.focus_mode = Control.FOCUS_NONE; b.action_mode = BaseButton.ACTION_MODE_BUTTON_PRESS
	b.anchor_left = 1; b.anchor_right = 1; b.anchor_top = 1; b.anchor_bottom = 1
	b.offset_left = o.x - ray; b.offset_right = o.x + ray; b.offset_top = o.y - ray - BAS; b.offset_bottom = o.y + ray - BAS
	b.pivot_offset = Vector2(ray, ray); b.add_theme_font_size_override("font_size", 24 if ray > 55 else 20)
	_habille(b, Color(Palette.NUIT, 0.55), Color(Palette.IVOIRE, 0.35), Palette.IVOIRE, int(ray))
	b.pressed.connect(func() -> void: s.emit()); _btn[nom] = b; r.add_child(b)

func _habille(b: Button, fond: Color, bord: Color, texte: Color, ray: int) -> void:
	for e: String in ["normal", "hover"]: b.add_theme_stylebox_override(e, _fond(fond, ray, bord, 3))
	b.add_theme_stylebox_override("pressed", _fond(fond.lightened(0.2), ray, bord, 3))
	for e: String in ["font_color", "font_hover_color", "font_pressed_color"]: b.add_theme_color_override(e, texte)

## « Agir » : effacé quand il ne sert à rien, plein et nommé quand il sert.
func _action(cible: Node, libelle: String) -> void:
	var b: Button = _btn["Agir"]
	if _pouls: _pouls.kill()
	if cible:
		b.text = libelle; b.modulate.a = 1.0
		_habille(b, Palette.OR, Color.WHITE, Palette.NUIT, 62)
		b.scale = Vector2.ONE * 0.7
		_pouls = create_tween()
		_pouls.tween_property(b, "scale", Vector2.ONE * 1.12, 0.16).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
		_pouls.tween_property(b, "scale", Vector2.ONE, 0.12)
	else:
		b.text = "Agir"; b.scale = Vector2.ONE; b.modulate.a = 0.45
		_habille(b, Color(Palette.NUIT, 0.4), Color(Palette.IVOIRE, 0.2), Palette.IVOIRE, 62)

func _unhandled_input(e: InputEvent) -> void: # joystick flottant : naît sous le pouce gauche
	var l := get_viewport().get_visible_rect().size
	if e is InputEventScreenTouch:
		if e.pressed and _doigt < 0 and e.position.x < l.x * 0.5 and e.position.y > l.y * 0.45: _doigt = e.index; _depart = e.position
		elif not e.pressed and e.index == _doigt: _doigt = -1; _manche = Vector2.ZERO
	elif e is InputEventScreenDrag and e.index == _doigt:
		var d: Vector2 = (e.position - _depart) / 90.0
		_manche = d.limit_length(1.0) if d.length() > 0.15 else Vector2.ZERO
