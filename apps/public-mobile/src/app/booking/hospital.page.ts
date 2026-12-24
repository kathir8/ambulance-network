import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AnButtonComponent, AnFieldComponent } from 'ui-core';
import { injectText } from '../entry/locale.service';
import { BookingDraftService } from './booking-draft.service';
import { HospitalSearchComponent } from './hospital-search.component';
import { LocationFixComponent } from './location-fix.component';
import { StepShellComponent } from './step-shell.component';

/** PUB-11. A listed or typed hospital; neither says anything about who is booking. */
@Component({
  standalone: true, imports: [StepShellComponent, HospitalSearchComponent, LocationFixComponent, AnButtonComponent, AnFieldComponent], styleUrl: './booking.scss',
  template: `<app-step-shell step="hospital" [heading]="t('booking.hospital.title')" [intro]="t('booking.hospital.intro')" [action]="t('booking.pickup.confirm')" [canProceed]="confirm">
    <div class="card">
      @if (draft.data().hospital; as hospital) {
        <h2>{{ hospital.name }}</h2>@if (hospital.address) { <p>{{ hospital.address }}</p> }
        <span class="tag" [class.good]="hospital.verified">{{ hospital.verified ? t('booking.hospital.verified') : t('booking.hospital.unverified') }}</span>
        <button type="button" anButton variant="text" (click)="draft.editPickup({ hospital: null })">{{ t('booking.hospital.change') }}</button>
      } @else if (draft.data().hospitalManual) {
        <an-field [label]="t('booking.hospital.name')" [maxLength]="150" [value]="draft.data().hospitalName" (valueChange)="draft.editPickup({ hospitalName: $event })" [error]="attempted() && !named() ? t('booking.hospital.nameRequired') : ''" />
        <an-field [label]="t('booking.hospital.address')" [multiline]="true" [rows]="2" [maxLength]="300" [value]="draft.data().address" (valueChange)="draft.editPickup({ address: $event })" [error]="attempted() && !located() ? t('booking.pickup.required') : ''" />
        <span class="tag">{{ t('booking.hospital.unverified') }}</span>
        <button type="button" anButton variant="text" (click)="draft.editPickup({ hospitalManual: false })">{{ t('booking.hospital.useSearch') }}</button>
      } @else {
        <app-hospital-search (chosen)="draft.editPickup({ hospital: $event, fix: null, address: '' })" />
        <button type="button" anButton variant="secondary" class="outline" (click)="draft.editPickup({ hospitalManual: true })">{{ t('booking.hospital.manual') }}</button>
        @if (attempted()) { <p class="error" role="alert">{{ t('booking.hospital.required') }}</p> }
      }
      <p class="caption">{{ t('booking.hospital.staffNote') }}</p>
    </div>
    @if (!draft.data().hospital && draft.data().hospitalManual) { <app-location-fix [heading]="t('booking.hospital.locate')" [explanation]="t('booking.hospital.locateHelp')" [fix]="draft.data().fix" (changed)="draft.editPickup({ fix: $event })" /> }
    <div class="card">
      <an-field [label]="t('booking.hospital.ward')" [hint]="t('booking.hospital.wardHint')" [maxLength]="150" [value]="draft.data().ward" (valueChange)="draft.patch({ ward: $event })" [error]="attempted() && !draft.data().ward.trim() ? t('booking.hospital.wardRequired') : ''" />
      <an-field [label]="t('booking.pickup.landmark')" [maxLength]="200" [value]="draft.data().landmark" (valueChange)="draft.editPickup({ landmark: $event })" />
    </div>
  </app-step-shell>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HospitalPage {
  readonly draft = inject(BookingDraftService);
  readonly t = injectText();
  readonly attempted = signal(false);
  readonly named = computed(() => this.draft.data().hospitalName.trim().length >= 3);
  readonly located = computed(() => !!this.draft.data().fix || this.draft.data().address.trim().length >= 5);
  readonly confirm = () => {
    this.attempted.set(true);
    const { hospital, hospitalManual, hospitalName, address, landmark, fix, ward } = this.draft.data();
    if (!(hospital || (hospitalManual && this.named() && this.located())) || !ward.trim()) return false;
    this.draft.confirmPickup({
      point: hospital ? hospital.point ?? null : fix?.point ?? null, landmark: landmark.trim(), confirmedAtUtc: new Date().toISOString(),
      addressText: (hospital ? [hospital.name, hospital.address] : [hospitalName.trim(), address.trim()]).filter(Boolean).join(', '),
      locationSource: hospital ? 'USER_CONFIRMED_DIRECTORY' : fix ? 'USER_CONFIRMED_GPS' : 'USER_CONFIRMED_MANUAL', ...(!hospital && fix ? { accuracyM: Math.round(fix.accuracyM) } : {}),
    });
    return true;
  };
}
