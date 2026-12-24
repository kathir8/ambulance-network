import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AnButtonComponent } from 'ui-core';
import { AuthService } from '../auth/auth.service';
import { LocaleService, injectText } from '../entry/locale.service';
import { ApiService } from './api.service';
import { BookingDraftService, PICKUP_ZONE, Step, indianPhone, pickupInstant } from './booking-draft.service';
import { RequestService } from './request.service';
import { StepShellComponent } from './step-shell.component';

interface Estimate { clientNeedKey: string; priceState: string; currency?: string; minAmount?: string; maxAmount?: string; amount?: string; pricedOrganisationCount?: number; asOfUtc?: string; }
interface FareLine { text: string; detail: string; }

/** PUB-14. Submitting asks for an ambulance; it never confirms one. */
@Component({
  standalone: true, imports: [StepShellComponent, AnButtonComponent], styleUrl: './booking.scss',
  template: `<app-step-shell step="review" [heading]="t('booking.review.title')" [intro]="t('booking.review.intro')" [showContinue]="false" [busy]="request.locked()">
    @for (section of summary(); track section.step) {
      <section class="card"><div class="row"><h2>{{ section.title }}</h2>@if (!request.locked()) { <button type="button" anButton variant="text" (click)="edit(section.step)" [attr.aria-label]="t('booking.review.editLabel', { section: section.title })">{{ t('booking.review.edit') }}</button> }</div>
        <dl>@for (row of section.rows; track row[0]) { <div><dt>{{ row[0] }}</dt><dd>{{ row[1] }}</dd></div> }</dl></section>
    }
    <section class="card" aria-live="polite"><h2>{{ t('booking.fare.title') }}</h2>
      @if (fareBusy()) { <p>{{ t('booking.fare.loading') }}</p> } @else {
        @for (line of fares(); track $index) { <div>@if (fares().length > 1) { <span class="caption">{{ t('booking.need.patient', { number: $index + 1 }) }}</span> }<p><strong>{{ line.text }}</strong></p><p class="caption">{{ line.detail }}</p></div> }
      }
      <p class="caption">{{ t('booking.fare.payment') }}</p></section>
    <section class="card"><h2>{{ t('booking.notice.title') }}</h2><p>{{ t('booking.notice.text', { phone: sharedPhone() }) }}</p>
      <label class="check"><input type="checkbox" [checked]="draft.data().noticeAccepted" [disabled]="request.locked()" [attr.aria-invalid]="attempted() && !draft.data().noticeAccepted" (change)="accept($event)" /><span>{{ t('booking.notice.accept') }}</span></label>
      @if (attempted() && !draft.data().noticeAccepted) { <p class="error" role="alert">{{ t('booking.notice.required') }}</p> }</section>

    @switch (request.state()) {
      @case ('sending') { <p class="note" role="status">{{ t('booking.submit.sending') }}</p> }
      @case ('checking') { <p class="note" role="status">{{ t('booking.submit.checking') }}</p> }
      @case ('not-sent') { <div class="alert" role="alert"><strong>{{ t('booking.submit.notSent') }}</strong><p>{{ t('booking.submit.notSentText') }}</p></div> }
      @case ('unknown') { <div class="alert" role="alert"><strong>{{ t('booking.submit.unknown') }}</strong><p>{{ t('booking.submit.unknownText') }}</p></div> }
      @case ('rejected') { <div class="alert" role="alert"><strong>{{ t('booking.submit.rejected') }}</strong><p>{{ t('booking.submit.rejectedText') }}</p></div> }
      @case ('duplicate') {
        <div class="alert" role="alert"><strong>{{ t('booking.duplicate.title') }}</strong><p>{{ t('booking.duplicate.text') }}</p>
          @if (request.duplicateIncidentId()) { <button type="button" anButton variant="secondary" class="outline" (click)="open(request.duplicateIncidentId())">{{ t('booking.duplicate.view') }}</button> }
          <button type="button" anButton variant="text" (click)="submit(true)">{{ t('booking.duplicate.different') }}</button></div>
      }
    }
    @if (request.state() === 'unknown') { <button type="button" anButton variant="primary" (click)="check()">{{ t('booking.submit.checkAgain') }}</button> }
    @else if (request.state() !== 'duplicate') { <button type="button" anButton variant="primary" [disabled]="request.locked()" (click)="submit()">{{ request.state() === 'not-sent' ? t('booking.submit.retry') : t('booking.submit.action') }}</button> }
    <p class="caption">{{ t('booking.submit.notConfirmed') }}</p>
  </app-step-shell>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewPage {
  readonly draft = inject(BookingDraftService);
  readonly request = inject(RequestService);
  readonly t = injectText();
  readonly attempted = signal(false);
  readonly fareBusy = signal(false);
  private readonly estimates = signal<Estimate[]>([]);
  private readonly auth = inject(AuthService);
  private readonly locale = inject(LocaleService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private preview?: AbortController;
  constructor() { inject(DestroyRef).onDestroy(() => this.preview?.abort()); }

  readonly sharedPhone = computed(() => `+91\u00a0${this.draft.hospitalMode() ? indianPhone(this.draft.data().dutyPhone) ?? '' : this.auth.verifiedPhone()}`);
  readonly summary = computed<{ step: Step; title: string; rows: [string, string][] }[]>(() => {
    const d = this.draft.data(), hospital = this.draft.hospitalMode(), pickup = d.pickup;
    const pickupRows: [string, string][] = [[this.t('booking.review.place'), pickup?.addressText || (pickup?.point ? this.t('booking.review.gpsPickup') : '')]];
    if (hospital) pickupRows.push([this.t('booking.hospital.ward'), d.ward]);
    if (pickup?.landmark) pickupRows.push([this.t('booking.pickup.landmark'), pickup.landmark]);
    const patients: [string, string][] = [[this.t('booking.patients.count'), String(d.patientCount ?? '')]];
    if (d.situation.trim()) patients.push([this.t('booking.situation.label'), d.situation.trim()]);
    for (let index = 0; index < Math.min(d.patientCount ?? 0, 20); index++) patients.push([this.t('booking.need.patient', { number: index + 1 }), this.needText(index)]);
    if ((d.patientCount ?? 0) > 20) patients.push([this.t('booking.review.morePatients'), String(d.patientCount! - 20)]);
    const destination = d.destinationKind === 'place' ? d.destination?.name ?? '' : d.destinationKind === 'manual' ? d.destinationText : this.t('booking.destination.unknown');
    const last: Step = hospital ? 'transfer' : 'details';
    return [
      { step: hospital ? 'hospital' : 'pickup', title: this.t('booking.review.pickup'), rows: pickupRows },
      ...(hospital ? [{ step: 'duty-contact' as Step, title: this.t('booking.duty.title'), rows: [[d.dutyDepartment, `+91 ${indianPhone(d.dutyPhone) ?? ''}`], ...(d.backupPhone.trim() ? [[this.t('booking.duty.backup'), `+91 ${indianPhone(d.backupPhone) ?? ''}`]] : []), [this.t('booking.duty.creator'), `+91 ${this.auth.verifiedPhone()}`]] as [string, string][] }] : []),
      ...(this.draft.asksTiming() ? [{ step: 'timing' as Step, title: this.t('booking.review.when'), rows: [[this.t('booking.review.pickupTime'), this.when()]] as [string, string][] }] : []),
      { step: last, title: this.t('booking.review.patients'), rows: [...patients, [this.t('booking.destination.title'), destination],
        ...(hospital && d.acceptance ? [[this.t('booking.accept.title'), this.t('booking.accept.reported', { status: this.t(d.acceptance === 'CONFIRMED' ? 'booking.accept.confirmed' : d.acceptance === 'PENDING' ? 'booking.accept.pending' : 'booking.accept.unknown') })] as [string, string]] : [])] },
    ];
  });
  readonly fares = computed<FareLine[]>(() => Array.from({ length: Math.min(this.draft.data().patientCount ?? 0, 20) }, (_, index) => {
    const estimate = this.estimates().find(item => item?.clientNeedKey === `patient-${index + 1}`);
    const min = this.money(estimate?.minAmount, estimate?.currency), max = this.money(estimate?.maxAmount, estimate?.currency), single = this.money(estimate?.amount ?? estimate?.minAmount, estimate?.currency);
    const asOf = estimate?.asOfUtc && Number.isFinite(Date.parse(estimate.asOfUtc)) ? ` ${this.t('booking.fare.asOf', { time: this.time(Date.parse(estimate.asOfUtc)) })}` : '';
    if (estimate?.priceState === 'INDICATIVE_RANGE' && min && max && (estimate.pricedOrganisationCount ?? 0) >= 2) return { text: this.t('booking.fare.range', { min, max }), detail: this.t('booking.fare.rangeNote', { count: estimate.pricedOrganisationCount! }) + asOf };
    if (estimate?.priceState === 'INDICATIVE_SINGLE' && single) return { text: this.t('booking.fare.single', { amount: single }), detail: this.t('booking.fare.singleNote') + asOf };
    return { text: this.t('booking.fare.pending'), detail: this.t(this.draft.data().destinationKind === 'unknown' ? 'booking.fare.noDestination' : 'booking.fare.pendingNote') };
  }));

  ionViewWillEnter(): void { this.attempted.set(false); if (!this.request.locked()) { this.request.settle(); void this.loadFare(); } }
  ionViewWillLeave(): void { this.preview?.abort(); }
  accept(event: Event): void { this.draft.patch({ noticeAccepted: (event.target as HTMLInputElement).checked }); }
  edit(step: Step): void { this.request.settle(); void this.router.navigateByUrl(`/private/${step}`); }
  open(incidentId: string): void { void this.router.navigateByUrl(`/private/request/${encodeURIComponent(incidentId)}`, { replaceUrl: true }); }

  async submit(distinctPatient = false): Promise<void> {
    this.attempted.set(true);
    if (!this.draft.data().noticeAccepted) return;
    // A planned time can pass while this page is open.
    if (this.draft.asksTiming() && !this.draft.complete('timing')) { this.edit('timing'); return; }
    const incidentId = await this.request.submit(distinctPatient);
    if (incidentId) this.open(incidentId);
    else if (this.request.state() === 'unknown') await this.check();
  }
  async check(): Promise<void> {
    const result = await this.request.reconcile();
    if (result.incidentId) this.open(result.incidentId);
  }

  /** Read-only and optional: any failure just shows the estimate as unavailable. */
  private async loadFare(): Promise<void> {
    this.preview?.abort(); this.estimates.set([]);
    const d = this.draft.data();
    if (!d.pickup?.point || d.destinationKind === 'unknown' || !d.destinationKind) return;
    const preview = this.preview = new AbortController();
    this.fareBusy.set(true);
    try {
      const reply = await this.api.core<{ needEstimates?: Estimate[] }>('POST', 'fare-estimates/preview', this.draft.fareBody(), { signal: preview.signal });
      if (!preview.signal.aborted && Array.isArray(reply.needEstimates)) this.estimates.set(reply.needEstimates);
    } catch { /* The pending wording already covers this. */ }
    finally { if (this.preview === preview) this.fareBusy.set(false); }
  }
  private needText(index: number): string {
    const need = this.draft.need(index);
    if (need.source === 'clinician') return [this.t('booking.need.clinician'), need.category ? this.t(need.category === 'ALS' ? 'booking.need.als' : 'booking.need.bls') : '', need.note.trim()].filter(Boolean).join('\n');
    return need.source === 'observed' ? `${this.t('booking.need.observed')}\n${need.concern.trim()}` : this.t('booking.need.unsure');
  }
  private when(): string {
    const { date, time } = this.draft.data();
    return this.draft.scheduled() ? this.t('booking.review.scheduledAt', { time: this.time(pickupInstant(date, time)) }) : this.t('booking.timing.now');
  }
  private time(instant: number): string {
    return Number.isFinite(instant) ? new Intl.DateTimeFormat(this.locale.language() === 'ta' ? 'ta-IN' : 'en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: PICKUP_ZONE }).format(instant) : '';
  }
  private money(value?: string, currency = 'INR'): string {
    const amount = Number(value);
    if (!value || !Number.isFinite(amount) || amount <= 0) return '';
    try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 }).format(amount); } catch { return ''; }
  }
}
