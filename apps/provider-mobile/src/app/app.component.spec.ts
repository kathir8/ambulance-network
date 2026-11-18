import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';
import { AppComponent } from './app.component';

describe('mobile application shell', () => {
  it('creates the root', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent], providers: [provideRouter([]), provideIonicAngular()],
    }).compileComponents();
    expect(TestBed.createComponent(AppComponent).componentInstance).toBeTruthy();
  });
});
