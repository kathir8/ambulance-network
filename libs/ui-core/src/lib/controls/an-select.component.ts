import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, forwardRef, Input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
export interface AnOption { readonly label: string; readonly value: string; }
let nextSelectId = 0;
@Component({
  selector: 'an-select', standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnSelectComponent), multi: true }],
  template: `
    <label [for]="id">{{ label }}</label>
    <select [id]="id" [value]="value" [disabled]="disabled"
      (change)="selectionChanged($event)" (blur)="onTouched()">
      <option value="">{{ placeholder }}</option>
      @for (option of options; track option.value) { <option [value]="option.value">{{ option.label }}</option> }
    </select>
  `,
  styles: [`
    :host { display: block; }
    label { display: block; margin-bottom: .4rem; font-weight: 600; }
    select { display: block; width: 100%; min-height: 48px; padding: .65rem;
      border: 1px solid var(--an-border); background: white; color: var(--an-navy); border-radius: 8px; }
    select:focus-visible { outline: none; border-color: var(--an-primary); box-shadow: var(--an-focus-ring); }
  `], changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnSelectComponent implements ControlValueAccessor {
  @Input({ required: true }) label!: string;
  @Input() placeholder = 'Select';
  @Input() options: readonly AnOption[] = [];
  readonly id = `an-select-${++nextSelectId}`;
  value = '';
  disabled = false;
  private readonly cdr = inject(ChangeDetectorRef);
  onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};
  writeValue(value: string | null): void { this.value = value ?? ''; this.cdr.markForCheck(); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled = disabled; this.cdr.markForCheck(); }
  selectionChanged(event: Event): void { const control = event.target as HTMLSelectElement;
    this.value = control.value; this.onChange(this.value); }
}
