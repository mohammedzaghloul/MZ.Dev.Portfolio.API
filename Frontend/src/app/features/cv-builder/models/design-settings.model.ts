/**
 * The only design knobs a user is allowed to change.
 *
 * There is no free positioning and no per-element styling: a CV stores a
 * template id plus one of these small records. Every value maps to a CSS custom
 * property on the page root of the template, so the renderer stays the single
 * place the look is defined.
 *
 * The defaults are chosen so that a CV that never touched any of them renders
 * byte-for-byte like the reference template (black text, Source Sans 3 at
 * 11.5px, normal spacing).
 */

export type CvFontId = 'source-sans' | 'inter' | 'jakarta' | 'outfit' | 'space-grotesk';
export type CvFontSizeLevel = 'sm' | 'md' | 'lg';
export type CvSpacingLevel = 'compact' | 'normal' | 'relaxed';
export type CvIdentitySize = 'compact' | 'normal' | 'large';
export type CvIdentityWeight = 'regular' | 'medium' | 'bold';

/** The sections the template can render, in the order the reference lays them out. */
export type CvSectionKey =
  | 'summary'
  | 'education'
  | 'languages'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'certificates';

export interface DesignSettings {
  /** Hex colour applied to the name, headings and heading borders only. */
  accent: string;
  font: CvFontId;
  fontSize: CvFontSizeLevel;
  spacing: CvSpacingLevel;
  /** Profile heading controls, kept separate so name and job title can be tuned independently. */
  nameSize: CvIdentitySize;
  nameWeight: CvIdentityWeight;
  titleSize: CvIdentitySize;
  titleWeight: CvIdentityWeight;
  /** Order within the sidebar and within the main column. */
  sectionOrder: CvSectionKey[];
  /** Sections the user switched OFF. */
  hiddenSections: CvSectionKey[];
  /** User-facing heading text for each built-in section. */
  sectionLabels: Record<CvSectionKey, string>;
}

export interface CvFontOption {
  id: CvFontId;
  label: string;
  /** The CSS font stack written to `--font`. */
  stack: string;
}

export const CV_FONT_OPTIONS: readonly CvFontOption[] = [
  { id: 'source-sans', label: 'Source Sans 3', stack: "'Source Sans 3', 'Source Sans Pro', Arial, sans-serif" },
  { id: 'inter', label: 'Inter', stack: "'Inter', Arial, sans-serif" },
  { id: 'jakarta', label: 'Plus Jakarta Sans', stack: "'Plus Jakarta Sans', Arial, sans-serif" },
  { id: 'outfit', label: 'Outfit', stack: "'Outfit', Arial, sans-serif" },
  { id: 'space-grotesk', label: 'Space Grotesk', stack: "'Space Grotesk', Arial, sans-serif" }
];

export const CV_FONT_SIZE_OPTIONS: readonly { id: CvFontSizeLevel; label: string; px: string }[] = [
  { id: 'sm', label: 'Small', px: '10.5px' },
  { id: 'md', label: 'Medium', px: '11.5px' },
  { id: 'lg', label: 'Large', px: '12.5px' }
];

export const CV_SPACING_OPTIONS: readonly { id: CvSpacingLevel; label: string; scale: string }[] = [
  { id: 'compact', label: 'Compact', scale: '0.85' },
  { id: 'normal', label: 'Normal', scale: '1' },
  { id: 'relaxed', label: 'Relaxed', scale: '1.2' }
];

/** Curated accent palette. Black is the default and reproduces the reference. */
export const CV_ACCENT_PALETTE: readonly string[] = [
  '#000000',
  '#145d75',
  '#1f2937',
  '#7c2d12',
  '#14532d',
  '#5b21b6'
];

export const CV_SECTION_KEYS: readonly CvSectionKey[] = [
  'summary',
  'education',
  'languages',
  'skills',
  'experience',
  'projects',
  'certificates'
];

export const DEFAULT_SECTION_LABELS: Record<CvSectionKey, string> = {
  summary: 'Summary',
  education: 'Education',
  languages: 'Languages',
  skills: 'Skills',
  experience: 'Professional Experience',
  projects: 'Projects',
  certificates: 'Certificates'
};

/** Sections the reference puts in the narrow left column. */
export const CV_SIDE_SECTIONS: readonly CvSectionKey[] = ['summary', 'education', 'languages', 'skills'];
/** Sections the reference puts in the wide right column. */
export const CV_MAIN_SECTIONS: readonly CvSectionKey[] = ['experience', 'projects', 'certificates'];

