import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';
import { formatEur } from '@/lib/format';
import { xlsx } from '@/lib/strings.et';

// A plain `import` of exceljs breaks in Playwright's module cache ("request for './index.js' is not in cache").
const ExcelJS = createRequire(import.meta.url)('exceljs') as typeof import('exceljs');

// The login form only works once React has loaded; a click before that does a plain GET.
async function openLogin(page: Page) {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
}

// The editor has two status regions (save status and row-move announcements); this is the save status.
const saveStatus = (page: Page) => page.getByRole('status').filter({ hasText: /Salvest/ });

// Desktop moves rows from the ⋯ menu; the phone card layout has ↑/↓ buttons.
async function moveUp(page: Page, row: number, phone: boolean) {
  if (phone) return page.getByRole('button', { name: `Liiguta üles, rida ${row}` }).click();
  await page.getByRole('button', { name: `Rohkem valikuid, rida ${row}` }).click();
  await page.getByRole('button', { name: 'Liiguta üles', exact: true }).click();
}

const total = (page: Page, label: string) =>
  page.locator('dl > div').filter({ has: page.getByText(label, { exact: true }) }).locator('dd');

// Whole English words a stray untranslated string would most likely contain.
const ENGLISH = /\b(Save|Saved|Saving|Delete|Cancel|Loading|Error|Log ?in|Sign ?up|Password|Email|Total|Subtotal|Tax|Add|Project|Download|Duplicate|Settings|Back)\b/;

test('sign up, build a project and download it as Excel', async ({ page }, testInfo) => {
  const email = `e2e-${Date.now()}-${testInfo.project.name}@example.com`;
  const projectName = `Õie tänav 5 ${testInfo.project.name}`;

  // Sign up: local Supabase has email confirmation off, so this signs straight in.
  await openLogin(page);
  await page.getByRole('button', { name: 'Loo konto' }).click();
  await page.getByLabel('E-post').fill(email);
  await page.getByLabel('Parool', { exact: true }).fill('parool123');
  await page.locator('form').getByRole('button', { name: 'Loo konto' }).click();
  await expect(page).toHaveURL(/\/projects$/);

  // New project: tax rate is pre-filled from the default (24 %).
  await page.getByRole('button', { name: '+ Uus projekt' }).click();
  await page.getByRole('dialog').getByLabel('Nimi').fill(projectName);
  await expect(page.getByRole('dialog').getByLabel('Käibemaksumäär (%)')).toHaveValue('24');
  await page.getByRole('button', { name: 'Loo projekt' }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: projectName })).toBeVisible();

  // Row 1: quantity × price, with a comma decimal.
  await page.getByRole('button', { name: '+ Lisa rida' }).click();
  await page.getByLabel('Kirjeldus, rida 1').fill('Seinte krohvimine');
  await page.getByLabel('Arvutus, rida 1').selectOption({ label: 'Kogus × hind' });
  // After the save the number fields stay empty: no 0,00 to delete first (#79).
  await expect(saveStatus(page)).toHaveText('Salvestatud');
  await expect(page.getByLabel('Ühiku hind, rida 1')).toHaveValue('');
  await expect(page.getByLabel('Kogus, rida 1')).toHaveValue('');
  await page.getByLabel('Kogus, rida 1').fill('10');
  await page.getByLabel('Ühik, rida 1').selectOption('m²');
  await page.getByLabel('Ühiku hind, rida 1').fill('4,50');

  // Row 2: fixed amount.
  await page.getByRole('button', { name: '+ Lisa rida' }).click();
  await page.getByLabel('Kirjeldus, rida 2').fill('Transport');
  await page.getByLabel('Ühiku hind, rida 2').fill('30');

  // Row 3: −10 % discount of the rows above.
  await page.getByRole('button', { name: '+ Lisa rida' }).click();
  await page.getByLabel('Kirjeldus, rida 3').fill('Allahindlus');
  await page.getByLabel('Arvutus, rida 3').selectOption({ label: '% ülalolevatest ridadest' });
  await page.getByLabel('Protsent, rida 3').fill('-10');

  // 45 + 30 − 7,50 = 67,50; käibemaks 16,20; kokku 83,70
  await expect(total(page, 'Vahesumma')).toHaveText(formatEur(67.5));
  await expect(total(page, 'Kokku koos käibemaksuga')).toHaveText(formatEur(83.7));

  // Discount above Transport: 45 − 4,50 + 30 = 70,50; käibemaks 16,92; kokku 87,42
  await moveUp(page, 3, testInfo.project.name === 'phone');
  await expect(page.getByLabel('Kirjeldus, rida 2')).toHaveValue('Allahindlus');
  await expect(total(page, 'Vahesumma')).toHaveText(formatEur(70.5));
  await expect(total(page, 'Käibemaks')).toHaveText(formatEur(16.92));
  await expect(total(page, 'Kokku koos käibemaksuga')).toHaveText(formatEur(87.42));

  // Autosave: after a reload everything is still there.
  await expect(saveStatus(page)).toHaveText('Salvestatud');
  await page.reload();
  await expect(page.getByLabel('Kirjeldus, rida 2')).toHaveValue('Allahindlus');
  await expect(total(page, 'Kokku koos käibemaksuga')).toHaveText(formatEur(87.42));

  // Estonian only.
  await expect(page.locator('html')).toHaveAttribute('lang', 'et');
  expect(await page.locator('body').innerText()).not.toMatch(ENGLISH);

  // Export: file name per the contract, cached total matches the app.
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Laadi alla Excel' }).click(); // a button since #128: it shows export errors
  const download = await downloadPromise;
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Tallinn' }).format(new Date());
  expect(download.suggestedFilename()).toBe(`${projectName}-${today}.xlsx`);

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(await download.path());
  let cachedTotal: unknown;
  workbook.worksheets[0]!.eachRow((row) => {
    const values = row.values as unknown[];
    if (values.includes(xlsx.totals.total)) cachedTotal = (values.at(-1) as { result?: unknown }).result;
  });
  expect(cachedTotal).toBe(87.42);
});

