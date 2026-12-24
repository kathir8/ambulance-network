import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { AnButtonComponent } from 'ui-core';
import { TranslationKey, injectText } from '../entry/locale.service';
import { LocationFix } from './booking-draft.service';

/** Asks for location only on tap, always with a fresh reading, and shows its accuracy and age. */
@Component({
  selector: 'app-location-fix', standalone: true, imports: [AnButtonComponent], styleUrl: './booking.scss',
  template: `<div class="card">
    <h2>{{ heading() }}</h2><p class="caption">{{ explanation() }}</p>
    @if (fix(); as current) {
      <div role="status"><strong>{{ t('booking.location.found') }}</strong>
        <p>{{ t('booking.location.accuracy', { metres: accuracy() }) }} · {{ age() }}</p>
        <p class="caption">{{ current.point.lat.toFixed(5) }}, {{ current.point.lon.toFixed(5) }}</p></div>
    }
    @if (error(); as key) { <p class="error" role="alert">{{ t(key) }}</p> }
    <button type="button" anButton variant="secondary" class="outline" [disabled]="busy()" (click)="capture()">{{ busy() ? t('booking.location.finding') : fix() ? t('booking.location.again') : t('booking.location.use') }}</button>
    @if (fix()) { <button type="button" anButton variant="text" (click)="changed.emit(null)">{{ t('booking.location.remove') }}</button> }
  </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationFixComponent {
  readonly fix = input<LocationFix | null>(null);
  readonly heading = input.required<string>();
  readonly explanation = input.required<string>();
  readonly changed = output<LocationFix | null>();
  readonly t = injectText();
  readonly busy = signal(false);
  readonly error = signal<TranslationKey | ''>('');
  private readonly now = signal(Date.now());
  readonly accuracy = computed(() => Math.round(this.fix()?.accuracyM ?? 0));
  readonly age = computed(() => {
    const seconds = Math.max(0, Math.round((this.now() - (this.fix()?.capturedAt ?? 0)) / 1000));
    return seconds < 60 ? this.t('booking.location.justNow') : this.t('booking.location.minutesAgo', { minutes: Math.floor(seconds / 60) });
  });
  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 15000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
  capture(): void {
    this.error.set('');
    if (!navigator.geolocation) { this.error.set('booking.location.unavailable'); return; }
    this.busy.set(true);
    navigator.geolocation.getCurrentPosition(position => {
      this.busy.set(false); this.now.set(Date.now());
      this.changed.emit({ point: { lat: position.coords.latitude, lon: position.coords.longitude }, accuracyM: position.coords.accuracy, capturedAt: position.timestamp });
    }, failure => {
      this.busy.set(false);
      this.error.set(failure.code === failure.PERMISSION_DENIED ? 'booking.location.denied' : 'booking.location.unavailable');
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }
}
