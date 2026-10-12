import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

export type CvTemplatePreset =
  | 'ats' | 'modern' | 'minimal' | 'photoFormal'
  | 'classic-portrait' | 'condensed-rule' | 'mercury-flow' | 'saffron-line'
  | 'refined' | 'classic-pure' | 'even-line' | 'executive' | 'split-rule'
  | 'classic-slate' | 'pure-baseline' | 'classic-clear';
type CvTemplateCategory = 'all' | 'simple' | 'modern' | 'creative';
type GalleryTemplate = {
  name: string;
  description: string;
  category: Exclude<CvTemplateCategory, 'all'>;
  preset: CvTemplatePreset;
  preview: string;
  photo: boolean;
  layout: 'one' | 'two';
};

@Component({
  selector: 'app-cv-template-gallery',
  standalone: true,
  imports: [CommonModule, RouterLink],
  styleUrl: './cv-template-gallery.component.css',
  template: `
    <div class="template-gallery">
      <header class="gallery-header">
        <a routerLink="/cv/my-cvs" class="gallery-brand" aria-label="Back to My CVs">
          <img src="/mz_favicon.png" width="40" height="40" alt="" />
          <span>MZ <small>RESUME BUILDER</small></span>
        </a>
        <a routerLink="/cv/my-cvs" class="gallery-back"><i class="fas fa-arrow-left" aria-hidden="true"></i> My CVs</a>
      </header>

      <section class="gallery-main" aria-label="Resume templates">
        <div class="gallery-intro">
          <p class="gallery-eyebrow">Start with a design</p>
          <h1>Choose a resume template</h1>
          <p>Pick a layout to get started. You can change it and customize everything later.</p>
        </div>

        <div class="gallery-toolbar">
          <div class="template-filters" role="group" aria-label="Filter resume templates">
            <button type="button" *ngFor="let category of categories"
              [class.active]="activeCategory() === category.key"
              [attr.aria-pressed]="activeCategory() === category.key"
              (click)="activeCategory.set(category.key)">
              <i *ngIf="category.icon" class="fas" [ngClass]="category.icon" aria-hidden="true"></i>
              {{ category.label }}
            </button>
          </div>
          <button type="button" class="import-action" (click)="importResume.emit()">
            <i class="fas fa-file-arrow-up" aria-hidden="true"></i> Import an existing resume
          </button>
        </div>

        <div class="template-grid">
          <button type="button" class="template-card import-card" aria-label="Import an existing resume"
            (click)="importResume.emit()">
            <span class="template-preview import-preview">
              <span class="import-dropzone">
                <i class="fas fa-file-arrow-up" aria-hidden="true"></i>
                <strong>Import resume</strong>
                <small>Start with a PDF or Word document</small>
              </span>
            </span>
            <span class="template-name">Use your existing resume</span>
          </button>

          <button type="button" class="template-card" *ngFor="let template of visibleTemplates"
            [attr.aria-label]="'Preview ' + template.name + ' template'"
            (click)="openTemplatePreview(template)">
            <span class="template-preview" [ngClass]="'preview-' + template.preview" aria-hidden="true">
              <ng-container *ngTemplateOutlet="resumePage; context: { $implicit: template }"></ng-container>
              <span class="template-hover"><i class="fas fa-eye" aria-hidden="true"></i> Preview template</span>
            </span>
            <span class="template-name">{{ template.name }} <small>{{ template.description }}</small></span>
          </button>
        </div>
      </section>

      <ng-template #resumePage let-template>
        <span class="mock-page">
          <span class="mock-header">
            <span class="mock-identity">
              <img *ngIf="template.photo" class="mock-avatar" src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=face" alt="Profile" />
              <span class="mock-head-copy">
                <strong>Alex Morgan</strong>
                <small>Senior Product Designer</small>
                <span class="mock-contact" *ngIf="template.preview !== 'mercury-flow'">Brooklyn, NY · alex.morgan&#64;mail.com · portfolio.com</span>
              </span>
            </span>
            <span class="mock-contact mock-contact-aside" *ngIf="template.preview === 'mercury-flow'">
              <span>Brooklyn, NY</span>
              <span>alex.morgan&#64;mail.com</span>
              <span>portfolio.com</span>
            </span>
          </span>
          <span class="mock-columns">
            <span class="mock-main" [class.mock-main-split]="template.layout === 'two'">
              <span class="mock-section-group">
                <strong class="mock-section-title">PROFILE</strong>
                <span class="mock-copy">Product designer building clear, useful digital experiences from research through launch.</span>
              </span>
              <span class="mock-section-group">
                <strong class="mock-section-title">EXPERIENCE</strong>
                <span class="mock-entry">
                  <span class="mock-entry-heading"><b>Senior Product Designer</b><time>2022 — NOW</time></span>
                  <span class="mock-entry-subtitle">Northstar Studio · New York</span>
                  <span class="mock-copy">Led product redesign, improving task completion by 32%.</span>
                  <span class="mock-copy">Partnered with engineering to ship accessible features.</span>
                </span>
                <span class="mock-entry">
                  <span class="mock-entry-heading"><b>Product Designer</b><time>2019 — 2022</time></span>
                  <span class="mock-entry-subtitle">Fieldwork Digital</span>
                  <span class="mock-copy">Designed research-led web and mobile experiences.</span>
                </span>
                <ng-container *ngIf="template.preview === 'classic-clear'">
                  <span class="mock-entry">
                    <span class="mock-entry-heading"><b>Associate Product Designer</b><time>2017 — 2019</time></span>
                    <span class="mock-entry-subtitle">Brightpath Services · Toronto</span>
                    <span class="mock-copy">Improved onboarding and helped ship accessible product updates.</span>
                  </span>
                  <span class="mock-entry">
                    <span class="mock-entry-heading"><b>Design Assistant</b><time>2016 — 2017</time></span>
                    <span class="mock-entry-subtitle">University Design Lab</span>
                    <span class="mock-copy">Prepared prototypes and supported user research sessions.</span>
                  </span>
                </ng-container>
              </span>
              <span class="mock-section-group">
                <strong class="mock-section-title">SELECTED PROJECT</strong>
                <span class="mock-entry-heading"><b>Commerce Platform</b><time>2023</time></span>
                <span class="mock-copy">A faster, simpler checkout for growing online stores.</span>
              </span>
              <ng-container *ngIf="template.layout !== 'two'">
                <span class="mock-section-group">
                  <strong class="mock-section-title">EDUCATION</strong>
                  <span class="mock-entry-heading"><b>B.A. Interaction Design</b><time>2015 — 2019</time></span>
                  <span class="mock-entry-subtitle">Parsons School of Design</span>
                </span>
                <ng-container *ngIf="template.preview === 'classic-clear'">
                  <span class="mock-section-group">
                    <strong class="mock-section-title">CERTIFICATES</strong>
                    <span class="mock-skill-list">Certified ScrumMaster · Google Project Management Certificate</span>
                  </span>
                  <span class="mock-section-group">
                    <strong class="mock-section-title">LANGUAGES</strong>
                    <span class="mock-skill-list">English · Spanish</span>
                  </span>
                </ng-container>
                <span class="mock-section-group mock-skills-section">
                  <strong class="mock-section-title">CORE SKILLS</strong>
                  <span class="mock-skill-list">Product strategy · UX research · Prototyping · Figma · Design systems</span>
                </span>
              </ng-container>
            </span>
            <span class="mock-side" *ngIf="template.layout === 'two'">
              <span class="mock-section-group">
                <strong class="mock-section-title">CORE SKILLS</strong>
                <span class="mock-skill-list">Product strategy<br />UX research<br />Prototyping<br />Figma<br />Design systems</span>
              </span>
              <span class="mock-section-group">
                <strong class="mock-section-title">EDUCATION</strong>
                <span class="mock-entry-heading"><b>B.A. Interaction Design</b></span>
                <span class="mock-entry-subtitle">Parsons School of Design</span>
                <time>2015 — 2019</time>
              </span>
              <span class="mock-section-group">
                <strong class="mock-section-title">LANGUAGES</strong>
                <span class="mock-skill-list">English · Spanish</span>
              </span>
            </span>
          </span>
        </span>
      </ng-template>

      <div class="template-detail-backdrop" *ngIf="selectedTemplate() as template" (click)="closeTemplatePreview()">
        <section class="template-detail-dialog" role="dialog" aria-modal="true"
          [attr.aria-label]="template.name + ' template preview'" (click)="$event.stopPropagation()">
          <button type="button" class="detail-back" (click)="closeTemplatePreview()">
            <i class="fas fa-arrow-left" aria-hidden="true"></i> Back to templates
          </button>
          <div class="detail-preview-pane">
            <div class="template-preview detail-preview" [ngClass]="'preview-' + template.preview">
              <ng-container *ngTemplateOutlet="resumePage; context: { $implicit: template }"></ng-container>
            </div>
          </div>
          <aside class="template-detail-info">
            <div>
              <p class="gallery-eyebrow">Resume template</p>
              <h2>{{ template.name }}</h2>
              <p class="detail-description">{{ template.description }}. Crafted to keep your experience clear, readable, and easy to tailor.</p>
              <ul class="detail-features">
                <li><i class="fas fa-file-lines" aria-hidden="true"></i> A4-ready page layout</li>
                <li><i class="fas fa-pen-to-square" aria-hidden="true"></i> Fully editable content</li>
                <li><i class="fas fa-sliders" aria-hidden="true"></i> Customizable style and layout</li>
                <li><i class="fas fa-file-pdf" aria-hidden="true"></i> Print-ready PDF export</li>
              </ul>
            </div>
            <div class="detail-actions">
              <div class="detail-navigation">
                <button type="button" aria-label="Previous template" (click)="moveTemplatePreview(-1)">
                  <i class="fas fa-arrow-left" aria-hidden="true"></i>
                </button>
                <span>{{ selectedTemplateIndex + 1 }} of {{ visibleTemplates.length }}</span>
                <button type="button" aria-label="Next template" (click)="moveTemplatePreview(1)">
                  <i class="fas fa-arrow-right" aria-hidden="true"></i>
                </button>
              </div>
              <button type="button" class="use-template-button" (click)="chooseTemplate(template)">
                Use this template
              </button>
            </div>
          </aside>
        </section>
      </div>
    </div>
  `
})
export class CvTemplateGalleryComponent {
  @Output() readonly templateSelected = new EventEmitter<CvTemplatePreset>();
  @Output() readonly importResume = new EventEmitter<void>();

