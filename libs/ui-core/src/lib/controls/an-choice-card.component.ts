import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { AnButtonComponent } from './an-button.component';

@Component({
  selector: 'an-choice-card', standalone: true, imports: [AnButtonComponent],
  template: `<button anButton variant="custom" type="button" [disabled]="disabled()" [attr.data-tone]="tone()" (click)="chosen.emit()">
    <span class="icon"><ng-content select="[cardIcon]" /></span>
    <span class="copy"><strong>{{ label() }}</strong><span class="description">{{ description() }}</span><span class="tag">{{ tag() }}</span></span>
    <svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 12h18m-7-7 7 7-7 7"/></svg>
  </button>`,
  styles: [`
    :host { display:block; }
    button { display:flex; align-items:center; gap:12px; width:100%; min-height:76px; padding:12px; border:0; border-radius:var(--an-radius); background:var(--an-surface); box-shadow:0 2px 3px #00000008; text-align:left; color:var(--an-navy); }
    button:disabled { opacity:.6; }.icon { width:48px; height:48px; border-radius:12px; background:#e5e9e9; color:#4c6078; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
    .copy { display:flex; flex-direction:column; gap:3px; flex:1; min-width:0; }strong { font-size:14px; line-height:1.4; font-weight:600; }
    .description { font-size:12px; line-height:1.5; color:#4c6078; }.tag { align-self:flex-start; margin-top:3px; padding:3px 8px; border-radius:30px; font-size:11px; font-weight:600; line-height:1.4; color:#4c6078; background:#ebefee; }
    [data-tone=urgent] .icon,[data-tone=urgent] .tag { background:#fff0ef; color:#ad1e23; }
    [data-tone=medical] .icon,[data-tone=medical] .tag { background:#e2efff; color:#006367; }
    .arrow { width:20px; height:20px; flex-shrink:0; color:#65778a; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnChoiceCardComponent {
  readonly label = input.required<string>();
  readonly description = input.required<string>();
  readonly tag = input.required<string>();
  readonly tone = input<'urgent' | 'medical' | 'neutral'>('neutral');
  readonly disabled = input(false);
  readonly chosen = output<void>();
}
