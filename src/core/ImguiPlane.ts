import * as THREE from "three";
import * as ImGui from "../imgui-js/imgui";
import { FrameRenderAction, ImGuiInstance } from "../imgui/ImGuiInstance";

export class ImguiPlane {
  protected readonly imgui: ImGuiInstance;
  private canvasTexture!: THREE.CanvasTexture;
  private sceneObject!: THREE.Mesh<THREE.PlaneGeometry>;

  constructor() {
    this.imgui = new ImGuiInstance().setSize(1280, 720);
  }

  public getSceneObject() {
    return this.sceneObject;
  }

  public init(renderFrame: FrameRenderAction) {
    this.imgui.renderFrame = renderFrame;
    this.imgui.create();
    this.canvasTexture.needsUpdate = true;
  }

  public createMesh() {
    const visiblePixelSize = {
      x: 500,
      y: 500,
    };

    // how many screen pixels fits into 1 world unit
    const resolution = 1000;

    const worldUnitsSize = {
      x: visiblePixelSize.x / resolution,
      y: visiblePixelSize.y / resolution,
    };

    const uvMultiplier = {
      x: visiblePixelSize.x / this.imgui.totalWidth,
      y: visiblePixelSize.y / this.imgui.totalHeight,
    };

    const segments = 2;
    const geometry = new THREE.PlaneGeometry(worldUnitsSize.x, worldUnitsSize.y, segments, segments);
    const uvAttribute = geometry.getAttribute("uv");

    for (let i = 0; i < uvAttribute.count; i++) {
      let x = uvAttribute.getX(i);
      let y = uvAttribute.getY(i);
      x = x * uvMultiplier.x;
      y = 1 - (1 - y) * uvMultiplier.y;
      uvAttribute.setXY(i, x, y);
    }

    this.canvasTexture = new THREE.CanvasTexture(this.imgui.canvas);
    this.canvasTexture.colorSpace = THREE.SRGBColorSpace;

    const material = new THREE.MeshBasicMaterial({
      map: this.canvasTexture,
      transparent: false,
      side: THREE.DoubleSide,
    });

    this.sceneObject = new THREE.Mesh(geometry, material);
  }

  public render(ms: number) {
    this.imgui.render(ms);
    this.canvasTexture.needsUpdate = true;
  }

  public setNormalizedMousePositionXY(x01: number, y01: number) {
    const io = ImGui.GetIO();
    io.MousePos.x = x01 * this.imgui.totalWidth;
    io.MousePos.y = y01 * this.imgui.totalHeight;
  }

  public setMousePositionXY(x: number, y: number) {
    const io = ImGui.GetIO();
    io.MousePos.x = x;
    io.MousePos.y = y;
  }
}

export abstract class ImguiPlaneStateful<T extends object> extends ImguiPlane {
  constructor(public readonly state: T) {
    super();
    this.imgui.renderFrame = this.renderFrame.bind(this);
  }

  abstract renderFrame(): void;
}
