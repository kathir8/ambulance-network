import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { LocaleService, TranslationKey, TranslationParams } from './locale.service';
import { IconComponent } from './icon.component';
import { AnButtonComponent } from 'ui-core';
import { EmergencyHelpComponent } from '../shared/emergency-help.component';

@Component({
  standalone: true, imports: [IonContent, RouterLink, IconComponent, AnButtonComponent, EmergencyHelpComponent],
  templateUrl: './entry.page.html', styleUrl: './entry.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryPage {
  readonly locale = inject(LocaleService);
  private readonly route = inject(ActivatedRoute);
  readonly screen = this.route.snapshot.data['screen'] as 'entry' | 'home' | 'help';
  readonly back = this.route.snapshot.queryParamMap.get('from') === 'entry' ? '/' : '/home';
  t(key: TranslationKey, params?: TranslationParams): string { return this.locale.text(key, params); }
}
