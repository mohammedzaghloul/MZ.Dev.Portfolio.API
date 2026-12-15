import { Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastContainerComponent } from './shared/components/toast-container/toast-container.component';
import { LoadingBarComponent } from './shared/components/loading-bar/loading-bar.component';
import { SeoService } from './core/services/seo.service';
import { ThemeService } from './core/services/theme.service';
import { LanguageService } from './core/services/language.service';
import { SiteThemeService } from './core/services/site-theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastContainerComponent, LoadingBarComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  // Injected here so the body[data-theme] attribute is applied on every page —
  // pages that never inject ThemeService themselves (login, register) would
  // otherwise fall back to the blue :root accent instead of the user's theme.
  private readonly themeService = inject(ThemeService);

  // Applied here for the same reason: the stored light/dark choice has to reach
  // <html data-site-theme> on every page, not only where the picker lives.
  private readonly siteTheme = inject(SiteThemeService);

  // Title, description, canonical and the social tags are set per route here,
  // once, instead of by whichever page happens to be open.
  private readonly seo = inject(SeoService);

  // The skip link is the first thing a keyboard user meets, so it follows the
  // interface language like the rest of the copy.
  readonly language = inject(LanguageService);
  readonly skipLabel = computed(() =>
    this.language.lang() === 'ar' ? 'تخطَّ إلى المحتوى الرئيسي' : 'Skip to main content'
  );

  constructor() {
    this.seo.start();
  }
}
