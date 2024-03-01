import * as ImGui from "../imgui-js/imgui.js";
import { ImGuiRenderer } from "./imgui_custom_impl";

export class ImGuiRendererWebGL implements ImGuiRenderer {
  gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;

  private g_ShaderHandle: WebGLProgram | null = null;
  private g_VertHandle: WebGLShader | null = null;
  private g_FragHandle: WebGLShader | null = null;
  private g_AttribLocationTex: WebGLUniformLocation | null = null;
  private g_AttribLocationProjMtx: WebGLUniformLocation | null = null;
  private g_AttribLocationPosition: GLint = -1;
  private g_AttribLocationUV: GLint = -1;
  private g_AttribLocationColor: GLint = -1;
  private g_VboHandle: WebGLBuffer | null = null;
  private g_ElementsHandle: WebGLBuffer | null = null;
  private g_FontTexture: WebGLTexture | null = null;

  clear(r: number, g: number, b: number, a: number): void {
    const gl = this.gl!;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(r, g, b, a);
    gl.clear(gl.COLOR_BUFFER_BIT);
    // gl.useProgram(0); // You may want this if using this code in an OpenGL 3+ context where shaders may be bound
  }

  Init(): void {
    this.CreateDeviceObjects();
  }

  RenderDrawData(draw_data: ImGui.ImDrawData): void {
    const io = ImGui.GetIO();

    const {
      gl,
      g_ShaderHandle,
      g_AttribLocationTex,
      g_AttribLocationProjMtx,
      g_VboHandle,
      g_AttribLocationPosition,
      g_AttribLocationUV,
      g_AttribLocationColor,
      g_ElementsHandle,
    } = this;

    // Avoid rendering when minimized, scale coordinates for retina displays (screen coordinates != framebuffer coordinates)
    const fb_width: number = io.DisplaySize.x * io.DisplayFramebufferScale.x;
    const fb_height: number = io.DisplaySize.y * io.DisplayFramebufferScale.y;
    if (fb_width === 0 || fb_height === 0) {
      return;
    }
    draw_data.ScaleClipRects(io.DisplayFramebufferScale);

    const gl2: WebGL2RenderingContext | null =
      (typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext && gl) || null;
    const gl_vao: OES_vertex_array_object | null = (gl && gl.getExtension("OES_vertex_array_object")) || null;

    // Backup GL state
    const last_active_texture: GLenum | null = (gl && gl.getParameter(gl.ACTIVE_TEXTURE)) || null;
    const last_program: WebGLProgram | null = (gl && gl.getParameter(gl.CURRENT_PROGRAM)) || null;
    const last_texture: WebGLTexture | null = (gl && gl.getParameter(gl.TEXTURE_BINDING_2D)) || null;
    const last_array_buffer: WebGLBuffer | null = (gl && gl.getParameter(gl.ARRAY_BUFFER_BINDING)) || null;
    const last_element_array_buffer: WebGLBuffer | null =
      (gl && gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING)) || null;
    const last_vertex_array_object: WebGLVertexArrayObject | WebGLVertexArrayObjectOES | null =
      (gl2 && gl2.getParameter(gl2.VERTEX_ARRAY_BINDING)) ||
      (gl && gl_vao && gl.getParameter(gl_vao.VERTEX_ARRAY_BINDING_OES)) ||
      null;
    // GLint last_polygon_mode[2]; glGetIntegerv(GL_POLYGON_MODE, last_polygon_mode);
    const last_viewport: Int32Array | null = (gl && gl.getParameter(gl.VIEWPORT)) || null;
    const last_scissor_box: Int32Array | null = (gl && gl.getParameter(gl.SCISSOR_BOX)) || null;
    const last_blend_src_rgb: GLenum | null = (gl && gl.getParameter(gl.BLEND_SRC_RGB)) || null;
    const last_blend_dst_rgb: GLenum | null = (gl && gl.getParameter(gl.BLEND_DST_RGB)) || null;
    const last_blend_src_alpha: GLenum | null = (gl && gl.getParameter(gl.BLEND_SRC_ALPHA)) || null;
    const last_blend_dst_alpha: GLenum | null = (gl && gl.getParameter(gl.BLEND_DST_ALPHA)) || null;
    const last_blend_equation_rgb: GLenum | null = (gl && gl.getParameter(gl.BLEND_EQUATION_RGB)) || null;
    const last_blend_equation_alpha: GLenum | null = (gl && gl.getParameter(gl.BLEND_EQUATION_ALPHA)) || null;
    const last_enable_blend: GLboolean | null = (gl && gl.getParameter(gl.BLEND)) || null;
    const last_enable_cull_face: GLboolean | null = (gl && gl.getParameter(gl.CULL_FACE)) || null;
    const last_enable_depth_test: GLboolean | null = (gl && gl.getParameter(gl.DEPTH_TEST)) || null;
    const last_enable_scissor_test: GLboolean | null = (gl && gl.getParameter(gl.SCISSOR_TEST)) || null;

