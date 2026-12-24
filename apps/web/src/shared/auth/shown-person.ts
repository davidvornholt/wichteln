// The person this document shows, or undefined while that isn't known, such as
// during a sign-in. It is set only in the browser, because on the server one
// module serves every request.
let shown: string | null | undefined;

export const showPerson = (personId: string | null | undefined) => {
  shown = personId;
};

// An address that still carries a personal link's secret belongs to a page
// about to sign in, whose router may ask before the welcome page has read it.
export const shownPerson = (): string | null | undefined =>
  typeof globalThis.document === 'undefined' || globalThis.location.hash !== ''
    ? undefined
    : shown;
