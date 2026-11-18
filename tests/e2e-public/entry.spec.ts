import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('PUB-01 selects and persists language through home and emergency help', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'தமிழ் Tamil' }).click();
  await expect(page.getByRole('button', { name: 'தமிழ் Tamil' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'தொடரவும்', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ta');
  await page.locator('an-emergency-help a').click();
  await expect(page.getByRole('link', { name: '112 அழைக்கவும்' })).toHaveAttribute('href', 'tel:112');
  await expect(page.getByRole('link', { name: '108 அழைக்கவும்' })).toHaveAttribute('href', 'tel:108');
});

test('PUB-01 emergency shortcut skips language and returns to entry', async ({ page }) => {
  await page.goto('/');
  await page.locator('an-emergency-help a').click();
  await expect(page.getByRole('link', { name: 'Call 112', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Go back' }).click();
  await expect(page.getByRole('heading', { name: 'Choose your language.' })).toBeVisible();
});

test('PUB-02 opens private login without making an OTP request automatically', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', request => { if (['fetch', 'xhr'].includes(request.resourceType())) apiCalls.push(request.url()); });
  await page.goto('/home');
  await page.locator('.private-card').click();
  await expect(page).toHaveURL(/\/private\/login$/);
  await expect(page.getByRole('heading', { name: 'Sign in to Private Ambulance' })).toBeVisible();
  await page.getByRole('link', { name: 'Government Emergency Help' }).click();
  await expect(page.getByRole('link', { name: 'Call 112', exact: true })).toBeVisible();
  expect(apiCalls).toEqual([]);
});

test('PUB-03 remains reachable offline after app load and never claims dispatch', async ({ page, context }) => {
  await page.goto('/home');
  await expect(page.locator('an-emergency-help a')).toBeVisible();
  await context.setOffline(true);
  await page.locator('an-emergency-help a').click();
  await expect(page.getByRole('link', { name: 'Call 112', exact: true })).toHaveAttribute('href', 'tel:112');
  await expect(page.getByRole('link', { name: 'Call 108', exact: true })).toHaveAttribute('href', 'tel:108');
  await expect(page.locator('.dialler-note')).toContainText('cannot confirm the call connected');
  await expect(page.locator('.network-note')).toContainText('dial 112 manually');
  await expect(page.locator('a[href="tel:102"]')).toHaveCount(0);
  // Inspect links only: tests must never place emergency calls.
});

test('storage unavailable does not block language selection or government help', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException('Denied', 'SecurityError'); };
    Storage.prototype.setItem = () => { throw new DOMException('Denied', 'SecurityError'); };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'தமிழ் Tamil' }).click();
  await page.locator('an-emergency-help a').click();
  await expect(page.getByRole('link', { name: '112 அழைக்கவும்' })).toBeVisible();
});

for (const locale of ['en', 'ta']) {
  test(`responsive layouts and accessibility in ${locale}`, async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem('ambulance.locale', value), locale);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ['/', '/home', '/government-help']) {
        await page.goto(route);
        await expect(page.locator('h1')).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
        expect(result.violations).toEqual([]);
        if (width === 390) await page.screenshot({ path: `test-results/${locale}-${route === '/' ? 'entry' : route.slice(1)}.png`, fullPage: true });
      }
    }
    expect(errors).toEqual([]);
  });
}

test('keyboard can select a language and activate Continue', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /English Default/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'தமிழ் Tamil' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/home$/);
});
