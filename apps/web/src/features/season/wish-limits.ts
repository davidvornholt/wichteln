// How long each part of a wish may be. The form and the server both enforce
// them; this module imports nothing, so the form can use it in the browser.
// Shop links can run past 2,000 characters with their tracking parameters,
// and the product's own identifier is often at the end, so the link limit
// leaves room for the longest real one.
export const wishLimits = {
  title: 120,
  note: 600,
  url: 8000,
} as const;

const hasScheme = /^[a-z][a-z\d+.-]*:/iu;

// People often copy a shop's address without its scheme, such as
// amazon.de/…, so a link without one is taken to be a secure web page.
export const withWebScheme = (address: string): string =>
  address === '' || hasScheme.test(address) ? address : `https://${address}`;
