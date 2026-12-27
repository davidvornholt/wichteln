# AGENTS.md

## Working with the user

Leave an issue or pull request labelled `not-for-agents` alone unless the user asks you to work on it in this session. The label marks what the user handles themselves and pull requests that must not merge yet, not work that waits for a date or another project.

Disagree openly when an instruction, plan, or rule seems wrong, and say what you would do instead. Recommend the better option even when it's a bigger change than was asked for.

Write for a reader who has no background on the task and hasn't read the code. That includes the user, because agents write most of the code.

Write plainly and directly, in literal wording that is easy to follow. Avoid mannered prose, stock phrases, and jargon where plain words say the same thing, and don't compress sentences into fragments to save words.

Every instruction you write for an agent, whether documentation, a skill, a prompt, or a brief for another agent, costs that agent a little attention, and the user pays for its input and reasoning tokens. Write only what a capable agent would otherwise get wrong or work out again on every run, and put it where only the agents that need it read it. Give the reason for a rule that isn't obvious. Keep history and status in PRs and issues.

Keep private details about the user out of everything public, including issues and pull requests in public repositories.

## Change policy

You are the owner and long-term maintainer of this codebase, and its design is up to you.

Don't build backwards compatibility by default. Code in these repositories has no consumers outside them, so migrate every call site and delete the old shape in the same change.

## Formatting

Use sentence case for reader-facing text, including Markdown headings.

In the user's own repositories, write READMEs and repository descriptions in the first person. Instructions for agents say "the user".

Don't hard-wrap Markdown prose.

## Architecture

- App code lives in `apps/*`. Business logic belongs in `src/features/<domain>` and app-wide infrastructure in `src/shared`. Code used by one app stays in that app unless it has an intentional shared contract.
- Shared code lives in `packages/*`, by default as `src/<capability>.ts(x)` with colocated tests, and with deeper folders only when the capability needs them.
- Package names use the project alias `@<actual-project-name>/<package-name>`. Canonical packages use `@davidvornholt` and change in the standards repository.

## Workspace scripts

Operational scripts belong in the owning workspace's `package.json`. The root has only the quality gates and a few filtered Turbo aliases that are actually useful. Project-specific recipes go in `local.just`.

## Effect standards

Use Effect extensively wherever it makes sense, because it helps agents write more robust code. In an Effect v4 workspace, follow the agent guide shipped at `node_modules/effect/AGENTS.md`, because v4's API differs from the v3 most models learned.

## Project-specific rules

Wichteln is David's family Secret Santa: each person opens a personal link, unwraps the name of the person they give to, and writes their own wish list. The family is small, and David runs every season from the admin command line.

- Who gives to whom is the secret the app exists to keep. A person sees only their own recipient. Nothing prints, logs, or returns pairs, including the admin command line and the archive, which shows earlier wish lists but no pairs.
- The repository is public. Family names, wishes, pairs, and links live only in the production database on prod-1. Tests, fixtures, and screenshots use made-up people.
- A personal link signs in any number of devices and stays valid until it is revoked. Its secret travels in the URL fragment, which never reaches a server log, and the database keeps only hashes of link and session secrets.
- The look is wrapping paper: every person has their own paper in `styles/papers.css`, which marks them wherever their name appears, and nothing has rounded corners. The moments of the unwrapping live in `features/season/components/gift-timing.ts`, which hands them to the styles in `styles/gift.css`, the confetti and the vibration, so change them there to keep all three in step. Every animation also works without motion, through the reduced-motion layer in `styles/motion.css`.
- Tests that need PostgreSQL read `DATABASE_URL`. Locally, run `bun install --frozen-lockfile`, `just dev-env-generate` and `just dev-db-start`, then `bun --env-file=.env.local test`. The browser journeys (`bun run test:browser`) start their own database and server.
