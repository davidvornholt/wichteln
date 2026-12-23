// A present from outside the round, as the person it is for sees it.
export type Surprise = {
  // Who it is from.
  readonly sender: string;
  // The line above the wrapped present.
  readonly greeting: string;
  readonly title: string;
  readonly subtitle: string;
  // What happens next, such as where to watch the film.
  readonly invitation: string;
  readonly opened: boolean;
};
