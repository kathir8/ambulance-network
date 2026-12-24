import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AnListOption, AnOptionListComponent } from 'ui-core';
import { injectText } from '../entry/locale.service';
import { BookingDraft, BookingDraftService } from './booking-draft.service';
import { StepShellComponent } from './step-shell.component';

/** PUB-06. Choosing a hospital never implies the user works there. */
@Component({
  standalone: true, imports: [StepShellComponent, AnOptionListComponent], styleUrl: './booking.scss',
  template: `<app-step-shell step="booking-for" [heading]="t('booking.for.title')" [intro]="t('booking.for.intro')" [canProceed]="check">
    <an-option-list [legend]="t('booking.for.title')" [hideLegend]="true" [options]="options()" [value]="draft.data().bookingFor" (valueChange)="choose($event)" />
    @if (draft.hospitalMode()) { <p class="note">{{ t('booking.for.hospitalNote') }}</p> }
    @if (attempted() && !draft.data().bookingFor) { <p class="error" role="alert">{{ t('booking.for.required') }}</p> }
  </app-step-shell>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingForPage {
  readonly draft = inject(BookingDraftService);
  readonly t = injectText();
  readonly attempted = signal(false);
  readonly options = computed<AnListOption[]>(() => {
    const people: AnListOption[] = [
      { value: 'self', label: this.t('booking.for.self'), description: this.t('booking.for.selfHelp') },
      { value: 'other', label: this.t('booking.for.other'), description: this.t('booking.for.otherHelp') },
    ];
    const hospital: AnListOption = { value: 'hospital', label: this.t('booking.for.hospital'), description: this.t('booking.for.hospitalHelp') };
    return this.draft.data().journey === 'hospital-transfer' ? [hospital, ...people] : [...people, hospital];
  });
  readonly check = () => { this.attempted.set(true); return this.draft.complete('booking-for'); };
  choose(value: string): void {
    const wasHospital = this.draft.hospitalMode();
    this.draft.patch({ bookingFor: value as BookingDraft['bookingFor'] });
    // The two paths collect pickup differently, so a pickup from one is not valid in the other.
    if (wasHospital !== this.draft.hospitalMode()) this.draft.editPickup({ fix: null, address: '', landmark: '', hospital: null, hospitalManual: false, hospitalName: '' });
  }
}
