#version 300 es

// #extension GL_OES_standard_derivatives : enable

#ifdef GL_ES
precision mediump float;
#endif

//! https://gist.github.com/greggman/41d93c00649cba78abdbfc1231c9158c

#if defined(VERTEX)
#define attribute in
#define varying out
#else
#define varying in
out mediump vec4 pc_fragColor;
#define gl_FragColor pc_fragColor
#define texture2D texture
#endif

varying vec4 v_position;
varying vec4 v_normal;
varying vec2 v_texcoord;
varying vec4 v_color;

uniform mat4 u_projectionMatrix;
uniform mat4 u_modelViewMatrix;
uniform mat4 u_normalMatrix;
uniform vec2 u_resolution;
uniform float u_time;

#if defined(VERTEX)

// attribute vec4 a_position; // myfolder/myfile.obj
attribute vec4 a_position;
attribute vec4 a_normal;
attribute vec2 a_texcoord;
attribute vec4 a_color;

void main(void) {
  v_position = u_projectionMatrix * u_modelViewMatrix * a_position;
  v_normal = u_normalMatrix * a_normal;
  v_texcoord = a_texcoord;
  v_color = a_color;
  gl_Position = v_position;
}

#else // fragment shader

uniform vec2 u_mouse;
uniform sampler2D u_texture_0;
uniform sampler2D u_texture_1;
uniform vec2 u_texture_0Resolution;
uniform sampler2D u_texture_mask;

uniform float u_kernel01;
uniform float u_spread01;

#include "./chunks/backgroundSize.glsl"
#include "./chunks/gaussianBlur.glsl"
#include "./chunks/magicMask.glsl"

void main() {
  vec2 mouse01 = u_mouse / u_resolution;

  InputProps props;
  props.resolution = u_resolution;
  props.textureResolution = u_texture_0Resolution;
  props.backgroundSizeType = SIZE_MODE_CONTAIN;
  props.maskMode = MASK_MODE_LINE;
  props.lineThickness = 0.005f;
  props.circleRadius = 0.2f;
  props.maskOutline = true;
  props.blur.kernel = int(u_kernel01 * 21.f);
  props.blur.spread = u_spread01 * 10.f;

  gl_FragColor = getFinalColor(u_texture_0, u_texture_1, v_texcoord, mouse01, props, u_texture_mask);
}

#endif
