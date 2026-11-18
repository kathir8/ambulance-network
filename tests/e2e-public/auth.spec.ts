import { test, expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function requestCode(page: Page, cooldown = 2, expiry = 300) {
  await page.route('**/api/accounts/v1/auth/otp/challenges', route => route.fulfill({ json: {
    challengeId: 'test-challenge', state: 'pending', expiresAtUtc: new Date(Date.now() + expiry * 1000).toISOString(),
    resendAfterUtc: new Date(Date.now() + cooldown * 1000).toISOString(),
  } }));
  await page.goto('/private/login');
  await expect(page.getByRole('button', { name: 'Send OTP', exact: true })).toBeDisabled();
  await page.getByLabel('Mobile number', { exact: true }).fill('9876543210');
  await page.getByRole('button', { name: 'Send OTP', exact: true }).click();
  await expect(page).toHaveURL(/\/private\/otp$/);
}

test('phone validation and unavailable API never pretend to send SMS', async ({ page }) => {
  await page.route('**/api/accounts/**', route => route.fulfill({ status: 503, json: {} }));
  await page.goto('/private/login');
  await page.getByLabel('Mobile number', { exact: true }).fill('1234567890');
  await page.getByLabel('Mobile number', { exact: true }).blur();
  await expect(page.locator('an-mobile-number .error')).toContainText('Enter a valid');
  await expect(page.getByRole('button', { name: 'Send OTP', exact: true })).toBeDisabled();
  await page.getByLabel('Mobile number', { exact: true }).fill('9876543210');
  await page.getByRole('button', { name: 'Send OTP', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Unable to connect');
  await expect(page).toHaveURL(/\/private\/login$/);
});

test('shared mobile field sanitizes paste and native submit is disabled while pending', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/accounts/v1/auth/otp/challenges', async route => {
    requests++;
    await new Promise(resolve => setTimeout(resolve, 500));
    await route.fulfill({ status: 503, json: {} });
  });
  await page.goto('/private/login');
  const mobile = page.getByLabel('Mobile number', { exact: true });
  await mobile.fill('98ab76');
  await expect(mobile).toHaveValue('9876');
  await mobile.fill('9876543210');
  await mobile.press('Enter');
  await expect(mobile).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Requesting code…' })).toBeDisabled();
  await expect(page.getByRole('alert')).toContainText('Unable to connect');
  await expect(mobile).toBeEnabled();
  expect(requests).toBe(1);
});

test('OTP paste, invalid code, cooldown, resend, verified session and expiry', async ({ page }) => {
  await requestCode(page);
  await expect(page.locator('.number-context')).toContainText('+91 987654****');
  await expect(page.getByRole('button', { name: 'Resend OTP', exact: true })).toBeDisabled();
  await page.route('**/test-challenge/verify', route => route.fulfill({ status: 400, json: { code: 'invalid_code' } }));
  await page.getByLabel('Digit 1', { exact: true }).fill('123456');
  await page.getByRole('button', { name: 'Verify OTP', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('could not be verified');
  await expect(page.getByLabel('Digit 1', { exact: true })).toHaveValue('');
  await page.route('**/test-challenge/resend', route => route.fulfill({ json: {
    expiresAtUtc: new Date(Date.now() + 300000).toISOString(), resendAfterUtc: new Date(Date.now() + 60000).toISOString(),
  } }));
  await expect(page.getByRole('button', { name: 'Resend OTP', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Resend OTP', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('new code was requested');
  await page.route('**/test-challenge/verify', route => route.fulfill({ json: {
    accessToken: 'test-only-token', expiresAtUtc: new Date(Date.now() + 2500).toISOString(),
  } }));
  await page.getByLabel('Digit 1', { exact: true }).fill('654321');
  await page.getByRole('button', { name: 'Verify OTP', exact: true }).click();
  await expect(page).toHaveURL(/\/private\/journey$/);
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain('test-only-token');
  await expect(page).toHaveURL(/\/private\/session-expired$/, { timeout: 6000 });
  await expect(page.getByRole('heading', { name: 'Session expired', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Continue to verification' }).click();
  await expect(page).toHaveURL(/\/private\/login$/);
});

test('expiry and retry limits keep emergency help available', async ({ page }) => {
  await requestCode(page, 0, 1);
  await expect(page.getByRole('status')).toContainText('expired', { timeout: 4000 });
  await expect(page.getByRole('button', { name: 'Verify OTP', exact: true })).toBeDisabled();
  await page.route('**/test-challenge/resend', route => route.fulfill({ status: 429, headers: { 'Retry-After': '30' }, json: {} }));
  await page.getByRole('button', { name: 'Resend OTP', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Too many attempts');
  await expect(page.getByRole('button', { name: 'Resend OTP', exact: true })).toBeDisabled();
  await page.getByRole('link', { name: /Government Emergency Help/ }).click();
  await expect(page.getByRole('link', { name: 'Call 112', exact: true })).toHaveAttribute('href', 'tel:112');
});

for (const language of ['en', 'ta']) test(`auth screen layouts and accessibility: ${language}`, async ({ page }) => {
  await page.addInitScript(lang => localStorage.setItem('ambulance.locale', lang), language);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 884 });
    for (const screen of ['login', 'otp', 'session-expired']) {
      await page.goto(`/private/${screen}`);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.locator('.auth-shell').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(result.violations).toEqual([]);
      if (width === 390) await page.screenshot({ path: `test-results/auth-${language}-${screen}.png`, fullPage: true });
    }
  }
});
