import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AnButtonComponent, AnInputComponent } from 'ui-core';
@Component({
  standalone:true, imports:[AnButtonComponent,AnInputComponent],
  template:`<main class="scaffold"><h1>Ambulance Network — Admin scaffold</h1>
    <p>Engineering UI foundations only. Not an authenticated operations console.</p>
    <section aria-labelledby="controls"><h2 id="controls">Themed shared controls (sample)</h2>
      <an-input label="Sample field" placeholder="UI only" />
      <button anButton type="button" (click)="toggleNote()">Toggle example</button>
      @if (showNote) { <p>Control wired. Business permissions belong to the backend.</p> }
    </section>
  </main>`,
  styles:[`.scaffold{max-width:700px;margin:3rem auto;padding:1rem;}
    section{padding:1.5rem;border:1px solid var(--an-border);border-radius:16px;background:white;}
    an-input{margin-bottom:1rem;} `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScaffoldHomePage { showNote=false; toggleNote():void {this.showNote=!this.showNote;} }
