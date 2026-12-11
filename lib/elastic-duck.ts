export const ELASTIC_CANVAS_SCALE = 1.68;

const vertexSource = `
attribute vec2 aPosition;
uniform vec2 uAnchor;
uniform vec2 uOffset;
uniform vec2 uDirection;
uniform vec2 uRipple;
uniform vec2 uHeldWave;
uniform vec2 uBody;
varying vec2 vUv;
void main() {
  vec2 fromGrab = aPosition - uAnchor;
  vec2 crossAxis = vec2(-uDirection.y, uDirection.x);
  float along = dot(fromGrab, uDirection);
  float across = dot(fromGrab, crossAxis);
  float distanceInPull = length(vec2(along / (along < 0.0 ? 0.43 : 0.72), across / 0.24));
  float weight = 1.0 - smoothstep(0.0, 1.0, distanceInPull);
  float radius = length(fromGrab);
  float front = radius - uRipple.x * 0.68;
  float packet = exp(-front * front / 0.012);
  float wave = sin(front * 51.0) * packet * (1.0 - smoothstep(0.16, 0.49, radius));
  vec2 outward = fromGrab / max(radius, 0.001);
  float heldEnvelope = smoothstep(0.015, 0.07, radius) * (1.0 - smoothstep(0.15, 0.43, radius));
  float heldWave = sin(radius * 47.0 - uHeldWave.x) * heldEnvelope * uHeldWave.y;
  vec2 centered = aPosition - vec2(0.5);
  vec2 bodySway = (uBody + vec2(-centered.y, centered.x) * uBody.x * 0.54) * (1.0 - weight * 0.72);
  vec2 point = aPosition + uOffset * weight + bodySway + outward * (wave * uRipple.y + heldWave);
  gl_Position = vec4((point * 2.0 - 1.0) * vec2(1.0, -1.0) / ${ELASTIC_CANVAS_SCALE}, 0.0, 1.0);
  vUv = aPosition;
}
`;

const fragmentSource = `
precision mediump float;
uniform sampler2D uSprite;
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(uSprite, vUv);
}
`;

function shader(gl: WebGLRenderingContext, kind: number, source: string) {
  const value = gl.createShader(kind);
  if (!value) return null;
  gl.shaderSource(value, source);
  gl.compileShader(value);
  if (gl.getShaderParameter(value, gl.COMPILE_STATUS)) return value;
  gl.deleteShader(value);
  return null;
}

export function createElasticDuckRenderer(canvas: HTMLCanvasElement, sprite: HTMLImageElement) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true });
  if (!gl) return;
  const vertex = shader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = shader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  const vertices = gl.createBuffer();
  const faces = gl.createBuffer();
  const texture = gl.createTexture();
  const dispose = () => {
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    gl.deleteProgram(program);
    gl.deleteBuffer(vertices);
    gl.deleteBuffer(faces);
    gl.deleteTexture(texture);
  };
  if (!vertex || !fragment || !program || !vertices || !faces || !texture) { dispose(); return; }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { dispose(); return; }
  gl.useProgram(program);

  const steps = 56;
  const points: number[] = [];
  const indices: number[] = [];
  for (let y = 0; y <= steps; y++) {
    for (let x = 0; x <= steps; x++) {
      points.push(x / steps, y / steps);
      if (x === steps || y === steps) continue;
      const i = y * (steps + 1) + x;
      const below = i + steps + 1;
      indices.push(i, below, i + 1, i + 1, below, below + 1);
    }
  }
  const position = gl.getAttribLocation(program, "aPosition");
  const anchor = gl.getUniformLocation(program, "uAnchor");
  const offset = gl.getUniformLocation(program, "uOffset");
  const direction = gl.getUniformLocation(program, "uDirection");
  const ripple = gl.getUniformLocation(program, "uRipple");
  const heldWave = gl.getUniformLocation(program, "uHeldWave");
  const body = gl.getUniformLocation(program, "uBody");
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, faces);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sprite);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(gl.getUniformLocation(program, "uSprite"), 0);
  gl.clearColor(0, 0, 0, 0);

  return {
    draw(frame: ElasticDuckFrame) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(anchor, frame.anchor.x, frame.anchor.y);
      gl.uniform2f(offset, frame.pull.x, frame.pull.y);
      gl.uniform2f(direction, Math.cos(frame.angle), Math.sin(frame.angle));
      gl.uniform2f(ripple, frame.releaseAge, frame.releaseStrength);
      gl.uniform2f(heldWave, frame.heldPhase, frame.heldStrength);
      gl.uniform2f(body, frame.body.x, frame.body.y);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    },
    dispose,
  };
}

type Point = { x: number; y: number };
type ElasticDuckFrame = {
  anchor: Point; pull: Point; body: Point; angle: number;
  releaseAge: number; releaseStrength: number; heldPhase: number; heldStrength: number;
};

export function elasticPull(dx: number, dy: number) {
  const distance = Math.hypot(dx, dy);
  const scale = distance > 0.49 ? 0.49 / distance : 1;
  return { x: dx * scale, y: dy * scale };
}
