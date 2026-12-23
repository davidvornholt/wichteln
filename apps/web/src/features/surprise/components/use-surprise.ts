import { useEffect, useState } from 'react';
import { checkSurprise, markSurpriseOpened } from '../server-fns';
import type { Surprise } from '../surprise';

const checkMilliseconds = 10_000;

type State = {
  readonly surprise: Surprise | null;
  // Whether the surprise covers the page.
  readonly shown: boolean;
};

const stateOf = (surprise: Surprise | null): State => ({
  surprise,
  shown: surprise !== null && !surprise.opened,
});

// What a check changes. A surprise this page opened stays as it is, so a check
// never interrupts its reveal. One opened on another device meanwhile leaves
// its ticket here too.
const receive = (state: State, next: Surprise | null): State => {
  const { surprise } = state;
  if (next?.releaseId !== surprise?.releaseId) {
    return stateOf(next);
  }
  return surprise === null || surprise.opened || next?.opened !== true
    ? state
    : stateOf(next);
};

// Looks for a surprise while the page is open, and at once when the person
// comes back to it, because an installed app keeps its page for days. A check
// that fails, such as without a connection, is left to the next one.
export const useSurprise = (personId: string, initial: Surprise | null) => {
  const [state, setState] = useState(() => stateOf(initial));

  useEffect(() => {
    let left = false;
    let asked = 0;
    let answered = 0;
    const check = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      asked += 1;
      const order = asked;
      checkSurprise()
        .then((found) => {
          // Checks can overlap, and an older answer must not undo a newer one.
          if (left || order < answered) {
            return;
          }
          answered = order;
          if (found.personId === personId) {
            setState((current) => receive(current, found.surprise));
          } else {
            // Another tab signed out or signed someone else in, so nothing on
            // this page is theirs to see.
            globalThis.location.reload();
          }
        })
        .catch(() => undefined);
    };
    check();
    const checks = setInterval(check, checkMilliseconds);
    document.addEventListener('visibilitychange', check);
    return () => {
      left = true;
      clearInterval(checks);
      document.removeEventListener('visibilitychange', check);
    };
  }, [personId]);

  const { surprise, shown } = state;
  return {
    surprise,
    shown,
    show: () => setState((current) => ({ ...current, shown: true })),
    putAside: () => setState((current) => ({ ...current, shown: false })),
    unwrap: () => {
      if (surprise === null || surprise.opened) {
        return;
      }
      // If remembering fails, the present is wrapped again on the next visit.
      markSurpriseOpened({ data: { releaseId: surprise.releaseId } }).catch(
        () => undefined,
      );
      setState((current) => ({
        ...current,
        surprise: { ...surprise, opened: true },
      }));
    },
  };
};
