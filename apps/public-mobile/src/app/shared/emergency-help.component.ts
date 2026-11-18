import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnButtonComponent } from 'ui-core';
import { LocaleService } from '../entry/locale.service';
import { IconComponent } from '../entry/icon.component';

/** One fixed appearance for every emergency-help entry. No page-specific variants. */
@Component({
  selector: 'an-emergency-help', standalone: true,
  imports: [RouterLink, AnButtonComponent, IconComponent],
  template: `
    <aside class="emergency">
      <div class="emergency-intro"><span class="emergency-icon"><an-icon name="shield" /></span>
        <div><h2>{{ locale.text('auth.needEmergencyAssistance') }}</h2>
          <p>{{ locale.text('auth.callGovernmentEmergencyServicesDirectlyWithoutSigningIn') }}</p></div>
      </div>
      <a anButton variant="custom" class="emergency-link" routerLink="/government-help" [queryParams]="fromEntry() ? { from: 'entry' } : {}">
        <an-icon name="phone" /><span>{{ locale.text('auth.governmentEmergencyHelp') }}</span><small>{{ locale.text('emergency.numbers') }}</small>
      </a>
    </aside>
  `,
  styleUrl: './emergency-help.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmergencyHelpComponent {
  readonly locale = inject(LocaleService);
  readonly fromEntry = input(false);
}
