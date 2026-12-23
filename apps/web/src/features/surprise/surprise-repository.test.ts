import { afterAll, beforeAll, expect, it } from 'bun:test';
import { Database, pgLayerForUrl } from '@wichteln/db/client';
import {
  createTestDatabase,
  type TestDatabase,
} from '@wichteln/db/testing/postgres-test-database';
import { Effect, Layer, ManagedRuntime } from 'effect';
import {
  SurpriseRepository,
  SurpriseRepositoryLive,
} from './surprise-repository';

const words = {
  sender: 'Kemal',
  greeting: 'Eins habe ich noch.',
  title: 'Nordsee 2023',
  subtitle: 'Der Urlaubsfilm.',
  invitation: 'Wir schauen ihn zusammen.',
};

let database: TestDatabase;
let runtime: ManagedRuntime.ManagedRuntime<
  SurpriseRepository | Database,
  unknown
>;
let mara = '';
let jonas = '';

const use = <A, E>(
  effect: (
    repository: typeof SurpriseRepository.Service,
  ) => Effect.Effect<A, E>,
) => runtime.runPromise(SurpriseRepository.pipe(Effect.flatMap(effect)));

const seenBy = (personId: string) =>
  use((surprises) => surprises.forPerson(personId));

beforeAll(async () => {
  database = await createTestDatabase();
  runtime = ManagedRuntime.make(
    SurpriseRepositoryLive.pipe(
      Layer.provideMerge(pgLayerForUrl(database.url)),
    ),
  );
  const people = await runtime.runPromise(
    Effect.gen(function* () {
      const sql = yield* Database;
      return yield* sql<{ readonly id: string; readonly name: string }>`
        insert into people (name, paper)
        values ('Mara', 'kirsch'), ('Jonas', 'tanne')
        returning id, name
      `;
    }),
  );
  const idOf = (name: string) =>
    people.find((person) => person.name === name)?.id ?? '';
  mara = idOf('Mara');
  jonas = idOf('Jonas');
});

afterAll(async () => {
  await runtime.dispose();
  await database.drop();
});

it('only its person sees a surprise, and only once it is released', async () => {
  await use((surprises) => surprises.prepare('Mara', words));
  expect(await seenBy(mara)).toBeNull();
  // Opening what is still hidden changes nothing.
  await use((surprises) => surprises.markOpened(mara));
  await use((surprises) => surprises.release('Mara'));
  expect(await seenBy(mara)).toEqual({ ...words, opened: false });
  expect(await seenBy(jonas)).toBeNull();
});

it('an opened surprise stays opened when it is released again', async () => {
  await use((surprises) => surprises.markOpened(mara));
  await use((surprises) => surprises.release('Mara'));
  expect(await seenBy(mara)).toEqual({ ...words, opened: true });
});

it('withdrawing hides a surprise and wraps it again', async () => {
  await use((surprises) => surprises.withdraw('Mara'));
  expect(await seenBy(mara)).toBeNull();
  await use((surprises) => surprises.release('Mara'));
  expect(await seenBy(mara)).toEqual({ ...words, opened: false });
});

it('preparing anew replaces the words and hides the surprise', async () => {
  await use((surprises) =>
    surprises.prepare('Mara', { ...words, title: 'Harz 2022' }),
  );
  expect(await seenBy(mara)).toBeNull();
  await use((surprises) => surprises.release('Mara'));
  expect((await seenBy(mara))?.title).toBe('Harz 2022');
});

it('a name without a surprise is refused', async () => {
  const reasons = await Promise.all([
    use((surprises) => Effect.flip(surprises.prepare('Niemand', words))),
    use((surprises) => Effect.flip(surprises.release('Jonas'))),
    use((surprises) => Effect.flip(surprises.withdraw('Jonas'))),
  ]);
  expect(reasons.map((reason) => reason._tag)).toEqual([
    'NoSurprise',
    'NoSurprise',
    'NoSurprise',
  ]);
});
