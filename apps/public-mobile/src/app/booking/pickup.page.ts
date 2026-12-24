import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AnFieldComponent } from 'ui-core';
import { injectText } from '../entry/locale.service';
import { BookingDraftService } from './booking-draft.service';
import { LocationFixComponent } from './location-fix.component';
import { StepShellComponent } from './step-shell.component';

/** PUB-07. A device location or a typed address, always confirmed by the user. */
@Component({
  standalone: true, imports: [StepShellComponent, LocationFixComponent, AnFieldComponent], styleUrl: './booking.scss',
  template: `<app-step-shell step="pickup" [heading]="t('booking.pickup.title')" [intro]="t('booking.pickup.intro')" [action]="t('booking.pickup.confirm')" [canProceed]="confirm">
    <app-location-fix [heading]="t('booking.pickup.current')" [explanation]="t('booking.pickup.currentHelp')" [fix]="draft.data().fix" (changed)="draft.editPickup({ fix: $event })" />
    <div class="card">
      <h2>{{ t('booking.pickup.address') }}</h2><p class="caption">{{ t('booking.pickup.addressHelp') }}</p>
      <an-field [label]="t('booking.pickup.addressLabel')" [multiline]="true" [rows]="2" [maxLength]="300" [value]="draft.data().address" (valueChange)="draft.editPickup({ address: $event })" [error]="attempted() && !usable() ? t('booking.pickup.required') : ''" />
      <an-field [label]="t('booking.pickup.landmark')" [hint]="t('booking.pickup.landmarkHint')" [maxLength]="200" [value]="draft.data().landmark" (valueChange)="draft.editPickup({ landmark: $event })" />
    </div>
    <p class="note">{{ t('booking.pickup.noMap') }}</p>
  </app-step-shell>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PickupPage {
  readonly draft = inject(BookingDraftService);
  readonly t = injectText();
  readonly attempted = signal(false);
  readonly usable = computed(() => !!this.draft.data().fix || this.draft.data().address.trim().length >= 5);
  readonly confirm = () => {
    this.attempted.set(true);
    if (!this.usable()) return false;
    const { fix, address, landmark } = this.draft.data();
    this.draft.confirmPickup({
      point: fix?.point ?? null, addressText: address.trim(), landmark: landmark.trim(), confirmedAtUtc: new Date().toISOString(),
      locationSource: fix ? 'USER_CONFIRMED_GPS' : 'USER_CONFIRMED_MANUAL', ...(fix ? { accuracyM: Math.round(fix.accuracyM) } : {}),
    });
    return true;
  };
}
