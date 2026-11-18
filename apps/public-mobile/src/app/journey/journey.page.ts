import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { AnButtonComponent, AnChoiceCardComponent } from 'ui-core';
import { AuthService } from '../auth/auth.service';
import { LocaleService, TranslationKey } from '../entry/locale.service';
import { IconComponent } from '../entry/icon.component';
import { EmergencyHelpComponent } from '../shared/emergency-help.component';
import { JourneyDraftService, JourneyType } from './journey-draft.service';

interface JourneyChoice { id: JourneyType; label: TranslationKey; description: TranslationKey; tag: TranslationKey; icon: string; tone: 'urgent' | 'medical' | 'neutral'; }
@Component({
  standalone: true, imports: [IonContent, RouterLink, AnButtonComponent, AnChoiceCardComponent, IconComponent, EmergencyHelpComponent],
  templateUrl: './journey.page.html', styleUrl: './journey.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JourneyPage {
  readonly locale = inject(LocaleService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly draft = inject(JourneyDraftService);
  readonly choices: JourneyChoice[] = [
    { id: 'road-accident', label: 'journey.accident', description: 'journey.accidentDescription', tag: 'journey.immediate', icon: 'ambulance', tone: 'urgent' },
    { id: 'home-emergency', label: 'journey.homeEmergency', description: 'journey.homeDescription', tag: 'journey.urgent', icon: 'home-health', tone: 'medical' },
    { id: 'hospital-transfer', label: 'journey.hospital', description: 'journey.hospitalDescription', tag: 'journey.immediateOrScheduled', icon: 'hospital', tone: 'neutral' },
    { id: 'scheduled-transport', label: 'journey.scheduled', description: 'journey.scheduledDescription', tag: 'journey.planned', icon: 'calendar', tone: 'neutral' },
  ];
  constructor() {
    effect(() => {
      if (this.auth.sessionExpiresAt() <= Date.now() && this.router.url === '/private/journey') this.reauthenticate();
    });
  }
  ionViewWillEnter(): void { if (this.auth.sessionExpiresAt() <= Date.now()) this.reauthenticate(); }
  select(journey: JourneyType): void {
    if (this.auth.sessionExpiresAt() <= Date.now()) { this.reauthenticate(); return; }
    this.draft.journey.set(journey);
    void this.router.navigate(['/private/booking-for'], { queryParams: { journey } });
  }
  private reauthenticate(): void { void this.router.navigateByUrl('/private/session-expired', { replaceUrl: true }); }
}
