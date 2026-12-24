import { scanWcag22AaViolations } from '@davidvornholt/browser-testing/axe';
import { expect } from '@playwright/test';
import { welcomePath } from './family';
import { signIn, test } from './fixtures';

const welcomeAddress = /\/willkommen$/u;
const giftHeading = /^Dein Wichtel/u;
const listHeading = /^Dein Wunschzettel/u;
const notALink = /^Das ist kein Link\./u;
const exampleLink = /example\.com/u;
const shopHost = /shop\.example\.org/u;
const linkTooLong = /^Der Link ist zu lang/u;
const changeScarf = /^Ändern.*Ein warmer Schal$/u;
const strikeThickScarf = /^Streichen.*Ein dicker Schal$/u;
const changeTeapot = /^Ändern.*Eine Teekanne$/u;
const changeGlassTeapot = /^Ändern.*Eine gläserne Teekanne$/u;
const changeStrainer = /^Ändern.*Ein Teesieb$/u;
const strikeStrainer = /^Streichen.*Ein Teesieb$/u;
const strikeClayTeapot = /^Streichen.*Eine Teekanne aus Ton$/u;
const notBroughtBack =
  /^„Ein dicker Schal“ konnte nicht zurückgeholt werden\./u;
const serverCall = '**/_serverFn/**';
const openLinkAgain =
  /öffne deinen Link dann noch einmal aus Davids Nachricht/u;

test('a link that is no longer valid', async ({ page }) => {
  await page.goto(`/willkommen#${'x'.repeat(43)}`);
  await expect(
    page.getByRole('heading', { name: 'Dieser Link gilt nicht mehr' }),
  ).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
});

test('a sign-in that fails on the way to the server', async ({ page }) => {
  let failed = false;
  await page.route('**/_serverFn/**', (route) => {
    if (failed || route.request().method() !== 'POST') {
      return route.fallback();
    }
    failed = true;
    return route.abort('internetdisconnected');
  });
  await page.goto(welcomePath('Maximilian'));
  await expect(
    page.getByRole('heading', { name: 'Die Anmeldung hat nicht geklappt' }),
  ).toBeVisible();
  await expect(page.getByText(openLinkAgain)).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
  // The link from the message works again, also when it opens in this tab,
  // which only changes the fragment.
  await page.goto(welcomePath('Maximilian'));
  await expect(
    page.getByRole('button', { name: 'Zu deinem Geschenk' }),
  ).toBeVisible();
});

test('a personal link greets, and the gift unwraps to a name with its wish list', async ({
  page,
}) => {
  await page.goto(welcomePath('Mara'));
  const onward = page.getByRole('button', { name: 'Zu deinem Geschenk' });
  await expect(onward).toBeVisible();
  // The link's secret leaves the address bar once the device is signed in.
  await expect(page).toHaveURL(welcomeAddress);
  expect(await scanWcag22AaViolations(page)).toEqual([]);
  await onward.click();
  await expect(page.getByRole('heading', { name: giftHeading })).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
  await page.getByRole('button', { name: 'Auspacken' }).click();
  await expect(
    page.getByRole('heading', { name: 'Wunschzettel von Maximilian' }),
  ).toBeVisible();
  await expect(page.getByText('Hörbuch')).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
  // The device remembers the unwrapped gift.
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Noch einmal einpacken' }),
  ).toBeVisible();
});

test('without motion, the greeting and the gift wait for nothing', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  // From here on, no timer fires and no animation frame runs.
  await page.clock.pauseAt(Date.now() + 60_000);
  await page.goto(welcomePath('Mara'));
  const onward = page.getByRole('button', { name: 'Zu deinem Geschenk' });
  await expect(onward).toBeVisible();
  // The paper and the card are in place as soon as the greeting appears.
  const greeting = await page.getByRole('main').evaluate((main) => {
    const [paper, content] = main.children;
    const card = content?.firstElementChild;
    return {
      paperClip: paper === undefined ? '' : getComputedStyle(paper).clipPath,
      cardOpacity: card ? getComputedStyle(card).opacity : '',
    };
  });
  expect(greeting).toEqual({
    paperClip: 'inset(0px 0px 0%)',
    cardOpacity: '1',
  });
  await onward.click();
  await page.getByRole('button', { name: 'Auspacken' }).click();
  await expect(
    page.getByRole('heading', { name: 'Wunschzettel von Maximilian' }),
  ).toBeAttached();
  await expect(page.getByText('Hörbuch')).toBeAttached();
});

