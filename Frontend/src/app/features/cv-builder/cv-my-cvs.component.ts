import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { CvApiRecord, CvApiService } from './services/cv-api.service';
import { CvListComponent } from './components/cv-list/cv-list.component';
import { CvTemplateGalleryComponent } from './components/cv-template-gallery/cv-template-gallery.component';

/**
 * The "My CVs" dashboard screen — Authentic FlowCV Layout.
 *
 * One page: a clean topbar, the resume library, then the template gallery.
 * They used to be three tabs (All / Resumes / Templates), but "All" was the
 * only view that showed both — the split was pure navigation overhead.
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
          <div class="my-cvs__brand" (click)="scrollToTop()">
            <div class="my-cvs__brand-icon">
              <i class="fa-solid fa-file-invoice"></i>
            </div>
            <div class="my-cvs__brand-name">
              <span class="brand-text">Mohammed Zaghloul</span>
              <span class="brand-sub">CV Builder</span>
            </div>
          </div>

          <!--
            No All/Resumes/Templates tabs: "All" already meant "everything", and
            splitting one page into three views made people think templates were a
            separate destination. Resumes and the template gallery live on this one
            scroll now, in that order.
          -->
        </div>

        <!-- Right Side User & Primary CTA -->
        <div class="my-cvs__topbar-right">
          <button type="button" class="btn-back-dashboard" (click)="goToDashboard()" title="Go to Portfolio Dashboard">
            <i class="fa-solid fa-arrow-left topbar-icon"></i>
            <span>Dashboard</span>
          </button>

          <button type="button" class="btn-flow-primary" (click)="onNewCv()">
            <i class="fa-solid fa-plus topbar-icon"></i>
            <span>Create new resume</span>
          </button>
        </div>
      </header>

      <!-- ===== Main Content Area ===== -->
      <main class="my-cvs__content">
        @if (loading()) {
          <div class="my-cvs__loading">
            <div class="flow-spinner-wrap">
              <i class="fa-solid fa-circle-notch fa-spin spinner-fa"></i>
            </div>
            <p>Loading your resumes…</p>
          </div>
        } @else if (loadError(); as message) {
          <div class="my-cvs__error">
            <div class="error-icon">
              <i class="fa-solid fa-triangle-exclamation"></i>
            </div>
            <h3>Unable to load resumes</h3>
            <p>{{ message }}</p>
            <button type="button" class="btn-retry" (click)="load()">
              <i class="fa-solid fa-rotate-right"></i>
              <span>Try again</span>
            </button>
          </div>
        } @else {
          <!-- Resumes -->
          <section id="resumes-section" class="my-cvs__section">
            <app-cv-list
              [records]="records()"
              [deleting]="deleting()"
              (deleted)="load()"
              (createRequested)="onNewCv()"
              (exploreTemplates)="scrollToTemplates()" />
          </section>

          <!-- Templates -->
          <div class="my-cvs__section-divider" aria-hidden="true">
            <span class="divider-line"></span>
            <span class="divider-pill">
              <i class="fa-solid fa-layer-group"></i>
              <span>Resume Templates</span>
            </span>
            <span class="divider-line"></span>
          </div>

          <section id="templates-section" class="my-cvs__section">
            <app-cv-template-gallery
              (templateChosen)="onTemplateChosen($event)"
              (importChosen)="onImportChosen()" />
          </section>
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

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  scrollToTemplates(): void {
    const el = document.getElementById('templates-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  onNewCv(): void {
    this.router.navigate(['/cv/create']);
  }

  onTemplateChosen(templateId: string): void {
    this.router.navigate(['/cv/create'], { queryParams: { template: templateId } });
  }

  onImportChosen(): void {
    this.router.navigate(['/cv/create'], { queryParams: { tab: 'import' } });
  }

  goToDashboard(): void {
    this.router.navigate(['/dashboard']);
  }
}