    // Setup desired GL state
    // Recreate the VAO every time (this is to easily allow multiple GL contexts to be rendered to. VAO are not shared among GL contexts)
    // The renderer would actually work without any VAO bound, but then our VertexAttrib calls would overwrite the default one currently bound.
    const vertex_array_object: WebGLVertexArrayObject | WebGLVertexArrayObjectOES | null =
      (gl2 && gl2.createVertexArray()) || (gl_vao && gl_vao.createVertexArrayOES());

    // Setup render state: alpha-blending enabled, no face culling, no depth testing, scissor enabled, polygon fill
    gl && gl.enable(gl.BLEND);
    gl && gl.blendEquation(gl.FUNC_ADD);
    gl && gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl && gl.disable(gl.CULL_FACE);
    gl && gl.disable(gl.DEPTH_TEST);
    gl && gl.enable(gl.SCISSOR_TEST);
    // glPolygonMode(GL_FRONT_AND_BACK, GL_FILL);

    // Setup viewport, orthographic projection matrix
    // Our visible imgui space lies from draw_data->DisplayPps (top left) to draw_data->DisplayPos+data_data->DisplaySize (bottom right). DisplayMin is typically (0,0) for single viewport apps.
    gl && gl.viewport(0, 0, fb_width, fb_height);
    const L: number = draw_data.DisplayPos.x;
    const R: number = draw_data.DisplayPos.x + draw_data.DisplaySize.x;
    const T: number = draw_data.DisplayPos.y;
    const B: number = draw_data.DisplayPos.y + draw_data.DisplaySize.y;
    const ortho_projection: Float32Array = new Float32Array([
      2.0 / (R - L),
      0.0,
      0.0,
      0.0,
      0.0,
      2.0 / (T - B),
      0.0,
      0.0,
      0.0,
      0.0,
      -1.0,
      0.0,
      (R + L) / (L - R),
      (T + B) / (B - T),
      0.0,
      1.0,
    ]);
    gl && gl.useProgram(g_ShaderHandle);
    gl && gl.uniform1i(g_AttribLocationTex, 0);
    gl && g_AttribLocationProjMtx && gl.uniformMatrix4fv(g_AttribLocationProjMtx, false, ortho_projection);

    (gl2 && gl2.bindVertexArray(vertex_array_object)) || (gl_vao && gl_vao.bindVertexArrayOES(vertex_array_object));

    // Render command lists
    gl && gl.bindBuffer(gl.ARRAY_BUFFER, g_VboHandle);
    gl && gl.enableVertexAttribArray(g_AttribLocationPosition);
    gl && gl.enableVertexAttribArray(g_AttribLocationUV);
    gl && gl.enableVertexAttribArray(g_AttribLocationColor);

    gl &&
      gl.vertexAttribPointer(g_AttribLocationPosition, 2, gl.FLOAT, false, ImGui.DrawVertSize, ImGui.DrawVertPosOffset);
    gl && gl.vertexAttribPointer(g_AttribLocationUV, 2, gl.FLOAT, false, ImGui.DrawVertSize, ImGui.DrawVertUVOffset);
    gl &&
      gl.vertexAttribPointer(
        g_AttribLocationColor,
        4,
        gl.UNSIGNED_BYTE,
        true,
        ImGui.DrawVertSize,
        ImGui.DrawVertColOffset
      );

    // Draw
    const pos = draw_data.DisplayPos;
    const idx_buffer_type: GLenum = (gl && (ImGui.DrawIdxSize === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT)) || 0;

