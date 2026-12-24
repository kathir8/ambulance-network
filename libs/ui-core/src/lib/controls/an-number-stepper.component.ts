import { ChangeDetectionStrategy, Component, ElementRef, forwardRef, input, output, signal, viewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

let nextStepperId = 0;

/**
 * Editable whole-number field with - and + buttons sharing one value.
 * Typing is committed on change/blur, so passing through "1" while entering "12" is not a real edit.
 * An invalid entry stays visible and is reported as null; it is never silently corrected.
 */
@Component({
  selector: 'an-number-stepper', standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnNumberStepperComponent), multi: true }],
  template: `
    <label [for]="inputId">{{ label() }}</label>
    <div class="stepper" [class.invalid]="invalid()">
      <button type="button" [attr.aria-label]="decreaseLabel()" [disabled]="disabled() || (value() ?? min()) <= min()" (click)="step(-1)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
      <input #field [id]="inputId" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" [value]="text()" [disabled]="disabled()"
        [attr.aria-invalid]="invalid()" [attr.aria-describedby]="errorId" (input)="text.set(field.value)" (change)="commit()" (blur)="onTouched()" />
      <button type="button" [attr.aria-label]="increaseLabel()" [disabled]="disabled() || (value() ?? 0) >= max()" (click)="step(1)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>
    </div>
    <p [id]="errorId" class="error" aria-live="polite">@if (invalid()) { {{ errorText() }} }</p>
  `,
  styles: [`
    :host { display:block; } label { display:block; font-size:14px; font-weight:600; margin-bottom:8px; }
    .stepper { display:flex; align-items:center; width:max-content; border:1px solid var(--an-control-border); border-radius:var(--an-radius); background:var(--an-surface); overflow:hidden; }
    .stepper.invalid { border-color:var(--an-error); } .stepper:focus-within { outline:2px solid var(--an-primary-strong); }
    button { width:52px; height:52px; display:grid; place-items:center; border:0; background:transparent; color:var(--an-primary-strong); cursor:pointer; } button:disabled { opacity:.35; cursor:default; }
    svg { width:22px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; }
    input { width:72px; height:52px; border:0; outline:0; text-align:center; font-size:20px; font-weight:700; color:var(--an-navy); background:none; }
    .error { margin:8px 0 0; font-size:12px; line-height:1.5; color:var(--an-error); } .error:empty { display:none; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnNumberStepperComponent implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly decreaseLabel = input.required<string>();
  readonly increaseLabel = input.required<string>();
  readonly errorText = input.required<string>();
  readonly min = input(1);
  readonly max = input(999);
  /** Fires with the committed value, or null when the entry is invalid. */
  readonly committed = output<number | null>();
  readonly inputId = `an-stepper-${++nextStepperId}`;
  readonly errorId = `${this.inputId}-error`;
  readonly text = signal('');
  readonly value = signal<number | null>(null);
  readonly disabled = signal(false);
  readonly invalid = signal(false);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private onChange: (value: number | null) => void = () => {};
  onTouched: () => void = () => {};

  writeValue(value: number | null): void {
    this.value.set(value);
    if (value !== null) { this.show(value); this.invalid.set(false); }
  }
  registerOnChange(fn: (value: number | null) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled.set(disabled); }

  step(delta: number): void {
    const next = Math.min(this.max(), Math.max(this.min(), (this.value() ?? this.min()) + delta));
    this.show(next); this.set(next);
  }
  commit(): void {
    const raw = this.text().trim();
    const parsed = /^\d+$/.test(raw) ? Number(raw) : NaN;
    this.set(parsed >= this.min() && parsed <= this.max() ? parsed : null);
  }
  private show(value: number): void {
    this.text.set(String(value));
    // The user may have typed without changing the bound string, so write the element directly too.
    const input = this.field?.()?.nativeElement;
    if (input) input.value = String(value);
  }
  private set(value: number | null): void {
    this.value.set(value); this.invalid.set(value === null);
    this.onChange(value); this.committed.emit(value);
  }
}
