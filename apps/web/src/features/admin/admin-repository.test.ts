import { afterAll, beforeAll, expect, it } from 'bun:test';
import { Database, pgLayerForUrl } from '@wichteln/db/client';
import {
  createTestDatabase,
  type TestDatabase,
} from '@wichteln/db/testing/postgres-test-database';
import { Effect, Layer, ManagedRuntime } from 'effect';
import { hashToken } from '../../shared/auth/tokens';
import { AdminRepository, AdminRepositoryLive } from './admin-repository';

let database: TestDatabase;
let runtime: ManagedRuntime.ManagedRuntime<AdminRepository | Database, unknown>;

const run = <A, E>(effect: Effect.Effect<A, E, AdminRepository | Database>) =>
  runtime.runPromise(effect);

const admin = <A, E>(
  use: (repository: typeof AdminRepository.Service) => Effect.Effect<A, E>,
) => run(Effect.flatMap(AdminRepository, use));

const refusal = <A, E extends { readonly message: string }>(
  use: (repository: typeof AdminRepository.Service) => Effect.Effect<A, E>,
) =>
  run(
    Effect.flatMap(AdminRepository, (repository) =>
      use(repository).pipe(Effect.flip),
    ),
  ).then((error) => error.message);

const seasonYears = () =>
  run(
    Effect.gen(function* () {
      const sql = yield* Database;
      const rows = yield* sql<{ readonly year: number }>`
        select year from seasons order by year
      `;
      return rows.map((row) => row.year);
    }),
  );

const recipientOf = (year: number, giver: string) =>
  run(
    Effect.gen(function* () {
      const sql = yield* Database;
      const [row] = yield* sql<{ readonly name: string }>`
        select recipients.name from participations
        join people as givers on givers.id = participations.person_id
        join people as recipients on recipients.id = participations.recipient_id
        where participations.year = ${year} and givers.name = ${giver}
      `;
      return row?.name;
    }),
  );

beforeAll(async () => {
  database = await createTestDatabase();
  runtime = ManagedRuntime.make(
    AdminRepositoryLive.pipe(Layer.provideMerge(pgLayerForUrl(database.url))),
  );
});

afterAll(async () => {
  await runtime.dispose();
  await database.drop();
});

it('a new person gets a paper nobody has yet', async () => {
  await admin((repository) =>
    Effect.forEach(
      [
        ['Mara', 'kirsch'],
        ['Jonas', 'tanne'],
        ['Paul', 'senf'],
      ] as const,
      ([name, paper]) => repository.addPerson(name, paper),
    ),
  );
  expect(
    await admin((repository) => repository.addPerson('Zoë', undefined)),
  ).toBe('kobalt');
  expect(
    await refusal((repository) => repository.addPerson('Zoë', undefined)),
  ).toBe('Zoë gibt es schon.');
});

it('a season takes only pairs that form a round', async () => {
  await admin((repository) =>
    repository.openSeason(2026, ['Mara', 'Jonas', 'Zoë']),
  );
  expect(
    await refusal((repository) =>
      repository.setPairs(2026, [
        ['Mara', 'Jonas'],
        ['Jonas', 'Mara'],
      ]),
    ),
  ).toBe(
    [
      'Zoë beschenkt 0 statt einer Person.',
      'Zoë wird von 0 statt einer Person beschenkt.',
    ].join('\n'),
  );
  await admin((repository) =>
    repository.setPairs(2026, [
      ['Mara', 'Jonas'],
      ['Jonas', 'Zoë'],
      ['Zoë', 'Mara'],
    ]),
  );
  // A changed round replaces the old one, even where it swaps recipients.
  await admin((repository) =>
    repository.setPairs(2026, [
      ['Mara', 'Zoë'],
      ['Zoë', 'Jonas'],
      ['Jonas', 'Mara'],
    ]),
  );
  expect(await recipientOf(2026, 'Mara')).toBe('Zoë');
  await run(
    Effect.gen(function* () {
      const sql = yield* Database;
      yield* sql`
        insert into wishes (year, person_id, title)
        select 2026, id, 'Ein Spiel' from people where name = 'Jonas'
      `;
    }),
  );
  const status = await admin((repository) => repository.status);
  expect(status.people.map((person) => person.name)).toEqual([
    'Jonas',
    'Mara',
    'Paul',
    'Zoë',
  ]);
  expect(status.seasons).toEqual([
    {
      year: 2026,
      participants: [
        { name: 'Jonas', paired: true, wishes: 1 },
        { name: 'Mara', paired: true, wishes: 0 },
        { name: 'Zoë', paired: true, wishes: 0 },
      ],
    },
  ]);
});

it('an unknown participant leaves the current season in place', async () => {
  expect(
    await refusal((repository) =>
      repository.openSeason(2027, ['Mara', 'Jnoas']),
    ),
  ).toBe('Niemand heißt Jnoas.');
  expect(await seasonYears()).toEqual([2026]);
});

it('a season without anyone taking part is refused', async () => {
  expect(await refusal((repository) => repository.openSeason(2027, []))).toBe(
    'Für 2027 nimmt niemand teil.',
  );
  expect(await seasonYears()).toEqual([2026]);
  await admin((repository) => repository.openSeason(2027, ['Mara', 'Jonas']));
  expect(await seasonYears()).toEqual([2026, 2027]);
});

it('a new link replaces the old one and signs out its devices', async () => {
  const first = await admin((repository) => repository.issueLink('Mara'));
  const second = await admin((repository) => repository.issueLink('Mara'));
  const links = await run(
    Effect.gen(function* () {
      const sql = yield* Database;
      return yield* sql<{
        readonly tokenHash: string;
        readonly revoked: boolean;
      }>`
        select token_hash as "tokenHash", revoked_at is not null as revoked
        from access_links order by created_at
      `;
    }),
  );
  expect(links).toEqual([
    { tokenHash: hashToken(first), revoked: true },
    { tokenHash: hashToken(second), revoked: false },
  ]);
  expect(await refusal((repository) => repository.issueLink('Niemand'))).toBe(
    'Niemand heißt Niemand.',
  );
});