test('another user cannot open the project', async ({ page }) => {
  // Seed users: demo2 (B) tries user A's "Õie tänav 5" project.
  const projectOfA = 'aaaaaaaa-0000-0000-0000-000000000001';
  await openLogin(page);
  await page.getByLabel('E-post').fill('demo2@example.com');
  await page.getByLabel('Parool', { exact: true }).fill('parool123');
  await page.locator('form').getByRole('button', { name: 'Logi sisse' }).click();
  await expect(page).toHaveURL(/\/projects$/);

  await page.goto(`/projects/${projectOfA}`);
  await expect(page.getByRole('heading', { name: 'Lehte ei leitud' })).toBeVisible();
  const exported = await page.request.get(`/api/projects/${projectOfA}/export`);
  expect(exported.status()).toBe(404);
});

test('drag and drop reorders rows and the order is saved', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'touch screens use the ↑/↓ buttons; the drag handle is hidden');
  await openLogin(page);
  await page.getByRole('button', { name: 'Loo konto' }).click();
  await page.getByLabel('E-post').fill(`e2e-drag-${Date.now()}@example.com`);
  await page.getByLabel('Parool', { exact: true }).fill('parool123');
  await page.locator('form').getByRole('button', { name: 'Loo konto' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await page.getByRole('button', { name: '+ Uus projekt' }).click();
  await page.getByRole('dialog').getByLabel('Nimi').fill('Lohistamine');
  await page.getByRole('button', { name: 'Loo projekt' }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);

  for (const [i, text] of ['Esimene', 'Teine', 'Kolmas'].entries()) {
    await page.getByRole('button', { name: '+ Lisa rida' }).click();
    await page.getByLabel(`Kirjeldus, rida ${i + 1}`).fill(text);
  }
  await expect(saveStatus(page)).toHaveText('Salvestatud');

  const handle = (n: number) => page.locator('tbody tr').nth(n - 1).locator('[data-drag-handle]');
  // The description field by its label ("Kirjeldus, rida N"), not the row's first input: that is Kuupäev.
  const order = () =>
    page.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => tr.querySelector<HTMLInputElement>('input[aria-label^="Kirjeldus, rida"]')!.value));
  await handle(3).dragTo(page.locator('tbody tr').first());
  await expect.poll(order).toEqual(['Kolmas', 'Esimene', 'Teine']);
  await expect(saveStatus(page)).toHaveText('Salvestatud');

  await page.reload();
  await expect.poll(order).toEqual(['Kolmas', 'Esimene', 'Teine']);
});

