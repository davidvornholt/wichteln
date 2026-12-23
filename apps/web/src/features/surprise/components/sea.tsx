import { useEffect, useRef } from 'react';
import { createSeaRenderer } from './sea-renderer';
import { riseMilliseconds, riseStartMilliseconds } from './surprise-timing';

// waiting: hidden behind the paper, one frame drawn so the first moving one
// comes without a hitch. rising: the reveal plays. still: a picture.
export type SeaMotion = 'waiting' | 'rising' | 'still';

const millisecondsPerSecond = 1000;
const halfway = 0.5;
const smoothness = 3;
const doubled = 2;

// Slow at the start and at the end, like a camera on a crane.
const ease = (progress: number) =>
  progress < halfway
    ? (doubled * progress) ** smoothness / doubled
    : 1 - (doubled - doubled * progress) ** smoothness / doubled;

const riseAt = (elapsed: number) =>
  ease(
    Math.min(
      Math.max((elapsed - riseStartMilliseconds) / riseMilliseconds, 0),
      1,
    ),
  );

export const Sea = ({ motion }: { readonly motion: SeaMotion }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const motionRef = useRef(motion);
  const restartRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    motionRef.current = motion;
    restartRef.current?.();
  }, [motion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const renderer = canvas === null ? null : createSeaRenderer(canvas);
    if (canvas === null) {
      return;
    }
    // A canvas that can't draw would lie black over the painted sky.
    canvas.hidden = renderer === null;
    if (renderer === null) {
      return;
    }
    let frame = 0;
    let start = 0;
    const paint = (elapsed: number) =>
      renderer.draw({
        seconds: elapsed / millisecondsPerSecond,
        rise: motionRef.current === 'still' ? 1 : riseAt(elapsed),
      });
    const tick = (now: number) => {
      paint(now - start);
      frame = requestAnimationFrame(tick);
    };
    const restart = () => {
      cancelAnimationFrame(frame);
      start = performance.now();
      if (motionRef.current === 'rising') {
        frame = requestAnimationFrame(tick);
      } else {
        paint(0);
      }
    };
    const cover = () => {
      renderer.resize();
      paint(performance.now() - start);
    };
    renderer.resize();
    restart();
    restartRef.current = restart;
    window.addEventListener('resize', cover);
    return () => {
      restartRef.current = null;
      window.removeEventListener('resize', cover);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas className="surprise-sea" ref={canvasRef} />;
};
