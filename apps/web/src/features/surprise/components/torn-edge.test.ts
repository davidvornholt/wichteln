import { expect, it } from 'bun:test';
import { halfPolygon, tearLine } from './torn-edge';

const edgeOf = (polygon: string) => polygon.split(', ').slice(1, -1);

it('the tear runs down the whole paper and stays near its middle', () => {
  expect(tearLine[0]?.[1]).toBe(0);
  expect(tearLine.at(-1)?.[1]).toBe(100);
  for (const [x] of tearLine) {
    expect(Math.abs(x - 50)).toBeLessThan(10);
  }
});

it('both halves of the print meet along the same edge', () => {
  expect(edgeOf(halfPolygon('left', false))).toEqual(
    edgeOf(halfPolygon('right', false)),
  );
});
