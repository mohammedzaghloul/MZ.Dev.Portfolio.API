import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { CvApiRecord, CvApiService } from './services/cv-api.service';
import { TemplateId } from './components/templates';
import { CvListComponent } from './components/cv-list/cv-list.component';
import { CvTemplateGalleryComponent } from './components/cv-template-gallery/cv-template-gallery.component';

/**
 * The "My CVs" dashboard screen â€“ Authentic FlowCV Layout.
 *
 * Provides a clean topbar with FlowCV branding, tabbed navigation between
 * "Resumes" and "Templates", and quick actions.
 */
@Component({
  selector: 'app-cv-my-cvs',
  standalone: true,
  imports: [CvListComponent, CvTemplateGalleryComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="my-cvs cv-builder-root">
      <!-- ===== Top bar ===== -->
      <header class="my-cvs__topbar">
        <div class="my-cvs__topbar-left">
          <!-- Product mark -->
          <div class="my-cvs__brand" (click)="activeTab.set('resumes')">
            <div class="my-cvs__brand-icon">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
              </svg>
            </div>
            <div class="my-cvs__brand-name">
              <span class="brand-text">MZ Portfolio</span>
              <span class="brand-sub">CV Builder</span>
            </div>
          </div>

          <span class="my-cvs__topbar-sep" aria-hidden="true"></span>

          <!-- FlowCV Navigation Tabs -->
          <nav class="my-cvs__nav" role="tablist">
            <button
              type="button"
              class="my-cvs__nav-link"
              [class.active]="activeTab() === 'resumes'"
              (click)="activeTab.set('resumes')">
              <span>Resumes</span>
              @if (records().length) {
                <span class="nav-count">{{ records().length }}</span>
              }
            </button>

            <button
              type="button"
              class="my-cvs__nav-link"
              [class.active]="activeTab() === 'templates'"
              (click)="activeTab.set('templates')">
              <span>Templates</span>
            </button>
          </nav>
        </div>

        <!-- Right Side User & Primary CTA -->
        <div class="my-cvs__topbar-right">
          <button type="button" class="btn-back-dashboard" (click)="goToDashboard()" title="Go to Portfolio Dashboard">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M19 12H5m0 0 6-6m-6 6 6 6"/>
            </svg>
            <span>Dashboard</span>
          </button>

          <button type="button" class="btn-flow-primary" (click)="onNewCv()">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            <span>Create new resume</span>
          </button>
        </div>
      </header>

      <!-- ===== Main Content Area ===== -->
      <main class="my-cvs__content">
        @if (loading()) {
          <div class="my-cvs__loading">
            <div class="flow-spinner"></div>
            <p>Loading your resumesâ€¦</p>
          </div>
        } @else if (loadError(); as message) {
          <div class="my-cvs__error">
            <div class="error-icon">
              <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
            <h3>Unable to load resumes</h3>
            <p>{{ message }}</p>
            <button type="button" class="btn-retry" (click)="load()">Try again</button>
          </div>
        } @else {
          @if (activeTab() === 'resumes') {
            <app-cv-list
              [records]="records()"
              [deleting]="deleting()"
              (deleted)="load()"
              (createRequested)="onNewCv()"
              (exploreTemplates)="activeTab.set('templates')" />
          } @else {
            <app-cv-template-gallery
              (templateChosen)="onTemplateChosen($event)"
              (importChosen)="onImportChosen()" />
          }
        }
      </main>
    </div>
  `,
  styleUrls: ['./cv-my-cvs.component.css', './cv-builder.tokens.css']
})
export class CvMyCvsComponent implements OnInit {
  private readonly api = inject(CvApiService);
  private readonly router = inject(Router);

  readonly records = signal<CvApiRecord[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly deleting = signal<string | null>(null);
  readonly activeTab = signal<'resumes' | 'templates'>('resumes');

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.api
      .list()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (items) => this.records.set(items),
        error: () => this.loadError.set('Could not retrieve your resumes. Please try again.')
      });
  }

  onNewCv(): void {
    this.router.navigate(['/cv/create']);
  }

  onTemplateChosen(templateId: TemplateId): void {
    this.router.navigate(['/cv/create'], { queryParams: { template: templateId } });
  }

  onImportChosen(): void {
    this.router.navigate(['/cv/create'], { queryParams: { tab: 'import' } });
  }

  goToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }
}
