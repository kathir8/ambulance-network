import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';

let nextFieldId = 0;

/** Labelled text field or text area with hint, linked error and length limit, for signal-based forms. */
@Component({
  selector: 'an-field', standalone: true,
  template: `<label [for]="fieldId">{{ label() }}</label>
    @if (multiline()) {
      <textarea #area [id]="fieldId" [rows]="rows()" [value]="value()" [placeholder]="placeholder()" [attr.maxlength]="maxLength()"
        [attr.aria-invalid]="!!error()" [attr.aria-describedby]="messageId" (input)="value.set(area.value)" (blur)="left.emit()"></textarea>
    } @else {
      <input #box [id]="fieldId" [type]="type()" [value]="value()" [placeholder]="placeholder()" [attr.maxlength]="maxLength()" [attr.min]="min() || null"
        [attr.inputmode]="inputMode() || null" [attr.autocomplete]="autocomplete()" [attr.aria-invalid]="!!error()" [attr.aria-describedby]="messageId"
        (input)="value.set(box.value)" (blur)="left.emit()" />
    }
    <div [id]="messageId" aria-live="polite">@if (error()) { <p class="error">{{ error() }}</p> } @else if (hint()) { <p>{{ hint() }}</p> }</div>`,
  styles: [`
    :host { display:block; min-width:0; } label { display:block; font-size:14px; font-weight:600; line-height:1.5; margin-bottom:6px; }
    input,textarea { display:block; width:100%; min-width:0; min-height:52px; padding:12px; border:1px solid var(--an-control-border); border-radius:var(--an-radius); background:var(--an-surface); color:var(--an-navy); font-size:16px; line-height:1.5; } textarea { resize:vertical; }
    input::placeholder,textarea::placeholder { color:var(--an-text-soft); opacity:1; } input:focus-visible,textarea:focus-visible { outline:2px solid var(--an-primary-strong); outline-offset:0; }
    [aria-invalid=true] { border-color:var(--an-error); } p { margin:6px 0 0; font-size:12px; line-height:1.5; color:var(--an-text-soft); } .error { color:var(--an-error); }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnFieldComponent {
  readonly label = input.required<string>();
  readonly value = model('');
  readonly hint = input('');
  readonly error = input('');
  readonly placeholder = input('');
  readonly type = input<'text' | 'tel' | 'date' | 'time' | 'datetime-local' | 'search'>('text');
  readonly inputMode = input('');
  readonly autocomplete = input('off');
  readonly maxLength = input<number | null>(200);
  readonly min = input('');
  readonly multiline = input(false);
  readonly rows = input(3);
  readonly left = output<void>();
  readonly fieldId = `an-field-${++nextFieldId}`;
  readonly messageId = `${this.fieldId}-message`;
}
