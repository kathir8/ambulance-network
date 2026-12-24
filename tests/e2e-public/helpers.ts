import { expect, Page, Route } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/** Test-only sign-in through intercepted OTP replies. Nothing here ships in the app. */
export async function signIn(page: Page, language = 'en', sessionMs = 600000) {
  await page.addInitScript(lang => localStorage.setItem('ambulance.locale', lang), language);
  await page.route('**/api/accounts/v1/auth/otp/challenges', route => route.fulfill({ json: {
    challengeId: 'test', state: 'pending', expiresAtUtc: new Date(Date.now() + 300000).toISOString(), resendAfterUtc: new Date(Date.now() + 60000).toISOString(),
  } }));
  await page.route('**/challenges/test/verify', route => route.fulfill({ json: { accessToken: 'test-only', expiresAtUtc: new Date(Date.now() + sessionMs).toISOString() } }));
  await page.goto('/private/login');
  await enterCode(page);
  await expect(page).toHaveURL(/\/private\/journey$/);
}
export async function enterCode(page: Page) {
  await page.locator('an-mobile-number input:visible').fill('9876543210');
  await page.locator('button[type=submit]:visible').click();
  await expect(page).toHaveURL(/\/private\/otp$/);
  await page.locator('.digits input:visible').first().fill('123456');
  await page.locator('.auth-shell.otp button[type=submit]:visible').click();
}
export const next = (page: Page, name = 'Continue') => page.locator('app-step-shell:visible').getByRole('button', { name, exact: true }).click();
export const at = (page: Page, step: string) => expect(page).toHaveURL(new RegExp(`/private/${step}$`));

export async function toDetails(page: Page, journey = 'Road Accident') {
  await page.getByRole('button', { name: new RegExp(journey) }).click();
  await page.getByRole('radio', { name: /Family or someone else/ }).check();
  await next(page); await at(page, 'pickup');
  await page.getByLabel('Village, street or area').fill('Main road, Chengalpattu');
  await next(page, 'Confirm pickup point');
}
export async function toReview(page: Page) {
  await toDetails(page); await at(page, 'details');
  await page.getByRole('radio', { name: /I'm not sure/ }).check();
  await page.getByRole('radio', { name: 'Destination not known yet' }).check();
  await next(page); await at(page, 'review');
}
export const submitted = (count = 1) => ({ incidentId: 'incident-1', bookings: Array.from({ length: count }, (_, i) => ({ clientNeedKey: `patient-${i + 1}`, bookingId: `booking-${i + 1}`, status: 'SUBMITTED', version: 1 })) });

/** Request-status server. Change `rows`, `offers` or `candidates` during a test. */
export async function requestServer(page: Page) {
  const server = { rows: [{ bookingId: 'booking-1', clientNeedKey: 'patient-1', status: 'MATCHING', version: 2 }] as any[], offers: {} as Record<string, any[]>, candidates: [] as any[] };
  await page.route('**/api/coordination/v1/incidents/*/bookings', route => route.fulfill({ json: { items: server.rows } }));
  await page.route('**/api/coordination/v1/bookings/*/offers', (route: Route) => route.fulfill({ json: { items: server.offers[route.request().url().split('/').at(-2)!] ?? [] } }));
  await page.route('**/api/coordination/v1/bookings/*/discovery', route => route.fulfill({ json: { items: server.candidates } }));
  return server;
}
export async function checkLayout(page: Page, label: string) {
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(await page.locator('.shell:visible').evaluate(el => el.scrollWidth <= el.clientWidth), `${label} overflows at ${width}`).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 1000 });
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations.map(v => [v.id, v.nodes.map(n => n.failureSummary)]), label).toEqual([]);
}
/** Ionic scrolls inside ion-content, so grow the viewport to capture the whole page. */
export async function shoot(page: Page, path: string) {
  const height = await page.locator('.shell:visible').evaluate(el => el.scrollHeight);
  await page.setViewportSize({ width: 390, height: Math.min(4000, Math.max(844, height)) });
  await page.screenshot({ path }); await page.setViewportSize({ width: 390, height: 1000 });
}
