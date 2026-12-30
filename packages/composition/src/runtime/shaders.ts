import type { EffectDefinition, Setting } from "@b0wer/contracts";

export type SettingValues = Readonly<Record<string, number | string | boolean>>;

export interface DrawInput {
  readonly source: HTMLCanvasElement;
  readonly context: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  readonly time: number;
  readonly settings: SettingValues;
  readonly random: (...seeds: ReadonlyArray<number>) => number;
}

export type RuntimeEffect = EffectDefinition &
  (
    | { readonly fragment: string; readonly draw?: never }
    | { readonly draw: (input: DrawInput) => void; readonly fragment?: never }
  );

const vertex = `
attribute vec2 position;
varying vec2 uv;
void main() {
  uv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`;

const uniformTypes: Readonly<Record<Setting["type"], string>> = {
  number: "float",
  toggle: "float",
  choice: "float",
  color: "vec3",
};

const fragmentFor = ({ settings, fragment }: RuntimeEffect): string => `
precision highp float;
varying vec2 uv;
uniform sampler2D source;
uniform vec2 size;
uniform float time;
${Object.entries(settings)
  .map(([name, { type }]) => `uniform ${uniformTypes[type]} ${name};`)
  .join("\n")}
float random(vec2 seed) {
  return fract(sin(dot(seed, vec2(12.9898, 78.233))) * 43758.5453);
}
float luma(vec3 color) {
  return dot(color, vec3(0.2126, 0.7152, 0.0722));
}
vec4 at(vec2 point) {
  return texture2D(source, clamp(point, 0.0, 1.0));
}
${fragment ?? ""}
void main() {
  vec4 color = effect(uv);
  gl_FragColor = vec4(color.rgb * color.a, color.a);
}`;

const compile = (gl: WebGLRenderingContext, type: number, code: string): WebGLShader => {
  const shader = gl.createShader(type);
  if (!shader) {
    throw new Error("WebGL could not create a shader");
  }
  gl.shaderSource(shader, code);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) ?? "The effect's shader does not compile");
  }
  return shader;
};

const link = (gl: WebGLRenderingContext, effect: RuntimeEffect): WebGLProgram => {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentFor(effect)));
  gl.bindAttribLocation(program, 0, "position");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? "The effect's shader does not link");
  }
  return program;
};

const colorChannels = (color: string): readonly [number, number, number] => {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1] ?? "ffffff";
  const channel = (index: number) => Number.parseInt(hex.slice(index, index + 2), 16) / 255;
  return [channel(0), channel(2), channel(4)];
};

const setUniform = (
  gl: WebGLRenderingContext,
  program: WebGLProgram,
  name: string,
  setting: Setting,
  value: number | string | boolean
): void => {
  const location = gl.getUniformLocation(program, name);
  if (setting.type === "color") {
    gl.uniform3f(location, ...colorChannels(String(value)));
    return;
  }
  if (setting.type === "choice") {
    gl.uniform1f(location, setting.options.indexOf(String(value)));
    return;
  }
  gl.uniform1f(location, Number(value));
};

const openContext = (): WebGLRenderingContext => {
  const gl = document.createElement("canvas").getContext("webgl", {
    preserveDrawingBuffer: true,
    premultipliedAlpha: true,
  });
  if (!gl) {
    throw new Error("This browser cannot run WebGL, which effects need");
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  return gl;
};

export const createShaderPainter = () => {
  const programs = new Map<string, WebGLProgram>();
  const context: { current: WebGLRenderingContext | null } = { current: null };

  return (effect: RuntimeEffect, input: DrawInput): void => {
    const gl = context.current ?? openContext();
    context.current = gl;
    const program = programs.get(effect.id) ?? link(gl, effect);
    programs.set(effect.id, program);
    gl.canvas.width = input.width;
    gl.canvas.height = input.height;
    gl.viewport(0, 0, input.width, input.height);
    gl.useProgram(program);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, input.source);
    gl.uniform2f(gl.getUniformLocation(program, "size"), input.width, input.height);
    gl.uniform1f(gl.getUniformLocation(program, "time"), input.time);
    Object.entries(effect.settings).forEach(([name, setting]) =>
      setUniform(gl, program, name, setting, input.settings[name] ?? setting.default)
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    input.context.drawImage(gl.canvas, 0, 0);
  };
};
