import type { CSSProperties } from 'react';

// The moments of the reveal, in milliseconds after the press. The ribbon
// snaps, the paper tears from top to bottom and parts, and behind it the
// camera rises from the water to the setting sun, where the title comes up
// behind the horizon. The styles in styles/surprise.css read the same moments
// from timingStyle, and the sea, its sound and the vibration from here.
export const snapMilliseconds = 380;
export const tearMilliseconds = 800;
export const partMilliseconds = 1750;
const creditMilliseconds = 3200;
export const titleMilliseconds = 6600;
const subtitleMilliseconds = 8300;
const invitationMilliseconds = 9500;
// After this the reveal is over and its buttons appear.
export const revealMilliseconds = 10_600;

// How long the camera takes from the water to the sun.
export const riseMilliseconds = 5200;
export const riseStartMilliseconds = 2300;

export const timingStyle = {
  '--snap': `${snapMilliseconds}ms`,
  '--tear': `${tearMilliseconds}ms`,
  '--tearing': `${partMilliseconds - tearMilliseconds}ms`,
  '--part': `${partMilliseconds}ms`,
  '--credit': `${creditMilliseconds}ms`,
  '--title': `${titleMilliseconds}ms`,
  '--subtitle': `${subtitleMilliseconds}ms`,
  '--invitation': `${invitationMilliseconds}ms`,
} as CSSProperties;

const snapPulse = 45;
const fibrePulse = 14;
const fibreGap = 32;
const partPulse = 220;

// The phone's vibration as alternating on and off times: a jolt as the
// ribbon snaps, a rattle while the paper tears, and one long hit as it parts.
export const revealVibration = (): ReadonlyArray<number> => {
  const pattern = [
    0,
    snapMilliseconds,
    snapPulse,
    tearMilliseconds - snapMilliseconds - snapPulse,
  ];
  const tearing = partMilliseconds - tearMilliseconds;
  const fibres = Math.floor(tearing / (fibrePulse + fibreGap));
  const rest = tearing - fibres * (fibrePulse + fibreGap);
  for (let fibre = 0; fibre < fibres; fibre += 1) {
    const last = fibre === fibres - 1;
    pattern.push(fibrePulse, last ? fibreGap + rest : fibreGap);
  }
  pattern.push(partPulse);
  return pattern;
};
