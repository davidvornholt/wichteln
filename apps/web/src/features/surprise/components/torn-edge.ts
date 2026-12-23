// The line along which the paper tears, from top to bottom through the middle
// of the screen, in percent of its width and height. Both halves and the
// light in the tear follow it, so they fit together until they part.
type Point = readonly [x: number, y: number];

const steps = 46;
const middle = 50;
const bottom = 100;
const rightEdge = 100;
// The tear wanders slowly, and every fibre strays a little from its course.
const wander = 5;
const wanderPace = 0.31;
const fibre = 2.6;
const goldenRatio = 1.618_034;
const centred = 0.5;
// How far the torn white core of the paper reaches past its print.
const coreWidth = 1.7;
const coreRoughness = 1.5;
const decimals = 2;

const fraction = (value: number) => value - Math.floor(value);
const wobble = (index: number) => (fraction(index * goldenRatio) - centred) * 2;

export const tearLine: ReadonlyArray<Point> = Array.from(
  { length: steps + 1 },
  (_, index) => [
    middle + Math.sin(index * wanderPace) * wander + wobble(index + 1) * fibre,
    (index / steps) * bottom,
  ],
);

export type Side = 'left' | 'right';

const polygon = (points: ReadonlyArray<Point>) =>
  `polygon(${points
    .map(([x, y]) => `${x.toFixed(decimals)}% ${y.toFixed(decimals)}%`)
    .join(', ')})`;

// The outline of one half of the paper. Its core, the white fibres inside
// the paper, shows as a rough rim along the tear.
export const halfPolygon = (side: Side, core: boolean) => {
  const outwards = side === 'left' ? 1 : -1;
  const edge = tearLine.map(([x, y], index): Point => {
    const rim = core ? coreWidth + wobble(index * 2 + 1) * coreRoughness : 0;
    return [x + outwards * rim, y];
  });
  const far = side === 'left' ? 0 : rightEdge;
  return polygon([[far, 0], ...edge, [far, bottom]]);
};

export const tearPath = tearLine
  .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`)
  .join(' ');
