import { Routes } from '@angular/router';
import { EntryPage } from './entry/entry.page';
import { Component } from '@angular/core';
import { AuthPage } from './auth/auth.page';
import { JourneyPage } from './journey/journey.page';
import { privateGuard } from './auth/private.guard';
import { stepGuard } from './booking/step.guard';
@Component({ standalone: true, template: '' })
export class BlankPage {}
export const routes: Routes = [
  // These small emergency-entry screens are bundled together so navigation needs no network.
  { path: '', pathMatch: 'full', component: EntryPage, data: { screen: 'entry', titleKey: 'title.language' } },
  { path: 'home', component: EntryPage, data: { screen: 'home', titleKey: 'title.home' } },
  { path: 'government-help', component: EntryPage, data: { screen: 'help', titleKey: 'title.help' } },
  { path: 'private/login', component: AuthPage, data: { screen: 'login', titleKey: 'title.login' } },
  { path: 'private/otp', component: AuthPage, data: { screen: 'otp', titleKey: 'title.otp' } },
  { path: 'private/session-expired', component: AuthPage, data: { screen: 'session', titleKey: 'title.session' } },
  { path: 'private/journey', component: JourneyPage, canActivate: [privateGuard], data: { titleKey: 'title.journey' } },
  // Booking steps load on demand; the emergency screens above stay in the first bundle.
  { path: 'private/booking-for', loadComponent: () => import('./booking/booking-for.page').then(m => m.BookingForPage), canActivate: [privateGuard, stepGuard], data: { step: 'booking-for', titleKey: 'booking.for.title' } },
  { path: 'private/pickup', loadComponent: () => import('./booking/pickup.page').then(m => m.PickupPage), canActivate: [privateGuard, stepGuard], data: { step: 'pickup', titleKey: 'booking.pickup.title' } },
  { path: 'private/timing', loadComponent: () => import('./booking/timing.page').then(m => m.TimingPage), canActivate: [privateGuard, stepGuard], data: { step: 'timing', titleKey: 'booking.timing.title' } },
  { path: 'private/details', loadComponent: () => import('./booking/details.page').then(m => m.DetailsPage), canActivate: [privateGuard, stepGuard], data: { step: 'details', titleKey: 'booking.details.title' } },
  { path: 'private/hospital', loadComponent: () => import('./booking/hospital.page').then(m => m.HospitalPage), canActivate: [privateGuard, stepGuard], data: { step: 'hospital', titleKey: 'booking.hospital.title' } },
  { path: 'private/duty-contact', loadComponent: () => import('./booking/duty-contact.page').then(m => m.DutyContactPage), canActivate: [privateGuard, stepGuard], data: { step: 'duty-contact', titleKey: 'booking.duty.title' } },
  { path: 'private/transfer', loadComponent: () => import('./booking/transfer.page').then(m => m.TransferPage), canActivate: [privateGuard, stepGuard], data: { step: 'transfer', titleKey: 'booking.transfer.title' } },
  { path: 'private/review', loadComponent: () => import('./booking/review.page').then(m => m.ReviewPage), canActivate: [privateGuard, stepGuard], data: { step: 'review', titleKey: 'booking.review.title' } },
  { path: 'private/request/:incidentId', loadComponent: () => import('./request/request.page').then(m => m.RequestPage), canActivate: [privateGuard], data: { titleKey: 'request.title' } },
  { path: 'private/bookings', component: BlankPage, canActivate: [privateGuard], data: { titleKey: 'journey.myBookings' } },
  { path: 'private/account', component: BlankPage, canActivate: [privateGuard], data: { titleKey: 'journey.account' } },
  { path: 'privacy', component: BlankPage, data: { titleKey: 'title.privacy' } },
  { path: '**', redirectTo: '' },
];
