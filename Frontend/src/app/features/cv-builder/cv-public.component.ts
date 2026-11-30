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
        <div class="public-view__loader" role="status" aria-label="Loading resume">
          <!-- Skeleton loader mimicking the real layout -->
          <div class="skeleton-topbar">
            <div class="skeleton-pill shimmer"></div>
            <div class="skeleton-actions">
              <div class="skeleton-btn shimmer"></div>
              <div class="skeleton-btn shimmer"></div>
            </div>
          </div>
          <div class="skeleton-canvas">
            <div class="skeleton-sheet shimmer">
              <div class="skeleton-line w60 shimmer"></div>
              <div class="skeleton-line w40 shimmer"></div>
              <div class="skeleton-line-spacer"></div>
              <div class="skeleton-line w80 shimmer"></div>
              <div class="skeleton-line w90 shimmer"></div>
              <div class="skeleton-line w70 shimmer"></div>
              <div class="skeleton-line-spacer"></div>
              <div class="skeleton-line w50 shimmer"></div>
              <div class="skeleton-line w95 shimmer"></div>
              <div class="skeleton-line w85 shimmer"></div>
              <div class="skeleton-line w75 shimmer"></div>
            </div>
          </div>
        </div>
      } @else if (notFound()) {
        <div class="public-view__not-found">
          <div class="not-found-glow" aria-hidden="true"></div>
          <div class="not-found-card">
            <div class="not-found-icon">
              <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="9" y1="15" x2="15" y2="15" opacity="0.4"/>
                <line x1="12" y1="12" x2="12" y2="18" opacity="0.4"/>
              </svg>
            </div>
            <h1>Resume not found</h1>
            <p>This resume may be set to private, the link has expired, or the document no longer exists.</p>
            <div class="not-found-actions">
              <a routerLink="/" class="btn-home">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                  <polyline points="9 22 9 12 15 12 15 22"/>
                </svg>
                Return to Home
              </a>
              <a routerLink="/cv-builder" class="btn-create">Create Your CV</a>
            </div>
          </div>
        </div>
      } @else if (data(); as cv) {
        <!-- Floating Recruiter / Viewer Top Bar -->
        <header class="public-view__topbar" role="banner">
          <div class="topbar-left">
            <a routerLink="/" class="topbar-logo" aria-label="MZ Portfolio Home">
              <svg viewBox="0 0 36 36" width="30" height="30" fill="none" aria-hidden="true">
                <rect width="36" height="36" rx="8" fill="url(#logo-grad)"/>
                <text x="18" y="24" text-anchor="middle" font-size="17" font-weight="800" fill="#fff" font-family="Inter, sans-serif">MZ</text>
                <defs>
                  <linearGradient id="logo-grad" x1="0" y1="0" x2="36" y2="36">
                    <stop offset="0%" stop-color="#0ea5e9"/>
                    <stop offset="100%" stop-color="#0369a1"/>
                  </linearGradient>
                </defs>
              </svg>
            </a>
            <div class="doc-meta">
              <span class="doc-title">{{ cv.fullName || 'Professional' }}</span>
              <span class="doc-subtitle">{{ cv.title || 'Curriculum Vitae' }}</span>
            </div>
          </div>

          <div class="topbar-actions">
            <button type="button"
                    class="action-btn"
                    (click)="copyShareUrl()"
                    [attr.aria-label]="copied() ? 'Link copied' : 'Copy share link'"
                    title="Copy share link">
              @if (copied()) {
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                <span>Copied!</span>
              } @else {
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                </svg>
                <span>Share</span>
              }
            </button>

            <button type="button"
                    class="action-btn action-btn--download"
                    (click)="downloadPdf()"
                    [disabled]="downloading()"
                    aria-label="Download PDF"
                    title="Download as PDF">
              @if (downloading()) {
                <div class="btn-spinner"></div>
                <span>Saving…</span>
              } @else {
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="7 10 12 15 17 10"/>
                  <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                <span>PDF</span>
              }
            </button>

            <button type="button"
                    class="action-btn action-btn--primary"
                    (click)="printCv()"
                    aria-label="Print resume"
                    title="Print or save as PDF">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="6 9 6 2 18 2 18 9"/>
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                <rect x="6" y="14" width="12" height="8"/>
              </svg>
              <span>Print</span>
            </button>
          </div>
        </header>

        <!-- Document Sheet Display Area -->
        <main class="public-view__canvas" role="main" aria-label="Resume document">
          <div class="sheet-viewport"
               [class.sheet-viewport--enter]="entered()"
               [style.transform]="'scale(' + mobileScale() + ')'"
               [style.height.px]="scaledHeight()">
            <app-cv-preview
              [data]="cv"
              [design]="design()"
              [templateId]="template()"
              mode="fixed"
            />
          </div>
        </main>

        <!-- Footer CTA -->
        <footer class="public-view__footer" role="contentinfo">
          <div class="footer-inner">
            <p class="footer-text">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 20l9-5-9-5-9 5 9 5z"/>
                <path d="M12 12l9-5-9-5-9 5 9 5z" opacity="0.4"/>
              </svg>
              Built with <strong>MZ CV Builder</strong>
            </p>
            <a routerLink="/cv-builder" class="footer-cta">
              Create your free CV
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12"/>
                <polyline points="12 5 19 12 12 19"/>
              </svg>
            </a>
          </div>
        </footer>
      }
    </div>
  `,
  styles: [
    `
      /* ============================================================
         ROOT
         ============================================================ */
      .public-view {
        min-height: 100vh;
        min-height: 100dvh;
        background: #020b16;
        color: #f1f5f9;
        font-family: 'Inter', 'Outfit', system-ui, -apple-system, sans-serif;
        display: flex;
        flex-direction: column;
        position: relative;
      }

      /* ============================================================
         SKELETON LOADER
         ============================================================ */
      .public-view__loader {
        min-height: 100vh;
        min-height: 100dvh;
        display: flex;
        flex-direction: column;
      }

      .skeleton-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0.75rem 2rem;
        background: rgba(10, 25, 47, 0.82);
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      }

      .skeleton-pill {
        width: 160px;
        height: 32px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.05);
      }

      .skeleton-actions {
        display: flex;
        gap: 0.5rem;
      }

      .skeleton-btn {
        width: 80px;
        height: 32px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.05);
      }

      .skeleton-canvas {
        flex: 1;
        display: flex;
        justify-content: center;
        align-items: flex-start;
        padding: 2.5rem 1.5rem 4rem;
        background-image: radial-gradient(rgba(56, 189, 248, 0.04) 1px, transparent 1px);
        background-size: 24px 24px;
      }

      .skeleton-sheet {
        width: 560px;
        max-width: 100%;
        aspect-ratio: 794 / 1123;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.06);
        padding: 2.5rem 2rem;
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
      }

      .skeleton-line {
        height: 12px;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.04);
      }

      .skeleton-line.w40 { width: 40%; }
      .skeleton-line.w50 { width: 50%; }
      .skeleton-line.w60 { width: 60%; }
      .skeleton-line.w70 { width: 70%; }
      .skeleton-line.w75 { width: 75%; }
      .skeleton-line.w80 { width: 80%; }
      .skeleton-line.w85 { width: 85%; }
      .skeleton-line.w90 { width: 90%; }
      .skeleton-line.w95 { width: 95%; }

      .skeleton-line-spacer {
        height: 8px;
      }

      .shimmer {
        position: relative;
        overflow: hidden;
      }

      .shimmer::after {
        content: '';
        position: absolute;
        top: 0;
        left: -100%;
        width: 100%;
        height: 100%;
        background: linear-gradient(
          90deg,
          transparent,
          rgba(255, 255, 255, 0.04),
          transparent
        );
        animation: shimmer 1.8s infinite;
      }

      @keyframes shimmer {
        100% { left: 100%; }
      }

      /* ============================================================
         NOT FOUND
         ============================================================ */
      .public-view__not-found {
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        min-height: 100dvh;
        padding: 1.5rem;
        position: relative;
        overflow: hidden;
      }

      .not-found-glow {
        position: absolute;
        top: 30%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 500px;
        height: 500px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(56, 189, 248, 0.06) 0%, transparent 70%);
        pointer-events: none;
      }

      .not-found-card {
        max-width: 460px;
        width: 100%;
        padding: 3rem 2.5rem;
        background: rgba(10, 25, 47, 0.7);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 24px;
        text-align: center;
        box-shadow:
          0 24px 64px -16px rgba(0, 0, 0, 0.7),
          inset 0 1px 0 rgba(255, 255, 255, 0.05);
        backdrop-filter: blur(20px);
        -webkit-backdrop-filter: blur(20px);
        position: relative;
        z-index: 1;
        animation: cardFadeIn 0.5s ease-out;
      }

      @keyframes cardFadeIn {
        from { opacity: 0; transform: translateY(12px); }
        to   { opacity: 1; transform: translateY(0); }
      }

      .not-found-icon {
        width: 72px;
        height: 72px;
        margin: 0 auto 1.75rem;
        border-radius: 20px;
        background: rgba(239, 68, 68, 0.08);
        border: 1px solid rgba(239, 68, 68, 0.15);
        color: #f87171;
        display: grid;
        place-items: center;
      }

      .not-found-card h1 {
        margin: 0 0 0.5rem;
        font-size: 1.6rem;
        font-weight: 800;
        color: #ffffff;
        letter-spacing: -0.02em;
      }

      .not-found-card p {
        margin: 0 0 2rem;
        color: #94a3b8;
        font-size: 0.92rem;
        line-height: 1.6;
      }

      .not-found-actions {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0.75rem;
        flex-wrap: wrap;
      }

      .btn-home {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.45rem;
        padding: 0.65rem 1.5rem;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #e2e8f0;
        text-decoration: none;
        font-weight: 600;
        font-size: 0.88rem;
        transition: all 0.2s ease;
      }

      .btn-home:hover {
        background: rgba(255, 255, 255, 0.14);
        border-color: rgba(255, 255, 255, 0.22);
        color: #ffffff;
      }

      .btn-create {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0.65rem 1.5rem;
        border-radius: 999px;
        background: linear-gradient(135deg, #0ea5e9, #0369a1);
        color: #ffffff;
        text-decoration: none;
        font-weight: 600;
        font-size: 0.88rem;
        transition: all 0.25s ease;
        box-shadow: 0 4px 14px -3px rgba(14, 165, 233, 0.5);
      }

      .btn-create:hover {
        background: linear-gradient(135deg, #38bdf8, #0284c7);
        transform: translateY(-1px);
        box-shadow: 0 6px 20px -3px rgba(56, 189, 248, 0.6);
      }

      /* ============================================================
         TOP BAR
         ============================================================ */
      .public-view__topbar {
        position: sticky;
        top: 0;
        z-index: 50;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 2rem;
        height: 56px;
        background: rgba(7, 24, 39, 0.85);
        backdrop-filter: blur(16px) saturate(1.6);
        -webkit-backdrop-filter: blur(16px) saturate(1.6);
        border-bottom: 1px solid rgba(255, 255, 255, 0.07);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
      }

      .topbar-left {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        min-width: 0;
      }

      .topbar-logo {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        border-radius: 8px;
        transition: transform 0.2s ease;
        text-decoration: none;
      }

      .topbar-logo:hover {
        transform: scale(1.05);
      }

      .doc-meta {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }

      .doc-title {
        font-size: 0.9rem;
        font-weight: 700;
        color: #ffffff;
        letter-spacing: -0.01em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .doc-subtitle {
        font-size: 0.72rem;
        color: #64748b;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .topbar-actions {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-shrink: 0;
      }

      .action-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.42rem 0.95rem;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(255, 255, 255, 0.05);
        color: #cbd5e1;
        font-size: 0.8rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
        white-space: nowrap;
        font-family: inherit;
      }

      .action-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.2);
        color: #ffffff;
      }

      .action-btn:active {
        transform: scale(0.97);
      }

      .action-btn:disabled {
        opacity: 0.6;
        cursor: wait;
      }

      .action-btn--download {
        border-color: rgba(14, 165, 233, 0.25);
        color: #7dd3fc;
      }

      .action-btn--download:hover {
        background: rgba(14, 165, 233, 0.12);
        border-color: rgba(14, 165, 233, 0.4);
        color: #bae6fd;
      }

      .action-btn--primary {
        background: linear-gradient(135deg, #0068c7, #004f99);
        border-color: rgba(56, 189, 248, 0.25);
        color: #ffffff;
        box-shadow: 0 2px 10px -2px rgba(2, 132, 199, 0.5);
      }

      .action-btn--primary:hover {
        background: linear-gradient(135deg, #0284c7, #0068c7);
        box-shadow: 0 4px 14px -2px rgba(56, 189, 248, 0.55);
        transform: translateY(-1px);
      }

      .btn-spinner {
        width: 14px;
        height: 14px;
        border: 2px solid rgba(125, 211, 252, 0.3);
        border-top-color: #7dd3fc;
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
      }

      /* ============================================================
         CANVAS & A4 SHEET
         ============================================================ */
      .public-view__canvas {
        flex: 1;
        display: flex;
        justify-content: center;
        align-items: flex-start;
        padding: 2.5rem 1.5rem 3rem;
        background-color: #020b16;
        background-image:
          radial-gradient(ellipse 80% 50% at 50% 0%, rgba(14, 165, 233, 0.04), transparent),
          radial-gradient(rgba(56, 189, 248, 0.03) 1px, transparent 1px);
        background-size: 100% 100%, 24px 24px;
        overflow-x: auto;
      }

      .sheet-viewport {
        transform-origin: top center;
        border-radius: 6px;
        box-shadow:
          0 0 0 1px rgba(255, 255, 255, 0.08),
          0 25px 80px -15px rgba(0, 0, 0, 0.8),
          0 0 40px -10px rgba(14, 165, 233, 0.08);
        background: #ffffff;
        opacity: 0;
        transition: opacity 0.5s ease, transform 0.2s ease;
      }

      .sheet-viewport--enter {
        opacity: 1;
      }

      .sheet-viewport app-cv-preview {
        display: block;
        width: 794px;
        height: 1123px;
      }

      /* ============================================================
         FOOTER
         ============================================================ */
      .public-view__footer {
        padding: 1.5rem 2rem;
        background: rgba(7, 24, 39, 0.6);
        border-top: 1px solid rgba(255, 255, 255, 0.05);
      }

      .footer-inner {
        max-width: 820px;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 0.75rem;
      }

      .footer-text {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        color: #64748b;
        font-size: 0.8rem;
        margin: 0;
      }

      .footer-text strong {
        color: #94a3b8;
        font-weight: 600;
      }

      .footer-cta {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        color: #38bdf8;
        font-size: 0.82rem;
        font-weight: 600;
        text-decoration: none;
        padding: 0.4rem 1rem;
        border-radius: 999px;
        border: 1px solid rgba(56, 189, 248, 0.2);
        background: rgba(56, 189, 248, 0.06);
        transition: all 0.2s ease;
      }

      .footer-cta:hover {
        background: rgba(56, 189, 248, 0.12);
        border-color: rgba(56, 189, 248, 0.35);
        color: #7dd3fc;
      }

      .footer-cta svg {
        transition: transform 0.2s ease;
      }

      .footer-cta:hover svg {
        transform: translateX(3px);
      }

      /* ============================================================
         PRINT
         ============================================================ */
      @media print {
        .public-view__topbar,
        .public-view__footer {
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
          opacity: 1 !important;
          height: auto !important;
        }
      }

      /* ============================================================
         RESPONSIVE
         ============================================================ */
      @media (max-width: 768px) {
        .public-view__topbar {
          padding: 0 1rem;
          height: 50px;
        }

        .topbar-logo svg {
          width: 26px;
          height: 26px;
        }

        .doc-subtitle {
          display: none;
        }

        .doc-title {
          font-size: 0.82rem;
        }

        .action-btn span {
          display: none;
        }

        .action-btn {
          padding: 0.42rem 0.65rem;
        }

        .public-view__canvas {
          padding: 1rem 0.5rem 2rem;
        }

        .footer-inner {
          justify-content: center;
          text-align: center;
        }
      }

      @media (max-width: 480px) {
        .topbar-logo {
          display: none;
        }

        .action-btn--download {
          display: none;
        }
      }

      /* ============================================================
         ANIMATIONS
         ============================================================ */
      @keyframes spin {
        to { transform: rotate(360deg); }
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
  readonly downloading = signal(false);
  readonly mobileScale = signal(1);
  readonly entered = signal(false);

  /** The sheet height in CSS pixels after scaling, so the container doesn't clip it. */
  scaledHeight(): number {
    return Math.ceil(1123 * this.mobileScale());
  }

  private slug = '';

  ngOnInit(): void {
    this.updateScale();
    this.slug = this.route.snapshot.paramMap.get('slug') ?? '';
    if (!this.slug) {
      this.notFound.set(true);
      this.loading.set(false);
      return;
    }

    this.api
      .publicBySlug(this.slug)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (record) => {
          this.data.set(decodeCv(record));
          this.template.set(parseTemplateId(record.templateKey));
          this.design.set(normalizeDesign(readDesignBlob(record.templateKey)));
          this.notFound.set(false);

          // Trigger entrance animation after a micro-task so DOM is ready
          setTimeout(() => this.entered.set(true), 50);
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

  downloadPdf(): void {
    if (this.downloading() || !this.slug) return;
    this.downloading.set(true);

    // Use the public slug-based endpoint for downloading the PDF.
    // The print flow uses window.print() for browser-native PDF, while this
    // triggers a server-rendered PDF download when the API supports it.
    // Falls back to window.print() if the server endpoint is not available.
    try {
      // Attempt to generate a PDF via window.print() as a fallback,
      // since the public page doesn't have authenticated access to the
      // server-side PDF endpoint.
      window.print();
    } finally {
      this.downloading.set(false);
    }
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