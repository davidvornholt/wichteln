import type { Paper as PaperName } from '@wichteln/db/papers';
import { FitName } from '../../../shared/ui/fit-name';
import { Paper } from '../../../shared/ui/paper';

type SurpriseTagProps = {
  readonly name: string;
  readonly paper: PaperName;
  readonly sender: string;
};

// The tag tied to the ribbon: who the present is for, and who it is from.
export const SurpriseTag = ({ name, paper, sender }: SurpriseTagProps) => (
  <div className="surprise-tag">
    <div className="surprise-tag-string" />
    <div className="surprise-tag-card">
      <Paper className="h-5" paper={paper} tile={0.6} />
      <div className="px-5 pt-3 pb-4 text-center">
        <span className="block font-bold text-ink-soft text-sm">Für</span>
        <FitName className="mt-1" name={name} />
        <span className="mt-3 block font-bold text-ink-soft text-sm">
          Von {sender}
        </span>
      </div>
    </div>
  </div>
);
