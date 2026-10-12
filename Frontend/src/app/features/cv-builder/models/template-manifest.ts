/**
 * What each template is able to show.
 *
 * The document is the same for every template; the *manifest* decides what is
 * visible. A field the current template does not render is never deleted - it
 * simply is not drawn, and reappears as soon as a template that does render it
 * is selected.
 *
 * Templates declare this in one small object rather than by branching inside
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
  disability: 'Disability',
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
  name: 'Classic',
  description: 'A single column that keeps the focus on the text.',
  capabilities: {
    photo: 'none',
    personalDetails: ['nationality', 'dateOfBirth', 'availability'],
    links: { max: 4 },
    sections: ['profile', 'summary', 'experience', 'education', 'projects', 'skills', 'languages', 'certificates', 'custom'],
  },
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
};

export function manifestFor(templateId: string): TemplateManifest {
  return (
    MANIFESTS[templateId] ?? {
      id: templateId,
      name: templateId,
      description: '',
      capabilities: { photo: 'none', personalDetails: [], links: { max: 0 }, sections: [] },
    }
  );
}

/** True when the template has somewhere to put a photo. */
export function supportsPhoto(templateId: string): boolean {
  return manifestFor(templateId).capabilities.photo !== 'none';
}

/**
 * Splits the user's details into what this template draws and what it does not.
 *
 * Nothing is dropped: the hidden half is still stored, still editable, and
 * returns when a template that can show it is picked.
 */
export function splitDetailsByManifest(
  details: PersonalDetails,
  templateId: string,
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
 * The links a template renders, plus how many were dropped.
 *
 * Order is the user's order, so switching templates does not reshuffle links.
 */
export function linksForManifest<T>(
  links: readonly T[],
  templateId: string,
): { shown: T[]; hiddenCount: number } {
  const max = manifestFor(templateId).capabilities.links.max;
  return { shown: links.slice(0, Math.max(0, max)), hiddenCount: Math.max(0, links.length - max) };
}