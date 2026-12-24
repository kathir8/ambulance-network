import { test, expect } from '@playwright/test';
import { at, enterCode, next, signIn, toDetails, toReview } from './helpers';

test('PUB-06 needs a choice, puts hospital first for transfers and never claims staff status', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: /Hospital Transfer/ }).click();
  await next(page);
  await expect(page.getByRole('alert')).toHaveText('Choose who this booking is for.');
  await expect(page.getByRole('radio').first()).toHaveAccessibleName(/On behalf of a hospital/);
  await page.getByRole('radio', { name: /On behalf of a hospital/ }).check();
  await expect(page.locator('app-step-shell .note')).toContainText('does not verify you as hospital staff');
  await next(page); await at(page, 'hospital');
});

test('booking steps cannot be skipped by link', async ({ page }) => {
  await signIn(page);
  await page.evaluate(() => { history.pushState({}, '', '/private/review'); dispatchEvent(new PopStateEvent('popstate')); });
  await at(page, 'journey');
  await page.getByRole('button', { name: /Road Accident/ }).click();
  await page.evaluate(() => { history.pushState({}, '', '/private/review'); dispatchEvent(new PopStateEvent('popstate')); });
  await expect(page).toHaveURL(/booking-for/);
});

test('PUB-07 uses GPS only on tap, shows accuracy, and falls back when permission is denied', async ({ page, context }) => {
  await signIn(page);
  await page.getByRole('button', { name: /Road Accident/ }).click();
  await page.getByRole('radio', { name: /Myself/ }).check(); await next(page);
  await next(page, 'Confirm pickup point');
  await expect(page.getByLabel('Village, street or area')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Village, street or area')).toBeFocused();
  await page.getByRole('button', { name: 'Use my current location' }).click();
  await expect(page.getByRole('alert')).toContainText('Location permission is off');
  await context.grantPermissions(['geolocation']); await context.setGeolocation({ latitude: 12.69, longitude: 79.97, accuracy: 24 });
  await page.getByRole('button', { name: 'Use my current location' }).click();
  await expect(page.locator('app-location-fix')).toContainText('Accurate to about 24 m');
  await next(page, 'Confirm pickup point'); await at(page, 'details');
});

test('PUB-08/09 count editing keeps patient details safe and never assigns a category', async ({ page }) => {
  await signIn(page); await toDetails(page); await at(page, 'details');
  const count = page.getByLabel('Patients who need transport');
  for (const bad of ['0', '', '1.5', '-2']) { await count.fill(bad); await count.blur(); await expect(count).toHaveAttribute('aria-invalid', 'true'); await expect(count).toHaveValue(bad); }
  await count.fill('3'); await count.blur();
  await expect(page.getByRole('heading', { name: /^Patient \d$/ })).toHaveCount(3);
  const third = page.locator('section', { has: page.getByRole('heading', { name: 'Patient 3' }) });
  await expect(third.getByRole('radio', { name: /I'm not sure/ })).toBeChecked();
  await third.getByRole('radio', { name: /A doctor or nurse/ }).check();
  await third.getByRole('radio', { name: /ALS/ }).check();
  await page.getByRole('button', { name: 'One fewer patient' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('1 patient');
  await page.getByRole('button', { name: 'Keep details' }).click();
  await expect(count).toHaveValue('3'); await expect(third.getByRole('radio', { name: /ALS/ })).toBeChecked();
  await page.getByRole('button', { name: 'One fewer patient' }).click();
  await page.getByRole('button', { name: 'Remove details' }).click();
  await expect(count).toHaveValue('2'); await expect(third).toHaveCount(0);
  await next(page); await at(page, 'details');
  await expect(page.getByRole('alert').first()).toContainText('Choose what you know');
});

test('PUB-10-01 nearby hospitals use the confirmed pickup, and changing pickup clears the choice', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']); await context.setGeolocation({ latitude: 12.92, longitude: 80.12, accuracy: 10 });
  const bodies: any[] = [];
  await page.route('**/api/registry/v1/hospitals/nearby-search', route => { bodies.push(route.request().postDataJSON()); return route.fulfill({ json: { items: [{ hospitalId: 'h1', name: 'Test Hospital One', address: 'Tambaram', verified: true, distanceM: 2400, distanceKind: 'STRAIGHT_LINE' }] } }); });
  await signIn(page);
  await page.getByRole('button', { name: /Road Accident/ }).click();
  await page.getByRole('radio', { name: /Myself/ }).check(); await next(page);
  await page.getByRole('button', { name: 'Use my current location' }).click();
  await expect(page.locator('app-location-fix')).toContainText('Location found');
  await next(page, 'Confirm pickup point'); await at(page, 'details');
  await context.setGeolocation({ latitude: 12.97, longitude: 80.22, accuracy: 10 }); // The phone moves; the pickup does not.
  await page.getByRole('radio', { name: 'Choose a hospital' }).check();
  await page.getByRole('button', { name: /near the pickup point/ }).click();
  await expect(page.locator('.result')).toContainText('2.4 km in a straight line, not by road');
  expect(bodies[0].pickup.point).toEqual({ lat: 12.92, lon: 80.12 });
  await page.locator('.result').click();
  await expect(page.getByText('Selected: Test Hospital One')).toBeVisible();
  await page.locator('app-step-shell:visible').getByRole('button', { name: 'Go back' }).click(); await at(page, 'pickup');
  await page.getByRole('button', { name: 'Update location' }).click();
  await expect(page.locator('app-location-fix:visible')).toContainText('12.97000');
  await next(page, 'Confirm pickup point'); await at(page, 'details');
  await expect(page.getByText('The pickup point changed')).toBeVisible();
  await expect(page.locator('.result')).toHaveCount(0);
});

test('PUB-10-02 planned journeys need a future India time and a destination', async ({ page }) => {
  await signIn(page); await toDetails(page, 'Scheduled Transport'); await at(page, 'timing');
  await page.getByLabel('Pickup date', { exact: true }).fill('2020-01-01'); await page.getByLabel('Pickup time', { exact: true }).fill('09:30');
  await next(page); await expect(page.getByRole('alert')).toContainText('in the future');
  await page.getByLabel('Pickup date', { exact: true }).fill('2031-05-06'); await next(page); await at(page, 'details');
  await expect(page.getByRole('radio', { name: 'Destination not known yet' })).toHaveCount(0);
  await page.getByRole('radio', { name: /I'm not sure/ }).check();
  await page.getByRole('radio', { name: 'Type a hospital or address' }).check();
  await page.getByLabel('Hospital name or address').fill('City Hospital, Chennai');
  await next(page); await at(page, 'review');
  await expect(page.locator('app-step-shell:visible')).toHaveCount(1);
  await expect(page.locator('app-step-shell:visible')).toContainText(/6 May 2031.*9:30.*India time/);
});

test('PUB-11 to 13 hospital path sends separate creator, duty contact and self-reported acceptance', async ({ page }) => {
  await page.route('**/api/registry/v1/hospitals/search**', route => route.fulfill({ status: 503, json: {} }));
  let body: any;
  await page.route('**/api/coordination/v1/incidents/requests', route => { body = route.request().postDataJSON(); return route.fulfill({ status: 422, json: { code: 'TEST_STOP' } }); });
  await signIn(page);
  await page.getByRole('button', { name: /Hospital Transfer/ }).click();
  await page.getByRole('radio', { name: /On behalf of a hospital/ }).check(); await next(page);
  await page.getByLabel('Search hospitals').fill('gov');
  await expect(page.getByText('The hospital list is not available now')).toBeVisible();
  await page.getByRole('button', { name: 'My hospital is not listed' }).click();
  await page.getByLabel('Hospital name').fill('Village Clinic'); await page.getByLabel('Hospital address or area').fill('Bus stand road, Hosur');
  await page.getByLabel('Ward and entrance').fill('Ward 3, Gate 2');
  await expect(page.getByText('Hospital listing not verified')).toBeVisible();
  await next(page, 'Confirm pickup point'); await at(page, 'duty-contact');
  await page.getByLabel('Duty phone number').fill('12345'); await next(page);
  await expect(page.getByLabel('Duty phone number')).toBeFocused();
  await page.getByLabel('Duty phone number').fill('044-2222 3333'); await page.getByLabel('Department or desk').fill('Emergency desk');
  await expect(page.locator('app-step-shell:visible')).toContainText('+91 9876543210');
  await next(page); await at(page, 'timing');
  await page.getByRole('radio', { name: /At a planned time/ }).check();
  await page.getByLabel('Pickup date', { exact: true }).fill('2031-05-06'); await page.getByLabel('Pickup time', { exact: true }).fill('09:30');
  await next(page); await at(page, 'transfer');
  await page.getByRole('radio', { name: /A doctor or nurse/ }).check(); await page.getByRole('radio', { name: /ALS/ }).check();
  await page.getByRole('radio', { name: 'Type a hospital or address' }).check(); await page.getByLabel('Hospital name or address').fill('City Hospital');
  await page.getByRole('radio', { name: 'Yes, they agreed' }).check();
  await next(page); await at(page, 'review');
  await expect(page.getByText('Yes, they agreed (reported by you)')).toBeVisible();
  await expect(page.getByText('can see and call +91 4422223333')).toBeVisible();
  await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'Submit Request' }).click();
  await expect(page.getByRole('alert')).toContainText('No booking was made');
  expect(body).toMatchObject({ journeyMode: 'HOSPITAL_ASSISTED_SCHEDULED', schedule: { localDateTime: '2031-05-06T09:30:00', timeZone: 'Asia/Kolkata' }, contactSharingNoticeAccepted: true,
    patients: [{ clientNeedKey: 'patient-1', requirementSource: 'CLINICIAN_PRESCRIBED', category: 'ALS' }], destination: { kind: 'MANUAL', label: 'City Hospital' },
    hospital: { pickupHospitalName: 'Village Clinic', wardOrGate: 'Ward 3, Gate 2', dutyContact: { phone: '+914422223333', department: 'Emergency desk' }, receivingAcceptance: { status: 'CONFIRMED', source: 'CREATOR_REPORTED' } } });
  expect(JSON.stringify(body)).not.toContain('9876543210'); // The creator comes from the session, never the request body.
});

test('unsent details are dropped when the session ends', async ({ page }) => {
  await signIn(page, 'en', 6000); await toReview(page);
  await expect(page).toHaveURL(/session-expired$/, { timeout: 9000 });
  await page.getByRole('link', { name: 'Continue to verification' }).click();
  await enterCode(page); await at(page, 'journey');
  await page.getByRole('button', { name: /Road Accident/ }).click();
  await expect(page.getByRole('radio', { name: /Family or someone else/ })).not.toBeChecked();
});
