// A present that comes on top of the round, for one person.
export type Surprise = {
  // New with every release, so an open page notices when the surprise was
  // withdrawn or replaced in between.
  readonly releaseId: string;
  readonly sender: string;
  readonly greeting: string;
  readonly title: string;
  readonly subtitle: string;
  readonly invitation: string;
  readonly opened: boolean;
};

// What the server knows about the person this device is signed in as now,
// who may be another one than when the page was loaded.
export type SurpriseCheck = {
  readonly personId: string | null;
  readonly surprise: Surprise | null;
};
