import { createServerFn } from '@tanstack/react-start';
import { Effect } from 'effect';
import { requirePerson } from '../../shared/auth/require-person';
import { viewerMiddleware } from '../../shared/auth/viewer-middleware';
import { serverRuntime } from '../../shared/runtime/server';
import { ArchiveRepository, ArchiveRepositoryLive } from './archive-repository';

export const loadArchive = createServerFn()
  .middleware([viewerMiddleware])
  .handler(async ({ context }) => {
    requirePerson(context.viewer);
    return serverRuntime.runPromise(
      Effect.gen(function* () {
        const archive = yield* ArchiveRepository;
        return yield* archive.seasons;
      }).pipe(Effect.provide(ArchiveRepositoryLive)),
    );
  });
