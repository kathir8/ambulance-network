import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { injectText } from '../entry/locale.service';
import { BookingDraftService } from './booking-draft.service';
import { DestinationComponent } from './destination.component';
import { PatientNeedsComponent } from './patient-needs.component';
import { StepShellComponent } from './step-shell.component';

/** PUB-08 combined page: PUB-08-01/02, PUB-09-01/02 and PUB-10-01. */
@Component({
  standalone: true, imports: [StepShellComponent, PatientNeedsComponent, DestinationComponent], styleUrl: './booking.scss',
  template: `<app-step-shell step="details" [heading]="t('booking.details.title')" [intro]="t('booking.details.intro')" [canProceed]="check">
    <div class="card"><div class="row"><div><span class="caption">{{ t('booking.details.from') }}</span><p>{{ from() }}</p></div></div></div>
    <app-patient-needs [attempted]="attempted()" /><app-destination [attempted]="attempted()" />
  </app-step-shell>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetailsPage {
  readonly draft = inject(BookingDraftService);
  readonly t = injectText();
  readonly attempted = signal(false);
  readonly from = computed(() => {
    const pickup = this.draft.data().pickup;
    return [pickup?.addressText || (pickup?.point ? this.t('booking.review.gpsPickup') : ''), pickup?.landmark].filter(Boolean).join(' · ');
  });
  readonly check = () => { this.attempted.set(true); return this.draft.complete('details'); };
}
