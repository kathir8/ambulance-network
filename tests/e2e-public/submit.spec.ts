import { test, expect } from '@playwright/test';
import { at, enterCode, next, requestServer, signIn, submitted, toDetails, toReview } from './helpers';

const CREATE = '**/api/coordination/v1/incidents/requests', RECONCILE = '**/api/coordination/v1/requests/reconcile';

test('PUB-14 double tap sends one request and shows received, not confirmed', async ({ page }) => {
  const keys: string[] = [];
  await requestServer(page);
  await page.route(CREATE, async route => { keys.push(route.request().headers()['idempotency-key']); await new Promise(r => setTimeout(r, 400)); await route.fulfill({ status: 201, json: submitted() }); });
  await signIn(page); await toReview(page);
  const submit = page.getByRole('button', { name: 'Submit Request' });
  await submit.click(); expect(keys).toEqual([]);
  await expect(page.getByRole('alert')).toContainText('Tick the box');
  await page.getByRole('checkbox').check(); await submit.dblclick();
  await expect(page).toHaveURL(/\/private\/request\/incident-1$/);
  expect(keys).toHaveLength(1); expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
  await expect(page.getByText('No ambulance confirmed yet.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('ambulance.pendingRequestKey'))).toBeNull();
});

test('PUB-14 lost reply is looked up with the same key and never sent twice', async ({ page }) => {
  let sends = 0, sentKey = ''; const lookups: any[] = [];
  await requestServer(page);
  await page.route(CREATE, route => { sends++; sentKey = route.request().headers()['idempotency-key']; return route.abort('connectionreset'); });
  await page.route(RECONCILE, route => { lookups.push(route.request().postDataJSON()); return route.fulfill(lookups.length === 1 ? { status: 503, json: {} } : { json: { state: 'COMMITTED', result: submitted() } }); });
  await signIn(page); await toReview(page);
  await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'Submit Request' }).click();
  await expect(page.getByRole('alert')).toContainText('cannot confirm whether your request was received');
  await expect(page.getByRole('button', { name: /^Edit/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Submit Request' })).toHaveCount(0);
  await page.goBack(); await at(page, 'review'); // Details stay locked while the result is unclear.
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page).toHaveURL(/\/private\/request\/incident-1$/);
  expect(sends).toBe(1); expect(lookups.every(l => l.idempotencyKey === sentKey)).toBe(true);
});

test('PUB-14 retry after "not received" reuses the key', async ({ page }) => {
  const keys: string[] = []; await requestServer(page);
  await page.route(CREATE, route => { keys.push(route.request().headers()['idempotency-key']); return keys.length === 1 ? route.fulfill({ status: 502, json: {} }) : route.fulfill({ status: 201, json: submitted() }); });
  await page.route(RECONCILE, route => route.fulfill({ json: { state: 'NOT_FOUND' } }));
  await signIn(page); await toReview(page);
  await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'Submit Request' }).click();
  await expect(page.getByRole('alert')).toContainText('Request not sent');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page).toHaveURL(/incident-1$/); expect(keys).toHaveLength(2); expect(keys[0]).toBe(keys[1]);
});

test('PUB-14 offline says not sent; an unclear result survives an app restart', async ({ page, context }) => {
  await requestServer(page);
  await page.route(CREATE, route => route.abort('connectionreset'));
  let found = false;
  await page.route(RECONCILE, route => found ? route.fulfill({ json: { state: 'COMMITTED', result: submitted() } }) : route.abort());
  await signIn(page); await toReview(page); await page.getByRole('checkbox').check();
  await context.setOffline(true); await page.getByRole('button', { name: 'Submit Request' }).click();
  await expect(page.getByRole('alert')).toContainText('Request not sent');
  await context.setOffline(false); await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('alert')).toContainText('cannot confirm');
  await page.goto('/private/login'); await enterCode(page); await at(page, 'journey');
  await expect(page.getByText('We could not confirm your last request')).toBeVisible();
  found = true; await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page).toHaveURL(/incident-1$/);
});

test('PUB-14-03 duplicate warning allows a different patient with a new key', async ({ page }) => {
  const sent: { key: string; body: any }[] = []; await requestServer(page);
  await page.route(CREATE, route => { sent.push({ key: route.request().headers()['idempotency-key'], body: route.request().postDataJSON() });
    return sent.length === 1 ? route.fulfill({ status: 409, json: { code: 'POSSIBLE_DUPLICATE', existingIncidentId: 'incident-9' } }) : route.fulfill({ status: 201, json: submitted() }); });
  await signIn(page); await toReview(page);
  await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'Submit Request' }).click();
  await expect(page.getByRole('button', { name: 'View existing request' })).toBeVisible();
  await page.getByRole('button', { name: /different patient/ }).click(); await expect(page).toHaveURL(/incident-1$/);
  expect(sent[1].body.distinctPatientConfirmed).toBe(true); expect(sent[1].key).not.toBe(sent[0].key);
});