    draw_data.IterateDrawLists((draw_list: ImGui.DrawList): void => {
      // gl || ctx || console.log(draw_list);
      // gl || ctx || console.log("VtxBuffer.length", draw_list.VtxBuffer.length);
      // gl || ctx || console.log("IdxBuffer.length", draw_list.IdxBuffer.length);

      gl && gl.bindBuffer(gl.ARRAY_BUFFER, g_VboHandle);
      gl && gl.bufferData(gl.ARRAY_BUFFER, draw_list.VtxBuffer, gl.STREAM_DRAW);
      gl && gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g_ElementsHandle);
      gl && gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, draw_list.IdxBuffer, gl.STREAM_DRAW);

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
            // Apply scissor/clipping rectangle
            gl &&
              gl.scissor(clip_rect.x, fb_height - clip_rect.w, clip_rect.z - clip_rect.x, clip_rect.w - clip_rect.y);

            // Bind texture, Draw
            gl && gl.activeTexture(gl.TEXTURE0);
            gl && gl.bindTexture(gl.TEXTURE_2D, draw_cmd.TextureId);
            gl &&
              gl.drawElements(
                gl.TRIANGLES,
                draw_cmd.ElemCount,
                idx_buffer_type,
                draw_cmd.IdxOffset * ImGui.DrawIdxSize
              );
          }
        }
      });
    });

    // Destroy the temporary VAO
    (gl2 && gl2.deleteVertexArray(vertex_array_object)) || (gl_vao && gl_vao.deleteVertexArrayOES(vertex_array_object));

    // Restore modified GL state
    gl && last_program !== null && gl.useProgram(last_program);
    gl && last_texture !== null && gl.bindTexture(gl.TEXTURE_2D, last_texture);
    gl && last_active_texture !== null && gl.activeTexture(last_active_texture);
    (gl2 && gl2.bindVertexArray(last_vertex_array_object)) ||
      (gl_vao && gl_vao.bindVertexArrayOES(last_vertex_array_object));
    gl && last_array_buffer !== null && gl.bindBuffer(gl.ARRAY_BUFFER, last_array_buffer);
    gl && last_element_array_buffer !== null && gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, last_element_array_buffer);
    gl &&
      last_blend_equation_rgb !== null &&
      last_blend_equation_alpha !== null &&
      gl.blendEquationSeparate(last_blend_equation_rgb, last_blend_equation_alpha);
    gl &&
      last_blend_src_rgb !== null &&
      last_blend_src_alpha !== null &&
      last_blend_dst_rgb !== null &&
      last_blend_dst_alpha !== null &&
      gl.blendFuncSeparate(last_blend_src_rgb, last_blend_src_alpha, last_blend_dst_rgb, last_blend_dst_alpha);
    gl && (last_enable_blend ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND));
    gl && (last_enable_cull_face ? gl.enable(gl.CULL_FACE) : gl.disable(gl.CULL_FACE));
    gl && (last_enable_depth_test ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST));
    gl && (last_enable_scissor_test ? gl.enable(gl.SCISSOR_TEST) : gl.disable(gl.SCISSOR_TEST));
    // glPolygonMode(GL_FRONT_AND_BACK, (GLenum)last_polygon_mode[0]);
    gl && last_viewport !== null && gl.viewport(last_viewport[0], last_viewport[1], last_viewport[2], last_viewport[3]);
    gl &&
      last_scissor_box !== null &&
      gl.scissor(last_scissor_box[0], last_scissor_box[1], last_scissor_box[2], last_scissor_box[3]);
  }

  Shutdown(): void {
    this.DestroyDeviceObjects();
  }

  private CreateDeviceObjects() {
    const vertex_shader: string[] = [
      "uniform mat4 ProjMtx;",
      "attribute vec2 Position;",
      "attribute vec2 UV;",
      "attribute vec4 Color;",
      "varying vec2 Frag_UV;",
      "varying vec4 Frag_Color;",
      "void main() {",
      "	Frag_UV = UV;",
      "	Frag_Color = Color;",
      "	gl_Position = ProjMtx * vec4(Position.xy,0,1);",
      "}",
    ];

    const fragment_shader: string[] = [
      "precision mediump float;", // WebGL requires precision specifiers
      "uniform sampler2D Texture;",
      "varying vec2 Frag_UV;",
      "varying vec4 Frag_Color;",
      "void main() {",
      "	gl_FragColor = Frag_Color * texture2D(Texture, Frag_UV);",
      "}",
    ];

    if (this.gl === null) {
      return;
    }

    this.g_ShaderHandle = this.gl.createProgram();
    this.g_VertHandle = this.gl.createShader(this.gl.VERTEX_SHADER);
    this.g_FragHandle = this.gl.createShader(this.gl.FRAGMENT_SHADER);
    this.gl.shaderSource(this.g_VertHandle as WebGLShader, vertex_shader.join("\n"));
    this.gl.shaderSource(this.g_FragHandle as WebGLShader, fragment_shader.join("\n"));
    this.gl.compileShader(this.g_VertHandle as WebGLShader);
    this.gl.compileShader(this.g_FragHandle as WebGLShader);
    this.gl.attachShader(this.g_ShaderHandle as WebGLProgram, this.g_VertHandle as WebGLShader);
    this.gl.attachShader(this.g_ShaderHandle as WebGLProgram, this.g_FragHandle as WebGLShader);
    this.gl.linkProgram(this.g_ShaderHandle as WebGLProgram);

    this.g_AttribLocationTex = this.gl.getUniformLocation(this.g_ShaderHandle as WebGLProgram, "Texture");
    this.g_AttribLocationProjMtx = this.gl.getUniformLocation(this.g_ShaderHandle as WebGLProgram, "ProjMtx");
    this.g_AttribLocationPosition = this.gl.getAttribLocation(this.g_ShaderHandle as WebGLProgram, "Position") || 0;
    this.g_AttribLocationUV = this.gl.getAttribLocation(this.g_ShaderHandle as WebGLProgram, "UV") || 0;
    this.g_AttribLocationColor = this.gl.getAttribLocation(this.g_ShaderHandle as WebGLProgram, "Color") || 0;

    this.g_VboHandle = this.gl.createBuffer();
    this.g_ElementsHandle = this.gl.createBuffer();

    this.CreateFontsTexture();
  }

  private CreateFontsTexture() {
    const { gl } = this;

    const io = ImGui.GetIO();

    // Backup GL state
    const last_texture: WebGLTexture | null = gl && gl.getParameter(gl.TEXTURE_BINDING_2D);

    // Build texture atlas
    // const width: number = 256;
    // const height: number = 256;
    // const pixels: Uint8Array = new Uint8Array(4 * width * height).fill(0xff);
    const { width, height, pixels } = io.Fonts.GetTexDataAsRGBA32(); // Load as RGBA 32-bits (75% of the memory is wasted, but default font is so small) because it is more likely to be compatible with user's existing shaders. If your ImTextureId represent a higher-level concept than just a GL texture id, consider calling GetTexDataAsAlpha8() instead to save on GPU memory.
    // console.log(`font texture ${width} x ${height} @ ${pixels.length}`);

    // Upload texture to graphics system
    this.g_FontTexture = gl && gl.createTexture();
    gl && gl.bindTexture(gl.TEXTURE_2D, this.g_FontTexture);
    gl && gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl && gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // gl && gl.pixelStorei(gl.UNPACK_ROW_LENGTH); // WebGL2
    gl && gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);

    // Store our identifier
    io.Fonts.TexID = this.g_FontTexture || { foo: "bar" };
    // console.log("font texture id", g_FontTexture);

    // Restore modified GL state
    gl && last_texture && gl.bindTexture(gl.TEXTURE_2D, last_texture);
  }

  private DestroyDeviceObjects() {
    this.DestroyFontsTexture();

    if (this.gl === null) {
      return;
    }

    this.gl.deleteBuffer(this.g_VboHandle);
    this.g_VboHandle = null;
    this.gl.deleteBuffer(this.g_ElementsHandle);
    this.g_ElementsHandle = null;

    this.g_AttribLocationTex = null;
    this.g_AttribLocationProjMtx = null;
    this.g_AttribLocationPosition = -1;
    this.g_AttribLocationUV = -1;
    this.g_AttribLocationColor = -1;

    this.gl.deleteProgram(this.g_ShaderHandle);
    this.g_ShaderHandle = null;
    this.gl.deleteShader(this.g_VertHandle);
    this.g_VertHandle = null;
    this.gl.deleteShader(this.g_FragHandle);
    this.g_FragHandle = null;
  }

  private DestroyFontsTexture() {
    const io = ImGui.GetIO();
    io.Fonts.TexID = null;

    if (this.gl === null) {
      return;
    }

    this.gl.deleteTexture(this.g_FontTexture);
    this.g_FontTexture = null;
  }
}
