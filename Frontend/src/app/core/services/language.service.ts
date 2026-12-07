import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';

export type Lang = 'en' | 'ar';

/** Storage key for the visitor's language choice, next to `ld_theme` / `ld_visibility`. */
const STORAGE_KEY = 'ld_lang';

/**
 * Single source of truth for the interface language.
 *
 * The site is English by default; a visitor who switches to Arabic keeps that
 * choice on every page and on their next visit. Every public page reads the
 * signal from here, so nothing is left half-translated when the language flips.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly lang = signal<Lang>('en');

  constructor() {
    this.lang.set(this.readStored());
    this.apply(this.lang());
  }

  /** English unless the visitor picked Arabic before. */
  private readStored(): Lang {
    if (!this.isBrowser) return 'en';
    try {
      return localStorage.getItem(STORAGE_KEY) === 'ar' ? 'ar' : 'en';
    } catch {
      return 'en';
    }
  }

  set(lang: Lang): void {
    this.lang.set(lang);
    if (this.isBrowser) {
      try {
        localStorage.setItem(STORAGE_KEY, lang);
      } catch {
        // Private mode / storage disabled: the choice still applies to this page.
      }
    }
    this.apply(lang);
  }

  /** Inline pair: the Arabic text, or its English twin when the UI is English. */
  pick(ar: string, en: string): string {
    return this.lang() === 'ar' ? ar : en;
  }

  toggle(): void {
    this.set(this.lang() === 'en' ? 'ar' : 'en');
  }

  /** Mirrors the choice onto <html> so direction, fonts and a11y metadata follow. */
  private apply(lang: Lang): void {
    const root = this.document?.documentElement;
    if (!root) return;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }
}
