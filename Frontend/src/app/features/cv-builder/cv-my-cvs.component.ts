import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

import { CvApiRecord, CvApiService } from './services/cv-api.service';
import { TemplateId } from './components/templates';
import { CvListComponent } from './components/cv-list/cv-list.component';
import { CvTemplateGalleryComponent } from './components/cv-template-gallery/cv-template-gallery.component';

/**
 * The "My CVs" dashboard screen – Authentic FlowCV Layout.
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
      <!-- ===== FlowCV Global Navbar ===== -->
      <header class="my-cvs__topbar">
        <div class="my-cvs__topbar-left">
          <!-- FlowCV Logo / Mark -->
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
              <span class="brand-text">FlowCV</span>
              <span class="brand-sub">Studio</span>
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
            <p>Loading your resumes…</p>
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
  styles: [
    `
      /* ── Page shell ── */
      .my-cvs {
        min-height: 100vh;
        background: #f5f5f0;
        color: #1a1a1a;
        display: flex;
        flex-direction: column;
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
      }

      /* ══ FlowCV Dark-Navy Topbar ══ */
      .my-cvs__topbar {
        height: 60px;
        padding: 0 24px;
        background: #1e2537;
        border-bottom: 1px solid #2d3548;
        display: flex;
        align-items: center;
        justify-content: space-between;
        position: sticky;
        top: 0;
        z-index: 100;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.18);
      }

      .my-cvs__topbar-left {
        display: flex;
        align-items: center;
        gap: 0;
      }

      .my-cvs__brand {
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        user-select: none;
        padding-right: 20px;
      }

      .my-cvs__brand-icon {
        width: 30px;
        height: 30px;
        border-radius: 8px;
        background: linear-gradient(135deg, #4c6ef5 0%, #3b5bdb 100%);
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 6px rgba(59, 91, 219, 0.4);
      }

      .my-cvs__brand-icon svg { width: 15px; height: 15px; }

      .my-cvs__brand-name {
        display: flex;
        align-items: baseline;
        gap: 4px;
      }

      .brand-text {
        font-weight: 700;
        font-size: 1rem;
        color: #ffffff;
        letter-spacing: -0.02em;
      }

      .brand-sub {
        font-size: 0.65rem;
        font-weight: 700;
        color: #4c6ef5;
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }

      .my-cvs__topbar-sep {
        width: 1px;
        height: 20px;
        background: #2d3548;
        margin: 0 4px;
      }

      .my-cvs__nav {
        display: flex;
        align-items: center;
        gap: 2px;
        padding-left: 4px;
      }

      .my-cvs__nav-link {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 14px;
        border-radius: 6px;
        border: 1px solid transparent;
        background: transparent;
        color: #8896b3;
        font-size: 0.84rem;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.15s ease;
        white-space: nowrap;
      }

      .my-cvs__nav-link:hover {
        color: #e2e8f0;
        background: rgba(255, 255, 255, 0.07);
      }

      .my-cvs__nav-link.active {
        color: #ffffff;
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.1);
        font-weight: 600;
      }

      .nav-count {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 1px 6px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.15);
        color: #c5d0e0;
        font-size: 0.72rem;
        font-weight: 700;
      }

      .my-cvs__nav-link.active .nav-count {
        background: #3b5bdb;
        color: #ffffff;
      }

      .my-cvs__topbar-right {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .btn-back-dashboard {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 14px;
        border-radius: 6px;
        border: 1px solid #2d3548;
        background: transparent;
        color: #8896b3;
        font-size: 0.82rem;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.15s ease;
        white-space: nowrap;
      }

      .btn-back-dashboard:hover {
        background: rgba(255, 255, 255, 0.07);
        color: #e2e8f0;
        border-color: #3d4d66;
      }

      .btn-flow-primary {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 8px 18px;
        border-radius: 999px;
        border: none;
        background: #3b5bdb;
        color: #ffffff;
        font-size: 0.84rem;
        font-weight: 600;
        cursor: pointer;
        box-shadow: 0 2px 8px rgba(59, 91, 219, 0.35);
        transition: all 0.15s ease;
        white-space: nowrap;
      }

      .btn-flow-primary:hover {
        background: #3451c7;
        box-shadow: 0 4px 14px rgba(59, 91, 219, 0.45);
        transform: translateY(-1px);
      }

      .my-cvs__content {
        flex: 1;
        width: 100%;
        box-sizing: border-box;
      }

      .my-cvs__loading {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 60vh;
        gap: 16px;
        color: #6b7280;
        font-size: 0.9rem;
      }

      .flow-spinner {
        width: 32px;
        height: 32px;
        border: 2.5px solid #e0e0db;
        border-top-color: #3b5bdb;
        border-radius: 50%;
        animation: spin 0.75s linear infinite;
      }

      @keyframes spin { to { transform: rotate(360deg); } }

      .my-cvs__error {
        max-width: 400px;
        margin: 80px auto;
        padding: 32px 24px;
        background: #ffffff;
        border: 1px solid #fde8e8;
        border-radius: 14px;
        text-align: center;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05);
      }

      .error-icon {
        width: 48px; height: 48px;
        border-radius: 50%;
        background: #fff5f5;
        color: #e03131;
        display: grid;
        place-items: center;
        margin: 0 auto 16px;
      }

      .my-cvs__error h3 { margin: 0 0 6px; font-size: 1.05rem; font-weight: 700; color: #1a1a1a; }
      .my-cvs__error p  { margin: 0 0 20px; color: #6b7280; font-size: 0.875rem; line-height: 1.5; }

      .btn-retry {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 8px 20px;
        border-radius: 999px;
        border: 1px solid #c8c8c3;
        background: #ffffff;
        color: #1a1a1a;
        font-weight: 600;
        font-size: 0.84rem;
        cursor: pointer;
        transition: all 0.15s ease;
      }

      .btn-retry:hover { background: #f5f5f0; border-color: #a8a8a3; }

      @media (max-width: 768px) {
        .my-cvs__topbar { padding: 0 16px; }
        .btn-back-dashboard span { display: none; }
      }
      .my-cvs__topbar-left {
        display: flex;
        align-items: center;
        gap: 20px;
      }

      .my-cvs__brand {
        display: flex;
        align-items: center;
        gap: 10px;
        cursor: pointer;
        user-select: none;
      }

      .my-cvs__brand-icon {
        width: 32px;
        height: 32px;
        border-radius: 9px;
        background: linear-gradient(135deg, #2b0b3c 0%, #4e037a 40%, #ff5858 100%);
        color: #ffffff;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 8px rgba(43, 11, 60, 0.25);
      }

      .my-cvs__brand-icon svg {
        width: 17px;
        height: 17px;
      }

      .my-cvs__brand-name {
        display: flex;
        align-items: baseline;
        gap: 4px;
      }

      .brand-text {
        font-weight: 800;
        font-size: 1.15rem;
        color: #0f172a;
        letter-spacing: -0.03em;
      }

      .brand-sub {
        font-size: 0.72rem;
        font-weight: 700;
        color: #64748b;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }

      .my-cvs__topbar-sep {
        width: 1px;
        height: 22px;
        background: #e2e8f0;
      }

      /* ── FlowCV Nav Links ── */
      .my-cvs__nav {
        display: flex;
        align-items: center;
        gap: 4px;
      }

      .my-cvs__nav-link {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 8px 14px;
        border-radius: 8px;
        border: none;
        background: transparent;
        color: #64748b;
        font-size: 0.88rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
      }

      .my-cvs__nav-link:hover {
        color: #0f172a;
        background: #f1f5f9;
      }

      .my-cvs__nav-link.active {
        color: #0f172a;
        background: #f1f5f9;
        font-weight: 700;
      }

      .nav-count {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 1px 7px;
        border-radius: 999px;
        background: #e2e8f0;
        color: #475569;
        font-size: 0.74rem;
        font-weight: 700;
      }

      /* ── Topbar Right Actions ── */
      .my-cvs__topbar-right {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .btn-back-dashboard {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 8px 14px;
        border-radius: 999px;
        border: 1px solid #e2e8f0;
        background: #ffffff;
        color: #475569;
        font-size: 0.84rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s ease;
      }

      .btn-back-dashboard:hover {
        background: #f8fafc;
        color: #0f172a;
        border-color: #cbd5e1;
      }

      .btn-flow-primary {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 9px 18px;
        border-radius: 999px;
        border: none;
        background: #0f172a;
        color: #ffffff;
        font-size: 0.86rem;
        font-weight: 600;
        cursor: pointer;
        box-shadow: 0 2px 6px rgba(15, 23, 42, 0.15);
        transition: all 0.15s ease;
      }

      .btn-flow-primary:hover {
        background: #000000;
        box-shadow: 0 4px 12px rgba(15, 23, 42, 0.25);
        transform: translateY(-1px);
      }

      /* ── Main Content Area ── */
      .my-cvs__content {
        flex: 1;
        width: 100%;
        box-sizing: border-box;
      }

      /* ── States ── */
      .my-cvs__loading {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 60vh;
        gap: 16px;
        color: #64748b;
        font-size: 0.95rem;
      }

      .flow-spinner {
        width: 36px;
        height: 36px;
        border: 3px solid #e2e8f0;
        border-top-color: #0f172a;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }

      @keyframes spin {
        to { transform: rotate(360deg); }
      }

      .my-cvs__error {
        max-width: 420px;
        margin: 80px auto;
        padding: 32px 24px;
        background: #ffffff;
        border: 1px solid #fee2e2;
        border-radius: 16px;
        text-align: center;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);
      }

      .error-icon {
        width: 52px;
        height: 52px;
        border-radius: 50%;
        background: #fef2f2;
        color: #ef4444;
        display: grid;
        place-items: center;
        margin: 0 auto 16px;
      }

      .my-cvs__error h3 {
        margin: 0 0 6px;
        font-size: 1.15rem;
        font-weight: 700;
        color: #0f172a;
      }

      .my-cvs__error p {
        margin: 0 0 20px;
        color: #64748b;
        font-size: 0.88rem;
        line-height: 1.5;
      }

      .btn-retry {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 8px 20px;
        border-radius: 999px;
        border: 1px solid #cbd5e1;
        background: #ffffff;
        color: #0f172a;
        font-weight: 600;
        font-size: 0.86rem;
        cursor: pointer;
        transition: all 0.15s ease;
      }

      .btn-retry:hover {
        background: #f8fafc;
        border-color: #94a3b8;
      }

      @media (max-width: 768px) {
        .my-cvs__topbar {
          padding: 0 16px;
        }

        .btn-back-dashboard span {
          display: none;
        }
      }
    `
  ]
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
