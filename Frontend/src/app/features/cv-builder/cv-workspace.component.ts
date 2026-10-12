import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  ViewEncapsulation,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';

import { CvApiService, validateUpload } from './services/cv-api.service';
import { CvData } from './models/cv-data.model';
import {
  CV_FONT_OPTIONS,
  CV_FONT_SIZE_OPTIONS,
  CV_SECTION_KEYS,
  CV_SPACING_OPTIONS,
  CvSectionKey,
  CV_ACCENT_PALETTE,
  DesignSettings,
  normalizeDesign
} from './models/design-settings.model';
import {
  CvDocument,
  demoCvData,
  documentFromStored,
  emptyCvDocument
} from './models/cv-document.model';
import { CvSavePolicy } from './models/cv-save-policy';
import { CvPreviewComponent } from './components/cv-preview/cv-preview.component';
import { EntryListEditorComponent, EntrySpec } from './components/entry-list-editor/entry-list-editor.component';
import { TemplateId, isTemplateReady } from './components/templates';
import { environment } from '../../../environments/environment';

type Tab = 'content' | 'style' | 'export' | 'import';

const AUTOSAVE_DELAY_MS = 800;

@Component({
  selector: 'app-cv-workspace',
  standalone: true,
  imports: [FormsModule, CvPreviewComponent, EntryListEditorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-workspace.component.html',
  styleUrls: ['./cv-workspace.component.css', './cv-builder.tokens.css'],
  encapsulation: ViewEncapsulation.None
})
export class CvWorkspaceComponent implements OnInit {
  private readonly api = inject(CvApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);

  readonly doc = signal<CvDocument>(emptyCvDocument());
  readonly tab = signal<Tab>('content');
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly saving = signal(false);
  readonly savedAt = signal<Date | null>(null);
  readonly overflows = signal(false);
  readonly toast = signal<string | null>(null);
  readonly importError = signal<string | null>(null);
  readonly importing = signal(false);

  /**
   * Which Content cards are expanded.
   *
   * Only the profile card starts open. Opening all eight at once pushes the
   * other sections off the bottom of a 600px-tall pane and makes the editor
   * read as one long wall of inputs, which is the opposite of what an
   * accordion is for. Each section opens when it is the one being edited.
   *
   * Keyed by string rather than by `CvSectionKey` because the profile card is
   * an editor concern, not a section of the document — it has no counterpart
   * in the rendered page.
   */
  readonly openCards = signal(new Set<string>(['profile']));

  readonly accentPalette = CV_ACCENT_PALETTE;
  readonly fontOptions = CV_FONT_OPTIONS;
  readonly fontSizeOptions = CV_FONT_SIZE_OPTIONS;
  readonly spacingOptions = CV_SPACING_OPTIONS;
  readonly sectionKeys = CV_SECTION_KEYS;

  /** Section labels, used by both the Content cards and the Style order list. */
  readonly sectionLabels: Record<CvSectionKey, string> = {
    summary: 'Summary',
    education: 'Education',
    languages: 'Languages',
    skills: 'Skills',
    experience: 'Professional Experience',
    projects: 'Projects',
    certificates: 'Certificates'
  };

  sectionLabel(key: CvSectionKey): string {
    return this.design().sectionLabels[key] || this.sectionLabels[key];
  }

  setSectionLabel(key: CvSectionKey, label: string): void {
    this.setDesign({
      sectionLabels: { ...this.design().sectionLabels, [key]: label }
    });
  }

  readonly isNew = computed(() => this.doc().id === null);
  readonly design = computed(() => this.doc().design);
  readonly data = computed(() => this.doc().data);

  /**
   * True while nothing has been typed into the document.
   *
   * The page renders as an empty white sheet in that state, which reads as a
   * broken preview rather than a blank CV. The editor uses this to offer the
   * three ways to fill it in over the top of the sheet.
   */
  readonly isBlank = computed(() => {
    const data = this.data();
    return (
      !data.fullName?.trim() &&
      !data.title?.trim() &&
      !data.summary?.trim() &&
      !data.email?.trim() &&
      !data.phone?.trim() &&
      !data.location?.trim() &&
      !data.linkedin?.trim() &&
      !data.experience.length &&
      !data.education.length &&
      !data.projects.length &&
      !data.languages.length &&
      !data.skills.length &&
      !data.certificates.length
    );
  });

  readonly publicLink = computed(() =>
    this.doc().slug
      ? `${environment.siteUrl || window.location.origin}/resume/${this.doc().slug}`
      : ''
  );

  /** Which editor controls the current document exposes. */
  readonly experienceSpec: EntrySpec = {
    fields: [
      { key: 'role', label: 'Role', placeholder: 'Backend Developer' },
      { key: 'company', label: 'Company', placeholder: 'Company name' },
      { key: 'period', label: 'Period', placeholder: '2021 – 2023' },
      { key: 'place', label: 'Location', placeholder: 'Leave empty if unknown' }
    ],
    headingKeys: ['role', 'company'],
    bullets: true,
    addLabel: 'Add experience'
  };

  readonly projectSpec: EntrySpec = {
    fields: [
      { key: 'name', label: 'Project', placeholder: 'Project name' },
      { key: 'company', label: 'Company', placeholder: 'Optional' },
      { key: 'period', label: 'Period', placeholder: '2023' },
      { key: 'place', label: 'Location', placeholder: 'Optional' }
    ],
    headingKeys: ['name', 'company'],
    bullets: true,
    addLabel: 'Add project'
  };

  readonly educationSpec: EntrySpec = {
    fields: [
      { key: 'degree', label: 'Degree', placeholder: 'BSc Computer Science' },
      { key: 'school', label: 'School', placeholder: 'University name' },
      { key: 'period', label: 'Period', placeholder: '2016 – 2020' },
      { key: 'place', label: 'Location', placeholder: 'Optional' }
    ],
    headingKeys: ['degree', 'school'],
    addLabel: 'Add education'
  };

  readonly languageSpec: EntrySpec = {
    fields: [{ key: 'name', label: 'Language', placeholder: 'English' }],
    headingKeys: ['name'],
    addLabel: 'Add language'
  };

  private autosaveTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly savePolicy = new CvSavePolicy();
  /** Guards the autosave effect so loading a CV never triggers a write-back. */
  private loaded = false;

  constructor() {
    // Autosave. Every mutation flows through `doc`, so debouncing here covers
    // content edits, style changes and section visibility at once.
    effect(() => {
      const current = this.doc();
      if (!this.loaded || !this.savePolicy.canAutosave()) return;

      // Reading both keeps the effect subscribed to the whole document.
      this.design().accent;
      current.data.fullName;

      // Re-measure after the view has caught up, so the "exceeds one page"
      // warning reflects the text that was just typed rather than the last one.
      afterNextRender(() => this.previewRef()?.refresh(), { injector: this.injector });

      if (this.autosaveTimer) clearTimeout(this.autosaveTimer);
      this.autosaveTimer = setTimeout(() => this.persist(true), AUTOSAVE_DELAY_MS);
    });

    this.destroyRef.onDestroy(() => {
      if (this.autosaveTimer) clearTimeout(this.autosaveTimer);
    });
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (!id) {
      // A new draft starts blank. The gallery may hand over a template id as a
      // query parameter; that is the only thing it passes on — never any
      // markup or content.
      const requested = this.route.snapshot.queryParamMap.get('template');
      this.doc.set(emptyCvDocument(isTemplateId(requested) ? requested : 'classic'));

      this.loaded = true;
      this.loading.set(false);
      return;
    }

    this.api
      .get(id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (record) => {
          this.doc.set(documentFromStored(record));
          this.loaded = true;
          this.loadError.set(null);
        },
        error: () => {
          this.loadError.set('We could not open that CV.');
          this.loaded = true;
        }
      });
  }

  /* ---- Mutations -------------------------------------------------- */

  /** Writes a partial patch into the document. */
  patch(partial: Partial<CvDocument>): void {
    this.doc.update((current) => ({ ...current, ...partial }));
  }

  /** Writes a partial patch into `data`. */
  patchData(partial: Partial<CvData>): void {
    this.doc.update((current) => ({ ...current, data: { ...current.data, ...partial } }));
  }

  setDesign(partial: Partial<DesignSettings>): void {
    this.doc.update((current) => ({ ...current, design: { ...current.design, ...partial } }));
  }

  toggleCard(key: string): void {
    const next = new Set(this.openCards());
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this.openCards.set(next);
  }

  isCardOpen(key: string): boolean {
    return this.openCards().has(key);
  }

  /* ---- Section ordering and visibility ---------------------------- */

  moveSection(key: CvSectionKey, delta: number): void {
    const order = [...this.design().sectionOrder];
    const index = order.indexOf(key);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= order.length) return;

    [order[index], order[target]] = [order[target], order[index]];
    this.setDesign({ sectionOrder: order });
  }

  isHidden(key: CvSectionKey): boolean {
    return this.design().hiddenSections.includes(key);
  }

  /** Hiding a section never changes the data; it only changes the rendering. */
  toggleSectionVisible(key: CvSectionKey): void {
    const hidden = this.design().hiddenSections;
    this.setDesign({
      hiddenSections: this.isHidden(key) ? hidden.filter((item) => item !== key) : [...hidden, key]
    });
  }

  /* ---- Actions ---------------------------------------------------- */

  loadDemo(): void {
    this.savePolicy.requireExplicitSave();
    if (this.autosaveTimer) {
      clearTimeout(this.autosaveTimer);
      this.autosaveTimer = null;
    }
    this.doc.update((current) => ({ ...current, data: demoCvData() }));

    // Demo content is meant to show the layout at its fullest, so every section
    // that was switched off comes back on.
    this.setDesign({ hiddenSections: [] });
    this.notify('Demo data loaded.');
  }

  /**
   * Opens the Content tab on the profile card and puts the caret in the name
   * field. The blank preview's first action has to land the user on the input
   * that matters, not just beside it.
   */
  focusName(): void {
    this.tab.set('content');
    this.openCards.update((open) => new Set(open).add('profile'));

    // The input only exists once the card is rendered, so the focus has to
    // wait for the view rather than the current one.
    setTimeout(() => this.nameInputRef()?.nativeElement.focus());
  }

  save(): void {
    this.savePolicy.onManualSave();
    if (this.autosaveTimer) {
      clearTimeout(this.autosaveTimer);
      this.autosaveTimer = null;
    }
    this.persist(false);
  }

  private persist(silent: boolean): void {
    const current = this.doc();
    if (this.saving()) return;

    this.saving.set(true);
    const request = current.id ? this.api.update(current.id, current) : this.api.create(current);

    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (record) => {
        // Read the document without re-triggering the autosave effect.
        untracked(() => {
          this.doc.update((doc) => ({ ...doc, id: record.id, slug: record.slug }));
          this.savedAt.set(new Date());
        });

        // A newly created CV has to move from /cv/create to the registered edit route.
        if (!current.id) {
          this.router.navigate(['/cv/edit', record.id], { replaceUrl: true });
          return;
        }
        if (!silent) this.notify('Saved.');
      },
      error: (error: HttpErrorResponse) => {
        // A validation failure comes back as a problem-details document with a
        // per-field `errors` map and no top-level message. Reading only
        // `error.message` replaced that with "Saving failed", which told the
        // user nothing about what to fix.
        this.notify(readSaveError(error), true);
      }
    });
  }

  downloadPdf(): void {
    const id = this.doc().id;
    if (!id) {
      this.notify('Save the CV before downloading a PDF.', true);
      return;
    }

    this.api
      .pdf(id)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const link = window.document.createElement('a');
          link.href = url;
          link.download = `${this.doc().title || 'cv'}.pdf`;
          link.click();
          URL.revokeObjectURL(url);
          this.notify('PDF downloaded.');
        },
        error: () => this.notify('The PDF could not be generated.', true)
      });
  }

  copyPublicLink(): void {
    const link = this.publicLink();
    if (!link) {
      this.notify('This CV has no public link yet.', true);
      return;
    }
    navigator.clipboard?.writeText(link).then(
      () => this.notify('Public link copied.'),
      () => this.notify('Could not copy the link.', true)
    );
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const problem = validateUpload(file);
    if (problem) {
      this.importError.set(problem);
      return;
    }

    this.importing.set(true);
    this.importError.set(null);

    this.api
      .parseUpload(file)
      .pipe(finalize(() => this.importing.set(false)))
      .subscribe({
        next: (extracted) => {
          const parsed = applyExtracted(this.doc().data, extracted);
          this.patchData(parsed);
          this.notify('Resume imported. Review the fields before saving.');
        },
        error: () => this.importError.set('The resume could not be read. Please try another file.')
      });
  }

  notify(message: string, isError = false): void {
    this.toast.set(message);
    setTimeout(() => {
      if (this.toast() === message) this.toast.set(null);
    }, 4000);
  }

  refreshPreview(): void {
    this.previewRef()?.refresh();
  }

  /** The live pane, so the editor can re-measure after its own changes. */
  readonly previewRef = viewChild<CvPreviewComponent>('previewRef');

  /** The name field, for the blank preview's "start typing" shortcut. */
  readonly nameInputRef = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  /** Allows manual zoom override in the preview pane. */
  readonly zoomOverride = signal<number | null>(null);

  /**
   * How much of a real A4 sheet the preview is showing, as a percentage.
   */
  readonly zoom = computed(() => {
    const override = this.zoomOverride();
    if (override != null) return Math.round(override * 100);
    return Math.round((this.previewRef()?.scale() ?? 1) * 100);
  });

  zoomIn(): void {
    const current = this.zoomOverride() ?? this.previewRef()?.scale() ?? 1;
    this.zoomOverride.set(Math.min(2.0, Math.round((current + 0.1) * 10) / 10));
  }

  zoomOut(): void {
    const current = this.zoomOverride() ?? this.previewRef()?.scale() ?? 1;
    this.zoomOverride.set(Math.max(0.4, Math.round((current - 0.1) * 10) / 10));
  }

  zoomFit(): void {
    this.zoomOverride.set(null);
  }

  /* ---- Navigation ------------------------------------------------- */

  goBack(): void {
    this.router.navigate(['/cv/my-cvs']);
  }

  /** Re-runs the load after a failure, without a full page reload. */
  reload(): void {
    this.loadError.set(null);
    this.loading.set(true);
    this.ngOnInit();
  }

  /* ---- Languages -------------------------------------------------- */

  updateLanguage(index: number, patch: { name?: string; level?: number }): void {
    const next = this.data().languages.map((language, i) =>
      i === index
        ? { ...language, ...(patch.name !== undefined ? { name: patch.name } : {}) }
        : language
    );

    // The level is a 1-5 union type, so it is clamped before it is stored.
    if (patch.level !== undefined) {
      const level = Math.min(5, Math.max(1, Math.round(patch.level)));
      next[index] = { ...next[index], level: level as CvData['languages'][number]['level'] };
    }

    this.patchData({ languages: next });
  }

  addLanguage(): void {
    this.patchData({ languages: [...this.data().languages, { name: '', level: 3 }] });
  }

  removeLanguage(index: number): void {
    this.patchData({ languages: this.data().languages.filter((_, i) => i !== index) });
  }

  /* ---- Plain string lists ----------------------------------------- */

  linesToText(items: string[]): string {
    return (items ?? []).join('\n');
  }

  /** Blank text lines become one template the editor binds to. */
  textToLines(text: string): string[] {
    return String(text ?? '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  }
}

/** Only a registered, written slot may be chosen from the URL. */
function isTemplateId(value: string | null): value is TemplateId {
  return !!value && isTemplateReady(value as TemplateId);
}

/**
 * Turns a failed save into a sentence the user can act on.
 *
 * The API answers a rejected document with a problem-details body: the reason
 * is in `errors`, keyed by field name. Falling back to a generic sentence hid
 * the one piece of information that would have fixed it.
 */
export function readSaveError(error: HttpErrorResponse | null): string {
  const body = error?.error as
    | { message?: string; title?: string; errors?: Record<string, string[]> }
    | string
    | null;

  if (body && typeof body === 'object') {
    const fields = body.errors
      ? Object.entries(body.errors).filter(([, messages]) => messages?.length)
      : [];

    if (fields.length > 0) {
      return fields
        .map(([field, messages]) => `${field}: ${messages.join(' ')}`)
        .join('\n');
    }

    if (body.message?.trim()) return body.message;
    if (body.title?.trim()) return body.title;
  }

  if (error?.status === 0) {
    return 'Could not reach the server. Check that the API is running, then try again.';
  }

  if (error?.status === 401 || error?.status === 403) {
    return 'Your session has expired. Sign in again to save your changes.';
  }

  return 'Saving failed. Please try again.';
}

/**
 * Folds a parser result into the current data.
 *
 * Only fields the parser actually returned are touched, so a missing date or
 * location stays empty instead of being filled with a guess. An empty parsed
 * record is dropped rather than added as a blank row.
 */
export function applyExtracted(current: CvData, extracted: Record<string, unknown>): Partial<CvData> {
  const patch: Partial<CvData> = {};

  const text = (key: string): string | undefined => {
    const value = extracted[key];
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  };

  const list = (key: string): string[] | undefined => {
    const value = extracted[key];
    if (!Array.isArray(value)) return undefined;
    const cleaned = value.filter((item): item is string => typeof item === 'string' && !!item.trim());
    return cleaned.length ? cleaned : undefined;
  };

  const fullName = text('fullName');
  if (fullName) patch.fullName = fullName;

  const email = text('email');
  if (email) patch.email = email;

  const phone = text('phone');
  if (phone) patch.phone = phone;

  const about = text('about') ?? text('summary');
  if (about) patch.summary = about;

  const skills = list('skills');
  if (skills) patch.skills = skills;

  return Object.keys(patch).length ? patch : { ...current };
}
