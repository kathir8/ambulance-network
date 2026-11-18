import { Routes } from '@angular/router';
import { EntryPage } from './entry/entry.page';
import { Component } from '@angular/core';
import { AuthPage } from './auth/auth.page';
import { JourneyPage } from './journey/journey.page';
import { privateGuard } from './auth/private.guard';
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
  { path: 'private/booking-for', component: BlankPage, canActivate: [privateGuard], data: { titleKey: 'title.private' } },
  { path: 'private/bookings', component: BlankPage, canActivate: [privateGuard], data: { titleKey: 'journey.myBookings' } },
  { path: 'private/account', component: BlankPage, canActivate: [privateGuard], data: { titleKey: 'journey.account' } },
  { path: 'privacy', component: BlankPage, data: { titleKey: 'title.privacy' } },
  { path: '**', redirectTo: '' },
];
