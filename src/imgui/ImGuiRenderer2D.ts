import * as ImGui from "../imgui-js/imgui.js";
import { ImGuiRenderer } from "./imgui_custom_impl";

export class ImGuiRenderer2D implements ImGuiRenderer {
  ctx!: CanvasRenderingContext2D;

  clear(r: number, g: number, b: number, a: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = `rgba(${r * 255}, ${g * 255}, ${b * 255}, ${a * 255})`;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }

  Init(): void {
    this.CreateFontsTexture();
  }

  RenderDrawData(draw_data: ImGui.ImDrawData): void {
    const ctx = this.ctx;

    const io = ImGui.GetIO();
    const fb_width: number = io.DisplaySize.x * io.DisplayFramebufferScale.x;
    const fb_height: number = io.DisplaySize.y * io.DisplayFramebufferScale.y;

    // Avoid rendering when minimized, scale coordinates for retina displays (screen coordinates != framebuffer coordinates)
    if (fb_width === 0 || fb_height === 0) {
      return;
    }

    const pos = draw_data.DisplayPos;

    draw_data.IterateDrawLists((draw_list: ImGui.DrawList): void => {
      draw_list.IterateDrawCmds((draw_cmd: ImGui.DrawCmd): void => {
        if (draw_cmd.UserCallback !== null) {
          // User callback (registered via ImDrawList::AddCallback)
          draw_cmd.UserCallback(draw_list, draw_cmd);
        } else {
          const clip_rect = new ImGui.Vec4(
            draw_cmd.ClipRect.x - pos.x,
            draw_cmd.ClipRect.y - pos.y,
            draw_cmd.ClipRect.z - pos.x,
            draw_cmd.ClipRect.w - pos.y
          );
          if (clip_rect.x < fb_width && clip_rect.y < fb_height && clip_rect.z >= 0.0 && clip_rect.w >= 0.0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(clip_rect.x, clip_rect.y, clip_rect.z - clip_rect.x, clip_rect.w - clip_rect.y);
            ctx.clip();
            const idx =
              ImGui.DrawIdxSize === 4
                ? new Uint32Array(
                    draw_list.IdxBuffer.buffer,
                    draw_list.IdxBuffer.byteOffset + draw_cmd.IdxOffset * ImGui.DrawIdxSize
                  )
                : new Uint16Array(
                    draw_list.IdxBuffer.buffer,
                    draw_list.IdxBuffer.byteOffset + draw_cmd.IdxOffset * ImGui.DrawIdxSize
                  );
            for (let i = 0; i < draw_cmd.ElemCount; i += 3) {
              const i0: number = idx[i + 0];
              const i1: number = idx[i + 1];
              const i2: number = idx[i + 2];
              const v0: ImGui.DrawVert = new ImGui.DrawVert(
                draw_list.VtxBuffer.buffer,
                draw_list.VtxBuffer.byteOffset + i0 * ImGui.DrawVertSize
              );
              const v1: ImGui.DrawVert = new ImGui.DrawVert(
                draw_list.VtxBuffer.buffer,
                draw_list.VtxBuffer.byteOffset + i1 * ImGui.DrawVertSize
              );
              const v2: ImGui.DrawVert = new ImGui.DrawVert(
                draw_list.VtxBuffer.buffer,
                draw_list.VtxBuffer.byteOffset + i2 * ImGui.DrawVertSize
              );
              const i3: number = idx[i + 3];
              const i4: number = idx[i + 4];
              const i5: number = idx[i + 5];
              const v3: ImGui.DrawVert = new ImGui.DrawVert(
                draw_list.VtxBuffer.buffer,
                draw_list.VtxBuffer.byteOffset + i3 * ImGui.DrawVertSize
              );
              const v4: ImGui.DrawVert = new ImGui.DrawVert(
                draw_list.VtxBuffer.buffer,
                draw_list.VtxBuffer.byteOffset + i4 * ImGui.DrawVertSize
              );
              const v5: ImGui.DrawVert = new ImGui.DrawVert(
                draw_list.VtxBuffer.buffer,
                draw_list.VtxBuffer.byteOffset + i5 * ImGui.DrawVertSize
              );
              let quad = true;
              let minmin: ImGui.DrawVert = v0;
              let minmax: ImGui.DrawVert = v0;
              let maxmin: ImGui.DrawVert = v0;
              let maxmax: ImGui.DrawVert = v0;
              for (const v of [v1, v2, v3, v4, v5]) {
                let found = false;
                if (v.pos[0] <= minmin.pos[0] && v.pos[1] <= minmin.pos[1]) {
                  minmin = v;
                  found = true;
                }
                if (v.pos[0] <= minmax.pos[0] && v.pos[1] >= minmax.pos[1]) {
                  minmax = v;
                  found = true;
                }
                if (v.pos[0] >= maxmin.pos[0] && v.pos[1] <= maxmin.pos[1]) {
                  maxmin = v;
                  found = true;
                }
                if (v.pos[0] >= maxmax.pos[0] && v.pos[1] >= maxmax.pos[1]) {
                  maxmax = v;
                  found = true;
                }
                if (!found) {
                  quad = false;
                }
              }
              quad = quad && minmin.pos[0] === minmax.pos[0];
              quad = quad && maxmin.pos[0] === maxmax.pos[0];
              quad = quad && minmin.pos[1] === maxmin.pos[1];
              quad = quad && minmax.pos[1] === maxmax.pos[1];
              if (quad) {
                if (minmin.uv[0] === maxmax.uv[0] || minmin.uv[1] === maxmax.uv[1]) {
                  // one vertex color
                  ctx.beginPath();
                  ctx.rect(minmin.pos[0], minmin.pos[1], maxmax.pos[0] - minmin.pos[0], maxmax.pos[1] - minmin.pos[1]);
                  ctx.fillStyle = `rgba(${(v0.col[0] >> 0) & 0xff}, ${(v0.col[0] >> 8) & 0xff}, ${
                    (v0.col[0] >> 16) & 0xff
                  }, ${((v0.col[0] >> 24) & 0xff) / 0xff})`;
                  ctx.fill();
                } else {
                  // no vertex color
                  const image = draw_cmd.TextureId as HTMLVideoElement | HTMLImageElement; // HACK
                  const width = image instanceof HTMLVideoElement ? image.videoWidth : (image.width as number);
                  const height = image instanceof HTMLVideoElement ? image.videoHeight : (image.height as number);
                  image &&
                    ctx.drawImage(
                      image,
                      minmin.uv[0] * width,
                      minmin.uv[1] * height,
                      (maxmax.uv[0] - minmin.uv[0]) * width,
                      (maxmax.uv[1] - minmin.uv[1]) * height,
                      minmin.pos[0],
                      minmin.pos[1],
                      maxmax.pos[0] - minmin.pos[0],
                      maxmax.pos[1] - minmin.pos[1]
                    );
                  // ctx.beginPath();
                  // ctx.rect(minmin.pos[0], minmin.pos[1], maxmax.pos[0] - minmin.pos[0], maxmax.pos[1] - minmin.pos[1]);
                  // ctx.strokeStyle = "yellow";
                  // ctx.stroke();
                }
                i += 3;
              } else {
                // one vertex color, no texture
                ctx.beginPath();
                ctx.moveTo(v0.pos[0], v0.pos[1]);
                ctx.lineTo(v1.pos[0], v1.pos[1]);
                ctx.lineTo(v2.pos[0], v2.pos[1]);
                ctx.closePath();
                ctx.fillStyle = `rgba(${(v0.col[0] >> 0) & 0xff}, ${(v0.col[0] >> 8) & 0xff}, ${
                  (v0.col[0] >> 16) & 0xff
                }, ${((v0.col[0] >> 24) & 0xff) / 0xff})`;
                ctx.fill();
              }
            }
            ctx.restore();
          }
        }
      });
    });
  }

  Shutdown(): void {
    //
  }

  private CreateFontsTexture() {
    const io = ImGui.GetIO();
    const { width, height, pixels } = io.Fonts.GetTexDataAsRGBA32();

    const image_canvas: HTMLCanvasElement = document.createElement("canvas");
    image_canvas.width = width;
    image_canvas.height = height;
    const image_ctx = image_canvas.getContext("2d");
    if (image_ctx === null) {
      throw new Error();
    }
    const image_data = image_ctx.getImageData(0, 0, width, height);
    image_data.data.set(pixels);
    image_ctx.putImageData(image_data, 0, 0);
    io.Fonts.TexID = image_canvas;
  }
}
