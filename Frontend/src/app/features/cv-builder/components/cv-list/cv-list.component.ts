import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef,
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
import { CvPreviewComponent } from '../cv-preview/cv-preview.component';
import { PAGE_WIDTH } from '../../models/cv-fit';

/**
 * Padding inside the thumbnail frame, in px. The A4 page is centred inside
 * this, so the scale is derived from the width left over rather than from the
 * card width itself.
 */
const THUMB_PADDING = 20;

/**
 * Fallback scale until the first ResizeObserver callback lands.
 *
 * Matches the 260px minimum column of the dashboard grid, so the first paint is
 * already the right size rather than snapping a frame later.
 */
const THUMB_SCALE_FALLBACK = (260 - THUMB_PADDING) / PAGE_WIDTH;

/**
 * "My CVs" — the list of CVs the signed-in user owns (FlowCV experience).
 */
@Component({
  selector: 'app-cv-list',
  standalone: true,
  imports: [DatePipe, CvPreviewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-list.component.html',
  styleUrls: ['./cv-list.component.css', '../../cv-builder.tokens.css']
})
export class CvListComponent {
  private readonly api = inject(CvApiService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    // Track the width of the thumbnail frame so the A4 page can be scaled to
    // fit it exactly. Observed rather than computed from a media query, because
    // the grid columns are fluid and the card width depends on the container.
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (width > 0) {
        this.thumbScale.set((width - THUMB_PADDING) / PAGE_WIDTH);
      }
    });
    observer.observe(this.host.nativeElement);
    this.destroyRef.onDestroy(() => observer.disconnect());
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
      !data.certificates?.length
    );
  }

  /** Rows to render. */
  @Input({ required: true }) records: CvApiRecord[] = [];
  @Input() deleting: string | null = null;

  @Output() deleted = new EventEmitter<string>();
  @Output() createRequested = new EventEmitter<void>();
  @Output() exploreTemplates = new EventEmitter<void>();

  /**
   * Scale applied to the A4 page inside each thumbnail.
   *
   * Derived from the measured width of the thumbnail frame rather than fixed,
   * because the grid is fluid (minmax(260px, 1fr)). A constant scale that
   * happened to suit the old fixed 220px card let the 794px-wide page overflow
   * its frame on any wider card, which is what produced the scrollbars and the
   * crop.
   */
  readonly thumbScale = signal(THUMB_SCALE_FALLBACK);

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
  }

  remove(record: CvApiRecord): void {
    if (!confirm(`Are you sure you want to delete "${record.title || 'Untitled CV'}"?`)) return;
    this.deleting = record.id;
    this.api.remove(record.id).subscribe({
      next: () => {
        this.deleting = null;
        this.deleted.emit(record.id);
      },
      error: () => {
        this.deleting = null;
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
}

function readDesignBlob(templateKey: string | null | undefined): unknown {
  if (!templateKey || !templateKey.trimStart().startsWith('{')) return undefined;
  try {
    return JSON.parse(templateKey);
  } catch {
    return undefined;
  }
}
