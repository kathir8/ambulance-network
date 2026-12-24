import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import en from '../../i18n/en.json';
import ta from '../../i18n/ta.json';

export type Locale = 'en' | 'ta';
export type TranslationKey = keyof typeof en;
export type TranslationParams = Record<string, string | number>;
// Both dictionaries ship in the app bundle, including offline emergency help.
const dictionaries: Record<Locale, Record<TranslationKey, string>> = { en, ta };
@Injectable({ providedIn: 'root' })
export class LocaleService {
  private readonly document = inject(DOCUMENT);
  readonly language = signal<Locale>(this.read());
  constructor() { this.document.documentElement.lang = this.language(); }
  private read(): Locale {
    try { return localStorage.getItem('ambulance.locale') === 'ta' ? 'ta' : 'en'; }
    catch { return 'en'; }
  }
  select(language: Locale): void {
    this.language.set(language);
    this.document.documentElement.lang = language;
    try { localStorage.setItem('ambulance.locale', language); } catch { /* Selection still works without storage. */ }
  }
  text(key: TranslationKey, params: TranslationParams = {}): string {
    const value = dictionaries[this.language()][key] ?? en[key];
    return value.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match));
  }
}

/** Component helper: `readonly t = injectText();` then `t('key', { count: 2 })` in the template. */
export function injectText(): (key: TranslationKey, params?: TranslationParams) => string {
  const locale = inject(LocaleService);
  return (key, params) => locale.text(key, params);
}
