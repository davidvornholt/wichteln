import { getCookie, setCookie } from '@tanstack/react-start/server';
import { isProduction } from '../../shared/env/server';

const cookieName = 'wichteln_ausgepackt';
const yearSeconds = 31_536_000;

// Whether this device has unwrapped the gift of the season for this person,
// so it opens straight to the name. Every new device gets to unwrap it once.
// The cookie names the person, because a family shares devices, and the next
// person signing in on one must still find their own gift wrapped.
const unwrappedBy = (year: number, personId: string) => `${year}:${personId}`;

export const hasUnwrapped = (year: number, personId: string) =>
  getCookie(cookieName) === unwrappedBy(year, personId);

export const rememberUnwrapped = (year: number, personId: string) => {
  setCookie(cookieName, unwrappedBy(year, personId), {
    maxAge: yearSeconds,
    httpOnly: true,
    path: '/',
    sameSite: 'lax',
    secure: isProduction(),
  });
};
