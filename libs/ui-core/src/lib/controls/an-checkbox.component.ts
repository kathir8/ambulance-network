import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, forwardRef, Input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
@Component({
  selector: 'an-checkbox', standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnCheckboxComponent), multi: true }],
  template: `<label><input type="checkbox" [checked]="checked" [disabled]="disabled"
    (change)="changed($event)" (blur)="onTouched()" /><span>{{ label }}</span></label>`,
  styles: [`
    label { display: inline-flex; min-height: 44px; align-items: center; gap: .6rem; cursor: pointer; }
    input { height: 20px; width: 20px; accent-color: var(--an-primary); }
  `], changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnCheckboxComponent implements ControlValueAccessor {
  @Input({ required: true }) label!: string;
  checked = false;
  disabled = false;
  private readonly cdr = inject(ChangeDetectorRef);
  onChange: (value: boolean) => void = () => {};
  onTouched: () => void = () => {};
  writeValue(value: boolean | null): void { this.checked = Boolean(value); this.cdr.markForCheck(); }
  registerOnChange(fn: (value: boolean) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled = disabled; this.cdr.markForCheck(); }
  changed(event: Event): void { this.checked = (event.target as HTMLInputElement).checked; this.onChange(this.checked); }
}
