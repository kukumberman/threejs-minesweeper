#include <custom/gaussianBlur>

varying vec2 v_uv;

uniform sampler2D u_texture;
uniform vec2 u_textureResolution;
uniform int u_kernel;
uniform float u_spread;

void main() {
  vec3 blur = gaussianBlur(u_texture, u_textureResolution, v_uv, u_kernel, u_spread);
  gl_FragColor = vec4(blur, 1.);
}
