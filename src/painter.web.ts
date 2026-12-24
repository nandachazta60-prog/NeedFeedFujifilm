const VERT = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float; precision highp sampler3D;
in vec2 uv; out vec4 color;
uniform sampler2D video; uniform sampler3D table; uniform sampler2D overlay;
uniform vec4 crop; uniform float hasOverlay;
void main() {
  vec3 c = texture(video, crop.xy + uv * crop.zw).rgb;
  c = texture(table, c * (32.0 / 33.0) + 0.5 / 33.0).rgb;
  vec4 o = texture(overlay, uv) * hasOverlay;
  color = vec4(o.rgb + c * (1.0 - o.a), 1.0);
}`;

/** Menggambar bingkai video dengan tabel warna preset. Dipakai pratinjau dan ekspor di web. */
export class VideoPainter {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private hasOverlay = 0;

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, alpha: false });
    if (!gl) throw new Error('Browser ini tidak mendukung WebGL 2');
    this.gl = gl;
    const program = gl.createProgram()!;
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Pratinjau video gagal disiapkan');
    gl.useProgram(program);
    this.program = program;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    ['video', 'table', 'overlay'].forEach((name, i) => {
      const target = i === 1 ? gl.TEXTURE_3D : gl.TEXTURE_2D;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(target, gl.createTexture());
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(target, wrap, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(program, name), i);
    });
  }

  setTable(px: Uint8Array) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 33, 33, 33, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  }

  async setOverlay(png: string) {
    const img = new Image();
    img.src = `data:image/png;base64,${png}`;
    await img.decode();
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE2);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.hasOverlay = 1;
  }

  draw(video: HTMLVideoElement, crop: number[]) {
    if (video.readyState < 2) return;
    const { gl, program } = this;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    gl.uniform4fv(gl.getUniformLocation(program, 'crop'), crop);
    gl.uniform1f(gl.getUniformLocation(program, 'hasOverlay'), this.hasOverlay);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
