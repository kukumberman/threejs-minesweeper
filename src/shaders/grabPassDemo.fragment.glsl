#include <custom/gaussianBlur>

varying vec2 v_uv;
varying vec4 v_uvRefraction;

uniform vec3 color;
uniform sampler2D tDiffuse;

uniform vec2 u_textureResolution;
uniform int u_kernel;
uniform float u_spread;

void main() {
  vec4 base = texture2DProj(tDiffuse, v_uvRefraction);

  vec2 uv = v_uvRefraction.xy / v_uvRefraction.w;
  vec3 blur = gaussianBlur(tDiffuse, u_textureResolution, uv, u_kernel, u_spread);

  float borderSize = 0.01;
  vec2 bl = step(vec2(borderSize), v_uv);
  vec2 tr = step(v_uv, vec2(1. - borderSize));
  float xx = bl.x * tr.x;
  float yy = bl.y * tr.y;
  float border = xx * yy;

  vec2 gridSize = vec2(2);
  vec2 myUv = v_uv * gridSize;
  vec2 uvFrac = fract(myUv);
  vec2 uvFloor = floor(myUv);
  int cellIndex = int(uvFloor.y * gridSize.x + uvFloor.x);

  vec3 col = vec3(1);

  if (cellIndex == 0) {
    col = base.rgb * vec3(uvFrac, 0);
  } else if (cellIndex == 1) {
    col = base.rgb * vec3(uvFrac, 1);
  } else if (cellIndex == 2) {
    col = base.rgb;
  } else if (cellIndex == 3) {
    col = blur;
  }

  col = mix(vec3(0), col, border);
  gl_FragColor = vec4(col, 1);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
