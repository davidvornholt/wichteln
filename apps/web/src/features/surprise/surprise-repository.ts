import { Database } from '@wichteln/db/client';
import { Context, Effect, Layer } from 'effect';
import {
  type DatabaseError,
  databaseFailure,
} from '../../shared/database-error';
import { NoSurprise } from './no-surprise';
import type { Surprise } from './surprise';
import type { SurpriseInput } from './surprise-input';

type AdminError = DatabaseError | NoSurprise;

export class SurpriseRepository extends Context.Service<
  SurpriseRepository,
  {
    // The person's surprise once it is released, and null before.
    readonly forPerson: (
      personId: string,
    ) => Effect.Effect<Surprise | null, DatabaseError>;
    readonly markOpened: (
      personId: string,
    ) => Effect.Effect<void, DatabaseError>;
    // Replaces an earlier surprise. The new one is wrapped and unreleased.
    readonly prepare: (
      name: string,
      surprise: SurpriseInput,
    ) => Effect.Effect<void, AdminError>;
    readonly release: (name: string) => Effect.Effect<void, AdminError>;
    // Hides the surprise again and wraps it, so it can be released anew.
    readonly withdraw: (name: string) => Effect.Effect<void, AdminError>;
  }
>()('@wichteln/web/surprise/SurpriseRepository') {}

export const SurpriseRepositoryLive = Layer.effect(
  SurpriseRepository,
  Effect.gen(function* () {
    const sql = yield* Database;

    const forPerson = Effect.fn('SurpriseRepository.forPerson')(function* (
      personId: string,
    ) {
      const [surprise] = yield* sql<Surprise>`
        select sender, greeting, title, subtitle, invitation,
          opened_at is not null as opened
        from surprises
        where person_id = ${personId} and released_at is not null
      `.pipe(Effect.mapError(databaseFailure('load a surprise')));
      return surprise ?? null;
    });

    const markOpened = Effect.fn('SurpriseRepository.markOpened')(function* (
      personId: string,
    ) {
      yield* sql`
        update surprises set opened_at = now()
        where person_id = ${personId}
          and released_at is not null and opened_at is null
      `.pipe(Effect.mapError(databaseFailure('open a surprise')));
    });

    const prepare = Effect.fn('SurpriseRepository.prepare')(function* (
      name: string,
      surprise: SurpriseInput,
    ) {
      const prepared = yield* sql`
        insert into surprises
          (person_id, sender, greeting, title, subtitle, invitation)
        select id, ${surprise.sender}, ${surprise.greeting}, ${surprise.title},
          ${surprise.subtitle}, ${surprise.invitation}
        from people where name = ${name}
        on conflict (person_id) do update set
          sender = excluded.sender,
          greeting = excluded.greeting,
          title = excluded.title,
          subtitle = excluded.subtitle,
          invitation = excluded.invitation,
          released_at = null,
          opened_at = null
        returning person_id
      `.pipe(Effect.mapError(databaseFailure('prepare a surprise')));
      if (prepared.length === 0) {
        return yield* new NoSurprise({ name });
      }
    });

    const release = Effect.fn('SurpriseRepository.release')(function* (
      name: string,
    ) {
      const released = yield* sql`
        update surprises set released_at = coalesce(released_at, now())
        where person_id = (select id from people where name = ${name})
        returning person_id
      `.pipe(Effect.mapError(databaseFailure('release a surprise')));
      if (released.length === 0) {
        return yield* new NoSurprise({ name });
      }
    });

    const withdraw = Effect.fn('SurpriseRepository.withdraw')(function* (
      name: string,
    ) {
      const withdrawn = yield* sql`
        update surprises set released_at = null, opened_at = null
        where person_id = (select id from people where name = ${name})
        returning person_id
      `.pipe(Effect.mapError(databaseFailure('withdraw a surprise')));
      if (withdrawn.length === 0) {
        return yield* new NoSurprise({ name });
      }
    });

    return SurpriseRepository.of({
      forPerson,
      markOpened,
      prepare,
      release,
      withdraw,
    });
  }),
);
