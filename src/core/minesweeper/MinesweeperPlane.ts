import * as THREE from "three";
import vertexShader from "../../shaders/base.vertex.glsl";
import fragmentShader from "../../shaders/minesweeper.fragment.glsl";
import { generateFontAtlas } from "../font";
import { minesweeperColors } from "./utils";
import MinesweeperService from "./MinesweeperService";

// todo: fix (remove) @ts-ignore

export class MinesweeperPlane {
  private readonly _service: MinesweeperService;
  private readonly _textureLoader: THREE.TextureLoader;

  private _dataTexture!: THREE.DataTexture;
  private _material!: THREE.ShaderMaterial;
  private _sceneObject!: THREE.Mesh;

  private _serviceLisneter: () => void;

  public static Cast(object: THREE.Object3D): MinesweeperPlane | null {
    // @ts-ignore
    if (object.isMinesweeperPlane === true) {
      // @ts-ignore
      return object.minesweeperPlane as MinesweeperPlane;
    }
    return null;
  }

  constructor(service: MinesweeperService) {
    this._service = service;
    this._textureLoader = new THREE.TextureLoader();
    this._serviceLisneter = () => this.syncState();
  }

  public get sceneObject() {
    return this._sceneObject;
  }

  public get service() {
    return this._service;
  }

  public listen() {
    this._service.AddListener(this._serviceLisneter);
  }

  public dispose() {
    this._service.RemoveListener(this._serviceLisneter);
    this.sceneObject.removeFromParent();
  }

  public createMesh() {
    const width = this._service.Width;
    const height = this._service.Height;

    const cell1 = this._textureLoader.load("/minesweeper/cell 1.png");
    const cell2 = this._textureLoader.load("/minesweeper/cell 2.png");
    const bombTexture = this._textureLoader.load("/minesweeper/bomb_1f4a3.png");
    const flagTexture = this._textureLoader.load("/minesweeper/triangular-flag_1f6a9.png");

    [cell1, cell2, bombTexture, flagTexture].forEach((texture) => {
      texture.minFilter = THREE.NearestFilter;
      texture.magFilter = THREE.NearestFilter;
      texture.colorSpace = THREE.SRGBColorSpace;
    });

    this._dataTexture = createTexture(width, height);

    const fontAtlas = generateFontAtlas({
      font: "150px Verdana",
      chars: "0123456789", // [48, 57]
      shape: [1024, 1024],
      step: [200, 200],
      debug: false,
    });

    const fontUvs = [] as any;

    fontAtlas.characterInfo.forEach((c) => {
      fontUvs.push(new THREE.Vector2(...c.uvBottomLeft));
      fontUvs.push(new THREE.Vector2(...c.uvBottomRight));
      fontUvs.push(new THREE.Vector2(...c.uvTopRight));
      fontUvs.push(new THREE.Vector2(...c.uvTopLeft));
    });

    const fontTexture = new THREE.CanvasTexture(fontAtlas.canvas);
    fontTexture.minFilter = THREE.NearestFilter;
    fontTexture.magFilter = THREE.NearestFilter;

    this._material = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      uniforms: {
        u_colors: {
          value: minesweeperColors,
        },
        u_mousePosition01: {
          value: [0, 0],
        },
        u_gridSize: {
          value: [width, height],
        },
        u_runtimeTexture: {
          value: this._dataTexture,
        },
        u_cellTexture0: {
          value: cell1,
        },
        u_cellTexture1: {
          value: cell2,
        },
        u_bombTexture: {
          value: bombTexture,
        },
        u_flagTexture: {
          value: flagTexture,
        },
        u_fontTexture: {
          value: fontTexture,
        },
        u_fontUvs: {
          value: fontUvs,
        },
      },
    });

    const geometry = new THREE.PlaneGeometry(1, 1);
    this._sceneObject = new THREE.Mesh(geometry, this._material);

    // @ts-ignore
    this._sceneObject.isMinesweeperPlane = true;
    // @ts-ignore
    this._sceneObject.minesweeperPlane = this;

    this.syncState();
  }

  public setNormalizedMousePositionXY(x01: number, y01: number) {
    const uniform = this._material.uniforms["u_mousePosition01"];
    uniform.value[0] = x01;
    uniform.value[1] = y01;
  }

  public syncState() {
    const width = this._service.Width;
    const height = this._service.Height;

    const uniform = this._material.uniforms["u_gridSize"];
    uniform.value[0] = width;
    uniform.value[1] = height;

    const fillResult = fillColors(this._dataTexture.source.data.data, this._service);
    if (fillResult) {
      this._dataTexture.needsUpdate = true;
    } else {
      this._dataTexture = createTexture(width, height);
      fillColors(this._dataTexture.source.data.data, this._service);
      this._material.uniforms["u_runtimeTexture"].value = this._dataTexture;
    }

    this.resize();
  }

  private resize() {
    const cellSizeWorldUnits = 0.1;
    this._sceneObject.scale.setX(cellSizeWorldUnits * this._service.Width);
    this._sceneObject.scale.setY(cellSizeWorldUnits * this._service.Height);
  }
}

function createTexture(width: number, height: number) {
  const size = width * height;
  const data = new Uint8Array(4 * size);
  const texture = new THREE.DataTexture(data, width, height);
  texture.flipY = true;
  texture.needsUpdate = true;

  for (let i = 0; i < size; i++) {
    const stride = i * 4;
    data[stride] = 0;
    data[stride + 1] = 0;
    data[stride + 2] = 0;
    data[stride + 3] = 255;
  }

  return texture;
}

function fillColors(data: Uint8Array, service: MinesweeperService) {
  if (data.length !== service.CellCount * 4) {
    return false;
  }

  for (let i = 0, length = service.CellCount; i < length; i++) {
    const cell = service.CellAt(i);
    const stride = i * 4;
    data[stride + 0] = cell.IsRevealed ? 0 : 255;
    data[stride + 1] = cell.IsFlag ? 100 : cell.IsBomb ? 200 : 0;
    data[stride + 2] = cell.BombNeighborCount;
    data[stride + 3] = 255;
  }

  return true;
}
