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
import { NgTemplateOutlet } from '@angular/common';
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
  DEFAULT_SECTION_ICONS,
  DesignSettings,
  HEADING_STYLE_OPTIONS,
  SectionOverride,
  normalizeDesign
} from './models/design-settings.model';
import { CV_CONTROL_ICONS, CV_DESIGN_ICONS, CV_SECTION_ICONS, findSectionIcon } from './components/cv-section-icons';
import {
  CvDocument,
  demoCvData,
  documentFromStored,
  emptyCvDocument
} from './models/cv-document.model';
import { CvSavePolicy } from './models/cv-save-policy';
import { GHOST_CV } from './models/cv-ghost.model';
import { CvPreviewComponent } from './components/cv-preview/cv-preview.component';
import { CvThumbnailComponent } from './components/cv-thumbnail/cv-thumbnail.component';
import { CvProfileCardComponent } from './components/profile-card/cv-profile-card.component';
import { EntryListEditorComponent, EntrySpec } from './components/entry-list-editor/entry-list-editor.component';
import { TemplateId, TEMPLATE_INFO, isTemplateReady, readyTemplateIds } from './components/templates';
import { environment } from '../../../environments/environment';

type Tab = 'content' | 'style' | 'export' | 'import';

const AUTOSAVE_DELAY_MS = 800;

/**
 * How many document snapshots undo keeps.
 *
 * Sixty is roughly the last few minutes of editing. Unbounded history on a
 * document object graph is a slow leak, and nobody undoes further back than this.
 */
const HISTORY_LIMIT = 60;

/**
 * localStorage key for "the user closed the blank-document tip".
 *
 * A tip that comes back on every visit is noise, so the dismissal is remembered
 * per browser rather than per session.
 */
const TIP_KEY = 'cv.tip.dismissed';

/**
 * Read the stored dismissal, defensively.
 *
 * localStorage throws outright when storage is blocked, which happens in some
 * private-browsing modes. A tip that cannot be remembered still works; it just
 * returns next time.
 */
function readTipDismissed(): boolean {
  try {
    return localStorage.getItem(TIP_KEY) === '1';
  } catch {
    return false;
  }
}

