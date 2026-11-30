/**
 * What each template is able to show.
 *
 * The document is the same for every template; the *manifest* decides what is
 * visible. A field the current template does not render is never deleted - it
 * simply is not drawn, and reappears as soon as a template that does render it
 * is selected.
 *
 * Templates declare this in one small object rather than branching inside
 * the renderers, so adding a template later means adding a manifest and nothing
 * else.
 */

export type PhotoSupport = 'none' | 'optional';

export interface TemplateCapabilities {
  /** 'none' means the template has no photo slot at all. */
  photo: PhotoSupport;
  /** Which personal-detail keys the template renders. Empty means none. */
  personalDetails: readonly string[];
  /** How many links the template renders, in order. */
  links: { max: number };
  /** Sections the template can render, including 'custom'. */
  sections: readonly string[];
}

export interface TemplateManifest {
  id: string;
  name: string;
  description: string;
  capabilities: TemplateCapabilities;
}

const ALL_SECTIONS = ['profile', 'summary', 'experience', 'education', 'projects', 'skills', 'languages', 'certificates', 'custom'] as const;

/**
 * Every personal detail the document can hold.
 *
 * Ordered as the editor presents them. The document stores whichever ones the
 * user added; the manifest decides which of them are drawn.
 */
export const PERSONAL_DETAIL_KEYS = [
  'passportOrId',
  'nationality',
  'dateOfBirth',
  'visa',
  'availability',
  'genderPronoun',
  'disability',
] as const;

export type PersonalDetailKey = (typeof PERSONAL_DETAIL_KEYS)[number];

export type PersonalDetails = Partial<Record<PersonalDetailKey, string>>;

/** Labels for the detail picker. Kept next to the keys so they cannot drift. */
export const PERSONAL_DETAIL_LABELS: Record<PersonalDetailKey, string> = {
  passportOrId: 'Passport or ID',
  nationality: 'Nationality',
  dateOfBirth: 'Date of birth',
  visa: 'Visa',
  availability: 'Availability',
  genderPronoun: 'Gender / Pronoun',
  disability: 'Disability'
};

/**
 * A small stroke icon per detail, drawn in the contact block next to the
 * value. Kept next to the labels for the same reason: a label without its
 * icon is a picker entry that renders as a blank square.
 */
export const PERSONAL_DETAIL_ICONS: Record<PersonalDetailKey, string> = {
  passportOrId: 'M3 5h18v14H3z M7 10a2 2 0 1 0 0.1 0z M5 16c.5-1.5 1.4-2 2-2s1.5.5 2 2 M14 9h5 M14 13h5',
  nationality: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M3 12h18 M12 3c2.5 2.6 3.8 5.7 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z',
  dateOfBirth: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z M4 10h16 M8 3v4 M16 3v4',
  visa: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M9 8h6 M9 12h6 M9 16h4',
  availability: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 3',
  genderPronoun: 'M12 8a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M5 20a7 7 0 0 1 14 0',
  disability: 'M12 5a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 12 5z M5 9.5c2.3.6 4.6.9 7 .9s4.7-.3 7-.9 M12 10.5v4l-2.5 6 M12 14.5l2.5 6'
};

export function isPersonalDetailKey(key: string): key is PersonalDetailKey {
  return (PERSONAL_DETAIL_KEYS as readonly string[]).includes(key);
}

/**
 * The classic template's manifest.
 *
 * It has no photo slot, so adding a photo must never change how this template
 * looks. It renders the personal details that sit comfortably in an existing
 * contact row, and only when they are filled - which is what keeps an existing
 * CV pixel-identical.
 */
const CLASSIC: TemplateManifest = {
  id: 'classic',
  name: 'Classic ATS',
  description: 'ATS-optimized layout with clean typography that keeps the focus on the text.',
  capabilities: {
    photo: 'none',
    personalDetails: ['nationality', 'dateOfBirth', 'availability'],
    links: { max: 4 },
    sections: [...ALL_SECTIONS]
  }
};

/**
 * The two reserved templates. Their designs carry no photo slot either, and
 * they render the same safe set of contact details as classic so an existing
 * CV keeps its look when the user switches layouts.
 */
const TEMPLATE_2: TemplateManifest = {
  id: 'template2',
  name: 'Side Panel',
  description: 'Accent sidebar, skills as chips, dates in their own column.',
  capabilities: {
    photo: 'none',
    personalDetails: ['nationality', 'dateOfBirth', 'availability'],
    links: { max: 4 },
    sections: [...ALL_SECTIONS]
  }
};

