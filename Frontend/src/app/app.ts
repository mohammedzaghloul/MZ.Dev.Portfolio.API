import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastContainerComponent } from './shared/components/toast-container/toast-container.component';
import { LoadingBarComponent } from './shared/components/loading-bar/loading-bar.component';
import { ThemeService } from './core/services/theme.service';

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
}
