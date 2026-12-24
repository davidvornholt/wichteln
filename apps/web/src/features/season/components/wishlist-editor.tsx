import { useRouter } from '@tanstack/react-router';
import type { Paper as PaperName } from '@wichteln/db/papers';
import { AnimatePresence } from 'motion/react';
import { useEffect, useId, useState } from 'react';
import { addWish, deleteWish, updateWish } from '../server-fns';
import type { Wish } from '../wish';
import { UndoToast } from './undo-toast';
import { type WishDraft, WishForm } from './wish-form';
import { WishItem } from './wish-item';

// The strike line needs this long to cross the title.
const strikeMilliseconds = 380;
const undoMilliseconds = 7000;

const wait = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

type WishlistEditorProps = {
  readonly year: number;
  readonly paper: PaperName;
  readonly wishes: ReadonlyArray<Wish>;
};

// The signed-in person's own wish list for the season. A wish struck off can
// be brought back for a few seconds.
export const WishlistEditor = ({
  year,
  paper,
  wishes,
}: WishlistEditorProps) => {
  const router = useRouter();
  const headingId = useId();
  const [editing, setEditing] = useState<string | null>(null);
  const [striking, setStriking] = useState<string | null>(null);
  const [struckOff, setStruckOff] = useState<Wish | null>(null);
  const [bringingBack, setBringingBack] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // The note waits while its button can't be pressed, because a wish is being
  // struck off or brought back, and starts over afterwards.
  const waiting = bringingBack || striking !== null;
  useEffect(() => {
    if (struckOff === null || waiting) {
      return;
    }
    const hide = setTimeout(() => setStruckOff(null), undoMilliseconds);
    return () => clearTimeout(hide);
  }, [struckOff, waiting]);

  const add = async (draft: WishDraft) => {
    await addWish({ data: draft });
    await router.invalidate();
  };

  const change = (id: string) => async (draft: WishDraft) => {
    await updateWish({ data: { id, wish: draft } });
    await router.invalidate();
  };

  const strike = async (wish: Wish) => {
    setProblem(null);
    setStriking(wish.id);
    try {
      await Promise.all([
        deleteWish({ data: { id: wish.id } }),
        wait(strikeMilliseconds),
      ]);
      setStruckOff(wish);
      await router.invalidate();
    } catch {
      setProblem(
        `„${wish.title}“ steht noch auf dem Zettel. Prüfe die Internetverbindung und versuch es noch einmal.`,
      );
    } finally {
      setStriking(null);
    }
  };

  // The note with "Zurückholen" holds the only copy of a struck-off wish, so it
  // stays until the wish is back. While one wish is struck off or brought
  // back, the other can't start, because a new note would replace the old one.
  const bringBack = async (wish: Wish) => {
    setProblem(null);
    setBringingBack(true);
    try {
      await add({
        title: wish.title,
        note: wish.note ?? '',
        url: wish.url ?? '',
      });
      setStruckOff(null);
    } catch {
      setProblem(
        `„${wish.title}“ konnte nicht zurückgeholt werden. Prüfe die Internetverbindung und versuch es noch einmal.`,
      );
    } finally {
      setBringingBack(false);
    }
  };

  return (
    <>
      {wishes.length === 0 ? (
        <p className="border-2 border-line border-dashed px-5 py-6 text-ink-soft leading-relaxed">
          Noch steht nichts auf deinem Zettel. Schreib unten deinen ersten
          Wunsch auf.
        </p>
      ) : (
        <ul aria-label={`Deine Wünsche ${year}`} className="space-y-3">
          <AnimatePresence initial={false}>
            {wishes.map((wish) => (
              <WishItem
                busy={striking !== null || bringingBack}
                editing={editing === wish.id}
                key={wish.id}
                onClose={() => setEditing(null)}
                onEdit={() => setEditing(wish.id)}
                onSave={change(wish.id)}
                onStrike={() => strike(wish)}
                paper={paper}
                striking={striking === wish.id}
                wish={wish}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}
      {problem === null ? null : (
        <p className="mt-4 font-bold text-kirsch-deep" role="alert">
          {problem}
        </p>
      )}
      <section aria-labelledby={headingId} className="mt-12">
        <h2
          className="font-display font-extrabold text-[2rem] uppercase leading-none"
          id={headingId}
        >
          Neuer Wunsch
        </h2>
        <div className="mt-5">
          <WishForm onSave={add} />
        </div>
      </section>
      <UndoToast busy={waiting} onBringBack={bringBack} wish={struckOff} />
    </>
  );
};
