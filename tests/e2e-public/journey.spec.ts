import { test, expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function signIn(page: Page, language = 'en') {
  await page.addInitScript(lang => localStorage.setItem('ambulance.locale', lang), language);
  await page.route('**/api/accounts/v1/auth/otp/challenges', route => route.fulfill({ json: {
    challengeId: 'journey-test', state: 'pending', expiresAtUtc: new Date(Date.now() + 300000).toISOString(), resendAfterUtc: new Date(Date.now() + 60000).toISOString(),
  } }));
  await page.route('**/journey-test/verify', route => route.fulfill({ json: { accessToken: 'test-only', expiresAtUtc: new Date(Date.now() + 300000).toISOString() } }));
  await page.goto('/private/login');
  await page.locator('an-mobile-number input').fill('9876543210');
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/private\/otp$/);
  await page.locator('.digits input').first().fill('123456');
  await page.locator('.auth-shell.otp button[type=submit]').click();
  await expect(page).toHaveURL(/\/private\/journey$/);
}

test('PUB-05 requires a verified session, including direct destination access', async ({ page }) => {
  for (const path of ['journey', 'booking-for?journey=road-accident', 'bookings', 'account']) {
    await page.goto(`/private/${path}`);
    await expect(page).toHaveURL(/\/private\/session-expired$/);
    await expect(page.locator('an-choice-card')).toHaveCount(0);
  }
});

test('PUB-05 preserves four distinct journey choices without submitting a booking', async ({ page }) => {
  await signIn(page);
  const writes: string[] = [];
  page.on('request', r => { if (r.method() === 'POST') writes.push(r.url()); });
  const choices = [
    ['Road Accident / Incident', 'road-accident'], ['Home Medical Emergency', 'home-emergency'],
    ['Hospital Transfer', 'hospital-transfer'], ['Scheduled Transport', 'scheduled-transport'],
  ];
  for (const [name, value] of choices) {
    await page.getByRole('button', { name: new RegExp(name.replace('/', '\\/')) }).click();
    await expect(page).toHaveURL(new RegExp(`/private/booking-for\\?journey=${value}$`));
    // Future screens stay blank; no invented booking success page.
    await expect(page.locator('.journey-shell')).toBeHidden();
    await expect(page.locator('ion-router-outlet > .ion-page').last()).toHaveText('');
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'How can we help you today?' })).toBeVisible();
  }
  expect(writes).toEqual([]);
  await expect(page.locator('.journey-shell')).not.toContainText('Immediate dispatch');
  await page.getByRole('link', { name: /My Bookings/ }).click();
  await expect(page).toHaveURL(/\/private\/bookings\?filter=active$/);
});

test('PUB-05 emergency component stays reachable offline and account is a blank destination', async ({ page, context }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'My account', exact: true }).click();
  await expect(page).toHaveURL(/\/private\/account$/);
  await page.goBack();
  await context.setOffline(true);
  await page.locator('.journey-shell an-emergency-help a').click();
  await expect(page.getByRole('link', { name: 'Call 112', exact: true })).toHaveAttribute('href', 'tel:112');
});

for (const language of ['en', 'ta']) test(`PUB-05 layout, shared controls and accessibility: ${language}`, async ({ page }) => {
  await signIn(page, language);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 1100 });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.locator('.journey-shell').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(page.locator('an-choice-card button[anButton]')).toHaveCount(4);
    await expect(page.locator('.journey-shell an-emergency-help')).toHaveCount(1);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([]);
    if (width === 390) await page.screenshot({ path: `test-results/journey-${language}.png`, fullPage: true });
  }
});
