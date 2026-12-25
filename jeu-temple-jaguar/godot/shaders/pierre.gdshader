shader_type spatial;
// Pierre du temple : texture projetée dans le monde (aucun dépliage UV), mousse sur le dessus,
// salissure en bas, et braises dans les fentes pour les pièges.
uniform sampler2D albedo_tex : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D normale_tex : hint_normal, repeat_enable, filter_linear_mipmap;
uniform sampler2D orm_tex : repeat_enable, filter_linear_mipmap; // R occlusion, V rugosité
uniform float echelle = 0.35;
uniform vec3 teinte : source_color = vec3(1.0);
uniform float mousse : hint_range(0.0, 1.0) = 0.45;
uniform float sol_y = 0.0;
uniform float danger : hint_range(0.0, 1.0) = 0.0;
uniform vec3 couleur_danger : source_color = vec3(1.0, 0.35, 0.12);
varying vec3 pm;
varying vec3 nm;
void vertex() {
	pm = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	nm = normalize(mat3(MODEL_MATRIX) * NORMAL);
}
void fragment() {
	// une seule projection dominante : 3 lectures au lieu de 9, adapté au mobile
	vec3 a = abs(nm);
	vec2 uv; vec3 tx; vec3 ty;
	if (a.y > a.x && a.y > a.z) { uv = pm.xz; tx = vec3(1.0, 0.0, 0.0); ty = vec3(0.0, 0.0, 1.0); }
	else if (a.x > a.z) { uv = vec2(pm.z, -pm.y); tx = vec3(0.0, 0.0, 1.0); ty = vec3(0.0, -1.0, 0.0); }
	else { uv = vec2(pm.x, -pm.y); tx = vec3(1.0, 0.0, 0.0); ty = vec3(0.0, -1.0, 0.0); }
	uv *= echelle;
	vec3 c = texture(albedo_tex, uv).rgb * teinte;
	vec3 orm = texture(orm_tex, uv).rgb;
	vec3 n = texture(normale_tex, uv).xyz * 2.0 - 1.0;
	float gros = texture(orm_tex, uv * 0.13).g; // variation large : casse la répétition
	c *= mix(0.72, 1.18, gros);
	float m = smoothstep(0.35, 0.8, nm.y + (gros - 0.5) * 1.2) * mousse;
	m = max(m, smoothstep(0.5, 0.0, pm.y - sol_y) * mousse * step(0.45, gros));
	c = mix(c, vec3(0.10, 0.15, 0.05) * (0.6 + gros), m);
	float fente = smoothstep(0.62, 0.35, orm.r + orm.g * 0.15);
	float pouls = 0.7 + 0.3 * sin(TIME * 5.0 + pm.x * 2.0);
	ALBEDO = mix(c, c * 0.35, danger * 0.5);
	EMISSION = couleur_danger * fente * danger * pouls * 2.5;
	AO = orm.r;
	ROUGHNESS = clamp(mix(orm.g, 0.95, m), 0.3, 1.0);
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(nm + (tx * n.x + ty * n.y) * 0.8), 0.0)).xyz);
}
