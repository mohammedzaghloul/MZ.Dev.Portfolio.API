import {
  ChangeDetectionStrategy, Component, DestroyRef,
  EventEmitter, Input, Output, computed, inject, signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';

import { CvApiService, CvApiRecord } from '../../services/cv-api.service';
import { CvData } from '../../models/cv-data.model';
import { emptyCvData } from '../../models/cv-document.model';
import { decodeCv } from '../../models/cv-data-codec';
import { DEFAULT_DESIGN, normalizeDesign } from '../../models/design-settings.model';
import { parseTemplateId } from '../templates';
import { CvThumbnailComponent } from '../cv-thumbnail/cv-thumbnail.component';
import { ToastService } from '../../../../core/services/toast.service';

/**
 * "My CVs" — the list of CVs the signed-in user owns (FlowCV experience).
 *
 * The thumbnail is `CvThumbnailComponent`, which owns its own scale, aspect
 * ratio and clipping. This list used to measure its frame and hand the scale to
 * the full preview component; that is how a scrollbar and an unscaled page got
 * into these cards.
 */
@Component({
  selector: 'app-cv-list',
  standalone: true,
  imports: [DatePipe, CvThumbnailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-list.component.html',
  styleUrls: ['./cv-list.component.css', '../../cv-builder.tokens.css']
})
export class CvListComponent {
  private readonly api = inject(CvApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly toastService = inject(ToastService);

  /** True while the empty-draft cleanup is running. */
  readonly cleaning = signal(false);

  /** Search query for filtering resumes by title. */
  readonly searchQuery = signal('');

  /** Currently copied resume id for temporary visual feedback. */
  readonly copiedId = signal<string | null>(null);

  /** Rows to render. */
  @Input({ required: true }) records: CvApiRecord[] = [];
  @Input() deleting: string | null = null;

  @Output() deleted = new EventEmitter<string>();
  @Output() createRequested = new EventEmitter<void>();
  @Output() exploreTemplates = new EventEmitter<void>();

  /** Filtered list of records based on the search query. */
  readonly filteredRecords = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return this.records;
    return this.records.filter((r) => {
      const title = (r.title || 'Untitled Resume').toLowerCase();
      const slug = (r.slug || '').toLowerCase();
      return title.includes(query) || slug.includes(query);
    });
  });

  /**
   * Drafts with nothing in them: no text anywhere and no list filled.
   *
   * Used only to offer the cleanup action. A published resume is never counted
   * even if it is empty, because deleting something with a public link behind
   * it is not what "empty drafts" means.
   */
  blankRecords(): CvApiRecord[] {
    return this.records.filter(
      (r) => !r.isPublic && this.isBlankRecord(r) && !this.hasProfileBlob(r)
    );
  }

  /** True when the record carries one of the JSON-blob extras. */
  private hasProfileBlob(record: CvApiRecord): boolean {
    const blob = (record as unknown as { profile?: string }).profile;
    return typeof blob === 'string' && blob.trim().length > 0;
  }

  /**
   * Deletes every empty draft, after a confirmation that names them.
   *
   * The list is built from the same predicate the button uses, so the dialog
   * can never promise to delete something it will not. Each delete is a
   * separate call; one failure does not abandon the rest.
   */
  confirmDeleteBlanks(): void {
    const blanks = this.blankRecords();
    if (!blanks.length) return;

    this.cleaning.set(true);
    let remaining = blanks.length;
    for (const r of blanks) {
      this.api.remove(r.id).subscribe({
        next: () => {
          if (--remaining === 0) {
            this.cleaning.set(false);
            this.toastService.success(`Deleted ${blanks.length} empty draft${blanks.length === 1 ? '' : 's'}`);
            this.deleted.emit();
          }
        },
        error: () => {
          if (--remaining === 0) {
            this.cleaning.set(false);
            this.toastService.error('Failed to delete some drafts');
            this.deleted.emit();
          }
        }
      });
    }
  }

  /**
   * True when a record has no content worth showing.
   *
   * An untouched draft renders as a plain white rectangle, which reads as a
   * broken image rather than an empty document. The template shows a "Blank
   * resume" placeholder instead. This inspects the decoded document only - it
   * never writes anything.
   */
  isBlankRecord(record: CvApiRecord): boolean {
    const data = this.dataFor(record);
    const text = (v: unknown) => typeof v === 'string' ? v.trim().length > 0 : false;
    return (
      !text(data.fullName) && !text(data.title) && !text(data.summary) &&
      !text(data.email) && !text(data.phone) && !text(data.location) &&
      !text(data.linkedin) &&
      !data.experience?.length && !data.education?.length &&
      !data.skills?.length && !data.projects?.length && !data.languages?.length &&
      !data.certificates?.length && !data.courses?.length
    );
  }

  readonly defaultDesign = DEFAULT_DESIGN;

  /** Template id -> design, memoised so each card is built only once. */
  readonly cardDesign = computed(() => {
    const map = new Map<string, ReturnType<typeof normalizeDesign>>();
    for (const record of this.records) {
      map.set(record.id, normalizeDesign(readDesignBlob(record.templateKey)));
    }
    return map;
  });

  readonly cardData = computed(() => {
    const map = new Map<string, CvData>();
    for (const record of this.records) {
      map.set(record.id, decodeCv(record));
    }
    return map;
  });

  publicCount(): number {
    return this.records.filter((r) => r.isPublic).length;
  }

  templateOf(record: CvApiRecord): string {
    return parseTemplateId(record.templateKey);
  }

  templateLabel(record: CvApiRecord): string {
    const id = this.templateOf(record);
    return id.charAt(0).toUpperCase() + id.slice(1) + ' CV';
  }

  designFor(record: CvApiRecord) {
    return this.cardDesign().get(record.id) ?? DEFAULT_DESIGN;
  }

  dataFor(record: CvApiRecord): CvData {
    return this.cardData().get(record.id) ?? emptyCvData();
  }

  open(record: CvApiRecord): void {
    this.router.navigate(['/cv/edit', record.id]);
  }

  /** Opens the same document for reading/preview. */
  preview(record: CvApiRecord): void {
    this.router.navigate(['/cv/edit', record.id], { queryParams: { preview: '1' } });
  }

  copyLink(record: CvApiRecord): void {
    if (!record.slug) return;
    const url = `${window.location.origin}/resume/${record.slug}`;
    navigator.clipboard?.writeText(url);
    this.copiedId.set(record.id);
    setTimeout(() => {
      if (this.copiedId() === record.id) {
        this.copiedId.set(null);
      }
    }, 2000);
  }

  remove(record: CvApiRecord): void {
    this.deleting = record.id;
    this.api.remove(record.id).subscribe({
      next: () => {
        this.deleting = null;
        this.toastService.success(`Deleted "${record.title || 'Untitled CV'}"`);
        this.deleted.emit(record.id);
      },
      error: () => {
        this.deleting = null;
        this.toastService.error('Failed to delete CV');
      }
    });
  }

  create(): void {
    this.createRequested.emit();
  }

  importResume(): void {
    this.router.navigate(['/cv/create'], { queryParams: { tab: 'import' } });
  }

  openTemplates(): void {
    this.exploreTemplates.emit();
  }

  onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchQuery.set(input?.value ?? '');
  }

  clearSearch(): void {
    this.searchQuery.set('');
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
