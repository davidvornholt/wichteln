import { christmasEveCountdown } from '../dates/christmas';

const sentences = {
  tomorrow: 'Morgen ist Heiligabend',
  today: 'Heute ist Heiligabend',
  over: 'Frohe Weihnachten',
} as const;

// The days left until the gifts are given, in the corner of every page.
export const Countdown = () => {
  const countdown = christmasEveCountdown(new Date());
  if (countdown.kind !== 'days') {
    return (
      <p className="font-display max-w-[9rem] text-right text-xl leading-none font-bold uppercase">
        {sentences[countdown.kind]}
      </p>
    );
  }
  return (
    <p className="flex items-center gap-2">
      <span className="font-display text-[2.75rem] leading-[0.8] font-extrabold tabular-nums">
        {countdown.days}
      </span>
      <span className="text-ink-soft text-[0.8125rem] leading-[1.05] font-bold tracking-[0.06em] uppercase">
        Tage bis
        <br />
        Heiligabend
      </span>
    </p>
  );
};
