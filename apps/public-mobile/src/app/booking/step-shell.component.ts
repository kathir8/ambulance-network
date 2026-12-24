import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { AnButtonComponent } from 'ui-core';
import { AuthService } from '../auth/auth.service';
import { IconComponent } from '../entry/icon.component';
import { LocaleService, injectText } from '../entry/locale.service';
import { EmergencyHelpComponent } from '../shared/emergency-help.component';
import { BookingDraftService, Step } from './booking-draft.service';

/** Common frame for every booking step: header, progress, emergency help, Continue, and session expiry. */
@Component({
  selector: 'app-step-shell', standalone: true, imports: [IonContent, AnButtonComponent, IconComponent, EmergencyHelpComponent],
  template: `<ion-content><div class="shell" [attr.lang]="locale.language()">
    <header><button type="button" anButton variant="icon" class="back" [disabled]="busy()" (click)="back()" [attr.aria-label]="t('entry.goBack')"><an-icon name="back" /></button><strong>{{ t('entry.privateAmbulance') }}</strong></header>
    <main>
      <div class="intro"><span class="progress">{{ t('booking.step', { current: position(), total: draft.steps().length }) }}</span><h1>{{ heading() }}</h1>@if (intro()) { <p>{{ intro() }}</p> }</div>
      <ng-content />
      @if (showContinue()) { <button type="button" anButton variant="primary" [disabled]="busy()" (click)="proceed()">{{ action() || t('entry.continue') }}<an-icon /></button> }
      <an-emergency-help />
      <p class="caption">{{ t('auth.thisAppDoesNotDispatchGovernmentAmbulances') }}</p>
    </main></div></ion-content>`,
  styles: [`
    :host { display:flex; flex-direction:column; height:100%; } ion-content { --background:var(--an-page-bg); }
    .shell { max-width:430px; min-height:100%; margin:auto; background:var(--an-shell-bg); color:var(--an-navy); }
    header { display:flex; align-items:center; gap:8px; min-height:64px; padding:env(safe-area-inset-top) 16px 0; box-shadow:var(--an-shadow-header); } header strong { font-size:18px; font-weight:600; } .back { margin-left:-8px; }
    main { display:flex; flex-direction:column; gap:20px; padding:16px 16px max(32px,env(safe-area-inset-bottom)); }
    h1,p { margin:0; } h1 { font-size:24px; line-height:1.3; font-weight:700; letter-spacing:-.4px; margin:8px 0 6px; } p { color:var(--an-text-soft); font-size:14px; line-height:1.6; } .caption { font-size:12px; text-align:center; }
    .progress { display:inline-block; padding:4px 12px; border-radius:30px; background:var(--an-primary-soft); color:var(--an-primary-strong); font-size:12px; font-weight:600; }
    [lang=ta] h1 { font-size:21px; letter-spacing:0; line-height:1.5; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StepShellComponent {
  readonly step = input.required<Step>();
  readonly heading = input.required<string>();
  readonly intro = input('');
  readonly action = input('');
  readonly busy = input(false);
  readonly showContinue = input(true);
  /** Return false to stay on this step; its errors are then focused. */
  readonly canProceed = input<() => boolean>(() => true);
  readonly proceeded = output<void>();
  readonly locale = inject(LocaleService);
  readonly draft = inject(BookingDraftService);
  readonly t = injectText();
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly position = computed(() => this.draft.steps().indexOf(this.step()) + 1);

  constructor() {
    // Ionic keeps earlier pages alive, so only the visible one may redirect.
    effect(() => {
      if (this.auth.sessionExpiresAt() <= Date.now() && this.router.url.split('?')[0] === `/private/${this.step()}`)
        void this.router.navigateByUrl('/private/session-expired', { replaceUrl: true });
    });
  }
  back(): void {
    const previous = this.draft.steps()[this.position() - 2];
    void this.router.navigateByUrl(previous ? `/private/${previous}` : '/private/journey');
  }
  proceed(): void {
    // Commit a number typed but not yet blurred before checking the step.
    (document.activeElement as HTMLElement | null)?.blur();
    if (!this.canProceed()()) { setTimeout(() => this.focusError()); return; }
    this.proceeded.emit();
    const next = this.draft.steps()[this.position()];
    if (next) void this.router.navigateByUrl(`/private/${next}`);
  }
  private focusError(): void {
    const target = this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid=true], [role=alert]');
    if (!target) return;
    if (target.getAttribute('role') === 'alert') target.tabIndex = -1;
    target.focus({ preventScroll: true }); target.scrollIntoView({ block: 'center' });
  }
}
