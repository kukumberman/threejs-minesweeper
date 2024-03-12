import * as THREE from "three";
import chunkBackgroundSize from "../shaders/chunks/backgroundSize.glsl";
import chunkBlending from "../shaders/chunks/blending.glsl";
import chunkCommon from "../shaders/chunks/common.glsl";
import chunkGaussianBlur from "../shaders/chunks/gaussianBlur.glsl";
import chunkMagicMask from "../shaders/chunks/magicMask.glsl";
import vertexShaderSource from "../shaders/base.vertex.glsl";

type TypedObjectWithKeys = { [key: string]: string };

const defaultChunks: TypedObjectWithKeys = {
  backgroundSize: chunkBackgroundSize,
  blending: chunkBlending,
  common: chunkCommon,
  gaussianBlur: chunkGaussianBlur,
  magicMask: chunkMagicMask,
};

export class ShaderManager {
  public static readonly baseVertexShaderSource = vertexShaderSource;

  public installCustomChunks() {
    const prefix = "custom/";
    for (const key in defaultChunks) {
      const name = prefix + key;
      (THREE.ShaderChunk as TypedObjectWithKeys)[name] = defaultChunks[key];
    }
  }
}
