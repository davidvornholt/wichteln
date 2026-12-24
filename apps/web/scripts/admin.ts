import process from 'node:process';
import { isatty } from 'node:tty';
import { PgLive } from '@wichteln/db/client';
import { type Paper, papers } from '@wichteln/db/papers';
import { Effect, Layer } from 'effect';
import { type AdminRefusal, refuse } from '../src/features/admin/admin-refusal';
import {
  AdminRepository,
  AdminRepositoryLive,
} from '../src/features/admin/admin-repository';
import type { Status } from '../src/features/admin/admin-status';
import { readPipedInput } from '../src/features/admin/piped-input';
import type { NoSurprise } from '../src/features/surprise/no-surprise';
import { decodeSurpriseInput } from '../src/features/surprise/surprise-input';
import {
  SurpriseRepository,
  SurpriseRepositoryLive,
} from '../src/features/surprise/surprise-repository';
import type { DatabaseError } from '../src/shared/database-error';
import { publicOrigin } from '../src/shared/env/server';

const usage = `Befehle:
  status
  person add <Name> [${papers.join('|')}]
  season open <Jahr> <Name>...
  season pairs <Jahr> < paare.txt, je Zeile <Schenkende>=<Beschenkte>
  link issue <Name>
  link revoke <Name>
  surprise prepare <Name> < ueberraschung.json
  surprise release <Name>
  surprise withdraw <Name>`;

const fail = (message: string): never => {
  process.stderr.write(`${message}\n`);
  process.exit(1);
};

const say = (line: string) =>
  Effect.sync(() => process.stdout.write(`${line}\n`));

const parseYear = (value: string | undefined): number => {
  const year = Number(value);
  return Number.isInteger(year) ? year : fail(usage);
};

// The newest season is the current one, and no command removes a season, so a
// mistyped year such as 2062 would replace the running round for good. A round
// is opened for this Christmas or, from late in the year on, for the next one.
const parseNewSeasonYear = (value: string | undefined): number => {
  const year = parseYear(value);
  const thisYear = new Date().getFullYear();
  return year === thisYear || year === thisYear + 1
    ? year
    : fail(
        `Eine Saison lässt sich nur für ${thisYear} oder ${thisYear + 1} eröffnen, nicht für ${year}.`,
      );
};

const required = (value: string | undefined): string => value ?? fail(usage);

const isPaper = (value: string): value is Paper =>
  (papers as ReadonlyArray<string>).includes(value);

const parsePair = (pair: string) => {
  const [giver, recipient, ...extra] = pair
    .split('=')
    .map((name) => name.trim());
  return giver === undefined || recipient === undefined || extra.length > 0
    ? fail(usage)
    : ([giver, recipient] as const);
};

// One pair per line. The draw comes on stdin, so it stays out of the process
// arguments, the shell history, and the command line `bun run` echoes.
const parsePairs = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map(parsePair);

const readStdin = readPipedInput(isatty(0), () => Bun.stdin.text());

const statusLines = ({ people, seasons }: Status) => [
  ...people.map(
    (person) =>
      `${person.name} (${person.paper}): ${person.activeLinks} Link(s), ${person.devices} Gerät(e)`,
  ),
  ...seasons.flatMap((season) => [
    '',
    String(season.year),
    ...season.participants.map(
      (participant) =>
        `  ${participant.name}: ${participant.paired ? 'gezogen' : 'noch nicht gezogen'}, ${participant.wishes} Wunsch/Wünsche`,
    ),
  ]),
];

type Run = (
  admin: typeof AdminRepository.Service,
  args: ReadonlyArray<string>,
) => Effect.Effect<
  unknown,
  AdminRefusal | DatabaseError | NoSurprise,
  SurpriseRepository
>;

// How many arguments a command takes. A command refuses any other number
// before it changes anything, because a name typed without quotes, such as
// `link issue Anna Lena`, would otherwise act on Anna.
type Command = {
  readonly arguments: { readonly least: number; readonly most: number };
  readonly run: Run;
};

const takes = (least: number, most: number, run: Run): Command => ({
  arguments: { least, most },
  run,
});

