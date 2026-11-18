import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, forwardRef, Input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
let nextTextareaId = 0;
@Component({
  selector: 'an-textarea', standalone: true,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnTextareaComponent), multi: true }],
  template: `
    <label [for]="id">{{ label }}</label>
    <textarea [id]="id" [value]="value" [rows]="rows" [disabled]="disabled"
      [placeholder]="placeholder" (input)="inputChanged($event)" (blur)="onTouched()"></textarea>
  `,
  styles: [`
    :host { display: block; }
    label { display: block; margin-bottom: .4rem; font-weight: 600; }
    textarea { display: block; width: 100%; resize: vertical; padding: .75rem;
      border: 1px solid var(--an-border); border-radius: 8px; color: var(--an-navy); }
    textarea:focus-visible { outline: none; border-color: var(--an-primary); box-shadow: var(--an-focus-ring); }
  `], changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnTextareaComponent implements ControlValueAccessor {
  @Input({ required: true }) label!: string;
  @Input() rows = 3;
  @Input() placeholder = '';
  readonly id = `an-textarea-${++nextTextareaId}`;
  value = '';
  disabled = false;
  private readonly cdr = inject(ChangeDetectorRef);
  onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};
  writeValue(value: string | null): void { this.value = value ?? ''; this.cdr.markForCheck(); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled = disabled; this.cdr.markForCheck(); }
  inputChanged(event: Event): void { const input = event.target as HTMLTextAreaElement;
    this.value = input.value; this.onChange(this.value); }
}
