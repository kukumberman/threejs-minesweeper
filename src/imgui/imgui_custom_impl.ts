import * as ImGui from "../imgui-js/imgui";
import { ImGuiRenderer2D } from "./ImGuiRenderer2D";
import { ImGuiRendererWebGL } from "./ImGuiRendererWebGL";
import { key_code_to_index } from "./imgui_constants";

export interface ImGuiRenderer {
  clear(r: number, g: number, b: number, a: number): void;

  Init(): void;

  RenderDrawData(draw_data: ImGui.DrawData): void;

  Shutdown(): void;
}

export class ImGui_CustomImpl {
  public canvas: HTMLCanvasElement | null = null;
  public renderer!: ImGuiRenderer;
  public clipboard_text: string = "";
  private prev_time: number = 0;

  public Shutdown() {
    this.renderer.Shutdown();
    this.canvas = null;
  }

  public Init() {
    this.renderer.Init();
  }

  public NewFrame(time: number): void {
    const { canvas } = this;
    const io = ImGui.GetIO();

    if (io.WantSaveIniSettings) {
      io.WantSaveIniSettings = false;
      if (typeof window !== "undefined") {
        window.localStorage.setItem("imgui.ini", ImGui.SaveIniSettingsToMemory());
      }
    }

    const w: number = (canvas && canvas.scrollWidth) || 640;
    const h: number = (canvas && canvas.scrollHeight) || 480;
    // const display_w: number = (gl && gl.drawingBufferWidth) || w;
    // const display_h: number = (gl && gl.drawingBufferHeight) || h;
    const display_w: number = w;
    const display_h: number = h;
    io.DisplaySize.x = w;
    io.DisplaySize.y = h;
    io.DisplayFramebufferScale.x = w > 0 ? display_w / w : 0;
    io.DisplayFramebufferScale.y = h > 0 ? display_h / h : 0;

    const dt: number = time - this.prev_time;
    this.prev_time = time;
    io.DeltaTime = dt / 1000;

    if (io.WantSetMousePos) {
      console.log("TODO: MousePos", io.MousePos.x, io.MousePos.y);
    }

    if (typeof document !== "undefined") {
      if (io.MouseDrawCursor) {
        document.body.style.cursor = "none";
      } else {
        switch (ImGui.GetMouseCursor()) {
          case ImGui.MouseCursor.None:
            document.body.style.cursor = "none";
            break;
          default:
          case ImGui.MouseCursor.Arrow:
            document.body.style.cursor = "default";
            break;
          case ImGui.MouseCursor.TextInput:
            document.body.style.cursor = "text";
            break; // When hovering over InputText, etc.
          case ImGui.MouseCursor.ResizeAll:
            document.body.style.cursor = "all-scroll";
            break; // Unused
          case ImGui.MouseCursor.ResizeNS:
            document.body.style.cursor = "ns-resize";
            break; // When hovering over an horizontal border
          case ImGui.MouseCursor.ResizeEW:
            document.body.style.cursor = "ew-resize";
            break; // When hovering over a vertical border or a column
          case ImGui.MouseCursor.ResizeNESW:
            document.body.style.cursor = "nesw-resize";
            break; // When hovering over the bottom-left corner of a window
          case ImGui.MouseCursor.ResizeNWSE:
            document.body.style.cursor = "nwse-resize";
            break; // When hovering over the bottom-right corner of a window
          case ImGui.MouseCursor.Hand:
            document.body.style.cursor = "move";
            break;
          case ImGui.MouseCursor.NotAllowed:
            document.body.style.cursor = "not-allowed";
            break;
        }
      }
    }

    // Gamepad navigation mapping [BETA]
    for (let i = 0; i < io.NavInputs.length; ++i) {
      // TODO: This is currently causing an issue and I have no gamepad to test with.
      //       The error is: ''set' on proxy: trap returned falsish for property '21'
      //       I think that the NavInputs are zeroed out by ImGui at the start of each frame anyway
      //       so I am not sure if the following is even necessary.
      //io.NavInputs[i] = 0.0;
    }
    if (io.ConfigFlags & ImGui.ConfigFlags.NavEnableGamepad) {
      // Update gamepad inputs
      const gamepads: (Gamepad | null)[] =
        typeof navigator !== "undefined" && typeof navigator.getGamepads === "function" ? navigator.getGamepads() : [];
      for (let i = 0; i < gamepads.length; ++i) {
        const gamepad: Gamepad | null = gamepads[i];
        if (!gamepad) {
          continue;
        }
        io.BackendFlags |= ImGui.BackendFlags.HasGamepad;
        const buttons_count: number = gamepad.buttons.length;
        const axes_count: number = gamepad.axes.length;
        function MAP_BUTTON(NAV_NO: number, BUTTON_NO: number): void {
          if (!gamepad) {
            return;
          }
          if (buttons_count > BUTTON_NO && gamepad.buttons[BUTTON_NO].pressed) io.NavInputs[NAV_NO] = 1.0;
        }
        function MAP_ANALOG(NAV_NO: number, AXIS_NO: number, V0: number, V1: number): void {
          if (!gamepad) {
            return;
          }
          let v: number = axes_count > AXIS_NO ? gamepad.axes[AXIS_NO] : V0;
          v = (v - V0) / (V1 - V0);
          if (v > 1.0) v = 1.0;
          if (io.NavInputs[NAV_NO] < v) io.NavInputs[NAV_NO] = v;
        }
        // TODO: map input based on vendor and product id
        // https://developer.mozilla.org/en-US/docs/Web/API/Gamepad/id
        const match: RegExpMatchArray | null = gamepad.id.match(/^([0-9a-f]{4})-([0-9a-f]{4})-.*$/);
        const match_chrome: RegExpMatchArray | null = gamepad.id.match(
          /^.*\(.*Vendor: ([0-9a-f]{4}) Product: ([0-9a-f]{4})\).*$/
        );
        const vendor: string = (match && match[1]) || (match_chrome && match_chrome[1]) || "0000";
        const product: string = (match && match[2]) || (match_chrome && match_chrome[2]) || "0000";
        switch (vendor + product) {
          case "046dc216": // Logitech Logitech Dual Action (Vendor: 046d Product: c216)
            MAP_BUTTON(ImGui.NavInput.Activate, 1); // Cross / A
            MAP_BUTTON(ImGui.NavInput.Cancel, 2); // Circle / B
            MAP_BUTTON(ImGui.NavInput.Menu, 0); // Square / X
            MAP_BUTTON(ImGui.NavInput.Input, 3); // Triangle / Y
            MAP_ANALOG(ImGui.NavInput.DpadLeft, 4, -0.3, -0.9); // D-Pad Left
            MAP_ANALOG(ImGui.NavInput.DpadRight, 4, +0.3, +0.9); // D-Pad Right
            MAP_ANALOG(ImGui.NavInput.DpadUp, 5, -0.3, -0.9); // D-Pad Up
            MAP_ANALOG(ImGui.NavInput.DpadDown, 5, +0.3, +0.9); // D-Pad Down
            MAP_BUTTON(ImGui.NavInput.FocusPrev, 4); // L1 / LB
            MAP_BUTTON(ImGui.NavInput.FocusNext, 5); // R1 / RB
            MAP_BUTTON(ImGui.NavInput.TweakSlow, 6); // L2 / LT
            MAP_BUTTON(ImGui.NavInput.TweakFast, 7); // R2 / RT
            MAP_ANALOG(ImGui.NavInput.LStickLeft, 0, -0.3, -0.9);
            MAP_ANALOG(ImGui.NavInput.LStickRight, 0, +0.3, +0.9);
            MAP_ANALOG(ImGui.NavInput.LStickUp, 1, -0.3, -0.9);
            MAP_ANALOG(ImGui.NavInput.LStickDown, 1, +0.3, +0.9);
            break;
          case "046dc21d": // Logitech Gamepad F310 (STANDARD GAMEPAD Vendor: 046d Product: c21d)
            MAP_BUTTON(ImGui.NavInput.Activate, 0); // Cross / A
            MAP_BUTTON(ImGui.NavInput.Cancel, 1); // Circle / B
            MAP_BUTTON(ImGui.NavInput.Menu, 2); // Square / X
            MAP_BUTTON(ImGui.NavInput.Input, 3); // Triangle / Y
            MAP_BUTTON(ImGui.NavInput.DpadLeft, 14); // D-Pad Left
            MAP_BUTTON(ImGui.NavInput.DpadRight, 15); // D-Pad Right
            MAP_BUTTON(ImGui.NavInput.DpadUp, 12); // D-Pad Up
            MAP_BUTTON(ImGui.NavInput.DpadDown, 13); // D-Pad Down
            MAP_BUTTON(ImGui.NavInput.FocusPrev, 4); // L1 / LB
            MAP_BUTTON(ImGui.NavInput.FocusNext, 5); // R1 / RB
            MAP_ANALOG(ImGui.NavInput.TweakSlow, 6, +0.3, +0.9); // L2 / LT
            MAP_ANALOG(ImGui.NavInput.TweakFast, 7, +0.3, +0.9); // R2 / RT
            MAP_ANALOG(ImGui.NavInput.LStickLeft, 0, -0.3, -0.9);
            MAP_ANALOG(ImGui.NavInput.LStickRight, 0, +0.3, +0.9);
            MAP_ANALOG(ImGui.NavInput.LStickUp, 1, -0.3, -0.9);
            MAP_ANALOG(ImGui.NavInput.LStickDown, 1, +0.3, +0.9);
            break;
          case "2dc86001": // 8Bitdo SN30 Pro  8Bitdo SN30 Pro (Vendor: 2dc8 Product: 6001)
          case "2dc86101": // 8Bitdo SN30 Pro (Vendor: 2dc8 Product: 6101)
            MAP_BUTTON(ImGui.NavInput.Activate, 1); // Cross / A
            MAP_BUTTON(ImGui.NavInput.Cancel, 0); // Circle / B
            MAP_BUTTON(ImGui.NavInput.Menu, 4); // Square / X
            MAP_BUTTON(ImGui.NavInput.Input, 3); // Triangle / Y
            MAP_ANALOG(ImGui.NavInput.DpadLeft, 6, -0.3, -0.9); // D-Pad Left
            MAP_ANALOG(ImGui.NavInput.DpadRight, 6, +0.3, +0.9); // D-Pad Right
            MAP_ANALOG(ImGui.NavInput.DpadUp, 7, -0.3, -0.9); // D-Pad Up
            MAP_ANALOG(ImGui.NavInput.DpadDown, 7, +0.3, +0.9); // D-Pad Down
            MAP_BUTTON(ImGui.NavInput.FocusPrev, 6); // L1 / LB
            MAP_BUTTON(ImGui.NavInput.FocusNext, 7); // R1 / RB
            MAP_BUTTON(ImGui.NavInput.TweakSlow, 8); // L2 / LT
            MAP_BUTTON(ImGui.NavInput.TweakFast, 9); // R2 / RT
            MAP_ANALOG(ImGui.NavInput.LStickLeft, 0, -0.3, -0.9);
            MAP_ANALOG(ImGui.NavInput.LStickRight, 0, +0.3, +0.9);
            MAP_ANALOG(ImGui.NavInput.LStickUp, 1, -0.3, -0.9);
            MAP_ANALOG(ImGui.NavInput.LStickDown, 1, +0.3, +0.9);
            break;
          default: // standard gamepad: https://w3c.github.io/gamepad/#remapping
            MAP_BUTTON(ImGui.NavInput.Activate, 0); // Cross / A
            MAP_BUTTON(ImGui.NavInput.Cancel, 1); // Circle / B
            MAP_BUTTON(ImGui.NavInput.Menu, 2); // Square / X
            MAP_BUTTON(ImGui.NavInput.Input, 3); // Triangle / Y
            MAP_BUTTON(ImGui.NavInput.DpadLeft, 14); // D-Pad Left
            MAP_BUTTON(ImGui.NavInput.DpadRight, 15); // D-Pad Right
            MAP_BUTTON(ImGui.NavInput.DpadUp, 12); // D-Pad Up
            MAP_BUTTON(ImGui.NavInput.DpadDown, 13); // D-Pad Down
            MAP_BUTTON(ImGui.NavInput.FocusPrev, 4); // L1 / LB
            MAP_BUTTON(ImGui.NavInput.FocusNext, 5); // R1 / RB
            MAP_BUTTON(ImGui.NavInput.TweakSlow, 6); // L2 / LT
            MAP_BUTTON(ImGui.NavInput.TweakFast, 7); // R2 / RT
            MAP_ANALOG(ImGui.NavInput.LStickLeft, 0, -0.3, -0.9);
            MAP_ANALOG(ImGui.NavInput.LStickRight, 0, +0.3, +0.9);
            MAP_ANALOG(ImGui.NavInput.LStickUp, 1, -0.3, -0.9);
            MAP_ANALOG(ImGui.NavInput.LStickDown, 1, +0.3, +0.9);
            break;
        }
      }
    }
  }

