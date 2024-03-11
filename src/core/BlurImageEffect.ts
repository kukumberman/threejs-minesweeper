import * as THREE from "three";
import { EffectComposer, TexturePass, ShaderPass, SavePass } from "three/examples/jsm/Addons.js";
import { ShaderManager } from "./ShaderManager";
import gaussianBlurFragmentSource from "../shaders/gaussianBlur.fragment.glsl";

export type BlurEffectOptions = {
  downsample: number;
  iterations: number;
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
      iterations: 2,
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

    const blurPass = new ShaderPass(
      new THREE.ShaderMaterial({
        vertexShader: ShaderManager.baseVertexShaderSource,
        fragmentShader: gaussianBlurFragmentSource,
        uniforms: {
          u_textureResolution: { value: [width, height] },
          u_kernel: { value: this.options.gauss.kernel },
          u_spread: { value: this.options.gauss.spread },
          u_texture: { value: undefined },
        },
      }),
      "u_texture"
    );

    composer.addPass(new TexturePass(t));
    composer.addPass(sp1);
    for (let i = 0; i < this.options.iterations; i++) {
      composer.addPass(blurPass);
    }
    composer.addPass(sp2);
    composer.render(0);

    const downsampledTexture = sp1.renderTarget.texture;
    const blurredTexture = sp2.renderTarget.texture;

    composer.dispose();

    return {
      downsampledTexture,
      blurredTexture,
    };
  }
}
