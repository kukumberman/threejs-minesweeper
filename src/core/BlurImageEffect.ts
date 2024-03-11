import * as THREE from "three";
import { EffectComposer, TexturePass, ShaderPass, SavePass } from "three/examples/jsm/Addons.js";
import { ShaderManager } from "./ShaderManager";
import gaussianBlurFragmentSource from "../shaders/gaussianBlur.fragment.glsl";

// ?
// used for testing purposes
const tempShader = `
  uniform sampler2D u_texture;
  varying vec2 v_uv;
  void main() {
    vec4 col = vec4(1, 1, 0, 1);
    vec4 diffuse = texture2D(u_texture, v_uv);
    gl_FragColor = vec4(v_uv, 0, 1);
    gl_FragColor = diffuse;
    gl_FragColor = diffuse * col;
  }`;

export type BlurEffectOptions = {
  downsample: number;
  gauss: {
    kernel: number;
    spread: number;
  };
};

export class BlurImageEffect {
  public options: BlurEffectOptions;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.options = {
      downsample: 4,
      gauss: {
        kernel: 9,
        spread: 3,
      },
    };
  }

  public process(t: THREE.Texture) {
    const width = t.image.width >> this.options.downsample;
    const height = t.image.height >> this.options.downsample;

    const sp1 = new SavePass();
    const sp2 = new SavePass();

    const composer = new EffectComposer(this.renderer);
    composer.renderToScreen = false;
    composer.setSize(width, height);
    composer.addPass(new TexturePass(t));
    composer.addPass(sp1);
    composer.render(0);

    const downsampledTexture = sp1.renderTarget.texture;

    const blurPass = new ShaderPass(
      new THREE.ShaderMaterial({
        vertexShader: ShaderManager.baseVertexShaderSource,
        fragmentShader: gaussianBlurFragmentSource,
        uniforms: {
          u_textureResolution: { value: [downsampledTexture.image.width, downsampledTexture.image.height] },
          u_kernel: { value: this.options.gauss.kernel },
          u_spread: { value: this.options.gauss.spread },
          u_texture: { value: downsampledTexture },
        },
      }),
      // ?
      // currently it should not match with the uniform name
      // I manually pass texture to shader, instead of "composer.readBuffer.texture"
      // otherwise it would not work, I came to this idea using this post
      // https://forum.playcanvas.com/t/solved-feedback-loop-issue-shader/21843
      "u_texture1"
    );

    const composer2 = new EffectComposer(this.renderer, composer.readBuffer);
    composer2.renderToScreen = false;
    composer2.addPass(blurPass);
    composer2.addPass(sp2);
    composer2.render(0);

    //?
    // it was written to writeBuffer but then swap happens for next pass
    // also dont use this reference if composer is disposed
    // const blurredTexture = composer2.readBuffer.texture;

    const blurredTexture = sp2.renderTarget.texture;

    composer.dispose();
    composer2.dispose();

    return {
      downsampledTexture,
      blurredTexture,
    };
  }
}
