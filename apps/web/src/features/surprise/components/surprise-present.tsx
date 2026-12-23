import { useEffect, useState } from 'react';
import type { SignedInPerson } from '../../../shared/auth/signed-in-person';
import { loadSurprise, markSurpriseOpened } from '../server-fns';
import type { Surprise } from '../surprise';
import { CinemaTicket } from './cinema-ticket';
import { SurpriseStage } from './surprise-stage';

const checkMilliseconds = 10_000;

// Looks for a surprise while the page is open, and at once when the person
// comes back to it, because an installed app keeps its page for days. A check
// that fails, such as without a connection, is left to the next one.
const useArrivingSurprise = (
  waiting: boolean,
  onArrive: (surprise: Surprise) => void,
) => {
  useEffect(() => {
    if (!waiting) {
      return;
    }
    let left = false;
    const check = () => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      loadSurprise()
        .then((surprise) => {
          if (surprise !== null && !left) {
            onArrive(surprise);
          }
        })
        .catch(() => undefined);
    };
    const checks = setInterval(check, checkMilliseconds);
    document.addEventListener('visibilitychange', check);
    return () => {
      left = true;
      clearInterval(checks);
      document.removeEventListener('visibilitychange', check);
    };
  }, [waiting, onArrive]);
};

type SurprisePresentProps = {
  readonly person: SignedInPerson;
  readonly initial: Surprise | null;
};

// A present that comes on top of the round. It covers the page as soon as it
// is released, and leaves a cinema ticket behind once it is unwrapped.
export const SurprisePresent = ({ person, initial }: SurprisePresentProps) => {
  const [surprise, setSurprise] = useState(initial);
  const [aside, setAside] = useState(initial?.opened ?? false);
  useArrivingSurprise(surprise === null, setSurprise);

  if (surprise === null) {
    return null;
  }

  const unwrap = () => {
    if (surprise.opened) {
      return;
    }
    // If remembering fails, the present is wrapped again on the next visit.
    markSurpriseOpened().catch(() => undefined);
    setSurprise({ ...surprise, opened: true });
  };

  return aside ? (
    <CinemaTicket
      name={person.name}
      onShow={() => setAside(false)}
      surprise={surprise}
    />
  ) : (
    <SurpriseStage
      onClose={() => setAside(true)}
      onUnwrap={unwrap}
      person={person}
      surprise={surprise}
    />
  );
};
