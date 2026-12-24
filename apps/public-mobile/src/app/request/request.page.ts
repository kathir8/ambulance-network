import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { AnButtonComponent } from 'ui-core';
import { AuthService } from '../auth/auth.service';
import { ApiFailure, ApiService } from '../booking/api.service';
import { IconComponent } from '../entry/icon.component';
import { LocaleService, TranslationKey, injectText } from '../entry/locale.service';
import { EmergencyHelpComponent } from '../shared/emergency-help.component';

interface Status { bookingId: string; status: string; version: number; clientNeedKey?: string; }
interface Offer { offerId: string; organisationId: string; providerLabel: string; status: string; inboxPersisted?: boolean; }
interface Candidate { organisationId: string; providerLabel: string; capability?: string; approximateArea?: string; readinessVerified?: boolean; eta?: { minutes: number; source: string; updatedAtUtc: string } | null; }
interface Booking extends Status { offers: Offer[]; candidates: Candidate[]; hadOffers: boolean; }

const REFRESH_MS = 10000;
const SEARCHING = ['SUBMITTED', 'MATCHING', 'AWAITING_ACCEPTANCE', 'REPLACEMENT_SEARCH'];
const NOT_FOUND = ['NO_PROVIDER', 'CLOSED_UNFULFILLED'];
const FINISHED = [...NOT_FOUND, 'COMPLETED', 'CANCELLED', 'ABANDONED'];
const COPY: Record<string, TranslationKey> = {
  SUBMITTED: 'request.submitted', MATCHING: 'request.matching', AWAITING_ACCEPTANCE: 'request.awaiting', AWAITING_QUOTES: 'request.awaitingQuotes', QUOTES_AVAILABLE: 'request.quotes',
  AWAITING_PROVIDER_CONFIRMATION: 'request.awaitingProvider', CONFIRMED: 'request.confirmed', EN_ROUTE_PICKUP: 'request.enRoute', AT_PICKUP: 'request.atPickup', PATIENT_ONBOARD: 'request.onboard',
  EN_ROUTE_DESTINATION: 'request.toDestination', AT_DESTINATION: 'request.atDestination', HANDOVER_COMPLETED: 'request.handover', COMPLETED: 'request.completed', REPLACEMENT_SEARCH: 'request.replacement',
  NO_PROVIDER: 'request.noProvider', CLOSED_UNFULFILLED: 'request.noProvider', CANCELLED: 'request.cancelled', CLINICAL_DIVERSION: 'request.diversion',
};

