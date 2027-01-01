// A surprise on a phone: hidden until it is released, there as soon as it is,
// and a cinema ticket once it is unwrapped.
import { scanWcag22AaViolations } from '@davidvornholt/browser-testing/axe';
import type { Page, Response } from '@playwright/test';
import { expect } from '@playwright/test';
import { runAdmin } from './admin-command';
import { type FamilyName, welcomePath } from './family';
import { test } from './fixtures';

const phone = { width: 390, height: 844 };
const turned = { width: 844, height: 390 };
const betweenChecks = 10_000;
const pastTheReveal = 11_700;
const paperIsGone = 8000;
const aMinute = 60_000;

const words = {
  sender: 'Kemal',
  greeting: 'Eins habe ich noch.',
  title: 'Nordsee 2023',
  subtitle: 'Der Urlaubsfilm.',
  invitation: 'Wir schauen ihn zusammen, bei mir. Such dir einen Abend aus.',
};

test.use({ viewport: phone });

const prepare = (name: FamilyName, changes: Partial<typeof words> = {}) =>
  runAdmin(
    ['surprise', 'prepare', name],
    JSON.stringify({ ...words, ...changes }),
  );

const release = (name: FamilyName) => runAdmin(['surprise', 'release', name]);

const enter = async (page: Page, name: FamilyName) => {
  await page.goto(welcomePath(name));
  await page.getByRole('button', { name: 'Zu deinem Geschenk' }).click();
};

const home = (page: Page) =>
  page.getByRole('heading', { name: '2026 ohne dich' });
const wrapped = (page: Page) =>
  page.getByRole('dialog', { name: words.greeting });
const unwrapped = (page: Page) =>
  page.getByRole('dialog', { name: words.title });
const archive = (page: Page) => page.getByRole('tab', { name: '2025' });
const isPost = (response: Response) => response.request().method() === 'POST';
const ticket = (page: Page) =>
  page.getByRole('region', { name: 'Deine Kinokarte' });
const tearOpen = (page: Page) =>
  page.getByRole('button', { name: 'Aufreißen' }).click();
const takeTicket = (page: Page) =>
  page.getByRole('button', { name: 'Kinokarte mitnehmen' });

test('a surprise stays hidden until its release, then covers the open page and leaves a ticket', async ({
  page,
}) => {
  await page.clock.install();
  await prepare('Annemarie');
  await enter(page, 'Annemarie');
  await expect(home(page)).toBeVisible();
  const checked = page.waitForResponse((response) =>
    response.url().includes('/_serverFn/'),
  );
  await page.clock.fastForward(betweenChecks);
  await checked;
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Not even its words reach the device early.
  await page.reload();
  await expect(home(page)).toBeVisible();
  expect(await page.content()).not.toContain(words.title);

  await release('Annemarie');
  await page.clock.fastForward(betweenChecks);
  await expect(wrapped(page)).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);

  const remembered = page.waitForResponse(isPost);
  await tearOpen(page);
  await remembered;
  await expect(takeTicket(page)).toHaveCount(0);
  await page.clock.fastForward(pastTheReveal);
  await takeTicket(page).click();
  await expect(ticket(page)).toContainText('Ehrenplatz für Annemarie');
  expect(await scanWcag22AaViolations(page)).toEqual([]);

  // The ticket is what a later visit shows, and it plays the reveal again.
  await page.reload();
  await expect(ticket(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Noch einmal auspacken' }).click();
  await expect(wrapped(page)).toBeVisible();
});

test('a surprise put aside unopened waits on the page', async ({ page }) => {
  await prepare('Emil');
  await release('Emil');
  await enter(page, 'Emil');
  await expect(wrapped(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(ticket(page)).toHaveCount(0);
  expect(await scanWcag22AaViolations(page)).toEqual([]);
  await page
    .getByRole('button', { name: 'Geschenk von Kemal ansehen' })
    .click();
  await expect(wrapped(page)).toBeVisible();
});

test('with reduced motion the surprise opens at once, and its words never lie under the button', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await prepare('Frieda');
  await release('Frieda');
  await enter(page, 'Frieda');
  await tearOpen(page);
  await expect(takeTicket(page)).toBeVisible({ timeout: 1000 });
  await expect(unwrapped(page)).toBeVisible();
  await expect(page.getByText('Kemal zeigt')).toBeHidden();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
  const gap = async () => {
    const invitation = await page.getByText(words.invitation).boundingBox();
    const button = await takeTicket(page).boundingBox();
    return invitation === null || button === null
      ? -1
      : button.y - (invitation.y + invitation.height);
  };
  expect(await gap()).toBeGreaterThan(0);
  await page.setViewportSize(turned);
  await expect.poll(gap).toBeGreaterThan(0);
});

test('without a canvas or sound the surprise still opens', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
    // eslint-disable-next-line @typescript-eslint/no-extraneous-class -- It stands in for the browser’s class.
    globalThis.AudioContext = class {
      constructor() {
        throw new Error('No audio device.');
      }
    } as unknown as typeof AudioContext;
  });
  await prepare('Theo');
  await release('Theo');
  await enter(page, 'Theo');
  await expect(page.locator('.surprise-plain')).toBeVisible();
  const remembered = page.waitForResponse(isPost);
  await tearOpen(page);
  await remembered;
  await page.clock.fastForward(pastTheReveal);
  await expect(unwrapped(page)).toBeVisible();
  await expect(page.locator('.surprise-sea')).toBeHidden();
  await takeTicket(page).click();
  await expect(ticket(page)).toBeVisible();
  await page.reload();
  await expect(ticket(page)).toBeVisible();
});

