import { ChangeDetectionStrategy, Component } from '@angular/core';
import { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';
@Component({
  standalone: true, imports: [IonContent, IonHeader, IonTitle, IonToolbar],
  template: `
    <ion-header><ion-toolbar><ion-title>Ambulance Network Provider</ion-title></ion-toolbar></ion-header>
    <ion-content><main class="scaffold">
      <h1>Provider mobile scaffold</h1>
      <p>Engineering shell only. No provider is logged in, verified, ready, or assigned.</p>
      <p>PRO-01 role authentication, fleet controls and GPS are separate implementation tasks.</p>
    </main></ion-content>
  `,
  styles: [`.scaffold { max-width: 38rem; margin: 2rem auto; padding: 1rem; }`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScaffoldHomePage {}
