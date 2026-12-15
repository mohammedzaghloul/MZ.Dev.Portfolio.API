import { Injectable, Inject, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser, DOCUMENT } from '@angular/common';

export type SiteTheme = 'light' | 'dark';

/**
 * The site-wide theme.
 *
 * One attribute on <html> (`data-site-theme`) drives both palettes: every
 * component reads the same CSS custom properties, so the two themes share all
 * markup, layout and components and differ only in colour values.
 *
 * Light is the default — it is the palette the site was designed on. The dark
 * theme is a deep blue (#020b16 / #078bff) for anyone who prefers it, and it
 * carries no glow, gradients or coloured shadows.
 */
@Injectable({ providedIn: 'root' })
export class SiteThemeService {
  private static readonly STORAGE_KEY = 'site_theme';

  readonly current = signal<SiteTheme>('light');

  constructor(
    @Inject(PLATFORM_ID) private platformId: Object,
    @Inject(DOCUMENT) private document: Document
  ) {
    if (!isPlatformBrowser(this.platformId)) return;

    const stored = localStorage.getItem(SiteThemeService.STORAGE_KEY);
    this.apply(stored === 'dark' ? 'dark' : 'light', false);
  }

  set(theme: SiteTheme): void {
    this.apply(theme, true);
  }

  toggle(): void {
    this.set(this.current() === 'dark' ? 'light' : 'dark');
  }

  private apply(theme: SiteTheme, persist: boolean): void {
    this.current.set(theme);
    const root = this.document.documentElement;
    root.setAttribute('data-site-theme', theme);
    // The page's own background must follow the theme too, or the dark theme
    // shows a white flash behind the app on overscroll.
    root.style.colorScheme = theme;
    if (persist) localStorage.setItem(SiteThemeService.STORAGE_KEY, theme);
  }
}
