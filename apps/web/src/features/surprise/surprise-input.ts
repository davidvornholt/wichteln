import { Schema } from 'effect';

const longestLine = 60;
const longestSentence = 160;

const text = (maximumLength: number) =>
  Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(maximumLength));

// The words on a surprise, as the admin command reads them.
export const SurpriseInput = Schema.Struct({
  sender: text(longestLine),
  greeting: text(longestLine),
  title: text(longestLine),
  subtitle: text(longestLine),
  invitation: text(longestSentence),
});
export type SurpriseInput = typeof SurpriseInput.Type;

export const decodeSurpriseInput = Schema.decodeUnknownEffect(
  Schema.fromJsonString(SurpriseInput),
);
