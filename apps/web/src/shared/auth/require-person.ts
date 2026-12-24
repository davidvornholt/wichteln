import type { SignedInPerson } from './signed-in-person';

// Server functions that read or change a person's data call this with the
// viewer from viewerMiddleware.
export const requirePerson = (
  viewer: SignedInPerson | null,
): SignedInPerson => {
  if (viewer === null) {
    throw new Error('Dieses Gerät ist nicht mehr angemeldet.');
  }
  return viewer;
};