test('writing, changing, and striking off wishes', async ({ page }) => {
  await signIn(page, 'Ida');
  await page.getByRole('link', { name: 'Wunschzettel' }).click();
  await expect(page.getByRole('heading', { name: listHeading })).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
  // On a low laptop window, a field reached with Tab, and the text typed into
  // it, scroll into view above the tab bar.
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 1280, height: 650 });
  const tabBar = page.getByRole('navigation', { name: 'Bereiche' });
  const tabToAndType = async (label: string) => {
    await page.keyboard.press('Tab');
    const field = page.getByLabel(label);
    await expect(field).toBeFocused();
    await page.keyboard.type('x');
    const fieldBox = await field.boundingBox();
    const barBox = await tabBar.boundingBox();
    expect((fieldBox?.y ?? 0) + (fieldBox?.height ?? 0)).toBeLessThanOrEqual(
      barBox?.y ?? 0,
    );
    await field.clear();
  };
  await page.getByLabel('Was wünschst du dir?').focus();
  await tabToAndType('Details (optional)');
  await tabToAndType('Link (optional)');
  if (viewport !== null) {
    await page.setViewportSize(viewport);
  }
  await page.getByLabel('Was wünschst du dir?').fill('Ein warmer Schal');
  await page.getByLabel('Link (optional)').fill('kein Link');
  await page.getByRole('button', { name: 'Auf den Zettel' }).click();
  await expect(page.getByRole('alert')).toHaveText(notALink);
  expect(await scanWcag22AaViolations(page)).toEqual([]);
  // A link copied without https:// is completed.
  await page.getByLabel('Link (optional)').fill('www.example.com/schal');
  await page.getByRole('button', { name: 'Auf den Zettel' }).click();
  const list = page.getByRole('list', { name: 'Deine Wünsche 2026' });
  await expect(
    list.getByText('Ein warmer Schal', { exact: true }),
  ).toBeVisible();
  await expect(list.getByRole('link', { name: exampleLink })).toHaveAttribute(
    'href',
    'https://www.example.com/schal',
  );
  const editedTitle = page.getByLabel('Wunsch', { exact: true });
  await page.getByRole('button', { name: changeScarf }).click();
  await expect(editedTitle).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
  // Cancelling keeps the wish as it was.
  await editedTitle.fill('Ein dicker Schal');
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(editedTitle).toBeHidden();
  await expect(
    list.getByText('Ein warmer Schal', { exact: true }),
  ).toBeVisible();
  // Saving changes it for good.
  await page.getByRole('button', { name: changeScarf }).click();
  await editedTitle.fill('Ein dicker Schal');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(editedTitle).toBeHidden();
  await page.reload();
  await expect(
    list.getByText('Ein dicker Schal', { exact: true }),
  ).toBeVisible();
  await expect(list.getByText('Ein warmer Schal', { exact: true })).toHaveCount(
    0,
  );
  await page.getByRole('button', { name: strikeThickScarf }).click();
  await expect(page.getByText('„Ein dicker Schal“ gestrichen.')).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
  // Bringing it back can fail on the way and be tried again.
  await page.route(serverCall, (route) =>
    route.request().method() === 'POST'
      ? route.abort('internetdisconnected')
      : route.fallback(),
  );
  await page.getByRole('button', { name: 'Zurückholen' }).click();
  await expect(page.getByRole('alert')).toHaveText(notBroughtBack);
  await page.unroute(serverCall);
  await page.getByRole('button', { name: 'Zurückholen' }).click();
  await expect(
    list.getByText('Ein dicker Schal', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('alert')).toBeHidden();
});

