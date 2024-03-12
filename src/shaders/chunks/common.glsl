float luminance(vec3 color) {
  return dot(color, vec3(0.2125, 0.7153, 0.0721));
}

float rand(vec2 n) {
  return fract(sin(dot(n, vec2(12.9898, 4.1414))) * 43758.5453);
}
