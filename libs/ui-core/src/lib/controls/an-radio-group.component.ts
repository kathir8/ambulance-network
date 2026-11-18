import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, forwardRef, Input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import type { AnOption } from './an-select.component';
let nextRadioId = 0;
@Component({
  selector: 'an-radio-group', standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnRadioGroupComponent), multi: true }],
  template: `
    <fieldset [disabled]="disabled"><legend>{{ label }}</legend>
      @for (option of options; track option.value) {
        <label><input type="radio" [name]="name" [value]="option.value"
          [checked]="value === option.value" (change)="selected(option.value)" (blur)="onTouched()" />
          {{ option.label }}
        </label>
      }
    </fieldset>
  `,
  styles: [`
    fieldset { border: 0; padding: 0; margin: 0; }
    legend { font-weight: 600; margin-bottom: .5rem; }
    label { display: inline-flex; align-items: center; min-height: 44px; gap: .4rem; margin-right: 1rem; }
    input { accent-color: var(--an-primary); width: 18px; height: 18px; }
  `], changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnRadioGroupComponent implements ControlValueAccessor {
  @Input({ required: true }) label!: string;
  @Input() options: readonly AnOption[] = [];
  readonly name = `an-radio-${++nextRadioId}`;
  value = '';
  disabled = false;
  private readonly cdr = inject(ChangeDetectorRef);
  onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};
  writeValue(value: string | null): void { this.value = value ?? ''; this.cdr.markForCheck(); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled = disabled; this.cdr.markForCheck(); }
  selected(value: string): void { this.value = value; this.onChange(value); }
}
