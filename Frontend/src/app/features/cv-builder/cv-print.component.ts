import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';

import { CvApiService } from './services/cv-api.service';
import { CvData } from './models/cv-data.model';
import { decodeCv } from './models/cv-data-codec';
import { DEFAULT_DESIGN, DesignSettings, normalizeDesign } from './models/design-settings.model';
import { parseTemplateId } from './components/templates';
import { CvPreviewComponent } from './components/cv-preview/cv-preview.component';

/**
 * The internal render target for server-side PDF export.
 *
 * Deliberately minimal: one template at scale 1, no editor chrome, no header,
 * no scrollbars — nothing that would change the page count. The exporter waits
 * for `document.fonts.ready` before printing, so the self-hosted fonts are
 * applied rather than the fallback stack.
 *
 * The template is read from the query string (passed by the backend PDF service)
 * so the PDF matches the CV's selected template.
 */
@Component({
  selector: 'app-cv-print',
  standalone: true,
  imports: [CvPreviewComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (data(); as cv) {
      <app-cv-preview
        [data]="cv"
        [design]="design()"
        [templateId]="template()"
        mode="fixed"
      />
    }
  `,
  styles: [
    `
      :host {
        display: block;
        /* The exporter screenshots the full page; an unstyled body margin or a
           scrollbar here would push the sheet off A4. */
        margin: 0;
        padding: 0;
        background: #fff;
      }
      app-cv-preview {
        display: block;
        width: 794px;
        height: 1123px;
      }
    `
  ]
})
export class CvPrintComponent implements OnInit {
  private readonly api = inject(CvApiService);
  private readonly route = inject(ActivatedRoute);

  readonly data = signal<CvData | null>(null);
  readonly design = signal<DesignSettings>(DEFAULT_DESIGN);
  readonly template = signal<string>('classic');

  ngOnInit(): void {
    // Template comes from the query string (added by the backend PDF service)
    const templateFromQuery = this.route.snapshot.queryParamMap.get('template');
    if (templateFromQuery) {
      this.template.set(templateFromQuery);
    }

    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.api
      .get(id)
      .pipe(finalize(() => this.data.set(null)))
      .subscribe({
        next: (record) => {
          this.data.set(decodeCv(record));
          // Fallback to the CV's stored template if no query param
          if (!templateFromQuery) {
            this.template.set(parseTemplateId(record.templateKey));
          }
          this.design.set(normalizeDesign(readDesignBlob(record.templateKey)));
        }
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