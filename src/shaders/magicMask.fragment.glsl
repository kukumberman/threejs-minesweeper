#include <custom/backgroundSize>
#include <custom/gaussianBlur>
#include <custom/magicMask>

varying vec2 v_uv;

uniform sampler2D u_texture_0;
uniform sampler2D u_texture_1;
uniform sampler2D u_mask;

uniform vec2 u_mouse01;
uniform InputProps u_props;

void main() {
  gl_FragColor = getFinalColor(u_texture_0, u_texture_1, v_uv, u_mouse01, u_props, u_mask);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
