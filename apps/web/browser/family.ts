// Made-up people for the browser journeys. browser/serve.ts gives each of
// them a personal link with this fixed secret, so a test can sign in as
// anyone by opening /willkommen#<secret>.
const secretLength = 43;

const secretFor = (name: string) =>
  `browser-${name.toLowerCase()}-`.padEnd(secretLength, 'x');

export const family = [
  { name: 'Mara', paper: 'kirsch', secret: secretFor('Mara') },
  { name: 'Maximilian', paper: 'tanne', secret: secretFor('Maximilian') },
  { name: 'Ida', paper: 'senf', secret: secretFor('Ida') },
  // Took part only in earlier seasons.
  { name: 'Kemal', paper: 'kobalt', secret: secretFor('Kemal') },
  // Each belongs to one test of surprise.browser.ts.
  { name: 'Annemarie', paper: 'senf', secret: secretFor('Annemarie') },
  { name: 'Emil', paper: 'tanne', secret: secretFor('Emil') },
  { name: 'Frieda', paper: 'kirsch', secret: secretFor('Frieda') },
  { name: 'Theo', paper: 'kobalt', secret: secretFor('Theo') },
  { name: 'Greta', paper: 'senf', secret: secretFor('Greta') },
  { name: 'Hanno', paper: 'tanne', secret: secretFor('Hanno') },
  { name: 'Ingrid', paper: 'kirsch', secret: secretFor('Ingrid') },
  { name: 'Jakob', paper: 'kobalt', secret: secretFor('Jakob') },
  { name: 'Lotte', paper: 'tanne', secret: secretFor('Lotte') },
  { name: 'Paula', paper: 'kobalt', secret: secretFor('Paula') },
  { name: 'Konrad', paper: 'senf', secret: secretFor('Konrad') },
] as const;

export type FamilyName = (typeof family)[number]['name'];

export const welcomePath = (name: FamilyName) =>
  `/willkommen#${family.find((person) => person.name === name)?.secret ?? ''}`;

export const browserPort = 3121;