  readonly activeCategory = signal<CvTemplateCategory>('all');
  readonly selectedTemplate = signal<GalleryTemplate | null>(null);
  readonly categories: Array<{ key: CvTemplateCategory; label: string; icon?: string }> = [
    { key: 'all', label: 'All templates' },
    { key: 'simple', label: 'Simple', icon: 'fa-briefcase' },
    { key: 'modern', label: 'Modern', icon: 'fa-cube' },
    { key: 'creative', label: 'Creative', icon: 'fa-wand-magic-sparkles' }
  ];

  readonly templates: GalleryTemplate[] = [
    {
      name: 'Classic Clear',
      description: 'A crisp, text-first resume with classic typography',
      category: 'simple',
      preset: 'classic-clear',
      preview: 'classic-clear',
      photo: false,
      layout: 'one'
    },
    {
      name: 'Classic Portrait',
      description: 'A personal, polished profile',
      category: 'creative',
      preset: 'classic-portrait',
      preview: 'classic-portrait',
      photo: true,
      layout: 'one'
    },
    {
      name: 'Condensed Rule',
      description: 'Compact, precise, and easy to scan',
      category: 'simple',
      preset: 'condensed-rule',
      preview: 'condensed-rule',
      photo: false,
      layout: 'one'
    },
    {
      name: 'Mercury Flow',
      description: 'A flowing modern header and clean sections',
      category: 'modern',
      preset: 'mercury-flow',
      preview: 'mercury-flow',
      photo: true,
      layout: 'one'
    },
    {
      name: 'Saffron Line',
      description: 'Warm accent lines with a crisp layout',
      category: 'modern',
      preset: 'saffron-line',
      preview: 'saffron-line',
      photo: false,
      layout: 'one'
    },
    {
      name: 'Refined',
      description: 'Quiet typography with considered spacing',
      category: 'simple',
      preset: 'refined',
      preview: 'refined',
      photo: false,
      layout: 'one'
    },
    {
      name: 'Classic Pure',
      description: 'Traditional type, no visual clutter',
      category: 'simple',
      preset: 'classic-pure',
      preview: 'classic-pure',
      photo: false,
      layout: 'one'
    },
    {
      name: 'Even Line',
      description: 'Balanced sections separated by fine rules',
      category: 'simple',
      preset: 'even-line',
      preview: 'even-line',
      photo: false,
      layout: 'one'
    },
    {
      name: 'Executive',
      description: 'Professional two-column layout',
      category: 'modern',
      preset: 'executive',
      preview: 'executive',
      photo: true,
      layout: 'two'
    },
    {
      name: 'Split Rule',
      description: 'Two-column design with clear separation',
      category: 'modern',
      preset: 'split-rule',
      preview: 'split-rule',
      photo: false,
      layout: 'two'
    },
    {
      name: 'Classic Slate',
      description: 'Elegant gray theme with side column',
      category: 'simple',
      preset: 'classic-slate',
      preview: 'classic-slate',
      photo: true,
      layout: 'two'
    },
    {
      name: 'Pure Baseline',
      description: 'ATS-friendly, clean and simple',
      category: 'simple',
      preset: 'pure-baseline',
      preview: 'pure-baseline',
      photo: false,
      layout: 'one'
    }
  ];

