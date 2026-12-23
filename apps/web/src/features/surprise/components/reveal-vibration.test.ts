import { expect, it } from 'bun:test';
import { revealVibration } from './reveal-vibration';
import { partMilliseconds, revealMilliseconds } from './surprise-timing';

const sum = (values: ReadonlyArray<number>) =>
  values.reduce((total, value) => total + value, 0);

it('the long hit of the vibration comes as the paper parts', () => {
  const pattern = revealVibration();
  // On and off times alternate, so the last one is on.
  expect(pattern.length % 2).toBe(1);
  expect(sum(pattern.slice(0, -1))).toBe(partMilliseconds);
  const pulses = pattern.filter((_, index) => index % 2 === 0);
  expect(pattern.at(-1)).toBeGreaterThan(Math.max(...pulses.slice(0, -1)));
  expect(pattern.every((value) => value >= 0)).toBe(true);
  expect(sum(pattern)).toBeLessThan(revealMilliseconds);
});
