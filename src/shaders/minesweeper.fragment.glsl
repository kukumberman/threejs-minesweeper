varying vec2 v_uv;

uniform vec2 u_mousePosition01;
uniform vec2 u_gridSize;
uniform sampler2D u_runtimeTexture;

void main() {
  vec2 uv = v_uv * u_gridSize;
  vec2 uvFrac = fract(uv);
  vec2 uvFloor = floor(uv);

  vec2 mousePositionInGrid = u_mousePosition01 * u_gridSize;
  mousePositionInGrid = floor(mousePositionInGrid);
  vec2 gridMin = step(mousePositionInGrid, uvFloor);
  vec2 gridMax = step(uvFloor, mousePositionInGrid);
  float value = gridMin.x * gridMin.y * gridMax.x * gridMax.y;

  vec3 color = vec3(uvFrac.x, uvFrac.y, value);

  gl_FragColor = vec4(color, 1.0);
  // gl_FragColor = texture2D(u_runtimeTexture, v_uv);
}