test('PUB-14-01 fare shows server ranges per patient and otherwise stays pending', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']); await context.setGeolocation({ latitude: 12.69, longitude: 79.97, accuracy: 10 });
  let body: any;
  await page.route('**/fare-estimates/preview', route => { body = route.request().postDataJSON(); return route.fulfill({ json: { needEstimates: [
    { clientNeedKey: 'patient-1', priceState: 'INDICATIVE_RANGE', currency: 'INR', minAmount: '1200.00', maxAmount: '1500.00', pricedOrganisationCount: 3, asOfUtc: '2026-11-11T06:00:00Z' },
    { clientNeedKey: 'patient-2', priceState: 'INDICATIVE_RANGE', currency: 'INR', minAmount: '1000.00', maxAmount: '1400.00', pricedOrganisationCount: 1 }] } }); });
  await signIn(page); await page.getByRole('button', { name: /Road Accident/ }).click();
  await page.getByRole('radio', { name: /Myself/ }).check(); await next(page);
  await page.getByRole('button', { name: 'Use my current location' }).click(); await expect(page.getByText('Location found')).toBeVisible();
  await next(page, 'Confirm pickup point');
  await page.getByRole('button', { name: 'One more patient' }).click();
  await page.locator('section', { has: page.getByRole('heading', { name: 'Patient 1' }) }).getByRole('radio', { name: /I can describe/ }).check();
  await page.getByLabel('What do you see?').fill('Private medical words');
  await page.getByRole('radio', { name: 'Type a hospital or address' }).check(); await page.getByLabel('Hospital name or address').fill('City Hospital');
  await next(page); await at(page, 'review');
  await expect(page.getByText('Indicative ₹1,200–₹1,500')).toBeVisible(); await expect(page.getByText(/3 currently eligible providers/)).toBeVisible();
  await expect(page.getByText('Fare estimate unavailable at this stage')).toHaveCount(1); // One provider is not a range.
  expect(JSON.stringify(body)).not.toMatch(/Private medical words|98765/);
});

test('PUB-15/16 lists only open offers per patient and confirms only on server status', async ({ page }) => {
  const server = await requestServer(page);
  const offer = (n: number, status: string) => ({ offerId: `o${n}`, organisationId: `org${n}`, providerLabel: `Test Provider ${n}`, status, inboxPersisted: true });
  server.rows = [{ bookingId: 'booking-1', clientNeedKey: 'patient-1', status: 'AWAITING_ACCEPTANCE', version: 3 }, { bookingId: 'booking-2', clientNeedKey: 'patient-2', status: 'NO_PROVIDER', version: 4 }];
  server.offers = { 'booking-1': [offer(1, 'SENT'), offer(1, 'SENT'), offer(2, 'SENT'), offer(3, 'DECLINED'), offer(4, 'CREATED'), { ...offer(5, 'SENT'), inboxPersisted: false }] };
  server.candidates = [{ organisationId: 'org7', providerLabel: 'Test Provider 7', capability: 'BLS', approximateArea: 'Chengalpattu', readinessVerified: true, eta: { minutes: 12, source: 'STRAIGHT_LINE', updatedAtUtc: '2026-11-11T06:00:00Z' } }];
  await page.route(CREATE, route => route.fulfill({ status: 201, json: submitted(2) }));
  await signIn(page); await toReview(page); await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'Submit Request' }).click();
  const one = page.getByRole('region', { name: 'Patient 1' }), two = page.getByRole('region', { name: 'Patient 2' });
  await expect(one).toContainText('Waiting for 2 providers');
  for (const n of [3, 4, 5]) await expect(one).not.toContainText(`Test Provider ${n}`);
  await expect(one).toContainText('Arrival estimate unavailable'); // Not a road ETA.
  await expect(two).toContainText('No suitable private ambulance confirmed');
  await expect(two.getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112');
  server.offers = {}; server.rows[0] = { ...server.rows[0], status: 'MATCHING', version: 5 };
  await page.getByRole('button', { name: 'Refresh status' }).click();
  await expect(one).toContainText('Finding other ambulances'); await expect(one).not.toContainText('Test Provider 1');
  server.rows[0] = { ...server.rows[0], status: 'CONFIRMED', version: 6 };
  await page.getByRole('button', { name: 'Refresh status' }).click(); await expect(one).toContainText('Ambulance confirmed');
  server.rows[0] = { ...server.rows[0], status: 'MATCHING', version: 5 }; // A late, older reply.
  await page.getByRole('button', { name: 'Refresh status' }).click(); await expect(page.getByRole('button', { name: 'Refresh status' })).toBeEnabled();
  await expect(one).toContainText('Ambulance confirmed');
});

test('PUB-16 marks old information, refreshes by itself, and returns after sign-in', async ({ page, context }) => {
  const server = await requestServer(page);
  await signIn(page);
  await page.goto('/private/request/incident-1'); await expect(page).toHaveURL(/session-expired$/);
  await page.getByRole('link', { name: 'Continue to verification' }).click(); await enterCode(page);
  await expect(page).toHaveURL(/\/private\/request\/incident-1$/); await expect(page.getByRole('heading', { name: 'Finding suitable providers' })).toBeVisible();
  server.rows = [{ ...server.rows[0], status: 'NO_PROVIDER', version: 3 }];
  await expect(page.getByRole('heading', { name: 'No suitable private ambulance confirmed' })).toBeVisible({ timeout: 13000 });
  await context.setOffline(true); await page.getByRole('button', { name: 'Refresh status' }).click();
  await expect(page.getByRole('alert')).toContainText('may be out of date');
});