const TEMPLATE_3: TemplateManifest = {
  id: 'template3',
  name: 'Timeline',
  description: 'Header band and a vertical experience rail you can scan.',
  capabilities: {
    photo: 'none',
    personalDetails: ['nationality', 'dateOfBirth', 'availability'],
    links: { max: 4 },
    sections: [...ALL_SECTIONS]
  }
};

const TEMPLATE_4: TemplateManifest = {
  id: 'template4',
  name: 'Executive Bar',
  description: 'Photo header, shaded section bars, split date column & grid skills.',
  capabilities: {
    photo: 'optional',
    personalDetails: [...PERSONAL_DETAIL_KEYS],
    links: { max: 4 },
    sections: [...ALL_SECTIONS]
  }
};

/**
 * Test-only fixtures.
 *
 * They exist so the editor's manifest-driven behaviour can be exercised
 * against something other than the production templates: one with a photo slot
 * and every detail, one with neither, and different link limits. They are
 * registered only in unit and e2e setups - never in the production gallery -
 * and are picked up through the same `manifestFor` lookup as everything else.
 */
export const FIXTURE_PHOTO_ID = 'fixture-photo';
export const FIXTURE_PLAIN_ID = 'fixture-plain';

const FIXTURE_PHOTO: TemplateManifest = {
  id: FIXTURE_PHOTO_ID,
  name: 'Fixture Photo',
  description: 'Test-only template that renders a photo and every detail.',
  capabilities: {
    photo: 'optional',
    personalDetails: [...PERSONAL_DETAIL_KEYS],
    links: { max: 6 },
    sections: [...ALL_SECTIONS]
  }
};

const FIXTURE_PLAIN: TemplateManifest = {
  id: FIXTURE_PLAIN_ID,
  name: 'Fixture Plain',
  description: 'Test-only template without a photo slot and a two-link limit.',
  capabilities: {
    photo: 'none',
    personalDetails: [],
    links: { max: 2 },
    sections: [...ALL_SECTIONS]
  }
};

/**
 * Manifests by template id.
 *
 * A template with no entry here is treated as the most restrictive possible one:
 * no photo, no details, no links. That is the safe default, because a template
 * we know nothing about should never be assumed to have room for a photo or a
 * passport number.
 */
const MANIFESTS: Readonly<Record<string, TemplateManifest>> = {
  classic: CLASSIC,
  template2: TEMPLATE_2,
  template3: TEMPLATE_3,
  template4: TEMPLATE_4,
  [FIXTURE_PHOTO_ID]: FIXTURE_PHOTO,
  [FIXTURE_PLAIN_ID]: FIXTURE_PLAIN
};

export function manifestFor(templateId: string): TemplateManifest {
  return (
    MANIFESTS[templateId] ?? {
      id: templateId,
      name: templateId,
      description: '',
      capabilities: { photo: 'none', personalDetails: [], links: { max: 0 }, sections: [] }
    }
  );
}

/** True when the template has somewhere to put a photo. */
export function supportsPhoto(templateId: string): boolean {
  return manifestFor(templateId).capabilities.photo !== 'none';
}

/** The gallery badge describing the photo slot, e.g. "With photo". */
export function photoBadgeLabel(templateId: string): string {
  return supportsPhoto(templateId) ? 'With photo' : 'No photo';
}

/**
 * Splits the user's details into what this template draws and what it does not.
 *
 * Nothing is dropped: the hidden half is still stored, still editable, and
 * returns when a template that can show it is picked.
 */
export function splitDetailsByManifest(
  details: PersonalDetails,
  templateId: string
): { shown: PersonalDetails; hidden: PersonalDetails } {
  const allowed = new Set(manifestFor(templateId).capabilities.personalDetails);
  const shown: PersonalDetails = {};
  const hidden: PersonalDetails = {};
  for (const key of PERSONAL_DETAIL_KEYS) {
    const value = details[key];
    if (!value) continue;
    (allowed.has(key) ? shown : hidden)[key] = value;
  }
  return { shown, hidden };
}

/**
 * Splits the user's links into what this template draws and what it does not.
 *
 * Order is the user's order, so switching templates does not reshuffle links.
 */
export function splitLinksByManifest<T>(
  links: readonly T[],
  templateId: string
): { shown: T[]; hidden: T[] } {
  const max = manifestFor(templateId).capabilities.links.max;
  const safe = Math.max(0, max);
  return { shown: links.slice(0, safe), hidden: links.slice(safe) };
}

/**
 * The links a template renders, plus how many were dropped.
 *
 * Kept as a convenience over `splitLinksByManifest` for callers that only care
 * about the count of hidden entries.
 */
export function linksForManifest<T>(
  links: readonly T[],
  templateId: string
): { shown: T[]; hiddenCount: number } {
  const { shown, hidden } = splitLinksByManifest(links, templateId);
  return { shown, hiddenCount: hidden.length };
}
