import * as ImGui from "../imgui-js/imgui.js";
import * as ImGui_Impl from "./imgui_custom_impl";
import * as event_handlers from "./imgui_event_handlers";

export type FrameRenderAction = (instance: ImGuiInstance, time: number) => void;

export class ImGuiInstance {
  public static isReady: boolean = false;
  public static All: ImGuiInstance[] = [];
  public static Map: Map<string, ImGuiInstance> = new Map();

  public renderFrame: FrameRenderAction | null = null;

  public readonly canvas: HTMLCanvasElement;
  public imguiContext: ImGui.ImGuiContext | null = null;
  private impl!: ImGui_Impl.ImGui_CustomImpl;

  public clearColor: ImGui.ImVec4 = new ImGui.ImVec4(0.45, 0.55, 0.6, 1.0);

  private events: {
    [key: string]: any;
  };

  constructor() {
    this.canvas = document.createElement("canvas");

    this.events = {
      pointermove: ImGuiInstance.CreateEventHandler(event_handlers.canvas_on_pointermove),
      pointerdown: ImGuiInstance.CreateEventHandler(event_handlers.canvas_on_pointerdown),
      pointerup: ImGuiInstance.CreateEventHandler(event_handlers.canvas_on_pointerup),
      wheel: ImGuiInstance.CreateEventHandler(event_handlers.canvas_on_wheel),
      keydown: ImGuiInstance.CreateEventHandler(event_handlers.canvas_on_keydown),
      keyup: ImGuiInstance.CreateEventHandler(event_handlers.canvas_on_keyup),
      keypress: ImGuiInstance.CreateEventHandler(event_handlers.canvas_on_keypress),
    };
  }

  public static async setup() {
    await ImGui.default();
    ImGuiInstance.isReady = true;
  }

  public get id() {
    return this.imguiContext!.native.$$.ptr.toString();
  }

  public get totalWidth() {
    return this.canvas.width;
  }

  public get totalHeight() {
    return this.canvas.height;
  }

  public setSize(width: number, height: number) {
    this.canvas.width = width;
    this.canvas.height = height;
    return this;
  }

  public create(append: boolean = false) {
    if (!this.canvas.isConnected && append) {
      document.body.appendChild(this.canvas);
    }

    this.canvas.tabIndex = 0;

    this.imguiContext = ImGui.CreateContext();

    if (this.imguiContext === null) {
      throw new Error("ImGui.CreateContext failed");
    }

    ImGui.SetCurrentContext(this.imguiContext);

    const io = ImGui.GetIO();
    io.MousePos.x = 0;
    io.MousePos.y = 0;

    this.impl = ImGui_Impl.Init(this.canvas.getContext("webgl", { alpha: false }));
    this.canvas.id = this.id;
    ImGuiInstance.All.push(this);
    ImGuiInstance.Map.set(this.canvas.id, this);

    ImGui.StyleColorsDark();
  }

  public render(time: number) {
    if (!ImGuiInstance.isReady) {
      return;
    }

    if (this.imguiContext === null) {
      return;
    }

    if (this.renderFrame === null) {
      return;
    }

    ImGui.SetCurrentContext(this.imguiContext);

    this.impl.NewFrame(time);
    ImGui.NewFrame();
    this.renderFrame(this, time);
    ImGui.EndFrame();
    ImGui.Render();

    this.impl.renderer.clear(this.clearColor.x, this.clearColor.y, this.clearColor.z, this.clearColor.w);
    this.impl.RenderDrawData(ImGui.GetDrawData());
  }

  public dispose() {
    ImGuiInstance.All.splice(ImGuiInstance.All.indexOf(this));
    ImGuiInstance.Map.delete(this.id);

    this.impl.Shutdown();
    ImGui.DestroyContext(this.imguiContext);
  }

  public addEventListeners() {
    const canvas = this.impl.canvas!;

    canvas.style.touchAction = "none"; // Disable browser handling of all panning and zooming gestures.

    for (const key in this.events) {
      const eventHandler = this.events[key];
      canvas.addEventListener(key, eventHandler);
    }
  }

  public removeEventListeners() {
    const canvas = this.impl.canvas!;

    for (const key in this.events) {
      const eventHandler = this.events[key];
      canvas.removeEventListener(key, eventHandler);
    }
  }

  private static CreateEventHandler<TEvent extends UIEvent>(lisneter: (evt: TEvent) => void) {
    return (event: TEvent) => {
      const canvas = event.currentTarget as HTMLCanvasElement;
      const renderer = ImGuiInstance.Map.get(canvas.id)!;
      ImGui.SetCurrentContext(renderer.imguiContext);
      lisneter(event);
    };
  }
}
