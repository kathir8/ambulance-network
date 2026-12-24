import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export interface AnListOption { readonly value: string; readonly label: string; readonly description?: string; readonly tag?: string; }
let nextListId = 0;

/** Single-choice cards on native radios, so arrow keys and screen readers work without extra ARIA. */
@Component({
  selector: 'an-option-list', standalone: true,
  template: `<fieldset [disabled]="disabled()"><legend [class.hidden]="hideLegend()">{{ legend() }}</legend>
    @for (option of options(); track option.value) {
      <label [class.selected]="value() === option.value"><input type="radio" [name]="name" [value]="option.value" [checked]="value() === option.value" (change)="value.set(option.value)" />
        <span class="copy"><strong>{{ option.label }}</strong>@if (option.description) { <span class="description">{{ option.description }}</span> }@if (option.tag) { <span class="tag">{{ option.tag }}</span> }</span></label>
    }</fieldset>`,
  styles: [`
    :host { display:block; } fieldset { border:0; padding:0; margin:0; min-width:0; display:flex; flex-direction:column; gap:8px; }
    legend { font-size:14px; font-weight:600; margin-bottom:8px; padding:0; } legend.hidden { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
    label { display:flex; align-items:flex-start; gap:12px; min-height:52px; padding:14px 12px; border:1px solid var(--an-border); border-radius:var(--an-radius); background:var(--an-surface); cursor:pointer; }
    label.selected { border-color:var(--an-primary-strong); box-shadow:inset 0 0 0 1px var(--an-primary-strong); } label:focus-within { outline:2px solid var(--an-primary-strong); outline-offset:2px; }
    input { width:20px; height:20px; margin:1px 0 0; flex-shrink:0; accent-color:var(--an-primary-strong); outline:0; }
    .copy { display:flex; flex-direction:column; gap:3px; min-width:0; overflow-wrap:anywhere; } strong { font-size:14px; line-height:1.5; font-weight:600; }
    .description { font-size:12px; line-height:1.5; color:var(--an-text-soft); } .tag { align-self:flex-start; margin-top:3px; padding:2px 8px; border-radius:30px; font-size:11px; font-weight:600; line-height:1.5; color:var(--an-text-soft); background:var(--an-note-bg); }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnOptionListComponent {
  readonly legend = input.required<string>();
  readonly hideLegend = input(false);
  readonly options = input.required<readonly AnListOption[]>();
  readonly disabled = input(false);
  readonly value = model<string>('');
  readonly name = `an-option-${++nextListId}`;
}
