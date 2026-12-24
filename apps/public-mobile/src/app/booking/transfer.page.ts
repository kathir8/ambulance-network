import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AnFieldComponent, AnListOption, AnOptionListComponent } from 'ui-core';
import { injectText } from '../entry/locale.service';
import { BookingDraft, BookingDraftService } from './booking-draft.service';
import { DestinationComponent } from './destination.component';
import { PatientNeedsComponent } from './patient-needs.component';
import { StepShellComponent } from './step-shell.component';

/** PUB-13. Receiving-hospital acceptance is only ever what the user tells us. */
@Component({
  standalone: true, imports: [StepShellComponent, PatientNeedsComponent, DestinationComponent, AnOptionListComponent, AnFieldComponent], styleUrl: './booking.scss',
  template: `<app-step-shell step="transfer" [heading]="t('booking.transfer.title')" [intro]="t('booking.transfer.intro')" [canProceed]="check">
    <app-patient-needs [attempted]="attempted()" /><app-destination [attempted]="attempted()" />
    <section class="card">
      <an-option-list [legend]="t('booking.accept.question')" [options]="options()" [value]="draft.data().acceptance" (valueChange)="choose($event)" />
      @if (attempted() && !draft.data().acceptance) { <p class="error" role="alert">{{ t('booking.accept.required') }}</p> }
      @if (draft.data().acceptance === 'CONFIRMED') {
        <an-field [label]="t('booking.accept.by')" [maxLength]="150" [value]="draft.data().acceptedBy" (valueChange)="draft.patch({ acceptedBy: $event })" />
        <an-field type="datetime-local" [label]="t('booking.accept.at')" [maxLength]="null" [value]="draft.data().acceptedAt" (valueChange)="draft.patch({ acceptedAt: $event })" />
        <an-field [label]="t('booking.accept.reference')" [maxLength]="100" [value]="draft.data().acceptanceReference" (valueChange)="draft.patch({ acceptanceReference: $event })" />
      } @else if (draft.data().acceptance && draft.scheduled()) { <p class="warning">{{ t('booking.accept.pendingWarning') }}</p> }
      <p class="caption">{{ t('booking.accept.note') }}</p>
    </section>
  </app-step-shell>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransferPage {
  readonly draft = inject(BookingDraftService);
  readonly t = injectText();
  readonly attempted = signal(false);
  readonly options = computed<AnListOption[]>(() => [
    { value: 'CONFIRMED', label: this.t('booking.accept.confirmed') }, { value: 'PENDING', label: this.t('booking.accept.pending') }, { value: 'UNKNOWN', label: this.t('booking.accept.unknown') },
  ]);
  readonly check = () => { this.attempted.set(true); return this.draft.complete('transfer'); };
  choose(value: string): void { this.draft.patch({ acceptance: value as BookingDraft['acceptance'] }); }
}
