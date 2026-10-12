import { Type } from '@angular/core';
import { CvTemplateClassicComponent } from './classic/cv-template-classic.component';

/**
 * The three template slots the builder ships with.
 *
 * `template2` and `template3` are reserved on purpose: they are registered
 * from day one so the id set, the gallery and the editor all agree on the same
 * three names, but they stay empty until a template is actually written for
 * them. An empty slot is never offered in the gallery.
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
    name: 'Template 2',
    description: 'Coming soon'
  },
  template3: {
    name: 'Template 3',
    description: 'Coming soon'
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
  template2: null,
  template3: null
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