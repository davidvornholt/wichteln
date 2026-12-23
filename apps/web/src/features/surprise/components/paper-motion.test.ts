import { expect, it } from 'bun:test';
import {
  flashAt,
  glowAt,
  paperGoneMilliseconds,
  strainAt,
  tearMoments,
  tornAt,
} from './paper-motion';
import { partMilliseconds, tearMilliseconds } from './surprise-timing';

const everyFrame = Array.from({ length: 700 }, (_, frame) => frame * 10);

it('the tear only ever runs down, from the top to the bottom', () => {
  expect(tornAt(tearMilliseconds)).toBe(0);
  expect(tornAt(partMilliseconds)).toBe(1);
  const torn = everyFrame.map(tornAt);
  expect(torn).toEqual(torn.toSorted((a, b) => a - b));
});

it('every height tears at the moment the tear passes it', () => {
  tearMoments.forEach((moment, index) => {
    expect(tornAt(moment * 1000)).toBeCloseTo(
      index / (tearMoments.length - 1),
      2,
    );
  });
});

it('the light has faded out before the paper stops being drawn', () => {
  for (const share of [glowAt, flashAt, strainAt]) {
    expect(share(0)).toBe(0);
    expect(share(paperGoneMilliseconds)).toBeLessThan(0.005);
  }
});
