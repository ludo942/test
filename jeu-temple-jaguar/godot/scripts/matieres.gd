class_name Matieres
## Fabrique de matériaux. Les textures sont chargées une fois, les matériaux partagés.
static var _cache := {}

static func pierre(nom := "pierre", params := {}) -> ShaderMaterial:
	var cle := nom + str(params)
	if _cache.has(cle): return _cache[cle]
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/pierre.gdshader")
	m.set_shader_parameter("albedo_tex", load("res://tex/%s_d.webp" % nom))
	m.set_shader_parameter("normale_tex", load("res://tex/%s_n.webp" % nom))
	m.set_shader_parameter("orm_tex", load("res://tex/%s_a.webp" % nom))
	for k in params: m.set_shader_parameter(k, params[k])
	_cache[cle] = m
	return m

static func glyphe() -> ShaderMaterial: # un par cube : chacun a sa lueur
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/glyphe.gdshader")
	m.set_shader_parameter("albedo_tex", load("res://tex/pierre_d.webp"))
	m.set_shader_parameter("orm_tex", load("res://tex/pierre_a.webp"))
	return m

static func bronze() -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color("6b4a26"); m.metallic = 0.85; m.roughness = 0.45
	return m
