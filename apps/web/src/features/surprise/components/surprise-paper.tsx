import type { Paper as PaperName } from '@wichteln/db/papers';
import type { CSSProperties } from 'react';
import { FitName } from '../../../shared/ui/fit-name';
import { Paper } from '../../../shared/ui/paper';
import { halfPolygon, type Side, tearPath } from './torn-edge';

const sides: ReadonlyArray<Side> = ['left', 'right'];

const clip = (side: Side, core: boolean) =>
  ({ clipPath: halfPolygon(side, core) }) as CSSProperties;

// The paper over the whole screen, in two halves that meet along the tear.
export const SurprisePaper = () => (
  <div aria-hidden="true" className="surprise-paper">
    {/* Lies under both halves until they part, so no seam gives away where the
        paper will tear. */}
    <Paper className="surprise-whole" paper="wrap" tile={1.7} />
    {sides.map((side) => (
      <div className="surprise-half" data-side={side} key={side}>
        {/* biome-ignore lint/nursery/noInlineStyles: The torn edge is geometry, not a design token. */}
        <div className="surprise-half-core" style={clip(side, true)} />
        <Paper
          className="surprise-half-print"
          paper="wrap"
          style={clip(side, false)}
          tile={1.7}
        />
      </div>
    ))}
    <svg
      aria-hidden="true"
      className="surprise-tear"
      preserveAspectRatio="none"
      viewBox="0 0 100 100"
    >
      <path d={tearPath} data-layer="glow" />
      <path d={tearPath} data-layer="core" />
    </svg>
    <div className="surprise-ribbon" data-side="left" />
    <div className="surprise-ribbon" data-side="right" />
  </div>
);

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
