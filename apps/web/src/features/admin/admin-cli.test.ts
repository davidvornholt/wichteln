import { afterAll, beforeAll, expect, it } from 'bun:test';
import { Database, pgLayerForUrl } from '@wichteln/db/client';
import {
  createTestDatabase,
  type TestDatabase,
} from '@wichteln/db/testing/postgres-test-database';
import { fileURLToPath, spawn, which } from 'bun';
import { Effect, Layer, ManagedRuntime } from 'effect';
import { AdminRepository, AdminRepositoryLive } from './admin-repository';

const script = fileURLToPath(
  new URL('../../../scripts/admin.ts', import.meta.url),
);
const bun = which('bun') ?? 'bun';
const family = ['Mara', 'Jonas', 'Zoë'];

let database: TestDatabase;
let runtime: ManagedRuntime.ManagedRuntime<AdminRepository | Database, unknown>;

// Runs the command line from source against the test database only: the
// child gets no other environment and loads no .env file.
const runAdmin = async (args: ReadonlyArray<string>, input: string) => {
  const child = spawn([bun, '--no-env-file', script, ...args], {
    env: Object.fromEntries([['DATABASE_URL', database.url]]),
    stdin: new Blob([input]),
    stdout: 'pipe',
    stderr: 'pipe',
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { output: stdout + stderr, exitCode };
};

const recipients = () =>
  runtime.runPromise(
    Effect.gen(function* () {
      const sql = yield* Database;
      return yield* sql<{ readonly giver: string; readonly recipient: string }>`
        select givers.name as giver, recipients.name as recipient
        from participations
        join people as givers on givers.id = participations.person_id
        join people as recipients on recipients.id = participations.recipient_id
        where participations.year = 2026
        order by givers.name
      `;
    }),
  );

const status = () =>
  runtime.runPromise(
    Effect.gen(function* () {
      const admin = yield* AdminRepository;
      return yield* admin.status;
    }),
  );

beforeAll(async () => {
  database = await createTestDatabase();
  runtime = ManagedRuntime.make(
    AdminRepositoryLive.pipe(Layer.provideMerge(pgLayerForUrl(database.url))),
  );
  await runtime.runPromise(
    Effect.gen(function* () {
      const admin = yield* AdminRepository;
      yield* Effect.forEach(family, (name) => admin.addPerson(name, undefined));
      yield* admin.openSeason(2026, family);
    }),
  );
});

afterAll(async () => {
  await runtime.dispose();
  await database.drop();
});

it('the draw comes in on stdin and never shows up in the output', async () => {
  const { output, exitCode } = await runAdmin(
    ['season', 'pairs', '2026'],
    'Mara=Jonas\n\nJonas = Zoë\r\nZoë=Mara\n',
  );
  expect(exitCode).toBe(0);
  expect(output).toContain('Die Paare für 2026 stehen.');
  expect(await recipients()).toEqual([
    { giver: 'Jonas', recipient: 'Zoë' },
    { giver: 'Mara', recipient: 'Jonas' },
    { giver: 'Zoë', recipient: 'Mara' },
  ]);
  for (const name of family) {
    expect(output).not.toContain(name);
  }
});

it('a draw passed as arguments is refused', async () => {
  const before = await recipients();
  const { output, exitCode } = await runAdmin(
    ['season', 'pairs', '2026', 'Mara=Zoë', 'Zoë=Jonas', 'Jonas=Mara'],
    '',
  );
  expect(exitCode).toBe(1);
  expect(output).toContain('Befehle:');
  expect(await recipients()).toEqual(before);
});

it('the words of a surprise come in on stdin and never show up in the output', async () => {
  const words = {
    sender: 'Jonas',
    greeting: 'Eins habe ich noch.',
    title: 'Nordsee 2023',
    subtitle: 'Der Urlaubsfilm.',
    invitation: 'Wir schauen ihn zusammen.',
  };
  const prepared = await runAdmin(
    ['surprise', 'prepare', 'Mara'],
    JSON.stringify(words),
  );
  expect(prepared.exitCode).toBe(0);
  expect(prepared.output).toContain('ist noch verborgen');
  expect(prepared.output).not.toContain(words.title);
  const released = await runAdmin(['surprise', 'release', 'Mara'], '');
  expect(released.exitCode).toBe(0);
});

it('a surprise with a missing word or for nobody is refused', async () => {
  const incomplete = await runAdmin(
    ['surprise', 'prepare', 'Zoë'],
    '{"sender":"Jonas"}',
  );
  expect(incomplete.exitCode).toBe(1);
  const nobody = await runAdmin(['surprise', 'release', 'Zoë'], '');
  expect(nobody.exitCode).toBe(1);
  expect(nobody.output).toContain('Für Zoë liegt keine Überraschung bereit.');
});

it('a season for an implausible year is refused, and the running one stays current', async () => {
  const before = await status();
  const typo = new Date().getFullYear() + 36;
  const { output, exitCode } = await runAdmin(
    ['season', 'open', String(typo), ...family],
    '',
  );
  expect(exitCode).toBe(1);
  expect(output).toContain(`nicht für ${typo}`);
  expect(await status()).toEqual(before);
});

it('a command with more arguments than it takes changes nothing', async () => {
  await runAdmin(['link', 'issue', 'Jonas'], '');
  const before = await status();
  const results = await Promise.all(
    [
      ['link', 'issue', 'Jonas', 'Zoë'],
      ['link', 'revoke', 'Jonas', 'Zoë'],
      ['surprise', 'withdraw', 'Mara', 'Jonas'],
      ['status', 'Mara'],
    ].map((args) => runAdmin(args, '')),
  );
  for (const { output, exitCode } of results) {
    expect(exitCode).toBe(1);
    expect(output).toContain('Befehle:');
    expect(output).not.toContain('/willkommen#');
  }
  expect(await status()).toEqual(before);
});
