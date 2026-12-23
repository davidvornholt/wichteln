// A surprise on a phone: hidden until it is released, there as soon as it is,
// and a cinema ticket once it is unwrapped.
import { scanWcag22AaViolations } from '@davidvornholt/browser-testing/axe';
import type * as playwright from '@playwright/test';
import { expect } from '@playwright/test';
import { runAdmin } from './admin-command';
import { type FamilyName, welcomePath } from './family';
import { test } from './fixtures';

const phone = { width: 390, height: 844 };
const turned = { width: 844, height: 390 };
const betweenChecks = 10_000;
const pastTheReveal = 10_700;

const words = {
  sender: 'Kemal',
  greeting: 'Eins habe ich noch.',
  title: 'Nordsee 2023',
  subtitle: 'Der Urlaubsfilm.',
  invitation: 'Wir schauen ihn zusammen, bei mir. Such dir einen Abend aus.',
};

test.use({ viewport: phone });

const prepare = (name: FamilyName) =>
  runAdmin(['surprise', 'prepare', name], JSON.stringify(words));

const release = (name: FamilyName) => runAdmin(['surprise', 'release', name]);

const enter = async (page: playwright.Page, name: FamilyName) => {
  await page.goto(welcomePath(name));
  await page.getByRole('button', { name: 'Zu deinem Geschenk' }).click();
};

const home = (page: playwright.Page) =>
  page.getByRole('heading', { name: '2026 ohne dich' });
const wrapped = (page: playwright.Page) =>
  page.getByRole('dialog', { name: words.greeting });
const unwrapped = (page: playwright.Page) =>
  page.getByRole('dialog', { name: words.title });
const ticket = (page: playwright.Page) =>
  page.getByRole('region', { name: 'Deine Kinokarte' });
const tearOpen = (page: playwright.Page) =>
  page.getByRole('button', { name: 'Aufreißen' }).click();
const takeTicket = (page: playwright.Page) =>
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

  const remembered = page.waitForResponse(
    (response) => response.request().method() === 'POST',
  );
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
    Reflect.deleteProperty(globalThis, 'AudioContext');
  });
  await prepare('Theo');
  await release('Theo');
  await enter(page, 'Theo');
  await tearOpen(page);
  await page.clock.fastForward(pastTheReveal);
  await expect(unwrapped(page)).toBeVisible();
  await takeTicket(page).click();
  await expect(ticket(page)).toBeVisible();
});
