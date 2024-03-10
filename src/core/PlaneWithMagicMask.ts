import * as THREE from "three";
import fragmentShaderSource from "../shaders/magicMask.fragment.glsl";
import { ShaderManager } from "./ShaderManager";

// todo: avoid heavy operation of blurring
// - option 1: downsample, pass to shader, blur in shader
// - option 2: downsample, blur once using blit, pass to shader

export class PlaneWithMagicMask {
  private _material!: THREE.ShaderMaterial;
  private _sceneObject!: THREE.Mesh;

  private _texture0!: THREE.Texture;
  private _texture1!: THREE.Texture;

  public get sceneObject() {
    return this._sceneObject;
  }

  public createMesh() {
    const geometry = new THREE.PlaneGeometry(1, 1);

    this._material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: ShaderManager.baseVertexShaderSource,
      fragmentShader: fragmentShaderSource,
      uniforms: {
        u_texture_0: { value: this._texture0 },
        u_texture_1: { value: this._texture1 },
        u_mouse01: { value: [0.5, 0.5] },
        u_props: {
          value: {
            resolution: [1, 1],
            textureResolution: [0, 0],
            backgroundSizeType: 0,
            maskMode: 2,
            lineThickness: 0.005,
            circleRadius: 0.25,
            maskOutline: true,
            blur: {
              kernel: 21,
              spread: 10,
            },
          },
        },
      },
    });

    this._sceneObject = new THREE.Mesh(geometry, this._material);
  }

  public setTexture0(texture: THREE.Texture) {
    this._texture0 = texture;
    this._material.uniforms["u_texture_0"].value = this._texture0;
  }

  public setTexture1(texture: THREE.Texture) {
    this._texture1 = texture;
    this._material.uniforms["u_texture_1"].value = this._texture1;
  }

  public setTextureResolution(width: number, height: number) {
    const uniformProps = this._material.uniforms["u_props"].value;
    uniformProps.textureResolution[0] = width;
    uniformProps.textureResolution[1] = height;
  }

  public setWorldSize(width: number, height: number) {
    const uniformProps = this._material.uniforms["u_props"].value;
    uniformProps.resolution[0] = width;
    uniformProps.resolution[1] = height;

    this._sceneObject.scale.set(width, height, 1);
  }

  public setNormalizedMousePositionXY(x01: number, y01: number) {
    const uniformMouse = this._material.uniforms["u_mouse01"].value;
    uniformMouse[0] = x01;
    uniformMouse[1] = y01;
  }
}
