import { Type } from '@angular/core';
import { CvTemplateClassicComponent } from './classic/cv-template-classic.component';
import { CvTemplateSidePanelComponent } from './side-panel/cv-template-side-panel.component';
import { CvTemplateTimelineComponent } from './timeline/cv-template-timeline.component';
import { CvTemplateExecutiveComponent } from './executive/cv-template-executive.component';
import { CvTemplateFixturePhotoComponent } from './fixture-photo/cv-template-fixture-photo.component';
import { CvTemplateFixturePlainComponent } from './fixture-plain/cv-template-fixture-plain.component';
import { FIXTURE_PHOTO_ID, FIXTURE_PLAIN_ID } from '../../models/template-manifest';

/**
 * The four template slots the builder ships with.
 *
 * The ids are a stable contract — they are written onto saved CVs — so a slot is
 * never renamed or reused for a different design.
 */
export const TEMPLATE_IDS = ['classic', 'template2', 'template3', 'template4'] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export interface TemplateInfo {
  /** Name shown on the gallery card. */
  name: string;
  /** One-line description shown under the name. */
  description: string;
}

/** Gallery copy for every slot. Kept next to the registry so it stays in sync. */
export const TEMPLATE_INFO: Record<string, TemplateInfo> = {
  classic: {
    name: 'Classic ATS',
    description: 'ATS-optimized professional layout with authoritative header & clean typography'
  },
  template2: {
    name: 'Atlantic Blue',
    description: 'Deep navy accent sidebar, skills chips, dates in own column'
  },
  template3: {
    name: 'Mercury Flow',
    description: 'Header band and a vertical experience timeline rail'
  },
  template4: {
    name: 'Executive Bar',
    description: 'Photo header, shaded section bars, split date column & grid skills'
  }
};

/**
 * The single source of truth for "which component renders which template".
 *
 * Every consumer — gallery thumbnail, editor preview, public page and PDF
 * export — resolves the template through this map, so a template's markup and
 * styles exist in exactly one place.
 *
 * Keyed by plain string rather than the `TemplateId` union so the test-only
 * fixture templates can register themselves at runtime without the production
 * type ever knowing they exist.
 */
export const CV_TEMPLATES: Record<string, Type<unknown> | null> = {
  classic: CvTemplateClassicComponent,
  template2: CvTemplateSidePanelComponent,
  template3: CvTemplateTimelineComponent,
  template4: CvTemplateExecutiveComponent
};

let fixturesRegistered = false;

/**
 * Registers the test-only fixture templates.
 *
 * Called from unit and e2e setups only — never from the production app — so
 * the fixtures can exercise the editor's manifest-driven behaviour without
 * ever appearing in the production gallery. Idempotent, so a spec that calls
 * it after the e2e build already did is a no-op.
 */
export function registerFixtureTemplates(): void {
  if (fixturesRegistered) return;
  fixturesRegistered = true;

  CV_TEMPLATES[FIXTURE_PHOTO_ID] = CvTemplateFixturePhotoComponent;
  CV_TEMPLATES[FIXTURE_PLAIN_ID] = CvTemplateFixturePlainComponent;
  TEMPLATE_INFO[FIXTURE_PHOTO_ID] = {
    name: 'Fixture Photo',
    description: 'Test-only template that renders a photo and every detail'
  };
  TEMPLATE_INFO[FIXTURE_PLAIN_ID] = {
    name: 'Fixture Plain',
    description: 'Test-only template without a photo slot and a two-link limit'
  };
}

/** Every template id currently registered, production and fixtures alike. */
export function registeredTemplateIds(): string[] {
  return Object.keys(CV_TEMPLATES);
}

/** A slot is offered only once it has a component behind it. */
export function isTemplateReady(id: string): boolean {
  return CV_TEMPLATES[id] != null;
}

/** Slots that are ready to be picked, in gallery order. */
export function readyTemplateIds(): string[] {
  return registeredTemplateIds().filter((id) => isTemplateReady(id));
}

/**
 * Slots a person may choose from.
 *
 * Deliberately not `readyTemplateIds()`. Registration used to be the only thing
 * separating a production template from a fixture, which meant the answer
 * depended on which build was running: under the e2e configuration the fixtures
 * are registered, so `Fixture Photo` and `Fixture Plain` appeared in the picker
 * as two extra choices, under names that say what they are.
 *
 * The distinction that matters is between *renderable* and *offered*. A fixture
 * has to be renderable so a spec can point a document at it and check the
 * manifest-driven behaviour; it must never be offered, because nobody is
 * choosing a test template for their CV. This is the production slots only, so
 * the picker looks the same in every build.
 */
export function pickableTemplateIds(): string[] {
  return TEMPLATE_IDS.filter((id) => isTemplateReady(id));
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
    return isRegisteredTemplateId(templateKey) ? (templateKey as TemplateId) : fallback;
  }

  try {
    const parsed = JSON.parse(templateKey);
    return isRegisteredTemplateId(parsed?.template) ? (parsed.template as TemplateId) : fallback;
  } catch {
    return fallback;
  }
}

function isRegisteredTemplateId(value: unknown): value is string {
  return typeof value === 'string' && CV_TEMPLATES[value] != null;
}
