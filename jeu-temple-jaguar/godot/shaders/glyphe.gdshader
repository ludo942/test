shader_type spatial;
// Cube sculpté : quatre glyphes gravés, filet de bronze patiné. À poser sur un BoxMesh de côté 1.
// Faces : +Z soleil, +X serpent, -Z jaguar, -X lune.
uniform sampler2D albedo_tex : source_color, repeat_enable, filter_linear_mipmap;
uniform sampler2D orm_tex : repeat_enable, filter_linear_mipmap;
uniform vec3 lueur : source_color = vec3(0.18, 0.78, 0.69);
uniform float allume : hint_range(0.0, 1.0) = 0.25;
uniform float lisible : hint_range(0.0, 1.0) = 1.0; // 0 = dans le noir, le glyphe se devine à peine
varying vec3 pl;
varying vec3 nl;
void vertex() { pl = VERTEX; nl = NORMAL; }
float disque(vec2 p, float r) { return length(p) - r; }
float glyphe(int k, vec2 p) {
	if (k == 0) { // soleil : disque et huit rayons
		float s = PI / 4.0; float a = mod(atan(p.y, p.x) + s * 0.5, s) - s * 0.5;
		vec2 q = length(p) * vec2(cos(a), sin(a));
		vec2 d = abs(q - vec2(0.29, 0.0)) - vec2(0.05, 0.02);
		return min(abs(disque(p, 0.14)) - 0.03, length(max(d, 0.0)) + min(max(d.x, d.y), 0.0));
	}
	if (k == 1) { // serpent : spirale
		float r = length(p); float a = atan(p.y, p.x) / TAU;
		float t = abs(fract(r / 0.115 - a) - 0.5) * 0.115;
		return max(0.034 - t, r - 0.33);
	}
	if (k == 2) { // jaguar : patte
		float d = disque((p + vec2(0.0, 0.10)) * vec2(0.85, 1.0), 0.15);
		d = min(d, disque(p - vec2(-0.23, 0.08), 0.062));
		d = min(d, disque(p - vec2(-0.085, 0.20), 0.068));
		d = min(d, disque(p - vec2(0.085, 0.20), 0.068));
		return min(d, disque(p - vec2(0.23, 0.08), 0.062));
	}
	return max(disque(p, 0.28), -disque(p - vec2(0.13, 0.05), 0.24)); // lune
}
void fragment() {
	int k = nl.z > 0.5 ? 0 : (nl.x > 0.5 ? 1 : (nl.z < -0.5 ? 2 : 3));
	vec2 p = k == 0 ? pl.xy : (k == 1 ? vec2(-pl.z, pl.y) : (k == 2 ? vec2(-pl.x, pl.y) : vec2(pl.z, pl.y)));
	float cote = step(abs(nl.y), 0.5);
	vec2 uv = (cote > 0.5 ? p : pl.xz) * 0.45 + float(k) * 0.23;
	vec3 c = texture(albedo_tex, uv).rgb; vec3 orm = texture(orm_tex, uv).rgb;
	float d = mix(1.0, glyphe(k, p), cote);
	float e = 0.007;
	vec2 g = vec2(glyphe(k, p + vec2(e, 0.0)) - glyphe(k, p - vec2(e, 0.0)), glyphe(k, p + vec2(0.0, e)) - glyphe(k, p - vec2(0.0, e))) / (2.0 * e);
	float creux = smoothstep(0.008, -0.008, d);
	float pente = smoothstep(0.028, 0.0, abs(d)) * cote;
	float b = max(abs(p.x), abs(p.y));
	float bronze = smoothstep(0.425, 0.43, b) * smoothstep(0.475, 0.47, b) * cote;
	float vert = smoothstep(0.45, 0.6, orm.g);
	c = mix(c, c * 0.32, creux);
	c = mix(c, mix(vec3(0.44, 0.27, 0.12), vec3(0.16, 0.36, 0.30), vert), bronze);
	c = mix(c, min(c * 1.35, vec3(1.0)), smoothstep(0.47, 0.5, b) * 0.6); // arêtes usées
	ALBEDO = c; METALLIC = bronze * (1.0 - vert * 0.7);
	ROUGHNESS = mix(orm.g, 0.4 + vert * 0.4, bronze); AO = orm.r;
	float halo = exp(-max(d, 0.0) * 26.0) * 0.22 * cote;
	EMISSION = lueur * (creux * 1.5 + halo) * allume * mix(0.08, 1.0, lisible);
	vec3 t = k == 0 ? vec3(1.0, 0.0, 0.0) : (k == 1 ? vec3(0.0, 0.0, -1.0) : (k == 2 ? vec3(-1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0)));
	vec3 n = normalize(nl + (t * g.x + vec3(0.0, 1.0, 0.0) * g.y) * pente * -0.9);
	NORMAL = normalize((VIEW_MATRIX * MODEL_MATRIX * vec4(n, 0.0)).xyz);
}
