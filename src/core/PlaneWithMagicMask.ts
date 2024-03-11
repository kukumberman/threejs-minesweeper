import * as THREE from "three";
import fragmentShaderSource from "../shaders/magicMask.fragment.glsl";
import { ShaderManager } from "./ShaderManager";
import { MagicMaskPainter } from "./magicMask/MagicMaskPainter";
import Mathf from "./Mathf";

// todo: avoid heavy operation of blurring
// - option 1: downsample, pass to shader, blur in shader
// - option 2: downsample, blur once using blit, pass to shader

export enum MaskMode {
  None = 0,
  Line = 1,
  Circle = 2,
  Texture = 3,
}

type Vec2Array = number[];

type GaussianBlurProps = {
  kernel: number;
  spread: number;
};

type InputProps = {
  resolution: Vec2Array;
  textureResolution: Vec2Array;
  backgroundSizeType: number;
  maskMode: number;
  lineThickness: number;
  circleRadius: number;
  maskOutline: boolean;
  blur: GaussianBlurProps;
};

export class PlaneWithMagicMask {
  private _material!: THREE.ShaderMaterial;
  private _sceneObject!: THREE.Mesh;

  private _texture0!: THREE.Texture;
  private _texture1!: THREE.Texture;
  private painter = new MagicMaskPainter(1, 1);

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
        u_mask: { value: this.painter.canvasTexture },
        u_background: { value: undefined },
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
              // todo: performance issue in VR
              kernel: 0,
              spread: 10,
            },
          },
        },
      },
    });

    this._sceneObject = new THREE.Mesh(geometry, this._material);

    this.resizePainter();
  }

  public setTexture0(texture: THREE.Texture) {
    this._texture0 = texture;
    this.setTextureByKey("u_texture_0", texture);
  }

  public setTexture1(texture: THREE.Texture) {
    this._texture1 = texture;
    this.setTextureByKey("u_texture_1", texture);
  }

  public setTextureResolution(width: number, height: number) {
    const uniformProps = this.getProps();
    uniformProps.textureResolution[0] = width;
    uniformProps.textureResolution[1] = height;
  }

  public setWorldSize(width: number, height: number) {
    const uniformProps = this.getProps();
    uniformProps.resolution[0] = width;
    uniformProps.resolution[1] = height;

    this._sceneObject.scale.set(width, height, 1);

    this.resizePainter();
  }

  public setNormalizedMousePositionXY(x01: number, y01: number) {
    const uniformMouse = this._material.uniforms["u_mouse01"].value;
    uniformMouse[0] = x01;
    uniformMouse[1] = y01;
  }

  public setMaskMode(value: MaskMode) {
    this.getProps().maskMode = value;
  }

  public getMaskMode() {
    return this.getProps().maskMode as MaskMode;
  }

  public getCircleRadius() {
    return this.getProps().circleRadius;
  }

  public setCircleRadius(value01: number) {
    this.getProps().circleRadius = value01;
    this.painter.normalizedRadius = value01;
  }

  private getProps() {
    return this._material.uniforms["u_props"].value as InputProps;
  }

  private setTextureByKey(key: string, texture: THREE.Texture) {
    this._material.uniforms[key].value = texture;
  }

  public changeRadiusInDirection(dir: number) {
    const step = 0.01;
    let circleSize = this.getCircleRadius();
    circleSize += Math.sign(dir) * step;
    circleSize = Mathf.clamp(circleSize, step, 0.5);

    this.setCircleRadius(circleSize);

    this.painter.normalizedRadius = this.getCircleRadius();
  }

  public paintAtNormalizedCoord(x: number, y: number) {
    this.painter.paintAtNormalizedCoord(x, y);
  }

  public eraseAtNormalizedCoord(x: number, y: number) {
    this.painter.eraseAtNormalizedCoord(x, y);
  }

  private resizePainter() {
    const { x, y } = this.sceneObject.scale;
    const baseSizePx = 1000;
    this.painter.resize(x * baseSizePx, y * baseSizePx);
    this.painter.clearBlack();

    this.painter.normalizedRadius = this.getCircleRadius();
  }
}
