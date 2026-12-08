// The browser journeys' web server: the production build on a fresh
// database with made-up seasons, dropped when Playwright stops the server.
import { serveOnFreshDatabase } from '@davidvornholt/browser-testing/fresh-database';
import { Database, pgLayerForUrl } from '@wichteln/db/client';
import { migrateDatabase } from '@wichteln/db/migrate';
import { Effect, Layer } from 'effect';
import {
  AdminRepository,
  AdminRepositoryLive,
} from '../src/features/admin/admin-repository';
import { hashToken } from '../src/shared/auth/tokens';
import { browserPort, family } from './family';

const seed = Effect.gen(function* () {
  const admin = yield* AdminRepository;
  const sql = yield* Database;
  yield* admin.importSeasons({
    people: family.map(({ name, paper }) => ({ name, paper })),
    seasons: [
      {
        year: 2024,
        pairs: {},
        wishes: Object.fromEntries([
          [
            'Kemal',
            [
              { title: 'Kletterseil', note: 'Mindestens 60 Meter', url: null },
              {
                title: 'Kaffeebohnen',
                note: null,
                url: 'https://example.com/kaffee',
              },
            ],
          ],
          ['Mara', [{ title: 'Wollsocken', note: 'Größe 38', url: null }]],
        ]),
      },
      { year: 2025, pairs: {}, wishes: {} },
    ],
  });
  yield* admin.openSeason(2026, ['Mara', 'Maximilian', 'Ida']);
  yield* admin.setPairs(2026, [
    ['Mara', 'Maximilian'],
    ['Maximilian', 'Ida'],
    ['Ida', 'Mara'],
  ]);
  yield* Effect.forEach(
    family,
    ({ name, secret }) => sql`
      insert into access_links (person_id, token_hash)
      select id, ${hashToken(secret)} from people where name = ${name}
    `,
    { discard: true },
  );
  yield* sql`
    insert into wishes (year, person_id, title, note, url)
    select 2026, id, 'Hörbuch', 'Gern ein Krimi', 'https://example.com/hoerbuch'
    from people where name = 'Maximilian'
  `;
});

await serveOnFreshDatabase({
  databasePrefix: 'wichteln_browser',
  prepare: async (databaseUrl) => {
    await Effect.runPromise(migrateDatabase(databaseUrl));
    await Effect.runPromise(
      seed.pipe(
        Effect.provide(
          AdminRepositoryLive.pipe(
            Layer.provideMerge(pgLayerForUrl(databaseUrl)),
          ),
        ),
      ),
    );
  },
  command: ['bun', '.output/server/index.mjs'],
  // The server runs as in production, with its secure, host-only session
  // cookie, which Chromium accepts from 127.0.0.1 without HTTPS.
  environment: Object.fromEntries([
    ['NODE_ENV', 'production'],
    ['PORT', String(browserPort)],
    ['HOST', '127.0.0.1'],
    ['PUBLIC_ORIGIN', `http://127.0.0.1:${browserPort}`],
  ]),
});
