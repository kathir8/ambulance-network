import { ChangeDetectionStrategy, Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AnButtonComponent, AnFieldComponent, AnListOption, AnNumberStepperComponent, AnOptionListComponent } from 'ui-core';
import { injectText } from '../entry/locale.service';
import { BookingDraftService, NeedSource, PatientNeed } from './booking-draft.service';

const PAGE = 5;

/** PUB-08-01/02 and PUB-09-01/02: count, what was seen, and each patient's own need and where it came from. */
@Component({
  selector: 'app-patient-needs', standalone: true, styleUrl: './booking.scss',
  imports: [FormsModule, AnButtonComponent, AnFieldComponent, AnNumberStepperComponent, AnOptionListComponent],
  template: `<section class="card">
      <an-number-stepper [label]="t('booking.patients.count')" [decreaseLabel]="t('booking.patients.fewer')" [increaseLabel]="t('booking.patients.more')" [errorText]="t('booking.patients.invalid')"
        [ngModel]="draft.data().patientCount" [ngModelOptions]="{ standalone: true }" (committed)="count($event)" />
      @if (discarding(); as pending) {
        <div class="alert" role="alertdialog" [attr.aria-label]="t('booking.patients.discardTitle')"><strong>{{ t('booking.patients.discardTitle') }}</strong><p>{{ t('booking.patients.discardText', { count: pending }) }}</p>
          <button type="button" anButton variant="secondary" class="outline" (click)="keep()">{{ t('booking.patients.keep') }}</button>
          <button type="button" anButton variant="text" (click)="discard()">{{ t('booking.patients.discard') }}</button></div>
      }
      <an-field [label]="t('booking.situation.label')" [hint]="t('booking.situation.hint')" [multiline]="true" [maxLength]="500" [value]="draft.data().situation" (valueChange)="draft.patch({ situation: $event })" />
    </section>
    @if (total() > 1) { <p class="note">{{ t('booking.patients.separate') }}</p> }
    @for (index of visible(); track index) {
      <section class="card">
        <h2>{{ total() > 1 ? t('booking.need.patient', { number: index + 1 }) : t('booking.need.title') }}</h2>
        <an-option-list [legend]="t('booking.need.question')" [options]="sources()" [value]="draft.need(index).source" (valueChange)="setSource(index, $event)" />
        @switch (draft.need(index).source) {
          @case ('clinician') {
            <an-option-list [legend]="t('booking.need.category')" [options]="categories()" [value]="draft.need(index).category || 'NOTE'" (valueChange)="setCategory(index, $event)" />
            <an-field [label]="t('booking.need.note')" [hint]="t('booking.need.noteHint')" [multiline]="true" [rows]="2" [maxLength]="300" [value]="draft.need(index).note" (valueChange)="draft.setNeed(index, { note: $event })"
              [error]="attempted() && !draft.needComplete(index) ? t('booking.need.noteRequired') : ''" />
          }
          @case ('observed') {
            <an-field [label]="t('booking.need.concern')" [hint]="t('booking.need.concernHint')" [multiline]="true" [rows]="2" [maxLength]="300" [value]="draft.need(index).concern" (valueChange)="draft.setNeed(index, { concern: $event })"
              [error]="attempted() && !draft.needComplete(index) ? t('booking.need.concernRequired') : ''" />
          }
          @case ('unsure') { <p class="caption">{{ t('booking.need.unsureNote') }}</p> }
          @default { @if (attempted()) { <p class="error" role="alert">{{ t('booking.need.required') }}</p> } }
        }
      </section>
    }
    @if (visible().length < total()) { <button type="button" anButton variant="secondary" class="outline" (click)="shown.set(shown() + more)">{{ t('booking.patients.showMore', { count: total() - visible().length }) }}</button> }
    <p class="warning">{{ t('booking.need.safety') }}</p>`,
  styles: [':host { display:flex; flex-direction:column; gap:16px; }'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientNeedsComponent {
  readonly attempted = input(false);
  readonly draft = inject(BookingDraftService);
  readonly t = injectText();
  readonly more = PAGE;
  readonly shown = signal(PAGE);
  readonly discarding = signal(0);
  private readonly pendingCount = signal<number | null>(null);
  private readonly stepper = viewChild.required(AnNumberStepperComponent);
  readonly total = computed(() => this.draft.data().patientCount ?? 0);
  readonly visible = computed(() => Array.from({ length: Math.min(this.total(), this.shown()) }, (_, index) => index));
  readonly sources = computed<AnListOption[]>(() => [
    { value: 'clinician', label: this.t('booking.need.clinician'), description: this.t('booking.need.clinicianHelp') },
    { value: 'observed', label: this.t('booking.need.observed'), description: this.t('booking.need.observedHelp') },
    { value: 'unsure', label: this.t('booking.need.unsure'), description: this.t('booking.need.unsureHelp') },
  ]);
  readonly categories = computed<AnListOption[]>(() => [
    { value: 'BLS', label: this.t('booking.need.bls') }, { value: 'ALS', label: this.t('booking.need.als') }, { value: 'NOTE', label: this.t('booking.need.other') },
  ]);

  count(value: number | null): void {
    const lost = value === null ? 0 : this.draft.entriesBeyond(value);
    if (lost) { this.pendingCount.set(value); this.discarding.set(lost); return; }
    this.discarding.set(0); this.draft.setCount(value);
  }
  keep(): void { this.discarding.set(0); this.stepper().writeValue(this.draft.data().patientCount); }
  discard(): void { this.discarding.set(0); this.draft.setCount(this.pendingCount()); }
  setSource(index: number, source: string): void { this.draft.setNeed(index, { source: source as NeedSource }); }
  setCategory(index: number, value: string): void { this.draft.setNeed(index, { category: value === 'NOTE' ? '' : value as PatientNeed['category'] }); }
}
