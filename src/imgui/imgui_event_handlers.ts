import * as ImGui from "../imgui-js/imgui.js";
import { key_code_to_index, mouse_button_map } from "./imgui_constants";

// @ts-ignore
export function canvas_on_blur(event: FocusEvent): void {
  const io = ImGui.GetIO();
  io.KeyCtrl = false;
  io.KeyShift = false;
  io.KeyAlt = false;
  io.KeySuper = false;
  for (let i = 0; i < io.KeysDown.length; ++i) {
    io.KeysDown[i] = false;
  }
  for (let i = 0; i < io.MouseDown.length; ++i) {
    io.MouseDown[i] = false;
  }
}

export function canvas_on_keydown(event: KeyboardEvent): void {
  // console.log(event.type, event.key, event.code, event.keyCode);
  const io = ImGui.GetIO();
  io.KeyCtrl = event.ctrlKey;
  io.KeyShift = event.shiftKey;
  io.KeyAlt = event.altKey;
  io.KeySuper = event.metaKey;
  const key_index: number = key_code_to_index[event.code] || event.keyCode;
  ImGui.ASSERT(key_index >= 0 && key_index < ImGui.ARRAYSIZE(io.KeysDown));
  io.KeysDown[key_index] = true;
  // forward to the keypress event
  if (/*io.WantCaptureKeyboard ||*/ event.key === "Tab") {
    event.preventDefault();
  }
}

export function canvas_on_keyup(event: KeyboardEvent): void {
  // console.log(event.type, event.key, event.code, event.keyCode);
  const io = ImGui.GetIO();
  io.KeyCtrl = event.ctrlKey;
  io.KeyShift = event.shiftKey;
  io.KeyAlt = event.altKey;
  io.KeySuper = event.metaKey;
  const key_index: number = key_code_to_index[event.code] || event.keyCode;
  ImGui.ASSERT(key_index >= 0 && key_index < ImGui.ARRAYSIZE(io.KeysDown));
  io.KeysDown[key_index] = false;
  if (io.WantCaptureKeyboard) {
    event.preventDefault();
  }
}

export function canvas_on_keypress(event: KeyboardEvent): void {
  // console.log(event.type, event.key, event.code, event.keyCode);
  const io = ImGui.GetIO();
  io.AddInputCharacter(event.charCode);
  if (io.WantCaptureKeyboard) {
    event.preventDefault();
  }
}

export function canvas_on_pointermove(event: PointerEvent): void {
  const io = ImGui.GetIO();
  io.MousePos.x = event.offsetX;
  io.MousePos.y = event.offsetY;
  if (io.WantCaptureMouse) {
    event.preventDefault();
  }
}

export function canvas_on_pointerdown(event: PointerEvent): void {
  const io = ImGui.GetIO();
  io.MousePos.x = event.offsetX;
  io.MousePos.y = event.offsetY;
  io.MouseDown[mouse_button_map[event.button]] = true;
  // if (io.WantCaptureMouse) {
  //     event.preventDefault();
  // }
}

export function canvas_on_contextmenu(event: Event): void {
  const io = ImGui.GetIO();
  if (io.WantCaptureMouse) {
    event.preventDefault();
  }
}

export function canvas_on_pointerup(event: PointerEvent): void {
  const io = ImGui.GetIO();
  io.MouseDown[mouse_button_map[event.button]] = false;
  if (io.WantCaptureMouse) {
    event.preventDefault();
  }
}

export function canvas_on_wheel(event: WheelEvent): void {
  const io = ImGui.GetIO();
  let scale: number = 1.0;
  switch (event.deltaMode) {
    case event.DOM_DELTA_PIXEL:
      scale = 0.01;
      break;
    case event.DOM_DELTA_LINE:
      scale = 0.2;
      break;
    case event.DOM_DELTA_PAGE:
      scale = 1.0;
      break;
  }
  io.MouseWheelH = event.deltaX * scale;
  io.MouseWheel = -event.deltaY * scale; // Mouse wheel: 1 unit scrolls about 5 lines text.
  if (io.WantCaptureMouse) {
    event.preventDefault();
  }
}
