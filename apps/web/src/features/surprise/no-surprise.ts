import { Schema } from 'effect';

// Nobody has this name, or no surprise is prepared for them.
export class NoSurprise extends Schema.TaggedError<NoSurprise>()('NoSurprise', {
  name: Schema.String,
}) {}
