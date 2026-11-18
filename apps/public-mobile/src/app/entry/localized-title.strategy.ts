import { Injectable, effect, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { LocaleService, TranslationKey } from './locale.service';

@Injectable()
export class LocalizedTitleStrategy extends TitleStrategy {
  private readonly locale = inject(LocaleService);
  private readonly title = inject(Title);
  private readonly key = signal<TranslationKey>('title.home');
  constructor() {
    super();
    effect(() => this.title.setTitle(this.locale.text(this.key())));
  }
  override updateTitle(snapshot: RouterStateSnapshot): void {
    let route = snapshot.root;
    while (route.firstChild) route = route.firstChild;
    this.key.set(route.data['titleKey'] ?? 'title.home');
  }
}
