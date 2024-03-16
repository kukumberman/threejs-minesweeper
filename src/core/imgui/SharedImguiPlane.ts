import * as THREE from "three";
import * as ImGui from "../../imgui-js/imgui";
import { mouse_button_map } from "../../imgui/imgui_constants";
import { FrameRenderAction, ThreeImguiRenderer } from "./ThreeImguiRenderer";
import { ImguiPlaneUtility } from "./ImguiPlaneUtility";
import { BaseImguiPlane } from "./BaseImguiPlane";

export class SharedImguiPlane implements BaseImguiPlane {
  private _originalUvBuffer!: THREE.BufferAttribute;
  private _sceneObject!: THREE.Mesh;

  private _renderer: ThreeImguiRenderer;
  private _renderAction: FrameRenderAction | null = null;

  private readonly _position = new ImGui.ImVec2(0, 0);
  private readonly _size = new ImGui.ImVec2(0, 0);

  public name: string = "";
  private windowFlags = 0;

  private _autoResize = true;
  private _needsResize = false;

  constructor() {
    this._renderer = ThreeImguiRenderer.Instance;

    this.windowFlags |= ImGui.WindowFlags.AlwaysAutoResize;
    this.windowFlags |= ImGui.WindowFlags.NoCollapse;
  }

  public get sceneObject() {
    return this._sceneObject;
  }

  public get id() {
    return this._sceneObject.uuid;
  }

  public init(renderFrame: FrameRenderAction) {
    this._renderAction = renderFrame;
    this._renderer.register(this);
  }

  public dispose() {
    this._renderer.unregister(this);
    this.sceneObject.removeFromParent();
  }

  public needsRender() {
    if (!this._sceneObject.visible) {
      return false;
    }

    if (this._sceneObject.parent === null) {
      return false;
    }

    return true;
  }

  public render(time: number) {
    if (this._renderAction === null) {
      return;
    }

    this._renderAction(time);
  }

  public renderBegin() {
    ImGui.SetNextWindowPos(this._position, ImGui.Cond.Always);
    if (this._needsResize) {
      this._needsResize = false;
      ImGui.SetNextWindowSize(this._size, ImGui.Cond.Always);
    }
    ImGui.Begin(this.name, null, this.windowFlags);
  }

  public renderEnd() {
    this.tryAutoResize();
    ImGui.End();
  }

  public setMouseDown(index: number, value: boolean) {
    ImGui.SetCurrentContext(this._renderer.context);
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
    ImGui.SetCurrentContext(this._renderer.context);
    const io = ImGui.GetIO();
    io.MousePos.x = x01 * this._renderer.totalWidth;
    io.MousePos.y = y01 * this._renderer.totalHeight;
  }

  public setMousePositionXY(x: number, y: number) {
    ImGui.SetCurrentContext(this._renderer.context);
    const io = ImGui.GetIO();
    io.MousePos.x = x;
    io.MousePos.y = y;
  }

  public createMesh() {
    const segments = 2;
    const geometry = new THREE.PlaneGeometry(1, 1, segments, segments);

    this._originalUvBuffer = geometry.getAttribute("uv").clone();

    this._sceneObject = new THREE.Mesh(geometry, this._renderer.sharedMaterial);

    ImguiPlaneUtility.Init(this._sceneObject, this);
  }

  public setDisplayArea(left: number, top: number, width: number, height: number) {
    this._position.x = left;
    this._position.y = top;
    this._size.x = width;
    this._size.y = height;

    // how many screen pixels fits into 1 world unit
    const resolution = 1000;

    const worldUnitsSize = {
      x: width / resolution,
      y: height / resolution,
    };

    const uvMultiplier = {
      x: width / this._renderer.totalWidth,
      y: height / this._renderer.totalHeight,
    };

    const offset = {
      x: left / this._renderer.totalWidth,
      y: top / this._renderer.totalHeight,
    };

    const uvAttribute = this._sceneObject.geometry.getAttribute("uv");

    for (let i = 0; i < uvAttribute.count; i++) {
      let x = this._originalUvBuffer.getX(i);
      let y = this._originalUvBuffer.getY(i);
      x = x * uvMultiplier.x;
      y = 1 - (1 - y) * uvMultiplier.y;
      x += offset.x;
      y -= offset.y;
      uvAttribute.setXY(i, x, y);
    }

    uvAttribute.needsUpdate = true;

    const newScale = new THREE.Vector3(worldUnitsSize.x, worldUnitsSize.y, 1);

    this._sceneObject.scale.copy(newScale);
  }

  private tryAutoResize() {
    if (!this._autoResize) {
      return;
    }

    const width = ImGui.GetWindowWidth();
    const height = ImGui.GetWindowHeight();

    if (this._size.x !== width || this._size.y !== height) {
      this._size.x = width;
      this._size.y = height;
      this._needsResize = true;
      this.setDisplayArea(this._position.x, this._position.y, this._size.x, this._size.y);
    }
  }
}
