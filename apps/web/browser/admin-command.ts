// The built admin command line on the suite's database, run as David runs it
// in production.
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browserPort } from './family';

// browser/serve.ts creates the database in another process than the tests
// and leaves its address here.
const databaseUrlFile = join(tmpdir(), `wichteln-browser-${browserPort}.url`);

export const rememberDatabase = (databaseUrl: string) =>
  writeFile(databaseUrlFile, databaseUrl, { mode: 0o600 });

export const runAdmin = async (args: ReadonlyArray<string>, input = '') => {
  const databaseUrl = await readFile(databaseUrlFile, 'utf8');
  await new Promise<void>((resolve, reject) => {
    const child = execFile(
      'env',
      [
        `DATABASE_URL=${databaseUrl}`,
        'bun',
        '--no-env-file',
        '.output/admin/admin.js',
        ...args,
      ],
      (error) => (error === null ? resolve() : reject(error)),
    );
    child.stdin?.end(input);
  });
};
