import * as THREE from "three";
import * as ImGui from "../imgui-js/imgui";
import { FrameRenderAction, ImGuiInstance } from "../imgui/ImGuiInstance";
import { mouse_button_map } from "../imgui/imgui_constants";

// this is legacy version which I do not use anymore due to performance problems in VR
// todo: fix (remove) @ts-ignore

export class ImguiPlane {
  protected readonly imgui: ImGuiInstance;
  private canvasTexture!: THREE.CanvasTexture;
  private _sceneObject!: THREE.Mesh<THREE.PlaneGeometry>;
  private originalUvBuffer!: THREE.BufferAttribute;

  public static LAYER = 0;

  public static Cast(object: THREE.Object3D): ImguiPlane | null {
    // @ts-ignore
    if (object.isImguiPlane === true) {
      // @ts-ignore
      return object.imguiPlane as ImguiPlane;
    }
    return null;
  }

  constructor() {
    this.imgui = new ImGuiInstance().setSize(1280, 720);
  }

  public get sceneObject() {
    return this._sceneObject;
  }

  public get width() {
    return this._sceneObject.scale.x;
  }

  public get height() {
    return this._sceneObject.scale.y;
  }

  public get position() {
    return this._sceneObject.position;
  }

  public init(renderFrame: FrameRenderAction) {
    this.imgui.renderFrame = renderFrame;
    this.imgui.create();
    this.canvasTexture.needsUpdate = true;
  }

  public dispose() {
    this._sceneObject.removeFromParent();
    this.imgui.dispose();
  }

  public createMesh() {
    const segments = 2;
    const geometry = new THREE.PlaneGeometry(1, 1, segments, segments);

    this.originalUvBuffer = geometry.getAttribute("uv").clone();

    this.canvasTexture = new THREE.CanvasTexture(this.imgui.canvas);
    this.canvasTexture.colorSpace = THREE.SRGBColorSpace;

    const material = new THREE.MeshBasicMaterial({
      map: this.canvasTexture,
      transparent: false,
      side: THREE.DoubleSide,
    });

    this._sceneObject = new THREE.Mesh(geometry, material);
    this._sceneObject.layers.enable(ImguiPlane.LAYER);

    // @ts-ignore
    this._sceneObject.isImguiPlane = true;
    // @ts-ignore
    this._sceneObject.imguiPlane = this;

    this.setDisplayArea(0, 0, this.imgui.totalWidth, this.imgui.totalHeight);
  }

  public render(ms: number) {
    if (this._sceneObject.visible && this._sceneObject.parent !== null) {
      this.imgui.render(ms);
      this.canvasTexture.needsUpdate = true;
    }
  }

  public setMouseDown(index: number, value: boolean) {
    ImGui.SetCurrentContext(this.imgui.imguiContext);
    const io = ImGui.GetIO();
    io.MouseDown[mouse_button_map[index]] = value;
  }

  public setLeftMouseDown(value: boolean) {
    this.setMouseDown(0, value);
  }

  public setRightMouseDown(value: boolean) {
    this.setMouseDown(2, value);
  }

  public setNormalizedMousePositionXY(x01: number, y01: number) {
    ImGui.SetCurrentContext(this.imgui.imguiContext);
    const io = ImGui.GetIO();
    io.MousePos.x = x01 * this.imgui.totalWidth;
    io.MousePos.y = y01 * this.imgui.totalHeight;
  }

  public setMousePositionXY(x: number, y: number) {
    ImGui.SetCurrentContext(this.imgui.imguiContext);
    const io = ImGui.GetIO();
    io.MousePos.x = x;
    io.MousePos.y = y;
  }

  public setDisplayArea(left: number, top: number, width: number, height: number) {
    // how many screen pixels fits into 1 world unit
    const resolution = 1000;

    const worldUnitsSize = {
      x: width / resolution,
      y: height / resolution,
    };

    const uvMultiplier = {
      x: width / this.imgui.totalWidth,
      y: height / this.imgui.totalHeight,
    };

    const offset = {
      x: left / this.imgui.totalWidth,
      y: top / this.imgui.totalHeight,
    };

    const uvAttribute = this._sceneObject.geometry.getAttribute("uv");

    for (let i = 0; i < uvAttribute.count; i++) {
      let x = this.originalUvBuffer.getX(i);
      let y = this.originalUvBuffer.getY(i);
      x = x * uvMultiplier.x;
      y = 1 - (1 - y) * uvMultiplier.y;
      x += offset.x;
      y -= offset.y;
      uvAttribute.setXY(i, x, y);
    }

    this._sceneObject.scale.set(worldUnitsSize.x, worldUnitsSize.y, 1);
  }

  public setRenderSize(width: number, height: number) {
    this.imgui.setSize(width, height);
  }
}

export abstract class ImguiPlaneStateful<T extends object> extends ImguiPlane {
  constructor(public readonly state: T) {
    super();
    this.imgui.renderFrame = this.renderFrame.bind(this);
  }

  abstract renderFrame(): void;
}
