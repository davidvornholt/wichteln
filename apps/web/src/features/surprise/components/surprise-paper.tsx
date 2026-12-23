import { useEffect, useRef, useState } from 'react';
import { Paper } from '../../../shared/ui/paper';
import { paperGoneMilliseconds } from './paper-motion';
import {
  createPaperRenderer,
  type PaperColours,
  type PaperRenderer,
} from './paper-renderer';

// The browser turns any CSS colour into the bytes the shaders need.
const readColours = (element: Element): PaperColours | null => {
  const pen = new OffscreenCanvas(1, 1).getContext('2d');
  if (pen === null) {
    return null;
  }
  const style = getComputedStyle(element);
  const read = (token: string) => {
    pen.fillStyle = style.getPropertyValue(token);
    pen.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0] = pen.getImageData(0, 0, 1, 1).data;
    const brightest = 255;
    return [red / brightest, green / brightest, blue / brightest] as const;
  };
  return {
    paper: read('--color-wrap'),
    card: read('--color-card'),
    accent: read('--color-accent'),
  };
};

// Any failure to start leaves the plain paper, so the present still opens.
const start = (canvas: HTMLCanvasElement): PaperRenderer | null => {
  try {
    const colours = readColours(canvas);
    return colours === null ? null : createPaperRenderer(canvas, colours);
  } catch {
    return null;
  }
};

// The paper over the whole screen. Without WebGL it is a plain sheet that
// styles/surprise.css draws aside.
export const SurprisePaper = ({ tearing }: { readonly tearing: boolean }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<PaperRenderer | null>(null);
  const [plain, setPlain] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const renderer = canvas === null ? null : start(canvas);
    rendererRef.current = renderer;
    setPlain(renderer === null);
    // A phone may take the graphics card away from an app in the background,
    // which would leave the paper see-through.
    const fallBack = () => setPlain(true);
    canvas?.addEventListener('webglcontextlost', fallBack);
    return () => canvas?.removeEventListener('webglcontextlost', fallBack);
  }, []);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (renderer === null) {
      return;
    }
    const begun = performance.now();
    let frame = 0;
    let elapsed = 0;
    const cover = () => {
      renderer.resize();
      renderer.draw(elapsed);
    };
    const tick = (now: number) => {
      elapsed = Math.max(now - begun, 0);
      renderer.draw(elapsed);
      if (elapsed < paperGoneMilliseconds) {
        frame = requestAnimationFrame(tick);
      }
    };
    cover();
    if (tearing) {
      frame = requestAnimationFrame(tick);
    }
    window.addEventListener('resize', cover);
    return () => {
      window.removeEventListener('resize', cover);
      cancelAnimationFrame(frame);
    };
  }, [tearing]);

  return plain ? (
    <div aria-hidden="true" className="surprise-plain">
      <Paper className="surprise-sheet" paper="wrap" tile={1.7} />
      <div className="surprise-ribbon" />
    </div>
  ) : (
    <canvas className="surprise-sheet" ref={canvasRef} />
  );
};
