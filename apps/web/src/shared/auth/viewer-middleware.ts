import { createMiddleware } from '@tanstack/react-start';
import { currentPerson } from './current-person';
import { shownPerson } from './shown-person';

const someoneElseSignedIn =
  'Auf diesem Gerät hat sich inzwischen jemand anderes angemeldet.';

// All tabs of a browser share the session cookie, so another tab may have
// signed someone else in, or signed out, since this page loaded. Each server
// call says whom its page shows, and the server refuses to read or change
// anyone else's data. The page then loads again as whoever is signed in now,
// which also drops what the router keeps of the person before. A call made
// before the page knows its person, and one from the server while it renders
// a page, has nobody to compare and goes through.
export const viewerMiddleware = createMiddleware({ type: 'function' })
  .client(async ({ next }) => {
    try {
      return await next({ sendContext: { shownPerson: shownPerson() } });
    } catch (error) {
      if (error instanceof Error && error.message === someoneElseSignedIn) {
        globalThis.location.reload();
        // Nothing on this page may go on with the answer.
        return new Promise<never>(() => undefined);
      }
      throw error;
    }
  })
  .server(async ({ next, context }) => {
    const viewer = await currentPerson();
    const shown = context.shownPerson;
    if (shown !== undefined && shown !== (viewer?.id ?? null)) {
      throw new Error(someoneElseSignedIn);
    }
    return next({ context: { viewer } });
  });