test('the projects list pages by 5 and searches on the server', async ({ page }, testInfo) => {
  test.slow(); // creates 6 projects through the UI
  await openLogin(page);
  await page.getByRole('button', { name: 'Loo konto' }).click();
  await page.getByLabel('E-post').fill(`e2e-pages-${Date.now()}-${testInfo.project.name}@example.com`);
  await page.getByLabel('Parool', { exact: true }).fill('parool123');
  await page.locator('form').getByRole('button', { name: 'Loo konto' }).click();
  await expect(page).toHaveURL(/\/projects$/);

  const names = ['Õie tänav 5', ...Array.from({ length: 5 }, (_, i) => `Projekt ${i + 1}`)];
  for (const name of names) {
    await page.goto('/projects');
    await page.getByRole('button', { name: '+ Uus projekt' }).click();
    await page.getByRole('dialog').getByLabel('Nimi').fill(name);
    await page.getByRole('button', { name: 'Loo projekt' }).click();
    await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
  }

  // Newest first: page 1 has the 5 "Projekt" ones, page 2 the first project.
  await page.goto('/projects');
  const cards = page.locator('main ul > li'); // project cards (page numbers are an <ol>)
  await expect(cards).toHaveCount(5);
  const pages = page.getByRole('navigation', { name: 'Lehed' });
  await expect(pages.getByRole('link', { name: 'Lk 1' })).toHaveAttribute('aria-current', 'page');
  await expect(pages.getByRole('link', { name: 'Lk 2' })).not.toHaveAttribute('aria-current', 'page');
  await expect(pages.getByText('Eelmine')).toHaveAttribute('aria-disabled', 'true'); // greyed out on page 1
  await page.getByRole('link', { name: 'Järgmine' }).click();
  await expect(page).toHaveURL(/\/projects\?page=2$/);
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Õie tänav 5');
  await expect(pages.getByRole('link', { name: 'Lk 2' })).toHaveAttribute('aria-current', 'page');
  await expect(pages.getByText('Järgmine')).toHaveAttribute('aria-disabled', 'true'); // last page
  await pages.getByRole('link', { name: 'Lk 1' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(cards).toHaveCount(5);

  // Search ignores accents and starts again from page 1.
  await page.getByLabel('Otsi projekte').fill('oie');
  await expect(page).toHaveURL(/\/projects\?q=oie$/);
  await expect(cards).toHaveCount(1);
  await expect(page.getByRole('navigation', { name: 'Lehed' })).toHaveCount(0);
});

test('moving rows keeps keyboard focus and announces the new position', async ({ page }, testInfo) => {
  await openLogin(page);
  await page.getByRole('button', { name: 'Loo konto' }).click();
  await page.getByLabel('E-post').fill(`e2e-move-${Date.now()}-${testInfo.project.name}@example.com`);
  await page.getByLabel('Parool', { exact: true }).fill('parool123');
  await page.locator('form').getByRole('button', { name: 'Loo konto' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await page.getByRole('button', { name: '+ Uus projekt' }).click();
  await page.getByRole('dialog').getByLabel('Nimi').fill('Liigutamine');
  await page.getByRole('button', { name: 'Loo projekt' }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);

  for (const [i, text] of ['Esimene', 'Teine', 'Kolmas'].entries()) {
    await page.getByRole('button', { name: '+ Lisa rida' }).click();
    await page.getByLabel(`Kirjeldus, rida ${i + 1}`).fill(text);
  }
  await expect(saveStatus(page)).toHaveText('Salvestatud');
  const announcement = page.getByRole('status').filter({ hasText: 'on nüüd' });

  // The table is named, and its scroll area is a focusable region (keyboard users can scroll it sideways).
  await expect(page.getByRole('table', { name: 'Projekti read' })).toBeVisible();
  const region = page.getByRole('region', { name: 'Projekti read' });
  await region.focus();
  await expect(region).toBeFocused();
  if (testInfo.project.name === 'desktop') await expect(page.getByRole('columnheader', { name: 'Summa' })).toBeVisible();

  if (testInfo.project.name === 'desktop') {
    // Desktop: the ↑/↓ buttons are hidden; moving from the ⋯ menu puts focus back on ⋯.
    await expect(page.getByLabel('Liiguta üles, rida 3')).toBeHidden();
    await page.getByLabel('Rohkem valikuid, rida 3').click();
    await expect(page.getByRole('button', { name: 'Liiguta alla', exact: true })).toBeDisabled();
    await page.getByRole('button', { name: 'Liiguta üles', exact: true }).click();
    await expect(page.getByLabel('Rohkem valikuid, rida 2')).toBeFocused();
    await expect(announcement).toHaveText('Rida „Kolmas“ on nüüd 2. kohal.');
    await expect(page.getByLabel('Kirjeldus, rida 3')).toHaveValue('Teine');
    return;
  }

  // Phone. Up twice: focus follows the row, and at the top it moves to ↓ (↑ is now disabled).
  await page.getByLabel('Liiguta üles, rida 3').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Liiguta üles, rida 2')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Liiguta alla, rida 1')).toBeFocused();
  await expect(announcement).toHaveText('Rida „Kolmas“ on nüüd 1. kohal.');

  // Down: the row's DOM node is moved, and focus still stays on the button.
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Liiguta alla, rida 2')).toBeFocused();
  await expect(announcement).toHaveText('Rida „Kolmas“ on nüüd 2. kohal.');
  await expect(page.getByLabel('Kirjeldus, rida 1')).toHaveValue('Esimene');
});

test.describe('dark mode', () => {
  test.use({ colorScheme: 'dark' });

  test('follows the system setting', async ({ page }) => {
    await openLogin(page);
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light dark');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(17, 20, 24)'); // --color-bg, dark
    await expect(page.getByLabel('E-post')).toHaveCSS('color', 'rgb(230, 233, 238)'); // --color-text, dark
  });
});

test.describe('login before the page has loaded', () => {
  // No JavaScript = the form submits natively, as it does when the user is faster than the page.
  test.use({ javaScriptEnabled: false });

  test('never puts the email or password in the URL', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('E-post').fill('demo@example.com');
    await page.getByLabel('Parool', { exact: true }).fill('parool123');
    await page.getByRole('button', { name: 'Logi sisse' }).click();
    await page.waitForLoadState('load');
    expect(page.url()).not.toContain('parool123');
    expect(page.url()).not.toContain('email=');
    await expect(page.getByLabel('E-post')).toBeVisible(); // still on the login form
  });
});

