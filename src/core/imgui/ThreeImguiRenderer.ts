import * as THREE from "three";
import * as ImGui from "../../imgui-js/imgui";
import * as ImGui_Impl from "../../imgui/imgui_custom_impl";
import { BaseImguiPlane } from "./BaseImguiPlane";
import { SharedImguiPlane } from "./SharedImguiPlane";

export type FrameRenderAction = (time: number) => void;

export type { BaseImguiPlane };

export class ThreeImguiRenderer {
  private static currentInstance: ThreeImguiRenderer | null = null;

  public static get Instance(): ThreeImguiRenderer {
    if (ThreeImguiRenderer.currentInstance === null) {
      throw new Error("ThreeImguiRenderer.Instance not found");
    }
    return ThreeImguiRenderer.currentInstance;
  }

  public static set Instance(value: ThreeImguiRenderer) {
    ThreeImguiRenderer.currentInstance = value;
  }

  private _canvas: HTMLCanvasElement;

  private impl!: ImGui_Impl.ImGui_CustomImpl;
  private imguiContext: ImGui.ImGuiContext | null = null;
  private clearColor: ImGui.ImVec4 = new ImGui.ImVec4(0.45, 0.55, 0.6, 1.0);

  private _canvasTexture: THREE.CanvasTexture;
  private _material: THREE.MeshBasicMaterial;

  private _map = new Map<string, BaseImguiPlane>();

  constructor(debug: boolean) {
    this._canvas = document.createElement("canvas");
    this._canvas.width = 1280;
    this._canvas.height = 720;

    this._canvasTexture = new THREE.CanvasTexture(this._canvas);
    this._canvasTexture.colorSpace = THREE.SRGBColorSpace;
    this._material = new THREE.MeshBasicMaterial({
      map: this._canvasTexture,
      transparent: false,
      side: THREE.DoubleSide,
    });

    if (debug) {
      document.body.appendChild(this._canvas);
    }
  }

  public static initImgui() {
    return ImGui.default();
  }

  public get sharedMaterial() {
    return this._material;
  }

  public get context() {
    return this.imguiContext;
  }

  public get totalWidth() {
    return this._canvas.width;
  }

  public get totalHeight() {
    return this._canvas.height;
  }

  public init() {
    this.imguiContext = ImGui.CreateContext();

    if (this.imguiContext === null) {
      throw new Error("ImGui.CreateContext failed");
    }

    ImGui.SetCurrentContext(this.imguiContext);
    const ctx = this._canvas.getContext("webgl", { alpha: false });
    this.impl = ImGui_Impl.Init(ctx);

    const io = ImGui.GetIO();
    io.MousePos.x = 0;
    io.MousePos.y = 0;

    ImGui.StyleColorsDark();
  }

  public register(imguiPlane: BaseImguiPlane) {
    this._map.set(imguiPlane.id, imguiPlane);
  }

  public unregister(imguiPlane: BaseImguiPlane) {
    this._map.delete(imguiPlane.id);
  }

  public render(time: number) {
    if (this.imguiContext === null) {
      return;
    }

    ImGui.SetCurrentContext(this.imguiContext);

    this.impl.NewFrame(time);
    ImGui.NewFrame();

    this._map.forEach((imguiPlane) => {
      if (imguiPlane.needsRender()) {
        imguiPlane.renderBegin();
        imguiPlane.render(time);
        imguiPlane.renderEnd();
      }
    });

    ImGui.EndFrame();
    ImGui.Render();

    this.impl.renderer.clear(this.clearColor.x, this.clearColor.y, this.clearColor.z, this.clearColor.w);
    this.impl.RenderDrawData(ImGui.GetDrawData());

    this._canvasTexture.needsUpdate = true;
  }

  public instantiatePlane(): BaseImguiPlane {
    return new SharedImguiPlane();
  }
}
