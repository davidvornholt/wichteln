import type { SignedInPerson } from '../../../shared/auth/signed-in-person';
import type { SeasonView } from '../wish';
import { WishlistEditor } from './wishlist-editor';

type WishlistPageProps = {
  readonly person: SignedInPerson;
  readonly view: SeasonView;
};

// The page where a person writes their own wish list.
export const WishlistPage = ({ person, view }: WishlistPageProps) => (
  <>
    <h1 className="font-display text-[2.75rem] leading-[0.88] font-extrabold uppercase">
      Dein Wunschzettel
      {view.kind === 'taking-part' ? (
        <span className="text-ink-soft block">{view.year}</span>
      ) : null}
    </h1>
    {view.kind === 'taking-part' ? (
      <>
        <p className="text-ink-soft mt-3 mb-8 max-w-[38ch] leading-relaxed">
          Wer dich beschenkt, sieht diesen Zettel. Je genauer, desto besser:
          Größe, Farbe, wo es das gibt.
        </p>
        <WishlistEditor
          paper={person.paper}
          wishes={view.ownWishes}
          year={view.year}
        />
      </>
    ) : (
      <p className="text-ink-soft mt-3 max-w-[38ch] leading-relaxed">
        {view.kind === 'no-season'
          ? 'Sobald die nächste Wichtelrunde beginnt, kannst du hier deine Wünsche aufschreiben.'
          : `Bei der Wichtelrunde ${view.year} bist du nicht dabei, deshalb gibt es diesmal keinen Wunschzettel von dir.`}
      </p>
    )}
  </>
);
