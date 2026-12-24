import { useNavigate, useRouter } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import { showPerson } from '../../../shared/auth/shown-person';
import type { SignedInPerson } from '../../../shared/auth/signed-in-person';
import { Button } from '../../../shared/ui/button';
import { FitName } from '../../../shared/ui/fit-name';
import { unrollCurve } from '../../../shared/ui/motion-curves';
import { Paper } from '../../../shared/ui/paper';
import { redeemInvitation } from '../server-fns';

type Arrival =
  | { readonly kind: 'checking' }
  | { readonly kind: 'signed-in'; readonly person: SignedInPerson }
  | { readonly kind: 'invalid' }
  | { readonly kind: 'incomplete' }
  | { readonly kind: 'failed' };

const problems = {
  invalid: {
    title: 'Dieser Link gilt nicht mehr',
    text: 'Bitte David um einen neuen.',
  },
  incomplete: {
    title: 'Der Link ist unvollständig',
    text: 'Öffne ihn noch einmal direkt aus Davids Nachricht, ohne ihn abzutippen.',
  },
  // Reloading cannot help, because the secret left the address as soon as
  // the page read it.
  failed: {
    title: 'Die Anmeldung hat nicht geklappt',
    text: 'Prüfe die Internetverbindung und öffne deinen Link dann noch einmal aus Davids Nachricht.',
  },
} as const;

// Reads the secret from the link's fragment, which never reaches a server
// log, takes it out of the address bar and the history, and signs in with it.
// The result is kept, because the secret is gone from the address once read
// and React may run the effect that asks for it twice. A link opened again in
// the same tab only brings a new fragment, which starts a new sign-in. It
// waits for the one before it, because each sets the session cookie: run at
// once, the earlier one could answer last and sign the device in as someone
// other than the person greeted.
let arrival: Promise<Arrival> | undefined;
let attempts = 0;
const arrive = (): Promise<Arrival> => {
  const { location, history } = globalThis;
  const secret = location.hash.slice(1);
  if (secret !== '') {
    // Until the latest sign-in has answered, this tab shows nobody, so the
    // router's own requests meanwhile can't reload the page and lose the
    // secret, which is about to leave the address.
    showPerson(undefined);
    attempts += 1;
    const attempt = attempts;
    history.replaceState(null, '', location.pathname);
    // The previous sign-in never rejects, because it ends in its own catch.
    arrival = (arrival ?? Promise.resolve())
      .then(() => redeemInvitation({ data: { token: secret } }))
      .then((result) => {
        if (result.kind === 'signed-in' && attempt === attempts) {
          showPerson(result.person.id);
        }
        return result;
      })
      .catch(() => ({ kind: 'failed' }) as const);
  }
  arrival ??= Promise.resolve({ kind: 'incomplete' } as const);
  return arrival;
};

// The card lands on the paper once the paper is half unrolled, slightly
// askew like a card laid down by hand.
const card = {
  arriving: { opacity: 0, y: 40, rotate: 2 },
  placed: {
    opacity: 1,
    y: 0,
    rotate: -1.5,
    transition: { delay: 0.55, type: 'spring', stiffness: 220, damping: 20 },
  },
} as const;

// The page a personal link opens. It signs this device in and greets the
// person on their own wrapping paper.
export const Welcome = () => {
  const [state, setState] = useState<Arrival>({ kind: 'checking' });
  // Without motion, the paper and the card are simply there.
  const still = useReducedMotion() === true;
  const router = useRouter();
  const navigate = useNavigate();

  useEffect(() => {
    let current = true;
    const settle = () => {
      const pending = arrive();
      // Only the latest sign-in decides what the page shows.
      const show = (result: Arrival) => {
        if (current && pending === arrival) {
          setState(result);
        }
      };
      pending
        .then(async (result) => {
          // The frame needs to know who is signed in now. An earlier sign-in
          // leaves that to the latest, which may have signed in someone else
          // meanwhile.
          if (result.kind === 'signed-in' && pending === arrival) {
            await router.invalidate();
          }
          show(result);
        })
        .catch(() => show({ kind: 'failed' }));
    };
    const reopen = () => {
      if (globalThis.location.hash !== '') {
        setState({ kind: 'checking' });
        settle();
      }
    };
    settle();
    globalThis.addEventListener('hashchange', reopen);
    return () => {
      current = false;
      globalThis.removeEventListener('hashchange', reopen);
    };
  }, [router]);

  if (state.kind === 'checking') {
    return (
      <main className="grid min-h-dvh place-items-center px-5">
        <h1 className="font-display font-extrabold text-3xl text-ink-soft uppercase">
          Einen Moment …
        </h1>
      </main>
    );
  }

  if (state.kind !== 'signed-in') {
    const problem = problems[state.kind];
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-5 py-16">
        <Paper className="h-3 w-24" paper="wrap" tile={0.6} />
        <h1 className="mt-6 font-display font-extrabold text-[3rem] uppercase leading-[0.88]">
          {problem.title}
        </h1>
        <p className="mt-4 max-w-[34ch] text-lg leading-relaxed">
          {problem.text}
        </p>
      </main>
    );
  }

  const { person } = state;
  return (
    <main
      className="relative min-h-dvh overflow-hidden"
      data-accent={person.paper}
    >
      <motion.div
        animate={{ clipPath: 'inset(0 0 0% 0)' }}
        className="absolute inset-0"
        initial={still ? false : { clipPath: 'inset(0 0 100% 0)' }}
        transition={{ duration: 0.9, ease: unrollCurve }}
      >
        <Paper className="size-full" paper={person.paper} tile={1.4} />
      </motion.div>
      <div className="relative mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-5 py-12">
        <motion.div
          animate="placed"
          className="bg-card p-7 text-ink shadow-[0_18px_40px_oklch(0.21_0.03_268/0.3)]"
          initial={still ? false : 'arriving'}
          variants={card}
        >
          <p className="font-bold text-ink-soft text-sm uppercase tracking-[0.14em]">
            Hallo
          </p>
          <h1 className="mt-2">
            <FitName name={person.name} />
          </h1>
          <p className="mt-5 max-w-[34ch] text-lg leading-relaxed">
            Dieses Gerät ist jetzt angemeldet. Dein Link funktioniert auch auf
            deinen anderen Geräten.
          </p>
          <Button
            className="mt-7 w-full"
            icon={<ArrowRight aria-hidden="true" size={20} />}
            onClick={() => navigate({ to: '/' })}
          >
            Zu deinem Geschenk
          </Button>
        </motion.div>
      </div>
    </main>
  );
};