test('paper that loses its graphics card late does not cover the reveal again', async ({
  page,
}) => {
  await page.clock.install();
  await prepare('Paula');
  await release('Paula');
  await enter(page, 'Paula');
  await expect(wrapped(page)).toBeVisible();
  // The reveal takes its paper away 3.6 seconds after this moment. A slow
  // machine needs longer than that to get here, so the clock stands still.
  await page.clock.pauseAt(Date.now() + aMinute);
  await tearOpen(page);
  await page.clock.fastForward(paperIsGone);
  await page
    .locator('canvas.surprise-sheet')
    .evaluate((canvas: HTMLCanvasElement) =>
      canvas
        .getContext('webgl2')
        ?.getExtension('WEBGL_lose_context')
        ?.loseContext(),
    );
  await expect(page.locator('.surprise-plain')).toBeAttached();
  await expect(page.locator('.surprise-plain')).not.toBeInViewport({
    timeout: 500,
  });
});

test('a surprise reaches every page, and an open page follows its withdrawal and replacement', async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await prepare('Greta');
  await enter(page, 'Greta');
  await page.getByRole('link', { name: 'Früher' }).click();
  await expect(archive(page)).toBeVisible();
  await release('Greta');
  await page.clock.fastForward(betweenChecks);
  await expect(wrapped(page)).toBeVisible();

  await runAdmin(['surprise', 'withdraw', 'Greta']);
  await page.clock.fastForward(betweenChecks);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await prepare('Greta', { title: 'Harz 2022' });
  await release('Greta');
  // Coming back to the page checks at once.
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  );
  await expect(wrapped(page)).toBeVisible();
  await tearOpen(page);
  // The ticket waits on the home page, so taking it leads there.
  await takeTicket(page).click();
  await expect(home(page)).toBeVisible();
  await expect(ticket(page)).toContainText('Harz 2022');
});

test('a page of someone who is no longer signed in never shows or opens the surprise of the next person', async ({
  context,
  page,
}) => {
  await prepare('Hanno');
  await release('Hanno');
  await prepare('Ingrid', { greeting: 'Für dich allein.' });
  await release('Ingrid');
  await enter(page, 'Hanno');
  await expect(wrapped(page)).toBeVisible();
  const other = await context.newPage();
  await other.goto(welcomePath('Ingrid'));
  await expect(other.getByRole('heading', { name: 'Ingrid' })).toBeVisible();
  // Hanno's page doesn't know yet. The server refuses to remember his opened
  // surprise for Ingrid, and the page loads again as Ingrid.
  const reloaded = page.waitForEvent('load');
  await tearOpen(page);
  await reloaded;
  await expect(
    page.getByRole('dialog', { name: 'Für dich allein.' }),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('Ingrid');
});

test('a check answered late never takes away the surprise a newer one brought', async ({
  page,
}) => {
  await page.clock.install();
  await prepare('Lotte');
  await enter(page, 'Lotte');
  await expect(home(page)).toBeVisible();
  const comeBack = () =>
    page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  const held = Promise.withResolvers<void>();
  const letGo = Promise.withResolvers<void>();
  await page.route(
    '**/_serverFn/**',
    async (route) => {
      // The server answers before the release, and the answer arrives later.
      // Playwright's own request lacks this header, and the server refuses it.
      const response = await route.fetch({
        headers: {
          ...(await route.request().allHeaders()),
          'sec-fetch-site': 'same-origin',
        },
      });
      expect(response.ok()).toBe(true);
      held.resolve();
      await letGo.promise;
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  const lateRequest = page.waitForEvent('request');
  await comeBack();
  await held.promise;
  await release('Lotte');
  await comeBack();
  await expect(wrapped(page)).toBeVisible();
  await tearOpen(page);
  letGo.resolve();
  const lateResponse = await (await lateRequest).response();
  await lateResponse?.finished();
  await page.clock.fastForward(pastTheReveal);
  await expect(takeTicket(page)).toBeVisible();
});

test('a surprise opened on another device leaves its ticket on this one', async ({
  browser,
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await prepare('Jakob');
  await enter(page, 'Jakob');
  await expect(home(page)).toBeVisible();
  await release('Jakob');
  await page.clock.fastForward(betweenChecks);
  await expect(wrapped(page)).toBeVisible();
  const tablet = await browser.newContext({ reducedMotion: 'reduce' });
  const other = await tablet.newPage();
  await enter(other, 'Jakob');
  const remembered = other.waitForResponse(isPost);
  await tearOpen(other);
  await remembered;
  await tablet.close();
  await page.clock.fastForward(betweenChecks);
  await expect(ticket(page)).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a long greeting never pushes the button out of reach on a phone held sideways', async ({
  page,
}) => {
  await page.setViewportSize(turned);
  await prepare('Konrad', {
    greeting: 'Ich habe da noch eine kleine Überraschung für dich zu Hause!',
    sender: 'Kemal und seine ganze Familie',
  });
  await release('Konrad');
  await enter(page, 'Konrad');
  await tearOpen(page);
  await expect(unwrapped(page)).toBeVisible();
});
