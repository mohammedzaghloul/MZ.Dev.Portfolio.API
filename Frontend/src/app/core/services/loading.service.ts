import { Injectable, computed, signal } from '@angular/core';

/**
 * Tracks in-flight HTTP requests via the loading interceptor so the top
 * progress bar can reflect background activity anywhere in the app.
 */
@Injectable({
  providedIn: 'root'
})
export class LoadingService {
  private readonly pendingCount = signal(0);

  readonly isActive = computed(() => this.pendingCount() > 0);

  start(): void {
    this.pendingCount.update((count) => count + 1);
  }

  stop(): void {
    this.pendingCount.update((count) => Math.max(0, count - 1));
  }
}
