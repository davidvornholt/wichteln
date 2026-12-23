import type { SignedInPerson } from '../../../shared/auth/signed-in-person';
import type { SurpriseCheck } from '../surprise';
import { CinemaTicket } from './cinema-ticket';
import { SurpriseStage } from './surprise-stage';
import { useSurprise } from './use-surprise';

type SurprisePresentProps = {
  readonly person: SignedInPerson;
  readonly initial: SurpriseCheck | null;
  // The page the ticket stays on. Every other page shows only the present.
  readonly atHome: boolean;
  readonly onGoHome: () => void;
};

// A present that comes on top of the round. It covers whatever page is open
// as soon as it is released, and leaves a cinema ticket on the home page once
// it is unwrapped.
export const SurprisePresent = ({
  person,
  initial,
  atHome,
  onGoHome,
}: SurprisePresentProps) => {
  const { surprise, shown, show, putAside, unwrap } = useSurprise(
    person.id,
    initial?.personId === person.id ? initial.surprise : null,
  );

  if (surprise === null) {
    return null;
  }
  if (shown) {
    return (
      <SurpriseStage
        key={surprise.releaseId}
        onClose={() => {
          putAside();
          if (surprise.opened && !atHome) {
            onGoHome();
          }
        }}
        onUnwrap={unwrap}
        person={person}
        surprise={surprise}
      />
    );
  }
  return atHome ? (
    <CinemaTicket name={person.name} onShow={show} surprise={surprise} />
  ) : null;
};
