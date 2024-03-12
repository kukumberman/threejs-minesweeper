import * as THREE from "three";
import { Refractor } from "three/examples/jsm/Addons.js";
import vertexShaderSource from "../../shaders/grabPassBase.vertex.glsl";
import fragmentShaderSource from "../../shaders/grabPassDemo.fragment.glsl";

export class PlaneWithGrabPass {
  private _refractor!: Refractor;

  public get sceneObject() {
    return this._refractor as THREE.Mesh;
  }

  public createMesh() {
    const geometry = new THREE.PlaneGeometry();

    const resolution = 1024;

    this._refractor = new Refractor(geometry, {
      color: 0xcbcbcb,
      textureWidth: resolution,
      textureHeight: resolution,
      multisample: 0,
      shader: {
        vertexShader: vertexShaderSource,
        fragmentShader: fragmentShaderSource,
        uniforms: {
          color: {
            value: null,
          },
          tDiffuse: {
            value: null,
          },
          textureMatrix: {
            value: null,
          },
          u_textureResolution: {
            value: [0, 0],
          },
          u_kernel: {
            value: 9,
          },
          u_spread: {
            value: 5.0,
          },
        },
      },
    });

    this._refractor.material.onBeforeCompile = (shader) => {
      const renderTarget = this._refractor.getRenderTarget();
      const texture = renderTarget.texture;
      const resolution = shader.uniforms["u_textureResolution"].value;
      resolution[0] = texture.image.width;
      resolution[1] = texture.image.height;
    };

    //todo: backside rendering not supported by Refractor at the moment
    this._refractor.material.side = THREE.DoubleSide;
  }
}
