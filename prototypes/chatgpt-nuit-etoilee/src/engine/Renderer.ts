import vertexSource from "../shaders/painting.vert?raw";
import fragmentSource from "../shaders/painting.frag?raw";

export class Renderer {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private originalTexture: WebGLTexture;
  private colorTexture: WebGLTexture;
  private selectionTexture: WebGLTexture;
  private positionBuffer: WebGLBuffer;
  private uvBuffer: WebGLBuffer;
  private imageWidth = 0;
  private imageHeight = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error("WebGL 2 n'est pas disponible dans ce navigateur.");
    this.gl = gl;
    this.program = this.createProgram(vertexSource, fragmentSource);
    this.originalTexture = this.createTexture();
    this.colorTexture = this.createTexture();
    this.selectionTexture = this.createTexture();
    this.positionBuffer = this.createBuffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    this.uvBuffer = this.createBuffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
    this.configureAttributes();
  }

  get context(): WebGL2RenderingContext { return this.gl; }

  setImage(image: HTMLImageElement, colorCanvas: HTMLCanvasElement, selectionCanvas: HTMLCanvasElement) {
    this.imageWidth = image.naturalWidth;
    this.imageHeight = image.naturalHeight;
    this.canvas.width = this.imageWidth;
    this.canvas.height = this.imageHeight;
    this.gl.viewport(0, 0, this.imageWidth, this.imageHeight);
    this.upload(this.originalTexture, image);
    this.upload(this.colorTexture, colorCanvas);
    this.upload(this.selectionTexture, selectionCanvas);
    this.draw(false);
  }

  updateColorMap(canvas: HTMLCanvasElement) {
    this.upload(this.colorTexture, canvas);
    this.draw(true);
  }

  updateSelection(canvas: HTMLCanvasElement, active: boolean) {
    this.upload(this.selectionTexture, canvas);
    this.draw(active);
  }

  draw(hasSelection: boolean) {
    const gl = this.gl;
    gl.useProgram(this.program);
    this.bindTexture(this.originalTexture, "u_original", 0);
    this.bindTexture(this.colorTexture, "u_colorMap", 1);
    this.bindTexture(this.selectionTexture, "u_selection", 2);
    gl.uniform1f(gl.getUniformLocation(this.program, "u_hasSelection"), hasSelection ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private createTexture(): WebGLTexture {
    const texture = this.gl.createTexture();
    if (!texture) throw new Error("Impossible de créer une texture WebGL.");
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_FILTER, this.gl.LINEAR);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_MAG_FILTER, this.gl.LINEAR);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_S, this.gl.CLAMP_TO_EDGE);
    this.gl.texParameteri(this.gl.TEXTURE_2D, this.gl.TEXTURE_WRAP_T, this.gl.CLAMP_TO_EDGE);
    return texture;
  }

  private upload(texture: WebGLTexture, source: TexImageSource) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  private bindTexture(texture: WebGLTexture, uniform: string, unit: number) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(gl.getUniformLocation(this.program, uniform), unit);
  }

  private createBuffer(data: Float32Array): WebGLBuffer {
    const buffer = this.gl.createBuffer();
    if (!buffer) throw new Error("Impossible de créer un buffer WebGL.");
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, data, this.gl.STATIC_DRAW);
    return buffer;
  }

  private configureAttributes() {
    const gl = this.gl;
    gl.useProgram(this.program);
    const position = gl.getAttribLocation(this.program, "a_position");
    gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uv = gl.getAttribLocation(this.program, "a_uv");
    gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuffer);
    gl.enableVertexAttribArray(uv);
    gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
  }

  private createProgram(vertex: string, fragment: string): WebGLProgram {
    const gl = this.gl;
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("Création du shader impossible.");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(message || "Erreur de compilation shader.");
      }
      return shader;
    };
    const program = gl.createProgram();
    if (!program) throw new Error("Création du programme WebGL impossible.");
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || "Erreur de liaison WebGL.");
    }
    return program;
  }
}