  get visibleTemplates() {
    const category = this.activeCategory();
    return category === 'all'
      ? this.templates
      : this.templates.filter((template) => template.category === category);
  }

  get selectedTemplateIndex(): number {
    const selected = this.selectedTemplate();
    return selected ? this.visibleTemplates.indexOf(selected) : -1;
  }

  openTemplatePreview(template: GalleryTemplate): void {
    this.selectedTemplate.set(template);
  }

  closeTemplatePreview(): void {
    this.selectedTemplate.set(null);
  }

  moveTemplatePreview(direction: -1 | 1): void {
    const templates = this.visibleTemplates;
    const currentIndex = this.selectedTemplateIndex;
    if (!templates.length || currentIndex < 0) return;
    const nextIndex = (currentIndex + direction + templates.length) % templates.length;
    this.selectedTemplate.set(templates[nextIndex]);
  }

  chooseTemplate(template: GalleryTemplate): void {
    this.closeTemplatePreview();
    this.templateSelected.emit(template.preset);
  }

  @HostListener('document:keydown', ['$event'])
  handlePreviewKeyboard(event: KeyboardEvent): void {
    if (!this.selectedTemplate()) return;
    if (event.key === 'Escape') {
      this.closeTemplatePreview();
    } else if (event.key === 'ArrowLeft') {
      this.moveTemplatePreview(-1);
    } else if (event.key === 'ArrowRight') {
      this.moveTemplatePreview(1);
    }
  }
}