test('on a slow connection, nothing typed or struck off is lost', async ({
  page,
}) => {
  await signIn(page, 'Mara');
  await page.getByRole('link', { name: 'Wunschzettel' }).click();
  await expect(page.getByRole('heading', { name: listHeading })).toBeVisible();
  await page.route(serverCall, async (route) => {
    if (route.request().method() === 'POST') {
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
    return route.fallback();
  });
  const list = page.getByRole('list', { name: 'Deine Wünsche 2026' });
  const title = page.getByLabel('Was wünschst du dir?');
  const editedTitle = page.getByLabel('Wunsch', { exact: true });
  const save = page.getByRole('button', { name: 'Speichern' });
  const answered = () =>
    page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname.startsWith('/_serverFn/'),
    );
  // Text typed while a new wish is saved stays in the form.
  await title.fill('Eine Teekanne');
  await page.getByRole('button', { name: 'Auf den Zettel' }).click();
  await title.fill('Ein Teesieb');
  await expect(list.getByText('Eine Teekanne', { exact: true })).toBeVisible();
  await expect(title).toHaveValue('Ein Teesieb');
  await page.getByRole('button', { name: 'Auf den Zettel' }).click();
  await expect(list.getByText('Ein Teesieb', { exact: true })).toBeVisible();
  // The form that changes a wish stays open with an edit typed while saving.
  await page.getByRole('button', { name: changeTeapot }).click();
  await editedTitle.fill('Eine große Teekanne');
  let saved = answered();
  await save.click();
  await editedTitle.fill('Eine gläserne Teekanne');
  await saved;
  await expect(save).toBeEnabled();
  await expect(editedTitle).toHaveValue('Eine gläserne Teekanne');
  await save.click();
  await expect(editedTitle).toBeHidden();
  await expect(
    list.getByText('Eine gläserne Teekanne', { exact: true }),
  ).toBeVisible();
  // A save that finishes after another wish's form opened leaves that form
  // open.
  await page.getByRole('button', { name: changeGlassTeapot }).click();
  await editedTitle.fill('Eine Teekanne aus Ton');
  saved = answered();
  await save.click();
  await page.getByRole('button', { name: changeStrainer }).click();
  await editedTitle.fill('Ein feines Teesieb');
  await saved;
  await expect(save).toBeEnabled();
  await expect(editedTitle).toHaveValue('Ein feines Teesieb');
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  // While another wish is being struck off, the earlier one can't come back,
  // because the new note replaces the old one.
  await page.getByRole('button', { name: strikeStrainer }).click();
  await expect(page.getByText('„Ein Teesieb“ gestrichen.')).toBeVisible();
  await page.getByRole('button', { name: strikeClayTeapot }).click();
  await expect(
    page.getByRole('button', { name: 'Zurückholen' }),
  ).toBeDisabled();
  await expect(
    page.getByText('„Eine Teekanne aus Ton“ gestrichen.'),
  ).toBeVisible();
});

test('a long shop link is kept whole, and one too long is refused', async ({
  page,
}) => {
  await signIn(page, 'Maximilian');
  await page.getByRole('link', { name: 'Wunschzettel' }).click();
  await expect(page.getByRole('heading', { name: listHeading })).toBeVisible();
  const title = page.getByLabel('Was wünschst du dir?');
  const link = page.getByLabel('Link (optional)');
  // Pasting inserts the whole text at once, as the browser does.
  const paste = async (text: string) => {
    await link.clear();
    await link.focus();
    await page.keyboard.insertText(text);
  };
  // The product comes last, after 2,000 characters of tracking.
  const shopLink = `https://shop.example.org/suche?ref=${'a'.repeat(2000)}&artikel=brettspiel`;
  await title.fill('Ein Brettspiel');
  await paste(shopLink);
  await page.getByRole('button', { name: 'Auf den Zettel' }).click();
  const list = page.getByRole('list', { name: 'Deine Wünsche 2026' });
  const savedLink = list.getByRole('link', { name: shopHost });
  await expect(savedLink).toHaveAttribute('href', shopLink);
  await page.reload();
  await expect(savedLink).toHaveAttribute('href', shopLink);
  const overlongLink = `https://shop.example.org/suche?ref=${'a'.repeat(8000)}`;
  await title.fill('Ein Puzzle');
  await paste(overlongLink);
  await page.getByRole('button', { name: 'Auf den Zettel' }).click();
  await expect(page.getByRole('alert')).toHaveText(linkTooLong);
  await expect(link).toHaveValue(overlongLink);
  await expect(list.getByText('Ein Puzzle', { exact: true })).toHaveCount(0);
});

test('the wish lists of earlier years', async ({ page }) => {
  await signIn(page, 'Mara');
  await page.getByRole('link', { name: 'Früher' }).click();
  await expect(page.getByRole('tab', { name: '2025' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(
    page.getByText('Die Wunschzettel von 2025 sind nicht erhalten geblieben.'),
  ).toBeVisible();
  await page.getByRole('tab', { name: '2025' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: '2024' })).toBeFocused();
  await expect(page.getByText('Kletterseil')).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
});

test('the account menu signs the device out to the landing page', async ({
  page,
}) => {
  await signIn(page, 'Maximilian');
  await page.getByRole('button', { name: 'Angemeldet als Maximilian' }).click();
  await expect(
    page.getByRole('button', { name: 'Auf diesem Gerät abmelden' }),
  ).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
  await page.getByRole('button', { name: 'Auf diesem Gerät abmelden' }).click();
  // Signed out, the device shows the landing page.
  await expect(page.getByRole('heading', { name: 'Wichteln' })).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
});

test('someone who skips this year', async ({ page }) => {
  await page.goto(welcomePath('Kemal'));
  await page.getByRole('button', { name: 'Zu deinem Geschenk' }).click();
  await expect(
    page.getByRole('heading', { name: '2026 ohne dich' }),
  ).toBeVisible();
  expect(await scanWcag22AaViolations(page)).toEqual([]);
});