@Component({
  selector: 'app-cv-workspace',
  standalone: true,
  imports: [FormsModule, NgTemplateOutlet, CvPreviewComponent, CvThumbnailComponent, CvProfileCardComponent, EntryListEditorComponent],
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

  /** Set when a save failed, so the status can offer a retry. */
  readonly saveFailed = signal(false);

  /**
   * Whether there is an edit that has not reached the server yet.
   *
   * Distinct from `saving()`: this is "dirty", meaning changed since the last
   * successful save, and it stays true through the request itself so the label
   * does not flicker between two words mid-burst.
   */
  private lastPersisted = signal<CvDocument | null>(null);
  readonly dirty = computed(() => this.doc() !== this.lastPersisted());

  /**
   * Undo / redo.
   *
   * A bounded stack of document snapshots. Snapshot-per-burst rather than
   * snapshot-per-keystroke: `patch` coalesces, so one burst of typing is one
   * entry, which is what a person means by "undo that".
   */
  private readonly undoStack: CvDocument[] = [];
  private readonly redoStack: CvDocument[] = [];
  readonly canUndo = signal(false);
  readonly canRedo = signal(false);

  /**
   * Whether Download should be offered.
   *
   * Kept as a tooltip rather than a disabled button so there is no dead control
   * to puzzle over - a disabled Download on an empty draft is exactly the state
   * that read as broken.
   */
  readonly canDownload = computed(() => !!this.data().fullName?.trim() || !!this.doc().id);

  private pushHistory(snapshot: CvDocument): void {
    this.undoStack.push(snapshot);
    // Bounded: a long editing session must not grow without limit.
    if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
    this.redoStack.length = 0;
    this.canUndo.set(this.undoStack.length > 0);
    this.canRedo.set(false);
  }

  undo(): void {
    const previous = this.undoStack.pop();
    if (!previous) return;
    this.redoStack.push(this.doc());
    this.applySnapshot(previous);
    this.canUndo.set(this.undoStack.length > 0);
    this.canRedo.set(true);
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(this.doc());
    this.applySnapshot(next);
    this.canUndo.set(true);
    this.canRedo.set(this.redoStack.length > 0);
  }

  /** Re-runs the save that just failed. */
  retrySave(): void {
    this.saveFailed.set(false);
    this.persist(false);
  }

  /**
   * Reveals the custom section.
   *
   * There is no separate "add section" data model - the section list is the
   * document's own `sectionOrder`, and a custom section is one of its entries.
   * This makes it visible and scrolls to it, which is what pressing the button
   * is asking for.
   */
  addCustomSection(): void {
    const key = 'custom' as CvSectionKey;
    if (!this.design().sectionOrder.includes(key)) {
      this.setDesign({ sectionOrder: [...this.design().sectionOrder, key] });
    }
    this.openCards.update((open) => new Set(open).add(key));
    this.tab.set('content');
    afterNextRender(() => {
      document.getElementById(`card-${key}`)?.scrollIntoView({ block: 'nearest' });
    }, { injector: this.injector });
  }

  /**
   * Which Content cards are expanded.
   *
   * Only the profile card starts open. Opening all eight at once pushes the
   * other sections off the bottom of a 600px-tall pane and makes the editor
   * read as one long wall of inputs, which is the opposite of what an
   * accordion is for. Each section opens when it is the one being edited.
   *
   * Keyed by string rather than by `CvSectionKey` because the profile card is
   * an editor concern, not a section of the document â€” it has no counterpart
   * in the rendered page.
   */
  readonly openCards = signal(new Set<string>(['profile']));

  readonly accentPalette = CV_ACCENT_PALETTE;
  readonly fontOptions = CV_FONT_OPTIONS;
  readonly fontSizeOptions = CV_FONT_SIZE_OPTIONS;
  readonly spacingOptions = CV_SPACING_OPTIONS;
  readonly sectionKeys = CV_SECTION_KEYS;
  readonly headingOptions = HEADING_STYLE_OPTIONS;

  /** Which per-section style cards are open. All closed to start. */
  readonly openStyleCards = signal(new Set<CvSectionKey>());

  /** The section whose icon picker is showing. Only one at a time. */
  readonly iconPickerFor = signal<CvSectionKey | null>(null);
  readonly sectionIcons = CV_SECTION_ICONS;

  /** The controls on a section row; see CV_CONTROL_ICONS. */
  readonly ctl = CV_CONTROL_ICONS;

  /** The cards in the design pane; see CV_DESIGN_ICONS. */
  readonly dgn = CV_DESIGN_ICONS;

  /** The icon id for a section, or '' when the user switched it off. */
  sectionIcon(key: CvSectionKey): string {
    return this.design().sectionIcons[key] ?? '';
  }

  /**
   * The heading text for the inline input.
   *
   * Kept as a method so the template never indexes a `Record` with the
   * untyped `let-key` from the shared template, which strict templates reject.
   */
  headingFor(key: CvSectionKey): string {
    return this.design().sectionLabels[key] ?? key;
  }

  /** Picks an icon, closing the picker so the grid does not cover the result. */
  setSectionIcon(key: CvSectionKey, id: string): void {
    this.setDesign({ sectionIcons: { ...this.design().sectionIcons, [key]: id } });
    this.iconPickerFor.set(null);
  }

  /**
   * Flips a section between showing its icon and showing none.
   *
   * Switching it back on restores the icon the section had rather than the
   * built-in default, so hiding and unhiding is not destructive.
   */
  toggleSectionIcon(key: CvSectionKey): void {
    const current = this.sectionIcon(key);
    const restore = current || DEFAULT_SECTION_ICONS[key];
    this.setDesign({ sectionIcons: { ...this.design().sectionIcons, [key]: current ? '' : restore } });
  }

  toggleIconPicker(key: CvSectionKey): void {
    this.iconPickerFor.set(this.iconPickerFor() === key ? null : key);
  }

  isIconPickerOpen(key: CvSectionKey): boolean {
    return this.iconPickerFor() === key;
  }

  /**
   * Closes the heading input, which is what "Done" and Enter are for.
   *
   * The text is already saved on every keystroke, so there is nothing to write
   * â€” this just takes focus off the field so the editing affordances go away.
   * Focusing whatever is currently focused also covers the Done button itself,
   * which is the common case.
   *
   * Only ever runs from a user gesture, so `document` is safe here even though
   * the app is server-rendered.
   */
  headingDone(): void {
    (document.activeElement as HTMLElement | null)?.blur();
  }

  /** The icon to draw for a section, or null when it is switched off. */
  sectionIconFor(key: CvSectionKey) {
    return findSectionIcon(this.sectionIcon(key));
  }

  /** The layouts the picker offers. Only slots with a renderer behind them. */
  readonly templateIds = readyTemplateIds();
  readonly templateInfo = TEMPLATE_INFO;

  /** The scrolling pane the section rail scrolls, used by `jumpTo`. */
  private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panelRef');

  /**
   * The card the user is working in.
   *
   * Kept apart from `openCards` because more than one card can be open at once,
   * and lighting up all of them in the rail says nothing about where the cursor
   * is. Exactly one rail item is active at a time.
   */
  readonly activeCard = signal<string>('profile');

  /**
   * The Content cards, in the order they appear, for the section rail.
   *
   * The form pane is a single long column of collapsible cards, so without this
   * the only way to reach "Certificates" is to scroll past six other cards. The
   * rail lets the user open and scroll to one directly.
   */
  readonly contentNav: readonly { key: string; label: string }[] = [
    { key: 'profile', label: 'Profile' },
    { key: 'summary', label: 'Summary' },
    { key: 'experience', label: 'Experience' },
    { key: 'education', label: 'Education' },
    { key: 'projects', label: 'Projects' },
    { key: 'languages', label: 'Languages' },
    { key: 'skills', label: 'Skills' },
    { key: 'certificates', label: 'Certificates' }
  ];

  /**
   * Switches the layout without touching the content or the design.
   *
   * A CV is free to change its template at any time: the stored id is the only
   * thing that decides which component renders it, so swapping it re-renders the
   * same document through a different layout. Leaving this to the gallery would
   * mean abandoning a half-written CV to escape a layout the user did not like.
   *
   * Nothing is deleted: the document keeps every field, and a field the new
   * template cannot render simply waits for a template that can.
   */
  setTemplate(id: string): void {
    if (id === this.doc().template) return;
    this.patch({ template: id as TemplateId });
    this.notify('Template changed.');
  }

  /** Switches to the Content tab, opens a card and scrolls it into view. */
  jumpTo(key: string): void {
    this.tab.set('content');
    this.activeCard.set(key);

    const next = new Set(this.openCards());
    next.add(key);
    this.openCards.set(next);

    // The card only exists once the Content tab has rendered, so the scroll has
    // to wait for the view rather than the signal. `focusName` waits the same
    // way for its input.
    //
    // Deliberately not `behavior: 'smooth'`: a smooth scroll is a no-op wherever
    // nothing drives the scroll animation (headless browsers, reduced-motion
    // environments), and the jump then silently does nothing at all.
    setTimeout(() =>
      this.panelRef()?.nativeElement.querySelector(`#card-${key}`)?.scrollIntoView({ block: 'start' })
    );
  }

  /** True for the single card the user is working in. */
  isCardActive(key: string): boolean {
    return this.activeCard() === key;
  }

  toggleStyleCard(key: CvSectionKey): void {
    const next = new Set(this.openStyleCards());
    if (next.has(key)) next.delete(key);
    else next.add(key);
    this.openStyleCards.set(next);
  }

  isStyleCardOpen(key: CvSectionKey): boolean {
    return this.openStyleCards().has(key);
  }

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

  /* ---- Per-section style overrides ---------------------------------- */

  /**
   * The sections in the order the user arranged them, so the Style tab's list
   * and the rail above the Content pane are the same sequence and can never
   * disagree about what comes next.
   */
  readonly styledSections = computed(() => this.design().sectionOrder);

  /** True when this section differs from the page defaults anywhere. */
  hasOverride(key: CvSectionKey): boolean {
    return Object.keys(this.design().sectionOverrides[key] ?? {}).length > 0;
  }

  /**
   * Sets one override on one section, or clears it when `value` is nullish.
   *
   * A cleared field is deleted rather than stored as null, so "inherit" is
   * represented by absence â€” the same shape `normalizeDesign` hands back, and
   * what `hasOverride` counts.
   */
  setSectionOverride(
    key: CvSectionKey,
    field: keyof SectionOverride,
    value: unknown
  ): void {
    const current: SectionOverride = { ...(this.design().sectionOverrides[key] ?? {}) };

    if (value == null) {
      delete current[field];
    } else {
      (current as Record<string, unknown>)[field] = value;
    }

    const sectionOverrides = { ...this.design().sectionOverrides };
    if (Object.keys(current).length) sectionOverrides[key] = current;
    else delete sectionOverrides[key];

    this.setDesign({ sectionOverrides });
  }

  /** Puts a whole section back on the page defaults in one click. */
  resetSectionStyle(key: CvSectionKey): void {
    if (!this.hasOverride(key)) return;
    const sectionOverrides = { ...this.design().sectionOverrides };
    delete sectionOverrides[key];
    this.setDesign({ sectionOverrides });
  }

  readonly isNew = computed(() => this.doc().id === null);
  readonly design = computed(() => this.doc().design);
  readonly data = computed(() => this.doc().data);

  /**
   * Which pane the mobile layout is showing.
   *
   * Below 900px the two panes stack, which means the editor can push the preview
   * an entire screen away - and the preview is the thing people check after
   * every edit. A segmented switch keeps one of the two on screen at all times
   * instead of leaving both to share the scroll.
   *
   * Only rendered by the stylesheet inside the mobile media query; on desktop
   * both panes are visible and this value is simply unused.
   */
  readonly mobileView = signal<'edit' | 'preview'>('edit');
  readonly setMobileView = (view: 'edit' | 'preview') => this.mobileView.set(view);

  /**
   * How much of the resume is filled in, as 0-100.
   *
   * Deliberately counts only fields a recruiter actually looks for. The goal is
   * "is this worth showing", not a score that nags the user over a missing
   * LinkedIn URL. Each item is one part of the whole, so filling four of the
   * eight reads 50% rather than 44%.
   */
  readonly completeness = computed(() => {
    const d = this.data();
    const has = (v: unknown) => typeof v === 'string' ? v.trim().length > 0 : Array.isArray(v) ? v.length > 0 : !!v;
    const parts = [
      has(d.fullName), has(d.title), has(d.email), has(d.phone),
      has(d.summary), d.experience.length > 0, d.education.length > 0,
      d.skills.length > 0,
    ];
    const filled = parts.filter(Boolean).length;
    return { filled, total: parts.length, percent: Math.round((filled / parts.length) * 100) };
  });

  /** The first unfilled field worth calling out, shown next to the percentage. */
  readonly completenessHint = computed(() => {
    const d = this.data();
    const has = (v: unknown) => typeof v === 'string' ? v.trim().length > 0 : Array.isArray(v) ? v.length > 0 : !!v;
    if (!has(d.fullName)) return 'Add your name to get started';
    if (!has(d.title)) return 'Add a job title';
    if (!has(d.email)) return 'Add an email so recruiters can reach you';
    if (!has(d.summary)) return 'Add a short summary';
    if (!d.experience.length) return 'Add at least one role';
    if (!d.education.length) return 'Add your education';
    if (!d.skills.length) return 'Add your skills';
    return null;
  });

  /**
   * True while nothing has been typed into the document.
   *
   * The page renders as an empty white sheet in that state, which reads as a
   * broken preview rather than a blank CV. The editor uses this to offer the
   * three ways to fill it in over the top of the sheet.
   */
  /**
   * What the preview pane draws.
   *
   * Ghost placeholders while the document is empty, the real data the moment
   * anything is typed. The ghost never reaches the document or the save path.
   */
  readonly previewData = computed<CvData>(() => (this.isBlank() ? (GHOST_CV as CvData) : this.data()));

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
      { key: 'period', label: 'Period', placeholder: '2021 â€“ 2023', width: 'half' },
      { key: 'place', label: 'Location', placeholder: 'Leave empty if unknown', width: 'half' }
    ],
    headingKeys: ['role', 'company'],
    bullets: true,
    addLabel: 'Add experience'
  };

  readonly projectSpec: EntrySpec = {
    fields: [
      { key: 'name', label: 'Project', placeholder: 'Project name' },
      { key: 'company', label: 'Company', placeholder: 'Optional' },
      { key: 'period', label: 'Period', placeholder: '2023', width: 'half' },
      { key: 'place', label: 'Location', placeholder: 'Optional', width: 'half' }
    ],
    headingKeys: ['name', 'company'],
    bullets: true,
    addLabel: 'Add project'
  };

  readonly educationSpec: EntrySpec = {
    fields: [
      { key: 'degree', label: 'Degree', placeholder: 'BSc Computer Science' },
      { key: 'school', label: 'School', placeholder: 'University name' },
      { key: 'period', label: 'Period', placeholder: '2016 â€“ 2020', width: 'half' },
      { key: 'place', label: 'Location', placeholder: 'Optional', width: 'half' }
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

  /**
   * Whether the user has actually changed anything.
   *
   * Opening a draft used to be enough to create a resume: loading the document
   * writes the signal, the autosave effect sees it, and after the debounce it
   * posts a row that contains nothing but a title. Opening the editor and
   * walking away left a blank record behind, which is how the list filled up
   * with "Untitled CV" entries nobody ever wrote.
   *
   * Set by the mutation entry points only - never by loading - so a draft
   * becomes a row on the server the moment it is worth keeping.
   */
  private readonly userEdited = signal(false);

  constructor() {
    // Undo / redo shortcuts. Registered once here, on the document so they work
    // wherever focus is, and torn down with the component.
    //
    // These must NOT live in the autosave effect: that effect runs on every
    // document change, so registering there added a fresh keydown listener
    // every time you typed. After a dozen edits a single Ctrl+Z fired a dozen
    // undos.
    const onKey = (event: KeyboardEvent): void => {
      if (!event.ctrlKey && !event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;

      // Inside a text field Ctrl+Z still means "undo my last word", so the
      // editor-level undo stays out of the way.
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA)$/.test(target.tagName)) return;

      event.preventDefault();
      if (key === 'y' || event.shiftKey) this.redo();
      else this.undo();
    };
    document.addEventListener('keydown', onKey);
    this.destroyRef.onDestroy(() => document.removeEventListener('keydown', onKey));
    // Autosave. Every mutation flows through `doc`, so debouncing here covers
    // content edits, style changes and section visibility at once.
    effect(() => {
      const current = this.doc();
      if (!this.loaded || !this.savePolicy.canAutosave()) return;

      // A draft nobody has typed into is not a resume yet. Creating the row
      // here - rather than on the first real edit - is what filled the list
      // with empty "Untitled CV" entries.
      if (!this.userEdited()) return;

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
      // query parameter; that is the only thing it passes on â€” never any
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
          // A document that has just come from the server is, by definition,
          // saved. Without this the status reads "Unsaved changes" on every
          // freshly loaded CV until the first edit.
          this.lastPersisted.set(this.doc());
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
    this.userEdited.set(true);
    // Snapshot before the change, so undo returns to the state the user was in.
    this.pushHistory(this.doc());
    this.doc.update((current) => ({ ...current, ...partial }));
  }

  /**
   * Restores a snapshot taken by undo/redo.
   *
   * The id is preserved from the live document: history only holds content, so
   * undoing must never turn a saved document back into an unsaved one and cause
   * a duplicate row on the next autosave.
   */
  private applySnapshot(snapshot: CvDocument): void {
    this.doc.update((current) => ({
      ...snapshot,
      id: current.id,
      slug: current.slug,
    }));
  }

  /** Writes a partial patch into `data`. */
  patchData(partial: Partial<CvData>): void {
    this.userEdited.set(true);
    this.pushHistory(this.doc());
    this.doc.update((current) => ({ ...current, data: { ...current.data, ...partial } }));
  }

  setDesign(partial: Partial<DesignSettings>): void {
    this.userEdited.set(true);
    this.pushHistory(this.doc());
    this.doc.update((current) => ({ ...current, design: { ...current.design, ...partial } }));
  }

  toggleCard(key: string): void {
    const next = new Set(this.openCards());
    if (next.has(key)) next.delete(key);
    else {
      next.add(key);
      // Opening a card by its own header moves the rail with it.
      this.activeCard.set(key);
    }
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
    setTimeout(() => this.profileCardRef()?.focusFullName());
  }

  /**
   * Whether to show the "Start with your name" tip at the top of the left pane.
   *
   * Shown while the document is blank and the user has not closed it. Stored
   * in localStorage so a dismissal sticks - a tip that reappears every visit
   * is noise. Reading it defensively because localStorage throws in private
   * browsing modes where storage is disabled.
   */
  readonly tipDismissed = signal(readTipDismissed());

  readonly showTip = computed(() => !this.tipDismissed() && this.isBlank());

  dismissTip(): void {
    this.tipDismissed.set(true);
    try {
      localStorage.setItem(TIP_KEY, '1');
    } catch {
      // Storage unavailable: the tip simply returns next time.
    }
  }

  /**
   * Hides the blank-document tip as soon as there is content.
   *
   * Its own effect rather than a line inside the autosave one: writing a signal
   * from inside the autosave effect makes that effect depend on its own output,
   * which is a good way to end up saving on a loop.
   */
  private readonly tipEffect = effect(() => {
    this.hideTipOnceContentExists();
  });

  /** Called on every edit so the tip leaves as soon as there is something to show. */
  private hideTipOnceContentExists(): void {
    if (!this.isBlank() && !this.tipDismissed()) {
      this.tipDismissed.set(true);
      try {
        localStorage.setItem(TIP_KEY, '1');
      } catch {
        /* ignore */
      }
    }
  }

  /** Total number of sections, so the last one's "move down" can be disabled. */
  readonly sectionCountTotal = computed(() => this.design().sectionOrder.length);

  /** Position of a section in the order, or -1 if it is not in the list. */
  sectionIndex(key: string): number {
    return this.design().sectionOrder.indexOf(key as CvSectionKey);
  }

  /**
   * How many entries a list section holds, or 0 when it is not a list section.
   *
   * Only list sections get a count badge: putting "0" on Summary or Profile
   * would imply they are missing something.
   */
  sectionCount(key: string): number {
    const d = this.data() as unknown as Record<string, unknown>;
    const len = (v: unknown): number => (Array.isArray(v) ? v.length : 0);
    switch (key) {
      case 'experience':
        return len(d['experience']);
      case 'education':
        return len(d['education']);
      case 'projects':
        return len(d['projects']);
      case 'skills':
        return len(d['skills']);
      case 'languages':
        return len(d['languages']);
      case 'certificates':
        return len(d['certificates']);
      default:
        return 0;
    }
  }

  /**
   * True when a non-list section already holds something.
   *
   * Drives the small filled dot next to the title, so a glance down the list
   * shows which sections are still empty.
   */
  isSectionFilled(key: string): boolean {
    const d = this.data() as unknown as Record<string, unknown>;
    const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
    switch (key) {
      case 'profile':
        return text(d['fullName']) || text(d['title']) || text(d['email']) ||
               text(d['phone']) || text(d['location']) || text(d['linkedin']);
      case 'summary':
        return text(d['summary']);
      default:
        return false;
    }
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

    // Belt and braces against the save loop: a silent autosave with nothing
    // changed since the last successful save is not worth a request. The
    // primary fix is in the success handler, which stopped writing a new
    // document object on every save; this stops the request even reaching the
    // network if something else schedules one.
    if (silent && !this.dirty()) return;

    this.saving.set(true);
    const request = current.id ? this.api.update(current.id, current) : this.api.create(current);

    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (record) => {
        // Write the server's id and slug back, but ONLY when they actually
        // changed.
        //
        // This used to be an unconditional `doc.update(...)`. Spreading the
        // document produces a new object even when both fields are identical,
        // and a new object is a new value for the autosave effect to see - so
        // every successful save re-triggered the effect, which scheduled
        // another save, which wrote again. The editor saved on a loop with
        // nobody touching it. `untracked` only stops reads being tracked; it
        // does nothing about the write, which is why the guard is here.
        untracked(() => {
          const doc = this.doc();
          if (doc.id !== record.id || doc.slug !== record.slug) {
            this.doc.update((d) => ({ ...d, id: record.id, slug: record.slug }));
          }
          this.savedAt.set(new Date());
        });

        // State first, navigation second.
        //
        // This used to navigate and `return` first, so on the very first save
        // of a new CV - which is exactly when `current.id` is null - none of
        // the lines below ran. `lastPersisted` was never set, so the document
        // stayed permanently "dirty" and the status read "Unsaved changes"
        // forever on a CV that had just been saved.
        this.saveFailed.set(false);
        this.lastPersisted.set(this.doc());
        if (!silent) this.notify('Saved.');

        // A newly created CV has to move from /cv/create to the registered edit route.
        if (!current.id) {
          this.router.navigate(['/cv/edit', record.id], { replaceUrl: true });
        }
      },
      error: (error: HttpErrorResponse) => {
        // A validation failure comes back as a problem-details document with a
        // per-field `errors` map and no top-level message. Reading only
        // `error.message` replaced that with "Saving failed", which told the
        // user nothing about what to fix.
        this.saveFailed.set(true);
        this.notify(readSaveError(error), true);
      }
    });
  }

  downloadPdf(): void {
    const id = this.doc().id;
    const templateId = this.doc().template;
    if (!id) {
      // A draft has never been written, so downloading saves it first rather
      // than refusing. Refusing left a permanently disabled primary button.
      this.notify('Saving before downloadâ€¦');
      this.persist(false);
      return;
    }

    this.api
      .pdf(id, templateId)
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

  /** The profile card, so the blank preview can focus its name input. */
  readonly profileCardRef = viewChild<CvProfileCardComponent>('profileCard');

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
  return !!value && isTemplateReady(value);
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



