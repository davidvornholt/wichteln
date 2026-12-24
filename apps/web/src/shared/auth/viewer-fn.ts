import { createServerFn } from '@tanstack/react-start';
import { viewerMiddleware } from './viewer-middleware';

// Who is looking, for the routes to decide what to show. Never throws, except
// when someone else has signed in since the page loaded.
export const getViewer = createServerFn()
  .middleware([viewerMiddleware])
  .handler(({ context }) => context.viewer);
