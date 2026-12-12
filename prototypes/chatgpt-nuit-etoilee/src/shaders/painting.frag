#version 300 es
precision highp float;

uniform sampler2D u_original;
uniform sampler2D u_colorMap;
uniform sampler2D u_selection;
uniform float u_hasSelection;

in vec2 v_uv;
out vec4 outColor;

void main() {
  vec4 original = texture(u_original, v_uv);
  vec4 painted = texture(u_colorMap, v_uv);
  float selected = texture(u_selection, v_uv).a;

  // Colorize while retaining the source image's luminance and brush texture.
  float luminance = dot(original.rgb, vec3(0.299, 0.587, 0.114));
  vec3 pigment = painted.rgb * (0.48 + 0.72 * luminance);
  vec3 result = mix(original.rgb, pigment, painted.a * 0.78);

  // A soft cyan overlay makes the current selection easy to see.
  float highlight = selected * u_hasSelection;
  result = mix(result, mix(result, vec3(0.48, 0.88, 1.0), 0.38), highlight);

  outColor = vec4(result, 1.0);
}
