import { Type } from '@angular/core';
import { CvTemplateClassicComponent } from './classic/cv-template-classic.component';
import { CvTemplateSidePanelComponent } from './side-panel/cv-template-side-panel.component';
import { CvTemplateTimelineComponent } from './timeline/cv-template-timeline.component';

/**
 * The three template slots the builder ships with.
 *
 * The ids are a stable contract — they are written onto saved CVs — so a slot is
 * never renamed or reused for a different design. `template2` and `template3`
 * were reserved from day one and are now filled: `Side Panel` and `Timeline`.
 */
export const TEMPLATE_IDS = ['classic', 'template2', 'template3'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export interface TemplateInfo {
  /** Name shown on the gallery card. */
  name: string;
  /** One-line description shown under the name. */
  description: string;
}

/** Gallery copy for every slot. Kept next to the registry so it stays in sync. */
export const TEMPLATE_INFO: Record<TemplateId, TemplateInfo> = {
  classic: {
    name: 'Classic CV',
    description: 'Professional two-column layout with clean typography'
  },
  template2: {
    name: 'Side Panel',
    description: 'Accent sidebar, skills as chips, dates in their own column'
  },
  template3: {
    name: 'Timeline',
    description: 'Header band and a vertical experience rail you can scan'
  }
};

/**
 * The single source of truth for "which component renders which template".
 *
 * Every consumer — gallery thumbnail, editor preview, public page and PDF
 * export — resolves the template through this map, so a template's markup and
 * styles exist in exactly one place.
 */
export const CV_TEMPLATES: Record<TemplateId, Type<unknown> | null> = {
  classic: CvTemplateClassicComponent,
  template2: CvTemplateSidePanelComponent,
  template3: CvTemplateTimelineComponent
};

/** A slot is offered only once it has a component behind it. */
export function isTemplateReady(id: TemplateId): boolean {
  return CV_TEMPLATES[id] != null;
}

/** Slots that are ready to be picked, in gallery order. */
export function readyTemplateIds(): TemplateId[] {
  return TEMPLATE_IDS.filter(isTemplateReady);
}

/**
 * Reads the template id back out of a stored `TemplateKey`.
 *
 * A key is either a bare id (`classic`) or the saved design payload, whose
 * `template` field holds the id. Anything unrecognised — an old template, a
 * hand-edited value, an empty string — falls back to `classic` so the renderer
 * always gets a slot it can render.
 */
export function parseTemplateId(templateKey: string | null | undefined): TemplateId {
  const fallback: TemplateId = 'classic';
  if (!templateKey) return fallback;

  if (!templateKey.trimStart().startsWith('{')) {
    return isTemplateId(templateKey) ? templateKey : fallback;
  }

  try {
    const parsed = JSON.parse(templateKey);
    return isTemplateId(parsed?.template) ? parsed.template : fallback;
  } catch {
    return fallback;
  }
}

function isTemplateId(value: unknown): value is TemplateId {
  return typeof value === 'string' && (TEMPLATE_IDS as readonly string[]).includes(value);
}