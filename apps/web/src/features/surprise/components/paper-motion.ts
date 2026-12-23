import {
  partMilliseconds,
  snapMilliseconds,
  tearMilliseconds,
} from './surprise-timing';

// Paper doesn't tear at one speed: it gives way in strokes, and between them
// the hands take a new grip. Every stroke tears from one share of the paper's
// height to the next, and the last one runs through to the bottom.
type Stroke = {
  readonly start: number;
  readonly end: number;
  readonly from: number;
  readonly to: number;
};

const firstGrip = { from: 300, until: 620, at: 0.2 };
const secondGrip = { from: 960, until: 1230, at: 0.5 };

export const strokes: ReadonlyArray<Stroke> = [
  {
    start: tearMilliseconds,
    end: tearMilliseconds + firstGrip.from,
    from: 0,
    to: firstGrip.at,
  },
  {
    start: tearMilliseconds + firstGrip.until,
    end: tearMilliseconds + secondGrip.from,
    from: firstGrip.at,
    to: secondGrip.at,
  },
  {
    start: tearMilliseconds + secondGrip.until,
    end: partMilliseconds,
    from: secondGrip.at,
    to: 1,
  },
];

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);
// Starts and ends gently, as smoothstep does in the shaders.
const smooth = (share: number) => share ** 2 * (1 + 2 * (1 - share));

// How far down the paper is torn at a moment, from 0 to 1.
export const tornAt = (elapsed: number) =>
  strokes.reduce(
    (torn, { start, end, from, to }) =>
      elapsed <= start
        ? torn
        : from + (to - from) * smooth(clamp((elapsed - start) / (end - start))),
    0,
  );

// When the tear reaches a share of the height, found by halving the time.
const halvings = 14;
const momentOf = (torn: number) => {
  let before = tearMilliseconds;
  let after = partMilliseconds;
  for (let step = 0; step < halvings; step += 1) {
    const middle = (before + after) / 2;
    if (tornAt(middle) < torn) {
      before = middle;
    } else {
      after = middle;
    }
  }
  return after;
};

// The moments, in seconds, at which evenly spaced heights tear. A scrap flies
// off when the tear passes it.
export const heights = 24;
const perSecond = 1000;
export const tearMoments: ReadonlyArray<number> = Array.from(
  { length: heights },
  (_, index) => momentOf(index / (heights - 1)) / perSecond,
);

const glowFadeMilliseconds = 1400;
const flashRiseMilliseconds = 90;
const flashFadeMilliseconds = 480;

// The light that comes through the tear, growing with it, and fading once
// there is no paper left to hold it back.
export const glowAt = (elapsed: number) =>
  Math.sqrt(smooth(tornAt(elapsed))) *
  (1 - smooth(clamp((elapsed - partMilliseconds) / glowFadeMilliseconds)));

export const flashAt = (elapsed: number) => {
  const since = elapsed - partMilliseconds;
  return since <= 0
    ? 0
    : clamp(since / flashRiseMilliseconds) *
        Math.exp(-since / flashFadeMilliseconds);
};

// How hard the hands pull: the paper bulges and trembles before it gives way.
const gripMilliseconds = 320;
export const strainAt = (elapsed: number) =>
  smooth(clamp((elapsed - snapMilliseconds) / gripMilliseconds)) *
  (1 - smooth(clamp((elapsed - partMilliseconds) / gripMilliseconds)));

// The last scrap has fallen out of the picture by then.
const longestFallMilliseconds = 4000;
export const paperGoneMilliseconds = partMilliseconds + longestFallMilliseconds;
