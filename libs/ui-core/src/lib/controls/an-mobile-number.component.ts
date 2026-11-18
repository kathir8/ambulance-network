import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { AbstractControl, ControlValueAccessor, NG_VALIDATORS, NG_VALUE_ACCESSOR, ValidationErrors, Validator } from '@angular/forms';

let nextMobileId = 0;
export const isValidMobileNumber = (value: string): boolean => /^[6-9][0-9]{9}$/.test(value);

/** Dedicated India mobile field; independent of generic input and dropdown controls. */
@Component({
  selector: 'an-mobile-number', standalone: true,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnMobileNumberComponent), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => AnMobileNumberComponent), multi: true },
  ],
  template: `
    <label [for]="inputId">{{ label() }}</label>
    <div class="phone-field">
      <span class="country"><svg aria-hidden="true" viewBox="0 0 24 16"><path fill="#f93" d="M0 0h24v5.33H0z"/><path fill="#fff" d="M0 5.33h24v5.34H0z"/><path fill="#138808" d="M0 10.67h24V16H0z"/><circle cx="12" cy="8" r="2" fill="none" stroke="#000080" stroke-width=".8"/></svg>{{ countryCode() }}</span>
      <input [id]="inputId" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="10" required
        [value]="value()" [disabled]="disabled()" [placeholder]="placeholder()"
        [attr.aria-invalid]="invalid()" [attr.aria-describedby]="errorId + (describedBy() ? ' ' + describedBy() : '')"
        (input)="update($event)" (blur)="blur()" />
    </div>
    <p [id]="errorId" class="error" aria-live="polite">@if (invalid()) { {{ errorText() }} }</p>
  `,
  styleUrl: './an-mobile-number.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnMobileNumberComponent implements ControlValueAccessor, Validator {
  readonly inputId = `an-mobile-${++nextMobileId}`;
  readonly errorId = `${this.inputId}-error`;
  readonly label = input.required<string>();
  readonly placeholder = input.required<string>();
  readonly errorText = input.required<string>();
  readonly countryCode = input.required<string>();
  readonly describedBy = input('');
  readonly showError = input(false);
  readonly value = signal('');
  readonly disabled = signal(false);
  private readonly touched = signal(false);
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};
  invalid(): boolean { return !this.disabled() && (this.touched() || this.showError()) && !isValidMobileNumber(this.value()); }
  writeValue(value: string | null): void { this.value.set(value ?? ''); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled.set(disabled); }
  validate(control: AbstractControl): ValidationErrors | null { return isValidMobileNumber(control.value ?? '') ? null : { mobileNumber: true }; }
  update(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = input.value.replace(/\D/g, '').slice(0, 10);
    this.value.set(input.value); this.onChange(input.value);
  }
  blur(): void { this.touched.set(true); this.onTouched(); }
}
