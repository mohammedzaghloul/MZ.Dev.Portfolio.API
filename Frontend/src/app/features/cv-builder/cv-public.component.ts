import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { finalize } from 'rxjs';

import { CvApiService } from './services/cv-api.service';
import { CvData } from './models/cv-data.model';
import { decodeCv } from './models/cv-data-codec';
import { DEFAULT_DESIGN, DesignSettings, normalizeDesign } from './models/design-settings.model';
import { TemplateId, parseTemplateId } from './components/templates';
import { CvPreviewComponent } from './components/cv-preview/cv-preview.component';

/**
 * Public read-only CV viewer at `/resume/:slug`.
 * Styled like FlowCV public resume presentation with high-contrast document depth,
 * responsive mobile auto-fit, and recruiter utility actions (Print, PDF, Share).
 */
@Component({
  selector: 'app-cv-public',
  standalone: true,
  imports: [RouterModule, CvPreviewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="public-view cv-builder-root">
      @if (loading()) {
        <div class="public-view__loader">
          <div class="loader-spinner"></div>
          <p>Loading resume document…</p>
        </div>
      } @else if (notFound()) {
        <div class="public-view__not-found">
          <div class="not-found-card">
            <div class="not-found-icon">
              <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
            <h1>Resume not found</h1>
            <p>This resume is either private or the sharing link has expired.</p>
            <a routerLink="/" class="btn-home">Return to Home</a>
          </div>
        </div>
      } @else if (data(); as cv) {
        <!-- Floating Recruiter / Viewer Top Bar -->
        <header class="public-view__topbar">
          <div class="topbar-left">
            <span class="live-indicator" aria-hidden="true">
              <span class="live-dot"></span>
            </span>
            <div class="doc-meta">
              <span class="doc-title">{{ cv.fullName || 'Professional' }}</span>
              <span class="doc-subtitle">{{ cv.title || 'Curriculum Vitae' }}</span>
            </div>
          </div>

          <div class="topbar-actions">
            <button type="button" class="action-btn" (click)="copyShareUrl()" title="Copy share link">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
              </svg>
              <span>{{ copied() ? 'Copied!' : 'Share' }}</span>
            </button>

            <button type="button" class="action-btn action-btn--primary" (click)="printCv()" title="Print or save as PDF">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="6 9 6 2 18 2 18 9"/>
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                <rect x="6" y="14" width="12" height="8"/>
              </svg>
              <span>Print / PDF</span>
            </button>
          </div>
        </header>

        <!-- Document Sheet Display Area -->
        <main class="public-view__canvas">
          <div class="sheet-viewport" [style.transform]="'scale(' + mobileScale() + ')'">
            <app-cv-preview
              [data]="cv"
              [design]="design()"
              [templateId]="template()"
              mode="fixed"
            />
          </div>
        </main>
      }
    </div>
  `,
  styles: [
    `
      .public-view {
        min-height: 100vh;
        background: #030a14;
        color: #f1f5f9;
        font-family: 'Inter', system-ui, -apple-system, sans-serif;
        display: flex;
        flex-direction: column;
        position: relative;
      }

      /* Loader */
      .public-view__loader {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 80vh;
        gap: 1.25rem;
        color: #94a3b8;
        font-size: 0.95rem;
      }

      .loader-spinner {
        width: 36px;
        height: 36px;
        border: 3px solid rgba(56, 189, 248, 0.2);
        border-top-color: #38bdf8;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
      }

      @keyframes spin {
        to { transform: rotate(360deg); }
      }

      /* Not Found */
      .public-view__not-found {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        padding: 1.5rem;
      }

      .not-found-card {
        max-width: 440px;
        width: 100%;
        padding: 2.5rem 2rem;
        background: #0a192f;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 20px;
        text-align: center;
        box-shadow: 0 20px 40px -10px rgba(0, 0, 0, 0.6);
      }

      .not-found-icon {
        width: 64px;
        height: 64px;
        margin: 0 auto 1.5rem;
        border-radius: 50%;
        background: rgba(239, 68, 68, 0.1);
        border: 1px solid rgba(239, 68, 68, 0.2);
        color: #f87171;
        display: grid;
        place-items: center;
      }

      .not-found-card h1 {
        margin: 0 0 0.5rem;
        font-size: 1.5rem;
        font-weight: 700;
        color: #ffffff;
      }

      .not-found-card p {
        margin: 0 0 1.75rem;
        color: #94a3b8;
        font-size: 0.92rem;
        line-height: 1.5;
      }

      .btn-home {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0.65rem 1.5rem;
        border-radius: 999px;
        background: #0284c7;
        color: #ffffff;
        text-decoration: none;
        font-weight: 600;
        font-size: 0.88rem;
        transition: all 0.2s ease;
      }

      .btn-home:hover {
        background: #0ea5e9;
        transform: translateY(-1px);
      }

      /* Top Bar */
      .public-view__topbar {
        position: sticky;
        top: 0;
        z-index: 50;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0.75rem 2rem;
        background: rgba(10, 25, 47, 0.82);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }

      .topbar-left {
        display: flex;
        align-items: center;
        gap: 0.85rem;
      }

      .live-indicator {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: rgba(16, 185, 129, 0.12);
      }

      .live-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #10b981;
        box-shadow: 0 0 10px #10b981;
      }

      .doc-meta {
        display: flex;
        flex-direction: column;
      }

      .doc-title {
        font-size: 0.95rem;
        font-weight: 700;
        color: #ffffff;
        letter-spacing: -0.01em;
      }

      .doc-subtitle {
        font-size: 0.75rem;
        color: #94a3b8;
      }

      .topbar-actions {
        display: flex;
        align-items: center;
        gap: 0.65rem;
      }

      .action-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;
        padding: 0.5rem 1.1rem;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        background: rgba(255, 255, 255, 0.06);
        color: #e2e8f0;
        font-size: 0.84rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .action-btn:hover {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.25);
        color: #ffffff;
      }

      .action-btn--primary {
        background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
        border-color: rgba(56, 189, 248, 0.35);
        color: #ffffff;
        box-shadow: 0 4px 14px -3px rgba(2, 132, 199, 0.5);
      }

      .action-btn--primary:hover {
        background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
        box-shadow: 0 6px 18px -3px rgba(56, 189, 248, 0.6);
        transform: translateY(-1px);
      }

      /* Canvas & A4 Sheet */
      .public-view__canvas {
        flex: 1;
        display: flex;
        justify-content: center;
        align-items: flex-start;
        padding: 2.5rem 1.5rem 4rem;
        background-color: #030a14;
        background-image: radial-gradient(rgba(56, 189, 248, 0.08) 1px, transparent 1px);
        background-size: 24px 24px;
        overflow-x: auto;
      }

      .sheet-viewport {
        transform-origin: top center;
        border-radius: 6px;
        box-shadow:
          0 25px 60px -15px rgba(0, 0, 0, 0.75),
          0 0 0 1px rgba(255, 255, 255, 0.12);
        background: #ffffff;
        transition: transform 0.2s ease;
      }

      .sheet-viewport app-cv-preview {
        display: block;
        width: 794px;
        height: 1123px;
      }

      /* Print Styles */
      @media print {
        .public-view__topbar {
          display: none !important;
        }

        .public-view,
        .public-view__canvas {
          background: #ffffff !important;
          padding: 0 !important;
          margin: 0 !important;
        }

        .sheet-viewport {
          transform: none !important;
          box-shadow: none !important;
          border-radius: 0 !important;
        }
      }

      @media (max-width: 640px) {
        .public-view__topbar {
          padding: 0.65rem 1rem;
        }

        .doc-subtitle {
          display: none;
        }

        .public-view__canvas {
          padding: 1.25rem 0.5rem 3rem;
        }
      }
    `
  ],
  styleUrls: ['./cv-builder.tokens.css']
})
export class CvPublicComponent implements OnInit {
  private readonly api = inject(CvApiService);
  private readonly route = inject(ActivatedRoute);

  readonly data = signal<CvData | null>(null);
  readonly design = signal<DesignSettings>(DEFAULT_DESIGN);
  readonly template = signal<TemplateId>('classic');
  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly copied = signal(false);
  readonly mobileScale = signal(1);

  ngOnInit(): void {
    this.updateScale();
    const slug = this.route.snapshot.paramMap.get('slug');
    if (!slug) {
      this.notFound.set(true);
      this.loading.set(false);
      return;
    }

    this.api
      .publicBySlug(slug)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (record) => {
          this.data.set(decodeCv(record));
          this.template.set(parseTemplateId(record.templateKey));
          this.design.set(normalizeDesign(readDesignBlob(record.templateKey)));
          this.notFound.set(false);
        },
        error: () => this.notFound.set(true)
      });
  }

  @HostListener('window:resize')
  onResize(): void {
    this.updateScale();
  }

  private updateScale(): void {
    if (typeof window === 'undefined') return;
    const padding = 32;
    const availableWidth = window.innerWidth - padding;
    if (availableWidth < 794) {
      const scale = Math.max(0.35, Math.min(1, availableWidth / 794));
      this.mobileScale.set(Math.round(scale * 100) / 100);
    } else {
      this.mobileScale.set(1);
    }
  }

  printCv(): void {
    window.print();
  }

  copyShareUrl(): void {
    if (typeof window === 'undefined') return;
    navigator.clipboard?.writeText(window.location.href).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2500);
    });
  }
}

function readDesignBlob(templateKey: string | null | undefined): unknown {
  if (!templateKey || !templateKey.trimStart().startsWith('{')) return undefined;
  try {
    return JSON.parse(templateKey);
  } catch {
    return undefined;
  }
}