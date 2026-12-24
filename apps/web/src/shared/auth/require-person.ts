import type { SignedInPerson } from './signed-in-person';

// Server functions that read or change a person's data call this with the
// viewer from viewerMiddleware. The routes already send signed-out visitors
// home, so reaching the error means the session ended while the page was open.
export const requirePerson = (
  viewer: SignedInPerson | null,
): SignedInPerson => {
  if (viewer === null) {
    throw new Error('Dieses Gerät ist nicht mehr angemeldet.');
  }
  return viewer;
};
