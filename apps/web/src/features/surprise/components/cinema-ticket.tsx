import { Button } from '../../../shared/ui/button';
import type { Surprise } from '../surprise';

type CinemaTicketProps = {
  readonly name: string;
  readonly surprise: Surprise;
  readonly onShow: () => void;
};

// What stays of the surprise on the home page: a cinema ticket once it is
// unwrapped, and before that a reminder that it still waits.
export const CinemaTicket = ({ name, surprise, onShow }: CinemaTicketProps) =>
  surprise.opened ? (
    <section aria-label="Deine Kinokarte" className="mb-10">
      <div className="ticket-shadow">
        <div className="ticket">
          <div aria-hidden="true" className="ticket-picture" />
          <div className="min-w-0 flex-1 px-5 py-4">
            <h2 className="font-display text-[2.5rem] leading-[0.86] font-extrabold uppercase">
              {surprise.title}
            </h2>
            <p className="mt-2 leading-snug font-bold">{surprise.subtitle}</p>
            <p className="text-ink-soft mt-1 leading-snug">
              {surprise.invitation}
            </p>
            <p className="border-line mt-3 border-t-2 pt-3 leading-snug font-bold">
              Ehrenplatz für {name}
            </p>
          </div>
        </div>
      </div>
      <Button className="mt-1" onClick={onShow} variant="quiet">
        Noch einmal auspacken
      </Button>
    </section>
  ) : (
    <section className="border-ink mb-10 border-2 p-5">
      <h2 className="text-lg leading-snug font-bold">{surprise.greeting}</h2>
      <Button className="mt-4" onClick={onShow} variant="secondary">
        Geschenk von {surprise.sender} ansehen
      </Button>
    </section>
  );
