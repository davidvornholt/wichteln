import { Ticket } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { SignedInPerson } from '../../../shared/auth/signed-in-person';
import { Button } from '../../../shared/ui/button';
import type { Surprise } from '../surprise';
import { playReveal } from './reveal-sound';
import { revealVibration } from './reveal-vibration';
import { Sea, type SeaMotion } from './sea';
import { SurprisePaper } from './surprise-paper';
import { SurpriseTag } from './surprise-tag';
import { revealMilliseconds, timingStyle } from './surprise-timing';
import { SurpriseTitle } from './surprise-title';

type Phase = 'wrapped' | 'revealing' | 'revealed';

type SurpriseStageProps = {
  readonly person: SignedInPerson;
  readonly surprise: Surprise;
  readonly onUnwrap: () => void;
  readonly onClose: () => void;
};

// Asked at the moment of unwrapping, so a setting changed in between counts.
const prefersStillness = () =>
  globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches;

const vibrate = (pattern: ReadonlyArray<number>) => {
  if (typeof navigator.vibrate === 'function') {
    navigator.vibrate([...pattern]);
  }
};

// The present over the whole screen: wrapped at first, then torn open onto
// the sea with the title standing on the horizon. A modal dialog keeps the
// page behind it out of reach, and Escape puts the present aside.
export const SurpriseStage = ({
  person,
  surprise,
  onUnwrap,
  onClose,
}: SurpriseStageProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const hushRef = useRef<() => void>(() => undefined);
  const greetingId = useId();
  const titleId = useId();
  const [phase, setPhase] = useState<Phase>('wrapped');
  const [motion, setMotion] = useState<SeaMotion>('waiting');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog !== null && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  // The sound and the vibration end with the stage, however it closes.
  useEffect(
    () => () => {
      hushRef.current();
      vibrate([]);
    },
    [],
  );

  useEffect(() => {
    if (phase !== 'revealing') {
      return;
    }
    const done = setTimeout(() => setPhase('revealed'), revealMilliseconds);
    return () => clearTimeout(done);
  }, [phase]);

  const unwrap = () => {
    onUnwrap();
    if (prefersStillness()) {
      setMotion('still');
      setPhase('revealed');
    } else {
      setMotion('rising');
      setPhase('revealing');
      hushRef.current = playReveal();
      vibrate(revealVibration());
    }
  };

  return (
    <dialog
      aria-labelledby={phase === 'wrapped' ? greetingId : titleId}
      className="surprise-stage"
      data-on-dark="true"
      data-phase={phase}
      onClose={onClose}
      ref={dialogRef}
      // biome-ignore lint/nursery/noInlineStyles: The moments of the reveal come from surprise-timing.ts.
      style={timingStyle}
    >
      <Sea motion={motion} />
      {phase === 'wrapped' ? null : (
        <>
          <p className="surprise-credit">{surprise.sender} zeigt</p>
          <SurpriseTitle id={titleId} title={surprise.title} />
          <div aria-hidden="true" className="surprise-scrim" />
          <div className="surprise-words">
            <p className="surprise-subtitle">{surprise.subtitle}</p>
            <p className="surprise-invitation">{surprise.invitation}</p>
            {phase === 'revealed' ? (
              <Button
                autoFocus={true}
                className="surprise-take"
                icon={<Ticket aria-hidden="true" size={20} />}
                onClick={() => dialogRef.current?.close()}
                variant="light"
              >
                Kinokarte mitnehmen
              </Button>
            ) : null}
          </div>
          <div className="surprise-frame" data-edge="top" />
          <div className="surprise-frame" data-edge="bottom" />
        </>
      )}
      {phase === 'revealed' ? null : (
        <>
          <SurprisePaper tearing={phase === 'revealing'} />
          <div className="surprise-front">
            <h2 className="surprise-greeting" id={greetingId}>
              {surprise.greeting}
            </h2>
            <SurpriseTag
              name={person.name}
              paper={person.paper}
              sender={surprise.sender}
            />
            <Button
              autoFocus={true}
              className="surprise-button"
              disabled={phase !== 'wrapped'}
              onClick={unwrap}
              variant="light"
            >
              Aufreißen
            </Button>
          </div>
        </>
      )}
    </dialog>
  );
};
