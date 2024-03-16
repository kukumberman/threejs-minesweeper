import * as ImGui from "../../imgui-js/imgui";
import MinesweeperService from "./MinesweeperService";
import { minesweeperColors } from "./utils";

export function imguiMinesweeperGrid(service: MinesweeperService) {
  const scrollHeight = ImGui.GetScrollY();

  const padding = 4;
  const windowPos = ImGui.GetWindowPos();
  const cursorPos = ImGui.GetCursorPos();
  const topLeft = new ImGui.ImVec2(windowPos.x + cursorPos.x - padding, windowPos.y + cursorPos.y - padding);
  topLeft.y -= scrollHeight;
  const bottomRight = new ImGui.ImVec2(topLeft.x, topLeft.y);

  let right = 0;

  const cellColor = new ImGui.ImColor(1, 1, 1, 1);

  for (let y = 0; y < service.Height; y++) {
    for (let x = 0; x < service.Width; x++) {
      const j = y * service.Width + x;
      const cell = service.CellAt(j);
      if (cell.IsBomb) {
        cellColor.Value.x = 1;
        cellColor.Value.y = 0;
        cellColor.Value.z = 1;
        ImGui.TextColored(cellColor, "*");
      } else {
        const numberColor = minesweeperColors[cell.BombNeighborCount];
        cellColor.Value.x = numberColor.r;
        cellColor.Value.y = numberColor.g;
        cellColor.Value.z = numberColor.b;
        const text = cell.BombNeighborCount > 0 ? cell.BombNeighborCount.toString() : "0";
        ImGui.TextColored(cellColor, text);
      }
      ImGui.SameLine();
    }
    right = ImGui.GetCursorPos().x;
    ImGui.NewLine();
  }

  bottomRight.x = topLeft.x + right;
  bottomRight.y = windowPos.y + ImGui.GetCursorPos().y;
  bottomRight.x -= padding;
  bottomRight.y -= scrollHeight;
  const color = ImGui.ColorConvertFloat4ToU32(new ImGui.ImVec4(1, 1, 1, 1));
  ImGui.GetWindowDrawList().AddRect(topLeft, bottomRight, color);
}
