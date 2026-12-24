import { test, expect } from '@playwright/test';
import { checkLayout, requestServer, shoot, signIn, submitted } from './helpers';

// Selectors avoid text so the same walk covers English and Tamil.
for (const language of ['en', 'ta']) for (const path of ['person', 'hospital'] as const) test(`PUB-06 to PUB-16 layout and accessibility: ${path} ${language}`, async ({ page }, info) => {
  test.setTimeout(60000);
  const server = await requestServer(page);
  server.rows = [{ bookingId: 'booking-1', status: 'AWAITING_ACCEPTANCE', version: 2 }];
  server.offers = { 'booking-1': [{ offerId: 'o1', organisationId: 'a', providerLabel: 'Test Provider One', status: 'SENT', inboxPersisted: true }] };
  server.candidates = [{ organisationId: 'b', providerLabel: 'Test Provider Two', capability: 'BLS', approximateArea: 'Chengalpattu', readinessVerified: true, eta: { minutes: 18, source: 'ROAD_ROUTE', updatedAtUtc: '2026-11-11T06:00:00Z' } }];
  await page.route('**/api/coordination/v1/incidents/requests', route => route.fulfill({ status: 201, json: submitted() }));
  await page.route('**/hospitals/search**', route => route.fulfill({ json: { items: [{ hospitalId: 'h', name: 'Test District Hospital', address: 'GST Road, Chengalpattu', verified: true }] } }));
  await signIn(page, language);
  const shell = page.locator('app-step-shell:visible');
  const inspect = async (name: string) => { await checkLayout(page, `${name} ${language}`); await shoot(page, info.outputPath(`${name}.png`)); };
  const go = async (step: string) => { await shell.locator('main > button[data-variant=primary]').click(); await page.waitForURL(`**/private/${step}`); await expect(shell).toHaveCount(1); };
  await page.locator('an-choice-card button').nth(path === 'person' ? 0 : 2).click();
  await shell.locator(`input[value=${path === 'person' ? 'other' : 'hospital'}]`).check(); await inspect('booking-for');
  const needs = async () => { await shell.locator('app-patient-needs input[value=clinician]').first().check(); await shell.locator('input[value=ALS]').check(); };
  if (path === 'person') {
    await go('pickup'); await shell.locator('main > button[data-variant=primary]').click(); await inspect('pickup-errors'); await shell.locator('textarea').fill('Main road, Chengalpattu'); await go('details');
    await shell.locator('an-number-stepper button').last().click(); await needs(); await shell.locator('app-destination input[value=unknown]').check(); await inspect('details');
  } else {
    await go('hospital'); await shell.locator('input[type=search]').fill('dist'); await shell.locator('.result').waitFor(); await inspect('hospital-search'); await shell.locator('.result').click(); await shell.locator('input[type=text]').first().fill('Ward 3'); await inspect('hospital');
    await go('duty-contact'); await shell.locator('input[type=tel]').first().fill('04422223333'); await shell.locator('input[type=text]').first().fill('Emergency'); await inspect('duty-contact');
    await go('timing'); await shell.locator('input[value=scheduled]').check(); await shell.locator('input[type=date]').fill('2031-05-06'); await shell.locator('input[type=time]').fill('09:30'); await inspect('timing');
    await go('transfer'); await needs(); await shell.locator('app-destination input[value=manual]').check(); await shell.locator('app-destination textarea').fill('City Hospital'); await shell.locator('input[value=PENDING]').check(); await inspect('transfer');
  }
  await go('review'); await inspect('review');
  await shell.locator('input[type=checkbox]').check(); await shell.locator('main > button[data-variant=primary]').click();
  await page.waitForURL('**/private/request/incident-1'); await page.locator('.provider').first().waitFor(); await inspect('request');
});
