import { Check, Plus } from 'lucide-react';
import { type SubmitEvent, useEffect, useId, useRef, useState } from 'react';
import { Button } from '../../../shared/ui/button';
import { isWebAddress } from '../../../shared/web-address';
import type { Wish } from '../wish';
import { wishLimits, withWebScheme } from '../wish-limits';

export type WishDraft = {
  readonly title: string;
  readonly note: string;
  readonly url: string;
};

type WishFormProps = {
  // The wish being changed, or nothing for a new one.
  readonly wish?: Wish;
  readonly onSave: (draft: WishDraft) => Promise<void>;
  // Closes the form that changes a wish, after "Abbrechen" or a save.
  readonly onClose?: () => void;
};

const sameFields = (one: WishDraft, other: WishDraft) =>
  one.title === other.title && one.note === other.note && one.url === other.url;

const fieldClass =
  'w-full border-2 border-field bg-card px-3 text-ink transition-colors placeholder:font-normal placeholder:text-ink-soft hover:border-ink-soft focus:border-ink focus:outline-none';
const labelClass = 'mb-1.5 block font-bold text-[0.9375rem]';

const tooLongLink =
  'Der Link ist zu lang zum Speichern. Oft geht es auch ohne den Teil ab dem Fragezeichen.';

const failedSaving =
  'Der Wunsch ist nicht gespeichert. Prüfe die Internetverbindung und versuch es noch einmal.';

// Whether the form is still on the page. A form closed while its wish was
// saved must not close the one opened since, which may be another wish's.
const useOpenRef = () => {
  const openRef = useRef(true);
  useEffect(() => {
    openRef.current = true;
    return () => {
      openRef.current = false;
    };
  }, []);
  return openRef;
};

// Writes a new wish or changes one. A new wish clears the form once it is on
// the list, ready for the next one, and a changed wish closes it. On a slow
// connection the person may go on typing while the wish is saved, so the form
// then keeps what they typed rather than clearing or closing.
export const WishForm = ({ wish, onSave, onClose }: WishFormProps) => {
  const id = useId();
  const [fields, setFields] = useState<WishDraft>({
    title: wish?.title ?? '',
    note: wish?.note ?? '',
    url: wish?.url ?? '',
  });
  // The fields as they are now, also for a save that started before the last
  // keystroke.
  const latestRef = useRef(fields);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { title, note, url } = fields;
  const openRef = useOpenRef();

  const showFields = (next: WishDraft) => {
    latestRef.current = next;
    setFields(next);
  };

  const edit =
    (field: keyof WishDraft) =>
    (event: { readonly target: { readonly value: string } }) =>
      showFields({ ...latestRef.current, [field]: event.target.value });

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitted = latestRef.current;
    const draft = {
      title: submitted.title.trim(),
      note: submitted.note.trim(),
      url: withWebScheme(submitted.url.trim()),
    };
    if (draft.url !== '' && !isWebAddress(draft.url)) {
      setProblem(
        'Das ist kein Link. Kopiere ihn am besten aus der Adresszeile des Browsers.',
      );
      return;
    }
    if (draft.url.length > wishLimits.url) {
      setProblem(tooLongLink);
      return;
    }
    setSaving(true);
    setProblem(null);
    try {
      await onSave(draft);
      if (openRef.current && sameFields(latestRef.current, submitted)) {
        if (wish === undefined) {
          showFields({ title: '', note: '', url: '' });
        } else {
          onClose?.();
        }
      }
    } catch {
      setProblem(failedSaving);
    } finally {
      setSaving(false);
    }
  };

  // The form checks the link itself, so a link without https:// is completed
  // instead of refused in the browser's own words. The link field has no
  // maxLength, because the browser would cut a long pasted link without a
  // word, and a cut link can lose the product it leads to.
  return (
    <form className="space-y-4" noValidate={true} onSubmit={submit}>
      <div>
        <label className={labelClass} htmlFor={`${id}-title`}>
          {wish === undefined ? 'Was wünschst du dir?' : 'Wunsch'}
        </label>
        <input
          autoComplete="off"
          className={`${fieldClass} h-13 font-bold text-lg`}
          id={`${id}-title`}
          maxLength={wishLimits.title}
          onChange={edit('title')}
          placeholder="Ein Buch, ein Spiel, ein Gutschein …"
          required={true}
          value={title}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor={`${id}-note`}>
          Details <span className="font-normal text-ink-soft">(optional)</span>
        </label>
        <textarea
          className={`${fieldClass} min-h-24 resize-y py-2.5 leading-snug`}
          id={`${id}-note`}
          maxLength={wishLimits.note}
          onChange={edit('note')}
          placeholder="Größe, Farbe, wo es das gibt"
          value={note}
        />
      </div>
      <div>
        <label className={labelClass} htmlFor={`${id}-url`}>
          Link <span className="font-normal text-ink-soft">(optional)</span>
        </label>
        <input
          aria-describedby={problem === null ? undefined : `${id}-problem`}
          autoComplete="url"
          className={`${fieldClass} h-12`}
          id={`${id}-url`}
          inputMode="url"
          onChange={edit('url')}
          placeholder="https://"
          type="url"
          value={url}
        />
      </div>
      {problem === null ? null : (
        <p
          className="font-bold text-kirsch-deep"
          id={`${id}-problem`}
          role="alert"
        >
          {problem}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button
          disabled={saving || title.trim() === ''}
          icon={
            wish === undefined ? (
              <Plus aria-hidden="true" size={20} />
            ) : (
              <Check aria-hidden="true" size={20} />
            )
          }
          type="submit"
        >
          {wish === undefined ? 'Auf den Zettel' : 'Speichern'}
        </Button>
        {onClose === undefined ? null : (
          <Button onClick={onClose} variant="quiet">
            Abbrechen
          </Button>
        )}
      </div>
    </form>
  );
};
