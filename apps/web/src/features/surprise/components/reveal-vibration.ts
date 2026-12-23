import { strokes } from './paper-motion';
import { partMilliseconds, snapMilliseconds } from './surprise-timing';

const snapPulse = 45;
const fibrePulse = 14;
const fibreGap = 30;
const partPulse = 260;

// The phone's vibration as alternating on and off times: a jolt as the
// ribbon snaps, a rattle in every stroke that tears the paper, and one long
// hit as it parts.
export const revealVibration = (): ReadonlyArray<number> => {
  const pattern = [0, snapMilliseconds, snapPulse];
  let elapsed = snapMilliseconds + snapPulse;
  const pulse = (start: number, length: number) => {
    pattern.push(start - elapsed, length);
    elapsed = start + length;
  };
  for (const { start, end } of strokes) {
    for (let at = start; at + fibrePulse < end; at += fibrePulse + fibreGap) {
      pulse(at, fibrePulse);
    }
  }
  pulse(partMilliseconds, partPulse);
  return pattern;
};
