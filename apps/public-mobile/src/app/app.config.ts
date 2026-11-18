import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, TitleStrategy } from '@angular/router';
import { LocalizedTitleStrategy } from './entry/localized-title.strategy';
import { provideIonicAngular } from '@ionic/angular';
import { routes } from './app.routes';
export const appConfig: ApplicationConfig = {
  providers: [provideBrowserGlobalErrorListeners(), provideIonicAngular({ animated: false }), provideRouter(routes), { provide: TitleStrategy, useClass: LocalizedTitleStrategy }],
};
