import { expect, test } from '@playwright/test';

test('switch the app to English and back', async ({ page }) => {
  await page.goto('/login');
  await page.waitForLoadState('networkidle'); // the switch only works once React has loaded

  // Signed out: the switch is in the header.
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible(); // the cookie keeps it

  // Seed user (supabase/seed.sql).
  await page.getByLabel('Email').fill('demo@example.com');
  await page.getByLabel('Password', { exact: true }).fill('parool123');
  await page.locator('form').getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();

  // Signed in: the switch is in the account menu.
  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('button', { name: 'Eesti' }).click();
  await expect(page.getByRole('heading', { name: 'Projektid' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'et');
});
