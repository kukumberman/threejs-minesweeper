uniform mat4 textureMatrix;

varying vec2 v_uv;
varying vec4 v_uvRefraction;

void main() {
  v_uv = uv;
  v_uvRefraction = textureMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
