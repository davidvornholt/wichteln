// The person this document shows, as far as the browser knows it yet. It is
// set only in the browser, because on the server one module serves every
// request.
let shown: string | null | undefined;

export const showPerson = (personId: string | null) => {
  shown = personId;
};

export const shownPerson = (): string | null | undefined =>
  typeof globalThis.document === 'undefined' ? undefined : shown;
