import * as ImGui from "../imgui-js/imgui.js";
import * as ImGui_Demo from "../imgui-js/imgui_demo.js";
import { ImGuiInstance } from "./ImGuiInstance";

type WindowState = {
  show_another_window: boolean;
  show_demo_window: boolean;
  clickCounter: number;
  text: string;
};

const windows = [] as ImGuiInstance[];

const windowSize = { x: 300, y: 300 };

export function imguiRenderFrame(state: WindowState) {
  return (instance: ImGuiInstance, time: number) => {
    const io = ImGui.GetIO();
    let window_flags = 0;

    ImGui.SetNextWindowPos(new ImGui.ImVec2(0, 0), ImGui.Cond.Always);
    ImGui.SetNextWindowSize(new ImGui.ImVec2(windowSize.x, windowSize.y), ImGui.Cond.Always);

    window_flags = 0;
    window_flags |= ImGui.WindowFlags.NoMove;
    window_flags |= ImGui.WindowFlags.NoResize;
    window_flags |= ImGui.WindowFlags.NoCollapse;

    ImGui.Begin("Debug", null, window_flags);
    {
      ImGui.Text("Hello, World!");
      ImGui.Text(`InstanceId: ${instance.id}`);
      ImGui.Text(`Time: ${time.toFixed(0)} ms`);
      ImGui.Text(`Framerate: ${io.Framerate.toFixed(2)}`);
      ImGui.Text(`Framecount: ${ImGui.GetFrameCount()}`);
      ImGui.Text(`Version: ${ImGui.GetVersion()}`);
      if (ImGui.Button("Click me")) {
        state.clickCounter++;
      }
      ImGui.SameLine();
      ImGui.Text(`counter = ${state.clickCounter}`);
      ImGui.InputText("Text", (_ = state.text) => (state.text = _));

      ImGui.Checkbox("Another Window", (value = state.show_another_window) => (state.show_another_window = value));
      ImGui.Checkbox("Show Demo Window", (value = state.show_demo_window) => (state.show_demo_window = value));

      ImGui.Dummy(new ImGui.ImVec2(0, 20));
      ImGui.Text(`(${io.MousePos.x}, ${io.MousePos.y})`);
    }
    const previousWindowPosition = ImGui.GetWindowPos();
    const previousWindowSize = ImGui.GetWindowSize();
    ImGui.End();

    ImGui.SetNextWindowPos(new ImGui.ImVec2(previousWindowPosition.x + previousWindowSize.x, 0), ImGui.Cond.Once);
    ImGui.SetNextWindowSize(new ImGui.ImVec2(windowSize.x, windowSize.y), ImGui.Cond.Once);

    if (state.show_another_window) {
      window_flags = 0;
      window_flags |= ImGui.WindowFlags.AlwaysAutoResize;
      window_flags |= ImGui.WindowFlags.NoCollapse;

      ImGui.Begin(
        "Another Window",
        (value = state.show_another_window) => (state.show_another_window = value),
        window_flags
      );
      {
        ImGui.Text("Hello from another window!");
        if (ImGui.Button("Close Me")) {
          state.show_another_window = false;
        }
      }
      ImGui.End();
    }

    if (state.show_demo_window) {
      ImGui_Demo.ShowDemoWindow((value = state.show_demo_window) => (state.show_demo_window = value));
    }

    const color = ImGui.ColorConvertFloat4ToU32(new ImGui.ImVec4(0, 1, 0, 1));
    ImGui.GetForegroundDrawList().AddCircleFilled(io.MousePos, 5, color);
  };
}

function raf(time: number) {
  windows.forEach((w) => w.render(time));
  window.requestAnimationFrame(raf);
}

export async function main() {
  await ImGuiInstance.setup();

  windows.push(
    new ImGuiInstance(
      imguiRenderFrame({ clickCounter: 0, show_another_window: true, show_demo_window: false, text: "Hello, World!" })
    ).setSize(800, 600)
  );

  windows.push(
    new ImGuiInstance(
      imguiRenderFrame({ clickCounter: 10, show_another_window: false, show_demo_window: true, text: "Just a text" })
    ).setSize(1280, 720)
  );

  windows.forEach((instance) => {
    instance.create();
    instance.addEventListeners();
  });

  window.requestAnimationFrame(raf);
}