const surprises = <E>(
  use: (
    repository: typeof SurpriseRepository.Service,
  ) => Effect.Effect<void, E>,
) => SurpriseRepository.pipe(Effect.flatMap(use));

const commands: Record<string, Command> = {
  status: takes(0, 0, (admin) =>
    admin.status.pipe(
      Effect.flatMap((status) => say(statusLines(status).join('\n'))),
    ),
  ),
  'person add': takes(1, 2, (admin, [name, paper]) => {
    if (paper !== undefined && !isPaper(paper)) {
      return Effect.sync(() => fail(usage));
    }
    return admin
      .addPerson(required(name), paper)
      .pipe(
        Effect.flatMap((chosen) =>
          say(`${name} bekommt das Papier ${chosen}.`),
        ),
      );
  }),
  'season open': takes(1, Number.POSITIVE_INFINITY, (admin, [year, ...names]) =>
    admin
      .openSeason(parseNewSeasonYear(year), names)
      .pipe(Effect.andThen(say(`Die Saison ${year} ist eröffnet.`))),
  ),
  'season pairs': takes(1, 1, (admin, [year]) => {
    const season = parseYear(year);
    return readStdin.pipe(
      Effect.flatMap((text) => admin.setPairs(season, parsePairs(text))),
      Effect.andThen(say(`Die Paare für ${season} stehen.`)),
    );
  }),
  'link issue': takes(1, 1, (admin, [name]) =>
    admin
      .issueLink(required(name))
      .pipe(
        Effect.flatMap((token) =>
          say(new URL(`/willkommen#${token}`, publicOrigin()).href),
        ),
      ),
  ),
  'link revoke': takes(1, 1, (admin, [name]) =>
    admin
      .revokeLinks(required(name))
      .pipe(Effect.andThen(say(`Die Links von ${name} gelten nicht mehr.`))),
  ),
  // The words come on stdin for the same reason as the draw.
  'surprise prepare': takes(1, 1, (_admin, [name]) =>
    readStdin.pipe(
      Effect.flatMap((text) =>
        decodeSurpriseInput(text).pipe(
          Effect.mapError((problem) => refuse(problem.message)),
        ),
      ),
      Effect.flatMap((surprise) =>
        surprises((repository) => repository.prepare(required(name), surprise)),
      ),
      Effect.andThen(
        say(
          `Die Überraschung für ${name} liegt bereit und ist noch verborgen.`,
        ),
      ),
    ),
  ),
  'surprise release': takes(1, 1, (_admin, [name]) =>
    surprises((repository) => repository.release(required(name))).pipe(
      Effect.andThen(say(`${name} sieht die Überraschung jetzt.`)),
    ),
  ),
  'surprise withdraw': takes(1, 1, (_admin, [name]) =>
    surprises((repository) => repository.withdraw(required(name))).pipe(
      Effect.andThen(say(`Die Überraschung für ${name} ist wieder verborgen.`)),
    ),
  ),
};

const accepts = (chosen: Command, given: ReadonlyArray<string>) =>
  given.length >= chosen.arguments.least &&
  given.length <= chosen.arguments.most;

const [group = '', action = '', ...rest] = process.argv.slice(2);
const [command, args] =
  group in commands
    ? [commands[group], [action, ...rest].filter(Boolean)]
    : [commands[`${group} ${action}`], rest];

await Effect.runPromise(
  Effect.gen(function* () {
    if (command === undefined || !accepts(command, args)) {
      return fail(usage);
    }
    const admin = yield* AdminRepository;
    yield* command.run(admin, args);
  }).pipe(
    Effect.catchTag('AdminRefusal', (refusal) =>
      Effect.sync(() => fail(refusal.message)),
    ),
    Effect.catchTag('NoSurprise', ({ name }) =>
      Effect.sync(() => fail(`Für ${name} liegt keine Überraschung bereit.`)),
    ),
    Effect.provide(
      Layer.merge(AdminRepositoryLive, SurpriseRepositoryLive).pipe(
        Layer.provide(PgLive),
      ),
    ),
  ),
);
