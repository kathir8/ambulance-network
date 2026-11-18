import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, forwardRef, Input } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
let nextInputId = 0;
@Component({
  selector: 'an-input', standalone: true, imports: [FormsModule],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnInputComponent), multi: true }],
  template: `
    <label [for]="id">{{ label }}@if (required) { <span aria-hidden="true"> *</span> }</label>
    <input [id]="id" [type]="type" [value]="value" [placeholder]="placeholder"
      [required]="required" [disabled]="disabled" [attr.autocomplete]="autocomplete"
      (input)="inputChanged($event)" (blur)="onTouched()" />
    @if (hint) { <small>{{ hint }}</small> }
  `,
  styles: [`
    :host { display: block; }
    label { display: block; font-weight: 600; margin-bottom: .4rem; }
    input { width: 100%; min-height: 48px; padding: .65rem .8rem; border: 1px solid var(--an-border);
      border-radius: 8px; background: var(--an-surface); color: var(--an-navy); }
    input:focus-visible { outline: none; box-shadow: var(--an-focus-ring); border-color: var(--an-primary); }
    small { display: block; margin-top: .4rem; color: var(--an-text-muted); }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnInputComponent implements ControlValueAccessor {
  @Input({ required: true }) label!: string;
  @Input() hint = '';
  @Input() placeholder = '';
  @Input() autocomplete = 'off';
  @Input() type: 'text'|'tel'|'email'|'password'|'number'|'date'|'time' = 'text';
  @Input() required = false;
  readonly id = `an-input-${++nextInputId}`;
  value = '';
  disabled = false;
  private readonly cdr = inject(ChangeDetectorRef);
  onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};
  writeValue(value: string | null): void { this.value = value ?? ''; this.cdr.markForCheck(); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled = disabled; this.cdr.markForCheck(); }
  inputChanged(event: Event): void { const target = event.target as HTMLInputElement;
    this.value = target.value; this.onChange(this.value); }
}
