import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AnFieldComponent, AnListOption, AnOptionListComponent } from 'ui-core';
import { injectText } from '../entry/locale.service';
import { BookingDraft, BookingDraftService, PICKUP_ZONE } from './booking-draft.service';
import { StepShellComponent } from './step-shell.component';

/** PUB-10-02. Times are entered and shown in India time, whatever the phone is set to. */
@Component({
  standalone: true, imports: [StepShellComponent, AnOptionListComponent, AnFieldComponent], styleUrl: './booking.scss',
  template: `<app-step-shell step="timing" [heading]="t('booking.timing.title')" [canProceed]="check">
    @if (!plannedOnly()) {
      <an-option-list [legend]="t('booking.timing.title')" [hideLegend]="true" [options]="options()" [value]="draft.data().timing" (valueChange)="choose($event)" />
      @if (attempted() && !draft.data().timing) { <p class="error" role="alert">{{ t('booking.timing.required') }}</p> }
    }
    @if (draft.scheduled()) {
      <div class="card">
        <div class="two"><an-field type="date" [label]="t('booking.timing.date')" [min]="today()" [maxLength]="null" [value]="draft.data().date" (valueChange)="draft.patch({ date: $event })" />
          <an-field type="time" [label]="t('booking.timing.time')" [maxLength]="null" [value]="draft.data().time" (valueChange)="draft.patch({ time: $event })" /></div>
        <p class="caption">{{ t('booking.timing.zone') }}</p>
        @if (attempted() && !draft.scheduleValid()) { <p class="error" role="alert">{{ t('booking.timing.future') }}</p> }
      </div>
      <p class="note">{{ t('booking.timing.plannedNote') }}</p>
    }
  </app-step-shell>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimingPage {
  readonly draft = inject(BookingDraftService);
  readonly t = injectText();
  readonly attempted = signal(false);
  readonly plannedOnly = computed(() => this.draft.data().journey === 'scheduled-transport');
  readonly options = computed<AnListOption[]>(() => [
    { value: 'immediate', label: this.t('booking.timing.now'), description: this.t('booking.timing.nowHelp') },
    { value: 'scheduled', label: this.t('booking.timing.later'), description: this.t('booking.timing.laterHelp') },
  ]);
  readonly check = () => { this.attempted.set(true); return this.draft.complete('timing'); };
  today(): string { return new Intl.DateTimeFormat('en-CA', { timeZone: PICKUP_ZONE }).format(new Date()); }
  choose(value: string): void { this.draft.patch({ timing: value as BookingDraft['timing'] }); }
}