export const DEFAULT_DESIGN: DesignSettings = {
  accent: '#000000',
  font: 'source-sans',
  fontSize: 'md',
  spacing: 'normal',
  nameSize: 'normal',
  nameWeight: 'bold',
  titleSize: 'normal',
  titleWeight: 'regular',
  sectionOrder: [...CV_SECTION_KEYS],
  hiddenSections: [],
  sectionLabels: { ...DEFAULT_SECTION_LABELS }
};

const IDENTITY_SIZES: readonly CvIdentitySize[] = ['compact', 'normal', 'large'];
const IDENTITY_WEIGHTS: readonly CvIdentityWeight[] = ['regular', 'medium', 'bold'];

export function fontStack(id: CvFontId): string {
  return CV_FONT_OPTIONS.find((font) => font.id === id)?.stack ?? CV_FONT_OPTIONS[0].stack;
}

export function fontSizePx(level: CvFontSizeLevel): string {
  return CV_FONT_SIZE_OPTIONS.find((option) => option.id === level)?.px ?? '11.5px';
}

export function spacingScale(level: CvSpacingLevel): string {
  return CV_SPACING_OPTIONS.find((spacing) => spacing.id === level)?.scale ?? '1';
}

function isSectionKey(value: unknown): value is CvSectionKey {
  return typeof value === 'string' && (CV_SECTION_KEYS as readonly string[]).includes(value);
}

/**
 * Coerces anything read back from storage into a valid settings record.
 *
 * Older drafts are missing fields entirely, and some carry an empty
 * `enabledSections: []` which must mean "the user never chose" — i.e. all
 * sections on — not "the user turned everything off". Anything unrecognised
 * falls back to the default so a partial blob can never hide a section by
 * accident.
 */
export function normalizeDesign(input: unknown): DesignSettings {
  const raw = (input ?? {}) as Partial<DesignSettings> & { enabledSections?: unknown };

  const order = Array.isArray(raw.sectionOrder)
    ? raw.sectionOrder.filter(isSectionKey)
    : [...CV_SECTION_KEYS];

  // Sections the user never ordered keep their reference position at the end,
  // so an incomplete list never silently drops a section.
  for (const key of CV_SECTION_KEYS) {
    if (!order.includes(key)) order.push(key);
  }

  const hidden = Array.isArray(raw.hiddenSections) ? raw.hiddenSections.filter(isSectionKey) : [];

  return {
    accent: /^#[0-9a-f]{3,8}$/i.test((raw.accent ?? '').toString()) ? raw.accent! : DEFAULT_DESIGN.accent,
    font: CV_FONT_OPTIONS.some((font) => font.id === raw.font) ? raw.font! : DEFAULT_DESIGN.font,
    fontSize: CV_FONT_SIZE_OPTIONS.some((option) => option.id === raw.fontSize)
      ? raw.fontSize!
      : DEFAULT_DESIGN.fontSize,
    spacing: CV_SPACING_OPTIONS.some((spacing) => spacing.id === raw.spacing)
      ? raw.spacing!
      : DEFAULT_DESIGN.spacing,
    nameSize: IDENTITY_SIZES.includes(raw.nameSize as CvIdentitySize) ? raw.nameSize as CvIdentitySize : DEFAULT_DESIGN.nameSize,
    nameWeight: IDENTITY_WEIGHTS.includes(raw.nameWeight as CvIdentityWeight) ? raw.nameWeight as CvIdentityWeight : DEFAULT_DESIGN.nameWeight,
    titleSize: IDENTITY_SIZES.includes(raw.titleSize as CvIdentitySize) ? raw.titleSize as CvIdentitySize : DEFAULT_DESIGN.titleSize,
    titleWeight: IDENTITY_WEIGHTS.includes(raw.titleWeight as CvIdentityWeight) ? raw.titleWeight as CvIdentityWeight : DEFAULT_DESIGN.titleWeight,
    sectionOrder: order,
    hiddenSections: [...new Set(hidden)],
    sectionLabels: normalizeSectionLabels(raw.sectionLabels)
  };
}

function normalizeSectionLabels(value: unknown): Record<CvSectionKey, string> {
  const raw = (value && typeof value === 'object' ? value : {}) as Partial<Record<CvSectionKey, unknown>>;
  return Object.fromEntries(CV_SECTION_KEYS.map((key) => {
    const label = typeof raw[key] === 'string' ? raw[key].trim().slice(0, 48) : '';
    return [key, label || DEFAULT_SECTION_LABELS[key]];
  })) as Record<CvSectionKey, string>;
}

export function identitySizePx(size: CvIdentitySize, target: 'name' | 'title'): string {
  const scale = target === 'name'
    ? { compact: '24px', normal: '29px', large: '34px' }
    : { compact: '16px', normal: '21px', large: '24px' };
  return scale[size];
}

export function identityWeightValue(weight: CvIdentityWeight): string {
  return { regular: '400', medium: '600', bold: '700' }[weight];
}