test('sort and filter the projects list', async ({ page }, testInfo) => {
  test.slow(); // creates 3 projects through the UI
  await openLogin(page);
  await page.getByRole('button', { name: 'Loo konto' }).click();
  await page.getByLabel('E-post').fill(`e2e-sort-${Date.now()}-${testInfo.project.name}@example.com`);
  await page.getByLabel('Parool', { exact: true }).fill('parool123');
  await page.locator('form').getByRole('button', { name: 'Loo konto' }).click();
  await expect(page).toHaveURL(/\/projects$/);

  // Created in this order: newest first is Zoo, Šaht, Õie.
  for (const [name, client] of [['Õie tänav 5', 'Mari Maasikas'], ['Šaht 3', 'Jüri Kask'], ['Zoo tee 1', 'mari maasikas']] as const) {
    await page.goto('/projects');
    await page.getByRole('button', { name: '+ Uus projekt' }).click();
    await page.getByRole('dialog').getByLabel('Nimi').fill(name);
    await page.getByRole('dialog').getByLabel('Klient').fill(client);
    await page.getByRole('button', { name: 'Loo projekt' }).click();
    await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
  }
  await page.goto('/projects');
  const order = () => page.locator('main ul > li a > span:first-child').allTextContents();
  await expect(page.locator('main ul > li')).toHaveCount(3);
  expect(await order()).toEqual(['Zoo tee 1', 'Šaht 3', 'Õie tänav 5']);

  // Sort and client live in the "Filtreeri" dropdown. Name A–Ü in Estonian order (Š after S, Õ after Z); applies straight away.
  const filterButton = page.getByRole('button', { name: /^Filtreeri/ });
  await filterButton.click();
  await page.getByLabel('Sorteeri').selectOption({ label: 'Nimi A–Ü' });
  await expect(page).toHaveURL(/\/projects\?sort=name_asc$/);
  await expect.poll(order).toEqual(['Šaht 3', 'Zoo tee 1', 'Õie tänav 5']);

  // Client filter: case variants are one entry and both projects match. The dropdown stays open.
  const clientFilter = page.getByRole('combobox', { name: 'Klient' });
  await expect(clientFilter.locator('option')).toHaveText(['Kõik kliendid', 'Jüri Kask', 'mari maasikas']);
  await clientFilter.selectOption({ label: 'mari maasikas' });
  await expect.poll(order).toEqual(['Zoo tee 1', 'Õie tänav 5']);
  await expect(page).toHaveURL(/sort=name_asc/); // the sort is kept
  await expect(filterButton).toHaveAccessibleName(/2 filtrit valitud/);
  await page.keyboard.press('Escape'); // Esc closes the dropdown
  await expect(clientFilter).toBeHidden();

  // "Tühjenda filtrid" resets sort and client but keeps the search text, and closes the dropdown.
  const search = page.getByLabel('Otsi projekte');
  await search.fill('zoo');
  await expect.poll(order).toEqual(['Zoo tee 1']);
  await filterButton.click();
  await page.getByRole('button', { name: 'Tühjenda filtrid' }).click();
  await expect(page).toHaveURL(/\/projects\?q=zoo$/);
  await expect(search).toHaveValue('zoo');
  await expect(page.getByLabel('Sorteeri')).toBeHidden();
  await expect(filterButton).toHaveAccessibleName('Filtreeri');

  // With no results, the "Tühjenda filtrid" link resets everything, the search too.
  await search.fill('xyz');
  await expect(page.getByText('Ühtegi projekti ei leitud.')).toBeVisible();
  await page.getByRole('link', { name: 'Tühjenda filtrid' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(search).toHaveValue('');
  await expect.poll(order).toEqual(['Zoo tee 1', 'Šaht 3', 'Õie tänav 5']);
});

test('edit project details from the ⋯ menu', async ({ page }, testInfo) => {
  await openLogin(page);
  await page.getByRole('button', { name: 'Loo konto' }).click();
  await page.getByLabel('E-post').fill(`e2e-edit-${Date.now()}-${testInfo.project.name}@example.com`);
  await page.getByLabel('Parool', { exact: true }).fill('parool123');
  await page.locator('form').getByRole('button', { name: 'Loo konto' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await page.getByRole('button', { name: '+ Uus projekt' }).click();
  await page.getByRole('dialog').getByLabel('Nimi').fill('Vana nimi');
  await page.getByRole('button', { name: 'Loo projekt' }).click();
  await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);

  await page.getByRole('button', { name: 'Toimingud: Vana nimi' }).click();
  await page.getByRole('button', { name: 'Muuda projekti andmeid' }).click();
  const dialog = page.getByRole('dialog', { name: 'Muuda projekti andmeid' });
  await dialog.getByLabel('Nimi').fill('Uus nimi');
  await dialog.getByLabel('Klient').fill('Mari Maasikas');
  await dialog.getByRole('button', { name: 'Salvesta' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { level: 1, name: 'Uus nimi' })).toBeVisible();
  await expect(page.getByText('Mari Maasikas')).toBeVisible();

  // The same from the projects list; the dialog has the project's own tax rate.
  await page.goto('/projects');
  await page.getByRole('button', { name: 'Toimingud: Uus nimi' }).click();
  await page.getByRole('button', { name: 'Muuda projekti andmeid' }).click();
  await expect(dialog.getByLabel('Käibemaksumäär (%)')).toHaveValue('24');
  await dialog.getByLabel('Nimi').fill('Kolmas nimi');
  await dialog.getByRole('button', { name: 'Salvesta' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('main ul > li')).toContainText('Kolmas nimi');
});
