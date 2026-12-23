import { createServerFn } from '@tanstack/react-start';
import { Effect, Schema } from 'effect';
import { currentPerson } from '../../shared/auth/current-person';
import { requirePerson } from '../../shared/auth/require-person';
import { serverRuntime } from '../../shared/runtime/server';
import type { SurpriseCheck } from './surprise';
import {
  SurpriseRepository,
  SurpriseRepositoryLive,
} from './surprise-repository';

const run = <A, E>(effect: Effect.Effect<A, E, SurpriseRepository>) =>
  serverRuntime.runPromise(effect.pipe(Effect.provide(SurpriseRepositoryLive)));

export const checkSurprise = createServerFn().handler(
  async (): Promise<SurpriseCheck> => {
    const person = await currentPerson();
    if (person === null) {
      return { personId: null, surprise: null };
    }
    const surprise = await run(
      Effect.gen(function* () {
        const surprises = yield* SurpriseRepository;
        return yield* surprises.forPerson(person.id);
      }),
    );
    return { personId: person.id, surprise };
  },
);

// Remembers for all of the person's devices that the surprise is unwrapped.
export const markSurpriseOpened = createServerFn({ method: 'POST' })
  .validator(
    Schema.decodeUnknownSync(
      Schema.Struct({ releaseId: Schema.String.check(Schema.isUUID()) }),
    ),
  )
  .handler(async ({ data }) => {
    const person = await requirePerson();
    await run(
      Effect.gen(function* () {
        const surprises = yield* SurpriseRepository;
        yield* surprises.markOpened(person.id, data.releaseId);
      }),
    );
  });
