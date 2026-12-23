import {
  flashAt,
  glowAt,
  paperGoneMilliseconds,
  strainAt,
  strokes,
  tearLength,
  tearTop,
  tornAt,
} from './paper-motion';
import {
  sheetColumns,
  sheetFragment,
  sheetRows,
  sheetVertex,
} from './paper-shader';
import {
  lightFragment,
  lightVertex,
  scrapFragment,
  scraps,
  scrapVertex,
  scrapVertices,
  sparkFragment,
  sparks,
  sparkVertex,
} from './scrap-shader';
import { partMilliseconds, snapMilliseconds } from './surprise-timing';
import { linkProgram } from './web-gl';

type Colour = readonly [red: number, green: number, blue: number];

export type PaperColours = {
  readonly paper: Colour;
  readonly card: Colour;
  readonly accent: Colour;
};

export type PaperRenderer = {
  readonly resize: () => void;
  readonly draw: (elapsed: number) => void;
};

const perSecond = 1000;
const verticesPerCell = 6;
const sheetVertices = sheetColumns * sheetRows * verticesPerCell;
const triangle = 3;
// The edges are fine lines, so they get the screen's own pixels, but no more
// than two for each CSS pixel.
const sharpest = 2;
// Half the height of the ribbon, in CSS pixels.
const halfRibbon = 32;
// Each stroke as the four numbers the shaders read, its times in seconds.
const strokeNumbers = strokes.flatMap(({ start, end, from, to }) => [
  start / perSecond,
  end / perSecond,
  from,
  to,
]);

const programs = (gl: WebGL2RenderingContext) => {
  const sheet = linkProgram(gl, sheetVertex, sheetFragment);
  const scrap = linkProgram(gl, scrapVertex, scrapFragment);
  const spark = linkProgram(gl, sparkVertex, sparkFragment);
  const light = linkProgram(gl, lightVertex, lightFragment);
  return sheet === null || scrap === null || spark === null || light === null
    ? null
    : { sheet, scrap, spark, light };
};

// Prepares the canvas to draw the paper, or returns null where the browser
// can't.
export const createPaperRenderer = (
  canvas: HTMLCanvasElement,
  colours: PaperColours,
): PaperRenderer | null => {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    depth: true,
    powerPreference: 'high-performance',
    premultipliedAlpha: true,
  });
  const built = gl === null ? null : programs(gl);
  if (gl === null || built === null) {
    return null;
  }
  gl.bindVertexArray(gl.createVertexArray());
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthFunc(gl.LEQUAL);

  const use = (program: WebGLProgram, elapsed: number) => {
    const at = (name: string) => gl.getUniformLocation(program, name);
    // biome-ignore lint/correctness/useHookAtTopLevel: This is a WebGL call, not a React hook.
    gl.useProgram(program);
    gl.uniform1f(at('uTime'), elapsed / perSecond);
    gl.uniform1f(at('uAspect'), canvas.width / canvas.height);
    gl.uniform1f(at('uTip'), tearTop - tearLength * tornAt(elapsed));
    gl.uniform1f(at('uPart'), partMilliseconds / perSecond);
    gl.uniform1f(at('uSnap'), snapMilliseconds / perSecond);
    gl.uniform1f(at('uStrain'), strainAt(elapsed));
    gl.uniform1f(at('uGlow'), glowAt(elapsed));
    gl.uniform1f(at('uFlash'), flashAt(elapsed));
    gl.uniform1f(at('uPixels'), innerHeight);
    gl.uniform1f(at('uBand'), (halfRibbon * 2) / innerHeight);
    gl.uniform4fv(at('uStrokes[0]'), strokeNumbers);
    gl.uniform3fv(at('uPaper'), colours.paper);
    gl.uniform3fv(at('uCard'), colours.card);
    gl.uniform3fv(at('uAccent'), colours.accent);
    return at;
  };

  return {
    resize: () => {
      const scale = Math.min(devicePixelRatio || 1, sharpest);
      canvas.width = Math.round(innerWidth * scale);
      canvas.height = Math.round(innerHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw: (elapsed) => {
      // biome-ignore lint/suspicious/noBitwiseOperators: WebGL combines the buffers to clear in one bit mask.
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (elapsed >= paperGoneMilliseconds) {
        return;
      }
      gl.enable(gl.DEPTH_TEST);
      const sheet = use(built.sheet, elapsed);
      for (const kind of [0, 1]) {
        for (const side of [-1, 1]) {
          gl.uniform1f(sheet('uKind'), kind);
          gl.uniform1f(sheet('uSide'), side);
          gl.drawArrays(gl.TRIANGLES, 0, sheetVertices);
        }
      }
      if (elapsed === 0) {
        return;
      }
      use(built.scrap, elapsed);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, scrapVertices, scraps);
      gl.disable(gl.DEPTH_TEST);
      use(built.spark, elapsed);
      gl.drawArraysInstanced(gl.POINTS, 0, 1, sparks);
      use(built.light, elapsed);
      gl.drawArrays(gl.TRIANGLES, 0, triangle);
    },
  };
};
