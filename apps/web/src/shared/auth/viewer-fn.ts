import { createServerFn } from '@tanstack/react-start';
import { viewerMiddleware } from './viewer-middleware';

// Who is looking, for the routes to decide what to show.
export const getViewer = createServerFn()
  .middleware([viewerMiddleware])
  .handler(({ context }) => context.viewer);