  public RenderDrawData(draw_data: ImGui.DrawData | null) {
    if (draw_data === null) {
      throw new Error();
    }
    this.renderer.RenderDrawData(draw_data);
  }
}

export function Init(
  value: HTMLCanvasElement | WebGL2RenderingContext | WebGLRenderingContext | CanvasRenderingContext2D | null
): ImGui_CustomImpl {
  const impl = new ImGui_CustomImpl();

  const io = ImGui.GetIO();

  if (typeof window !== "undefined") {
    io.BackendPlatformName = "imgui_impl_browser";
    ImGui.LoadIniSettingsFromMemory(window.localStorage.getItem("imgui.ini") || "");
  } else {
    io.BackendPlatformName = "imgui_impl_console";
  }

  if (typeof navigator !== "undefined") {
    io.ConfigMacOSXBehaviors = navigator.platform.match(/Mac/) !== null;
  }

  // @ts-ignore
  io.SetClipboardTextFn = (user_data: any, text: string): void => {
    impl.clipboard_text = text;
    console.log(`set clipboard_text: "${impl.clipboard_text}"`);
  };

  // @ts-ignore
  io.GetClipboardTextFn = (user_data: any): string => {
    console.log(`get clipboard_text: "${impl.clipboard_text}"`);
    return impl.clipboard_text;
  };
  io.ClipboardUserData = null;

  if (typeof window !== "undefined") {
    if (value instanceof HTMLCanvasElement) {
      impl.canvas = value;
      value =
        impl.canvas.getContext("webgl2", { alpha: false }) ||
        impl.canvas.getContext("webgl", { alpha: false }) ||
        impl.canvas.getContext("2d");
    }
    if (typeof WebGL2RenderingContext !== "undefined" && value instanceof WebGL2RenderingContext) {
      io.BackendRendererName = "imgui_impl_webgl2";
      impl.canvas = impl.canvas || (value.canvas as HTMLCanvasElement);
      const renderer = new ImGuiRendererWebGL();
      renderer.gl = value;
      impl.renderer = renderer;
    } else if (typeof WebGLRenderingContext !== "undefined" && value instanceof WebGLRenderingContext) {
      io.BackendRendererName = "imgui_impl_webgl";
      impl.canvas = impl.canvas || (value.canvas as HTMLCanvasElement);
      const renderer = new ImGuiRendererWebGL();
      renderer.gl = value;
      impl.renderer = renderer;
    } else if (typeof CanvasRenderingContext2D !== "undefined" && value instanceof CanvasRenderingContext2D) {
      io.BackendRendererName = "imgui_impl_2d";
      impl.canvas = impl.canvas || value.canvas;
      const renderer = new ImGuiRenderer2D();
      renderer.ctx = value;
      impl.renderer = renderer;
    }
  }

  // Setup back-end capabilities flags
  io.BackendFlags |= ImGui.BackendFlags.HasMouseCursors; // We can honor GetMouseCursor() values (optional)

  // Keyboard mapping. ImGui will use those indices to peek into the io.KeyDown[] array.
  io.KeyMap[ImGui.Key.Tab] = 9;
  io.KeyMap[ImGui.Key.LeftArrow] = 37;
  io.KeyMap[ImGui.Key.RightArrow] = 39;
  io.KeyMap[ImGui.Key.UpArrow] = 38;
  io.KeyMap[ImGui.Key.DownArrow] = 40;
  io.KeyMap[ImGui.Key.PageUp] = 33;
  io.KeyMap[ImGui.Key.PageDown] = 34;
  io.KeyMap[ImGui.Key.Home] = 36;
  io.KeyMap[ImGui.Key.End] = 35;
  io.KeyMap[ImGui.Key.Insert] = 45;
  io.KeyMap[ImGui.Key.Delete] = 46;
  io.KeyMap[ImGui.Key.Backspace] = 8;
  io.KeyMap[ImGui.Key.Space] = 32;
  io.KeyMap[ImGui.Key.Enter] = 13;
  io.KeyMap[ImGui.Key.Escape] = 27;
  io.KeyMap[ImGui.Key.KeyPadEnter] = key_code_to_index["NumpadEnter"];
  io.KeyMap[ImGui.Key.A] = 65;
  io.KeyMap[ImGui.Key.C] = 67;
  io.KeyMap[ImGui.Key.V] = 86;
  io.KeyMap[ImGui.Key.X] = 88;
  io.KeyMap[ImGui.Key.Y] = 89;
  io.KeyMap[ImGui.Key.Z] = 90;

  impl.Init();

  return impl;
}
