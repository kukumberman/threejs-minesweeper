precision mediump float;

varying vec2 v_uv;

uniform vec3 u_colors[9];
uniform vec2 u_mousePosition01;
uniform vec2 u_gridSize;
uniform sampler2D u_runtimeTexture;
uniform sampler2D u_cellTexture0;
uniform sampler2D u_cellTexture1;
uniform sampler2D u_bombTexture;
uniform sampler2D u_flagTexture;
uniform sampler2D u_fontTexture;
uniform vec2 u_fontUvs[4 * 10];

vec2 scaleUv(vec2 uv, vec2 scale, vec2 pivot) {
  uv -= pivot;
  uv *= scale;
  uv += pivot;
  return uv;
}

void unpackFontUv(int index, out vec2 bottomLeft, out vec2 bottomRight, out vec2 topRight, out vec2 topLeft) {
  int j = index * 4;
  bottomLeft = u_fontUvs[j + 0];
  bottomRight = u_fontUvs[j + 1];
  topRight = u_fontUvs[j + 2];
  topLeft = u_fontUvs[j + 3];
}

vec4 SampleFontTexture(int index, vec2 uv) {
  vec2 bottomLeft;
  vec2 bottomRight;
  vec2 topRight;
  vec2 topLeft;

  unpackFontUv(index, bottomLeft, bottomRight, topRight, topLeft);

  float width = abs(bottomRight.x - bottomLeft.x);
  float height = abs(topLeft.y - bottomLeft.y);
  float aspect = width / height;

  float y = topLeft.y > bottomLeft.y ? uv.y : 1.0 - uv.y;

  vec2 a = mix(bottomLeft.xy, bottomRight.xy, uv.x);
  vec2 b = mix(topLeft.xy, topRight.xy, uv.x);
  vec2 myUv = mix(a, b, y);

  vec2 scaledUv = myUv;
  vec2 pivot = mix(bottomLeft, topRight, vec2(0.5));
  float baseScale = 1.5;
  vec2 scale = vec2(baseScale / aspect, baseScale);
  scaledUv = scaleUv(scaledUv, scale, pivot);

  if (scaledUv.x < bottomLeft.x || scaledUv.x > bottomRight.x || scaledUv.y < topLeft.y || scaledUv.y > bottomLeft.y) {
    return vec4(0.0);
  }

  return texture2D(u_fontTexture, scaledUv);
}

vec4 SampleIconTexture(sampler2D tex, vec2 uv) {
  vec2 scale = vec2(1.5);
  uv = scaleUv(uv, scale, vec2(0.5));
  return texture2D(tex, uv);
}

ivec4 SampleDataTextureAsInt4(vec2 uv) {
  vec4 color = texture2D(u_runtimeTexture, uv) * 255.0 + 0.5;
  return ivec4(color);
}

bool IsRevealed(ivec4 color) {
  return color.r == 0;
}

bool IsBomb(ivec4 color) {
  return color.g == 200;
}

bool IsFlag(ivec4 color) {
  return color.g == 100;
}

int GetBombNeighborCount(ivec4 color) {
  return color.b;
}

void main() {
  vec2 uv = v_uv * u_gridSize;
  vec2 uvFrac = fract(uv);
  vec2 uvFloor = floor(uv);

  vec4 colorCellClosed = texture2D(u_cellTexture0, uvFrac);
  vec4 colorCellOpened = texture2D(u_cellTexture1, uvFrac);

  vec2 mousePositionInGrid = u_mousePosition01 * u_gridSize;
  mousePositionInGrid = floor(mousePositionInGrid);
  vec2 gridMin = step(mousePositionInGrid, uvFloor);
  vec2 gridMax = step(uvFloor, mousePositionInGrid);
  float highlight = gridMin.x * gridMin.y * gridMax.x * gridMax.y;

  ivec4 dataColor = SampleDataTextureAsInt4(v_uv);

  bool isRevealed = IsRevealed(dataColor);
  bool isBomb = IsBomb(dataColor);
  bool isFlag = IsFlag(dataColor);
  int bombCount = GetBombNeighborCount(dataColor);

  vec4 numberColor = vec4(u_colors[bombCount], 1);

  vec4 cellColor = vec4(vec3(0.0), 1.0);

  if (isRevealed) {
    if (isBomb) {
      vec4 bombColor = SampleIconTexture(u_bombTexture, uvFrac);
      cellColor = mix(colorCellOpened, bombColor, bombColor.a);
    } else if (bombCount > 0) {
      vec4 fontColor = SampleFontTexture(bombCount, uvFrac);
      cellColor = mix(colorCellOpened, numberColor, fontColor.r);
    } else {
      cellColor = colorCellOpened;
    }
  } else {
    float tint = 0.85;
    vec4 defaultColor = colorCellClosed;
    defaultColor.rgb *= tint;

    vec4 hoverColor = colorCellClosed;

    cellColor = mix(defaultColor, hoverColor, highlight);

    if (isFlag) {
      vec4 flagColor = SampleIconTexture(u_flagTexture, uvFrac);
      cellColor = mix(cellColor, flagColor, flagColor.a);
    }
  }

  gl_FragColor = cellColor;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
