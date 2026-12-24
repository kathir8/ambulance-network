import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AnFieldComponent } from 'ui-core';
import { AuthService } from '../auth/auth.service';
import { injectText } from '../entry/locale.service';
import { BookingDraftService, indianPhone } from './booking-draft.service';
import { StepShellComponent } from './step-shell.component';

/** PUB-12. The duty number is separate from the signed-in number and is not verified by us. */
@Component({
  standalone: true, imports: [StepShellComponent, AnFieldComponent], styleUrl: './booking.scss',
  template: `<app-step-shell step="duty-contact" [heading]="t('booking.duty.title')" [intro]="t('booking.duty.intro')" [canProceed]="check">
    <div class="card">
      <an-field type="tel" inputMode="tel" [label]="t('booking.duty.phone')" [hint]="t('booking.duty.phoneHint')" [maxLength]="20" [value]="draft.data().dutyPhone" (valueChange)="draft.patch({ dutyPhone: $event })" [error]="attempted() && !valid(draft.data().dutyPhone) ? t('booking.duty.phoneInvalid') : ''" />
      <an-field [label]="t('booking.duty.department')" [hint]="t('booking.duty.departmentHint')" [maxLength]="100" [value]="draft.data().dutyDepartment" (valueChange)="draft.patch({ dutyDepartment: $event })" [error]="attempted() && !draft.data().dutyDepartment.trim() ? t('booking.duty.departmentRequired') : ''" />
      <an-field [label]="t('booking.duty.name')" [maxLength]="100" [value]="draft.data().dutyName" (valueChange)="draft.patch({ dutyName: $event })" />
      <span class="tag">{{ t('booking.duty.selfReported') }}</span>
    </div>
    <div class="card">
      <an-field type="tel" inputMode="tel" [label]="t('booking.duty.backup')" [maxLength]="20" [value]="draft.data().backupPhone" (valueChange)="draft.patch({ backupPhone: $event })" [error]="attempted() && draft.data().backupPhone.trim() && !valid(draft.data().backupPhone) ? t('booking.duty.phoneInvalid') : ''" />
      <an-field [label]="t('booking.duty.designation')" [hint]="t('booking.duty.designationHint')" [maxLength]="100" [value]="draft.data().designation" (valueChange)="draft.patch({ designation: $event })" />
    </div>
    <div class="card"><dl><div><dt>{{ t('booking.duty.creator') }}</dt><dd>+91 {{ auth.verifiedPhone() }}</dd></div></dl><p class="caption">{{ t('booking.duty.creatorNote') }}</p></div>
    <p class="note">{{ t('booking.duty.sharing') }}</p>
  </app-step-shell>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DutyContactPage {
  readonly draft = inject(BookingDraftService);
  readonly auth = inject(AuthService);
  readonly t = injectText();
  readonly attempted = signal(false);
  readonly check = () => { this.attempted.set(true); return this.draft.complete('duty-contact'); };
  valid(value: string): boolean { return !!indianPhone(value); }
}
