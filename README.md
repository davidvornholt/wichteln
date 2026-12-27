# Wichteln

My family's Secret Santa. Each person opens a personal link, which signs their device in, unwraps the name of the person they give to, and writes their own wish list. Earlier years' wish lists stay readable, but not who gave to whom.

It has no pull request previews, because it holds family data. Merging to main releases to prod-1 once Standards passes on the merge commit, and the *Roll back* workflow switches back to the previous release.

## Develop

```sh
bun install --frozen-lockfile
just dev-env-generate
just dev-db-start
bun run --cwd packages/db db:migrate
bun run dev
```

The app then runs at <http://localhost:3000>. To put made-up people into the dev database, run the admin command line below from `apps/web` as `bun --env-file=.env.local scripts/admin.ts <command>`.

## Run a season

The admin command line runs in the live container on prod-1, so it reaches the production database. Start it with `podman exec -i` and without `-t`, because `season pairs` refuses input from a terminal:

```sh
bun run --cwd apps/web admin status
bun run --cwd apps/web admin person add <Name> [paper]
bun run --cwd apps/web admin season open <year> <Name>...
bun run --cwd apps/web admin season pairs <year> < pairs.txt
bun run --cwd apps/web admin link issue <Name>
bun run --cwd apps/web admin link revoke <Name>
bun run --cwd apps/web admin surprise prepare <Name> < surprise.json
bun run --cwd apps/web admin surprise release <Name>
bun run --cwd apps/web admin surprise withdraw <Name>
```

`season pairs` reads the draw from a file, one `giver=recipient` per line, which keeps it out of the command line that `bun run` echoes, out of the shell history, and off the screen. A new season becomes the current one, and every earlier season moves to the archive, so `season open` takes only this year or the next. Every command refuses extra arguments, so put a name with a space in quotes. `link issue` prints the new personal link and revokes the person's earlier ones, which signs out their devices.

A surprise is a present for one person on top of the round, such as an invitation to a film evening. `surprise prepare` reads its words as JSON with `sender`, `greeting`, `title`, `subtitle`, and `invitation`, and keeps it hidden. `surprise release` shows it, within ten seconds if the person has the app open. `surprise withdraw` hides it and wraps it again.

If the app was deployed since the person last opened it, have them close and reopen it before the release, because an open app keeps running the version it was opened with.

<!-- Trial. -->

<!-- Trial 2. -->
