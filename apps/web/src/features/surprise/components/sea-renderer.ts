import { fragmentShader, vertexShader } from './sea-shader';
import { linkProgram } from './web-gl';

export type SeaFrame = {
  readonly seconds: number;
  // From 0 at the water to 1 with the sun in view.
  readonly rise: number;
};

export type SeaRenderer = {
  readonly resize: () => void;
  readonly draw: (frame: SeaFrame) => void;
};

// Where the horizon ends up, as a share of the height from the bottom.
// .surprise-title in styles/surprise-film.css stands on the same line.
const horizon = 0.5;
// The waves are soft enough that more pixels than these would only cost
// battery and frames.
const mostPixels = 620_000;
// One triangle twice the size of the canvas covers it, which runs from -1 to 1.
const beyond = 3;
const cornersOfOneTriangle = new Float32Array([-1, -1, beyond, -1, -1, beyond]);
const valuesPerCorner = 2;
const corners = 3;

// Prepares the canvas to draw the sea, or returns null where the browser
// can't, in which case the painted sky behind the canvas stays visible.
export const createSeaRenderer = (
  canvas: HTMLCanvasElement,
): SeaRenderer | null => {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'high-performance',
  });
  if (gl === null) {
    return null;
  }
  const program = linkProgram(gl, vertexShader, fragmentShader);
  if (program === null) {
    return null;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, cornersOfOneTriangle, gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, valuesPerCorner, gl.FLOAT, false, 0, 0);
  // biome-ignore lint/correctness/useHookAtTopLevel: This is a WebGL call, not a React hook.
  gl.useProgram(program);
  const size = gl.getUniformLocation(program, 'uSize');
  const time = gl.getUniformLocation(program, 'uTime');
  const rise = gl.getUniformLocation(program, 'uRise');
  gl.uniform1f(gl.getUniformLocation(program, 'uHorizon'), horizon);

  return {
    resize: () => {
      const { innerWidth, innerHeight, devicePixelRatio } = globalThis;
      const scale = Math.min(
        devicePixelRatio || 1,
        Math.sqrt(mostPixels / (innerWidth * innerHeight)),
      );
      canvas.width = Math.round(innerWidth * scale);
      canvas.height = Math.round(innerHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, canvas.width, canvas.height);
    },
    draw: (frame) => {
      gl.uniform1f(time, frame.seconds);
      gl.uniform1f(rise, frame.rise);
      gl.drawArrays(gl.TRIANGLES, 0, corners);
    },
  };
};