/** PUB-15 and PUB-16. Shows only what the server reports, separately for each patient's booking. */
@Component({
  standalone: true, imports: [IonContent, RouterLink, AnButtonComponent, IconComponent, EmergencyHelpComponent], styleUrls: ['../booking/booking.scss', './request.page.scss'],
  template: `<ion-content><div class="shell" [attr.lang]="locale.language()">
    <header><a anButton variant="icon" class="back" routerLink="/private/journey" [attr.aria-label]="t('entry.goBack')"><an-icon name="back" /></a><strong>{{ t('request.title') }}</strong></header>
    <main>
      @if (stale()) { <div class="alert" role="alert"><strong>{{ t('request.stale') }}</strong><p>{{ t('request.staleText') }}</p></div> }
      @if (failure(); as key) { <div class="alert" role="alert"><strong>{{ t(key) }}</strong></div> }
      @if (!bookings().length && !failure() && !stale()) { <p role="status">{{ t('request.loading') }}</p> }
      @for (booking of bookings(); track booking.bookingId) {
        <section class="booking" [attr.aria-label]="label(booking, $index)">
          <div class="card status" [class.good]="booking.status === 'CONFIRMED' && !stale()">@if (bookings().length > 1) { <span class="tag">{{ label(booking, $index) }}</span> }
            <h1 aria-live="polite">{{ copy(booking) }}</h1>
            @if (searching(booking)) { <p><strong>{{ t('request.notConfirmed') }}</strong></p> }
            <p class="caption">{{ t('request.reference', { id: booking.bookingId.slice(0, 8).toUpperCase() }) }}</p>
            @if (none(booking)) { <p>{{ t('request.noProviderText') }}</p>
              <div class="calls"><a anButton variant="emergency" href="tel:112"><an-icon name="phone" />{{ t('entry.call112') }}</a><a anButton variant="emergency" href="tel:108"><an-icon name="phone" />{{ t('entry.call108') }}</a></div>
              <p class="caption">{{ t('entry.whereThisServiceIsAvailable') }} (108). {{ t('entry.thisAppCannotConfirmTheCallConnectedOr') }}</p> }
          </div>
          @if (searching(booking) && booking.offers.length) {
            <div class="card"><h2>{{ t('request.providers') }}</h2><p class="caption">{{ booking.offers.length === 1 ? t('request.waitingOne') : t('request.waitingMany', { count: booking.offers.length }) }}</p>
              @for (offer of booking.offers; track offer.organisationId) { <div class="provider"><strong>{{ offer.providerLabel }}</strong><span class="tag">{{ t('request.sent') }}</span><p class="caption">{{ t('request.sentNote') }}</p></div> }</div>
          }
          @if (searching(booking) && booking.candidates.length) {
            <div class="card"><h2>{{ t('request.suitable') }}</h2><p class="caption">{{ t('request.suitableNote') }}</p>
              @for (candidate of booking.candidates; track candidate.organisationId) { <div class="provider"><strong>{{ candidate.providerLabel }}</strong>
                @if (candidate.capability) { <p>{{ t('request.capability', { capability: candidate.capability }) }}</p> }@if (candidate.approximateArea) { <p>{{ t('request.area', { area: candidate.approximateArea }) }}</p> }
                <p>{{ candidate.eta?.source === 'ROAD_ROUTE' ? t('request.eta', { minutes: candidate.eta!.minutes, time: clock(candidate.eta!.updatedAtUtc) }) : t('request.noEta') }}</p>
                <span class="tag" [class.good]="candidate.readinessVerified">{{ candidate.readinessVerified ? t('request.ready') : t('request.readyUnknown') }}</span></div> }</div>
          }
        </section>
      }
      @if (updatedAt()) { <p class="caption">{{ t('request.updated', { time: clock(updatedAt()) }) }}</p> }
      <button type="button" anButton variant="secondary" class="outline" [disabled]="busy()" (click)="refresh()">{{ t('request.refresh') }}</button>
      <an-emergency-help />
      <p class="caption">{{ t('auth.thisAppDoesNotDispatchGovernmentAmbulances') }}</p>
    </main></div></ion-content>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RequestPage {
  readonly locale = inject(LocaleService);
  readonly t = injectText();
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly incidentId = inject(ActivatedRoute).snapshot.paramMap.get('incidentId') ?? '';
  readonly bookings = signal<Booking[]>([]);
  readonly busy = signal(false);
  readonly stale = signal(false);
  readonly failure = signal<TranslationKey | ''>('');
  readonly updatedAt = signal(0);
  private readonly finished = computed(() => this.bookings().length > 0 && this.bookings().every(booking => FINISHED.includes(booking.status)));
  private active = false;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    const resume = () => { if (this.active && !document.hidden) void this.refresh(); };
    document.addEventListener('visibilitychange', resume); window.addEventListener('online', resume);
    inject(DestroyRef).onDestroy(() => { this.active = false; clearTimeout(this.timer); document.removeEventListener('visibilitychange', resume); window.removeEventListener('online', resume); });
    effect(() => {
      const url = `/private/request/${encodeURIComponent(this.incidentId)}`;
      if (this.auth.sessionExpiresAt() <= Date.now() && this.router.url === url) { this.bookings.set([]); this.auth.intendedRoute = url; void this.router.navigateByUrl('/private/session-expired', { replaceUrl: true }); }
    });
  }
  ionViewWillEnter(): void { this.active = true; void this.refresh(); }
  ionViewWillLeave(): void { this.active = false; clearTimeout(this.timer); }

  /** One request at a time, only while this page is visible, and never after every booking has finished. */
  async refresh(): Promise<void> {
    if (this.busy()) return;
    clearTimeout(this.timer); this.busy.set(true);
    try {
      const known = this.bookings();
      const list = await this.api.core<{ bookings?: Status[]; items?: Status[] }>('GET', `incidents/${encodeURIComponent(this.incidentId)}/bookings`);
      const rows = list.items ?? list.bookings;
      if (!Array.isArray(rows)) throw new ApiFailure('unknown');
      const next = await Promise.all(rows.map(row => this.detail(row, known.find(item => item.bookingId === row.bookingId))));
      this.bookings.set(next); this.updatedAt.set(Date.now()); this.stale.set(false); this.failure.set('');
    } catch (error) {
      if ([403, 404].includes((error as ApiFailure).status)) { this.bookings.set([]); this.failure.set('request.denied'); } else this.stale.set(true);
    } finally {
      this.busy.set(false);
      if (this.active && !document.hidden && !this.finished() && !this.failure()) this.timer = setTimeout(() => void this.refresh(), REFRESH_MS);
    }
  }
  private async detail(row: Status, previous?: Booking): Promise<Booking> {
    // A late reply must never move a booking backwards.
    if (previous && row.version < previous.version) return previous;
    if (!SEARCHING.includes(row.status)) return { ...row, offers: [], candidates: [], hadOffers: false };
    const path = `bookings/${encodeURIComponent(row.bookingId)}`;
    const items = async <T>(name: string): Promise<T[]> => { const reply = await this.api.core<{ items?: T[] }>('GET', `${path}/${name}`); return Array.isArray(reply.items) ? reply.items : []; };
    const [offers, candidates] = await Promise.all([items<Offer>('offers'), items<Candidate>('discovery')]);
    // Only offers waiting in a provider's inbox, once per organisation. Declined, expired and closed ones disappear.
    const open = offers.filter((offer, index) => offer.status === 'SENT' && offer.inboxPersisted !== false && offers.findIndex(other => other.organisationId === offer.organisationId && other.status === 'SENT') === index);
    const contacted = new Set(open.map(offer => offer.organisationId));
    return { ...row, offers: open, candidates: candidates.filter(candidate => !contacted.has(candidate.organisationId)).slice(0, 10), hadOffers: open.length > 0 || !!previous?.hadOffers };
  }
  searching(booking: Booking): boolean { return SEARCHING.includes(booking.status); }
  none(booking: Booking): boolean { return NOT_FOUND.includes(booking.status); }
  copy(booking: Booking): string {
    if (booking.status === 'MATCHING' && booking.hadOffers && !booking.offers.length) return this.t('request.findingOthers');
    return this.t(COPY[booking.status] ?? 'request.other');
  }
  label(booking: Booking, index: number): string { return this.t('booking.need.patient', { number: Number(/^patient-(\d+)$/.exec(booking.clientNeedKey ?? '')?.[1] ?? index + 1) }); }
  clock(value: number | string): string {
    const instant = typeof value === 'number' ? value : Date.parse(value);
    return Number.isFinite(instant) ? new Intl.DateTimeFormat('en-IN', { timeStyle: 'short' }).format(instant) : '';
  }
}
