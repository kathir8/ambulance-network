import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, QueryList, ViewChildren, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { LocaleService, TranslationKey, TranslationParams } from '../entry/locale.service';
import { IconComponent } from '../entry/icon.component';
import { AuthFailure, AuthService } from './auth.service';
import { FormsModule } from '@angular/forms';
import { AnButtonComponent, AnMobileNumberComponent, isValidMobileNumber } from 'ui-core';
import { EmergencyHelpComponent } from '../shared/emergency-help.component';

@Component({
  standalone: true, imports: [IonContent, RouterLink, IconComponent, FormsModule, AnButtonComponent, AnMobileNumberComponent, EmergencyHelpComponent],
  templateUrl: './auth.page.html', styleUrl: './auth.page.scss', changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthPage {
  readonly auth = inject(AuthService);
  readonly locale = inject(LocaleService);
  private readonly router = inject(Router);
  readonly screen = inject(ActivatedRoute).snapshot.data['screen'] as 'login' | 'otp' | 'session';
  readonly phone = signal(this.auth.phone());
  readonly touched = signal(false);
  readonly digits = signal(Array<string>(6).fill(''));
  readonly indices = [0, 1, 2, 3, 4, 5];
  readonly busy = signal(false);
  readonly error = signal<TranslationKey | ''>('');
  readonly notice = signal<TranslationKey | ''>('');
  readonly now = signal(Date.now());
  readonly retryAt = signal(0);
  readonly locked = signal(false);
  readonly validPhone = computed(() => isValidMobileNumber(this.phone()));
  readonly expired = computed(() => !!this.auth.challenge() && Date.parse(this.auth.challenge()!.expiresAtUtc) <= this.now());
  readonly cooldown = computed(() => Math.max(0, Math.ceil((Math.max(Date.parse(this.auth.challenge()?.resendAfterUtc ?? '') || 0, this.retryAt()) - this.now()) / 1000)));
  readonly canVerify = computed(() => this.digits().every(d => /^\d$/.test(d)) && !!this.auth.challenge() && !this.expired() && !this.locked() && !this.busy() && this.retryAt() <= this.now());
  readonly maskedPhone = computed(() => this.auth.phone() ? `+91 ${this.auth.phone().slice(0, 6)}****` : '—');
  @ViewChildren('otpBox') boxes!: QueryList<ElementRef<HTMLInputElement>>;

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    if (this.screen === 'session') this.auth.clearSession();
  }
  t(key: TranslationKey, params?: TranslationParams): string { return this.locale.text(key, params); }
  ionViewWillEnter(): void {
    this.digits.set(Array<string>(6).fill(''));
    this.error.set(''); this.notice.set('');
    if (this.screen === 'session') this.auth.clearSession();
  }
  async send(event: Event): Promise<void> {
    event.preventDefault(); this.touched.set(true);
    if (!this.validPhone() || this.busy() || this.retryAt() > Date.now()) return;
    await this.perform(async () => {
      await this.auth.request(this.phone());
      if (this.router.url === '/private/login') await this.router.navigateByUrl('/private/otp');
    });
  }
  async verify(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.canVerify()) return;
    await this.perform(async () => {
      try { await this.auth.verify(this.digits().join('')); }
      finally { this.digits.set(Array<string>(6).fill('')); }
      if (this.router.url === '/private/otp') {
        const target = this.auth.intendedRoute;
        this.auth.intendedRoute = '/private/journey';
        await this.router.navigateByUrl(target);
      }
    });
  }
  async resend(): Promise<void> {
    if (!this.auth.challenge() || this.cooldown() || this.busy() || this.locked()) return;
    await this.perform(async () => {
      await this.auth.resend(); this.digits.set(Array<string>(6).fill(''));
      this.notice.set('auth.aNewCodeWasRequestedCheckYourMessages');
      this.boxes.first?.nativeElement.focus();
    });
  }
  private async perform(action: () => Promise<void>): Promise<void> {
    this.busy.set(true); this.error.set(''); this.notice.set('');
    try { await action(); } catch (error) {
      const failure = error as AuthFailure;
      if (failure.status === 429) {
        if (failure.retryAfter > 0) this.retryAt.set(Date.now() + failure.retryAfter * 1000);
        else this.locked.set(true);
        this.error.set('auth.tooManyAttemptsPleaseWaitBeforeTryingAgain');
      } else if (failure.status === 410 || /expir/i.test(failure.code)) {
        const challenge = this.auth.challenge();
        if (challenge) this.auth.challenge.set({ ...challenge, expiresAtUtc: new Date(0).toISOString() });
        this.error.set('auth.thisCodeHasExpiredRequestANewCode');
      } else if ([400, 401, 422].includes(failure.status)) {
        this.error.set('auth.theCodeCouldNotBeVerifiedCheckIt');
      } else {
        this.error.set('auth.unableToConnectPleaseTryAgain');
      }
    } finally { this.busy.set(false); }
  }
  edit(): void {
    this.auth.clearChallenge(); this.digits.set(Array<string>(6).fill('')); this.error.set('');
    void this.router.navigateByUrl('/private/login');
  }
  enterDigit(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.fillDigits(index, input.value);
    input.value = this.digits()[index];
  }
  paste(index: number, event: ClipboardEvent): void { event.preventDefault(); this.fillDigits(index, event.clipboardData?.getData('text') ?? ''); }
  private fillDigits(index: number, value: string): void {
    const clean = value.replace(/\D/g, '').slice(0, 6 - index);
    const next = [...this.digits()]; next[index] = '';
    [...clean].forEach((digit, offset) => next[index + offset] = digit);
    this.digits.set(next); this.error.set('');
    if (clean) this.boxes.get(Math.min(index + clean.length, 5))?.nativeElement.focus();
  }
  key(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace' && !this.digits()[index] && index > 0) this.boxes.get(index - 1)?.nativeElement.focus();
    if (event.key === 'ArrowLeft' && index > 0) this.boxes.get(index - 1)?.nativeElement.focus();
    if (event.key === 'ArrowRight' && index < 5) this.boxes.get(index + 1)?.nativeElement.focus();
  }
}
