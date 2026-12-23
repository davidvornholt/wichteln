import type { CSSProperties } from 'react';

// The moments of the reveal, in milliseconds after the press. The ribbon
// snaps, the paper tears from top to bottom and parts, and behind it the
// camera rises from the water to the setting sun, where the title comes up
// behind the horizon. The styles in styles/surprise.css read the same moments
// from timingStyle, and the sea, its sound and the vibration from here.
export const snapMilliseconds = 380;
export const tearMilliseconds = 900;
export const partMilliseconds = 2700;
const creditMilliseconds = 4300;
export const titleMilliseconds = 7600;
const subtitleMilliseconds = 9300;
const invitationMilliseconds = 10_500;
// After this the reveal is over and its buttons appear.
export const revealMilliseconds = 11_600;

// How long the camera takes from the water to the sun.
export const riseMilliseconds = 5200;
export const riseStartMilliseconds = 3250;

export const timingStyle = {
  '--snap': `${snapMilliseconds}ms`,
  '--tear': `${tearMilliseconds}ms`,
  '--part': `${partMilliseconds}ms`,
  '--credit': `${creditMilliseconds}ms`,
  '--title': `${titleMilliseconds}ms`,
  '--subtitle': `${subtitleMilliseconds}ms`,
  '--invitation': `${invitationMilliseconds}ms`,
} as CSSProperties;
