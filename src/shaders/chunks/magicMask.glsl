#ifndef MASK_MODE_LINE
#define MASK_MODE_LINE 1
#endif

#ifndef MASK_MODE_CIRCLE
#define MASK_MODE_CIRCLE 2
#endif

#ifndef MASK_MODE_TEXTURE
#define MASK_MODE_TEXTURE 3
#endif

struct GaussianBlurProps {
  int kernel;
  float spread;
};

struct InputProps {
  vec2 resolution;
  vec2 textureResolution;

  int backgroundSizeType;
  int maskMode;
  float lineThickness;
  float circleRadius;
  bool maskOutline;

  GaussianBlurProps blur;
};

bool IsMouseOutside(vec2 uv) {
  return uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.;
}

vec4 getFinalColor(sampler2D texture_0, sampler2D texture_1, vec2 uv, vec2 mouse01, InputProps props, sampler2D optionalMask) {
  float screenAspectRatio = props.resolution.x / props.resolution.y;

  bool mouseOutside = IsMouseOutside(mouse01);

  vec2 uv_a = uv;
  uv_a.x *= screenAspectRatio;

  vec2 mouse01_a = mouse01;
  mouse01_a.x *= screenAspectRatio;

  // calculate mask
  float mask = 0.;
  if (props.maskMode == MASK_MODE_CIRCLE) {
    float circleSizeEdge = props.circleRadius - 0.02;
    float d = distance(uv_a, mouse01_a);
    float circleStep = 1. - step(props.circleRadius, d);
    float circleSmoothstep = 1. - smoothstep(circleSizeEdge, props.circleRadius, d);
    mask = circleSmoothstep;
  } else if (props.maskMode == MASK_MODE_LINE) {
    mask = step(uv.x, mouse01.x);
  }

  if (mouseOutside) {
    mask = 0.;
  }

  if (props.maskMode == MASK_MODE_TEXTURE) {
    mask = texture2D(optionalMask, uv).r;
  }

  //! webgl2 only
  vec2 size0 = vec2(textureSize(texture_0, 1));

  // transform uv to simulate css "background-size" property
  vec4 result = vec4(0);
  calculateBackgroundSize(size0, props.resolution, props.backgroundSizeType, result);
  vec2 uv2 = (uv * props.resolution - result.xy) / result.zw;

  // sample texture color and apply mask
  vec4 color0 = texture2D(texture_0, uv2);
  vec4 color1 = texture2D(texture_1, uv2);
  vec4 colorWithMask = mix(color0, color1, mask);

  // prevent "ClampToEdgeWrapping" artifact
  vec2 min = step(vec2(0.), uv2);
  vec2 max = step(uv2, vec2(1.));
  float xx = min.x * max.x;
  float yy = min.y * max.y;
  float inside = xx * yy;
  vec4 backgroundColor = vec4(0.5);

  // blurred background color that covers screen
  vec4 resultCover = vec4(0);
  calculateBackgroundSize(props.textureResolution, props.resolution, SIZE_MODE_COVER, resultCover);
  vec2 uvCover = (uv * props.resolution - resultCover.xy) / resultCover.zw;

  vec3 blurred = gaussianBlur(texture_1, props.textureResolution, uvCover, props.blur.kernel, props.blur.spread);
  backgroundColor = vec4(blurred, 1);

  vec4 color = mix(backgroundColor, colorWithMask, inside);

  if (!props.maskOutline) {
    return color;
  }

  if (mouseOutside) {
    return color;
  }

  vec4 finalColor = color;
  vec4 maskColor = vec4(1, 1, 1, 1);

  // display mask outline
  if (props.maskMode == MASK_MODE_LINE) {
    float halfThickness = props.lineThickness * 0.5;
    float d = distance(uv.x, mouse01.x);
    float line = step(d, halfThickness);

    finalColor = mix(color, maskColor, line);
  } else if (props.maskMode == MASK_MODE_CIRCLE || props.maskMode == MASK_MODE_TEXTURE) {
    float d = distance(uv_a, mouse01_a);
    float circle1 = step(d, props.circleRadius);
    float circle2 = step(d, props.circleRadius - props.lineThickness);
    float circle = circle1 - circle2;

    finalColor = mix(color, maskColor, circle);
  }

  return finalColor;
}
