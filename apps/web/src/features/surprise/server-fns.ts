import { createServerFn } from '@tanstack/react-start';
import { Effect } from 'effect';
import { requirePerson } from '../../shared/auth/require-person';
import { serverRuntime } from '../../shared/runtime/server';
import {
  SurpriseRepository,
  SurpriseRepositoryLive,
} from './surprise-repository';

const run = <A, E>(effect: Effect.Effect<A, E, SurpriseRepository>) =>
  serverRuntime.runPromise(effect.pipe(Effect.provide(SurpriseRepositoryLive)));

export const loadSurprise = createServerFn().handler(async () => {
  const person = await requirePerson();
  return run(
    Effect.gen(function* () {
      const surprises = yield* SurpriseRepository;
      return yield* surprises.forPerson(person.id);
    }),
  );
});

// Remembers for all of the person's devices that the surprise is unwrapped.
export const markSurpriseOpened = createServerFn({ method: 'POST' }).handler(
  async () => {
    const person = await requirePerson();
    await run(
      Effect.gen(function* () {
        const surprises = yield* SurpriseRepository;
        yield* surprises.markOpened(person.id);
      }),
    );
  },
);
