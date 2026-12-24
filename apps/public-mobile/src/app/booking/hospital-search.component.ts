import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, output, signal } from '@angular/core';
import { AnButtonComponent, AnFieldComponent } from 'ui-core';
import { TranslationKey, injectText } from '../entry/locale.service';
import { ApiFailure, ApiService } from './api.service';
import { GeoPoint, Hospital } from './booking-draft.service';

/** Directory lookup. "Nearby" always means near the confirmed pickup, never near this phone. */
@Component({
  selector: 'app-hospital-search', standalone: true, imports: [AnButtonComponent, AnFieldComponent], styleUrl: './booking.scss',
  template: `<an-field type="search" [label]="t('booking.hospital.search')" [hint]="t('booking.hospital.searchHint')" [maxLength]="100" [value]="query()" (valueChange)="type($event)" />
    @if (near()) { <button type="button" anButton variant="secondary" class="outline" [disabled]="busy()" (click)="nearby()">{{ t('booking.hospital.nearby') }}</button> }
    <div role="status">@if (busy()) { <p class="caption">{{ t('booking.hospital.loading') }}</p> } @else if (message(); as key) { <p class="caption">{{ t(key) }}</p> }</div>
    @for (hospital of results(); track hospital.hospitalId) {
      <button type="button" class="result" [class.selected]="selectedId() === hospital.hospitalId" [attr.aria-pressed]="selectedId() === hospital.hospitalId" (click)="chosen.emit(hospital)">
        <strong>{{ hospital.name }}</strong>@if (hospital.address) { <span>{{ hospital.address }}</span> }
        @if (distance(hospital); as text) { <span>{{ text }}</span> }
        <span class="tag">{{ hospital.verified ? t('booking.hospital.verified') : t('booking.hospital.unverified') }}</span></button>
    }`,
  styles: [`:host { display:flex; flex-direction:column; gap:10px; }
    .result { display:flex; flex-direction:column; gap:4px; text-align:left; padding:12px; border:1px solid var(--an-border); border-radius:var(--an-radius); background:var(--an-surface); color:var(--an-navy); min-height:52px; cursor:pointer; overflow-wrap:anywhere; }
    .result.selected { border-color:var(--an-primary-strong); box-shadow:inset 0 0 0 1px var(--an-primary-strong); } .result strong { font-size:14px; line-height:1.5; } .result span { font-size:12px; line-height:1.5; color:var(--an-text-soft); }`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HospitalSearchComponent {
  readonly near = input<GeoPoint | null>(null);
  readonly selectedId = input('');
  readonly chosen = output<Hospital>();
  readonly t = injectText();
  private readonly api = inject(ApiService);
  readonly query = signal('');
  readonly results = signal<Hospital[]>([]);
  readonly busy = signal(false);
  readonly message = signal<TranslationKey | ''>('');
  private timer?: ReturnType<typeof setTimeout>;
  private request?: AbortController;
  constructor() { inject(DestroyRef).onDestroy(() => { clearTimeout(this.timer); this.request?.abort(); }); }

  distance(hospital: Hospital): string {
    if (!Number.isFinite(hospital.distanceM) || !hospital.distanceKind) return '';
    const km = (hospital.distanceM! / 1000).toFixed(1);
    return hospital.distanceKind === 'ROAD' ? this.t('booking.hospital.road', { km }) : hospital.distanceKind === 'STRAIGHT_LINE' ? this.t('booking.hospital.straight', { km }) : '';
  }
  type(value: string): void {
    this.query.set(value); clearTimeout(this.timer); this.request?.abort(); this.busy.set(false); this.message.set(''); this.results.set([]);
    if (value.trim().length < 3) return;
    this.timer = setTimeout(() => void this.load(signal => this.api.directory('GET', `hospitals/search?${new URLSearchParams({ q: value.trim(), limit: '10' })}`, undefined, { signal })), 400);
  }
  nearby(): void {
    clearTimeout(this.timer); this.query.set('');
    // Coordinates go in the body so they never appear in URLs or access logs.
    void this.load(signal => this.api.directory('POST', 'hospitals/nearby-search', { pickup: { point: this.near() }, limit: 10 }, { signal }));
  }
  private async load(run: (signal: AbortSignal) => Promise<{ items?: Hospital[] }>): Promise<void> {
    this.request?.abort();
    const request = this.request = new AbortController();
    this.busy.set(true); this.message.set(''); this.results.set([]);
    try {
      const reply = await run(request.signal);
      if (request.signal.aborted) return;
      if (!Array.isArray(reply.items)) throw new ApiFailure('unknown');
      this.results.set(reply.items.filter(item => item?.hospitalId && item.name).slice(0, 10));
      if (!this.results().length) this.message.set('booking.hospital.none');
    } catch { if (!request.signal.aborted) this.message.set('booking.hospital.failed'); }
    finally { if (this.request === request) this.busy.set(false); }
  }
}
