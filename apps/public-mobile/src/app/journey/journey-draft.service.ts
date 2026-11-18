import { Injectable, effect, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';

// UI choices, not server journey-mode codes or clinical classifications.
export type JourneyType = 'road-accident' | 'home-emergency' | 'hospital-transfer' | 'scheduled-transport';
@Injectable({ providedIn: 'root' })
export class JourneyDraftService {
  private readonly auth = inject(AuthService);
  readonly journey = signal<JourneyType | null>(null);
  constructor() {
    effect(() => { if (!this.auth.sessionExpiresAt()) this.journey.set(null); });
  }
}
