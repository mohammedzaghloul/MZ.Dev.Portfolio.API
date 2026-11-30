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
export const CV_PAPER_COLORS = ['#f6f7fb', '#f7f4ee', '#eef5f7', '#ffffff'] as const;
export type CvPaperColor = typeof CV_PAPER_COLORS[number];

/** How a section's heading is set: small caps, plain, or plain and bold. */
export type CvHeadingStyle = 'uppercase' | 'normal' | 'bold';

/** The sections the template can render, in the order the reference lays them out. */
export type CvSectionKey =
  | 'summary'
  | 'education'
  | 'languages'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'certificates'
  | 'courses';

/**
 * One section's departure from the page defaults.
 *
 * Every field is optional and `undefined` means "inherit whatever the page is
 * set to". That is what makes this additive: a CV saved before per-section
 * styling existed has no overrides at all and keeps rendering exactly as it did.
 * The editor shows "Default" on a control the user has never touched, and
 * clearing an override puts the section back on the page's value.
 *
 * Rename (`sectionLabels`) and show/hide (`hiddenSections`) are deliberately not
 * repeated here — they already existed, and duplicating them would give the two
 * copies a chance to disagree.
 */
export interface SectionOverride {
  accent?: string;
  fontSize?: CvFontSizeLevel;
  spacing?: CvSpacingLevel;
  heading?: CvHeadingStyle;
}

export type SectionOverrides = Partial<Record<CvSectionKey, SectionOverride>>;

export interface DesignSettings {
  /** Hex colour applied to the name, headings and heading borders only. */
  accent: string;
  /** Background colour of the printable CV sheet. */
  paperColor: CvPaperColor;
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
  /**
   * Icon id per section. An empty string means "no icon" — the user switched it
   * off in the picker — which is distinct from an absent key, which means
   * "fall back to the built-in default".
   */
  sectionIcons: Record<CvSectionKey, string>;
  /** Per-section departures from the page defaults. Absent means "inherit". */
  sectionOverrides: SectionOverrides;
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

/** Default accent color per template so templates showcase their signature colors. */
export function defaultAccentForTemplate(templateId?: string): string {
  switch (templateId) {
    case 'template2':
    case 'side-panel':
      return '#1a3141'; // Atlantic Blue (FlowCV authentic deep navy)
    case 'template3':
    case 'timeline':
      return '#1e293b'; // Mercury Flow (Dark Slate)
    case 'template4':
    case 'executive':
      return '#000000'; // Executive
    case 'classic':
    default:
      return '#000000'; // CLASSIC CLEAR: 100% black typography & lines
  }
}

/** Curated accent palette starting with Classic Black, followed by FlowCV signature tones. */
export const CV_ACCENT_PALETTE: readonly string[] = [
  '#000000',
  '#1a3141',
  '#1e293b',
  '#145d75',
  '#14532d',
  '#7c2d12',
  '#5b21b6'
];

export const HEADING_STYLE_OPTIONS: readonly { id: CvHeadingStyle; label: string }[] = [
  { id: 'uppercase', label: 'UPPERCASE' },
  { id: 'normal', label: 'Normal' },
  { id: 'bold', label: 'Bold' }
];

export const CV_SECTION_KEYS: readonly CvSectionKey[] = [
  'summary',
  'education',
  'languages',
  'skills',
  'experience',
  'projects',
  'certificates',
  'courses'
];

/**
 * The icon each section starts with, chosen so a CV that never opens the picker
 * still reads clearly. Ids only — the paths live in the components layer,
 * because the model describes the design, not the drawing.
 */
export const DEFAULT_SECTION_ICONS: Record<CvSectionKey, string> = {
  summary: 'document',
  education: 'graduation',
  languages: 'globe',
  skills: 'sparkles',
  experience: 'briefcase',
  projects: 'layers',
  certificates: 'badge',
  courses: 'books'
};

export const DEFAULT_SECTION_LABELS: Record<CvSectionKey, string> = {
  summary: 'Summary',
  education: 'Education',
  languages: 'Languages',
  skills: 'Skills',
  experience: 'Professional Experience',
  projects: 'Projects',
  certificates: 'Certificates',
  courses: 'Courses'
};

/** Sections the reference puts in the narrow left column. */
export const CV_SIDE_SECTIONS: readonly CvSectionKey[] = ['summary', 'education', 'languages', 'skills', 'courses'];
/** Sections the reference puts in the wide right column. */
export const CV_MAIN_SECTIONS: readonly CvSectionKey[] = ['experience', 'projects', 'certificates'];

export const DEFAULT_DESIGN: DesignSettings = {
  accent: '#000000',
  paperColor: '#f6f7fb',
  font: 'source-sans',
  fontSize: 'md',
  spacing: 'normal',
  nameSize: 'normal',
  nameWeight: 'bold',
  titleSize: 'normal',
  titleWeight: 'regular',
  sectionOrder: [...CV_SECTION_KEYS],
  hiddenSections: [],
  sectionLabels: { ...DEFAULT_SECTION_LABELS },
  sectionIcons: { ...DEFAULT_SECTION_ICONS },
  sectionOverrides: {}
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
    paperColor: CV_PAPER_COLORS.includes(raw.paperColor as CvPaperColor) ? raw.paperColor as CvPaperColor : DEFAULT_DESIGN.paperColor,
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
    sectionLabels: normalizeSectionLabels(raw.sectionLabels),
    sectionIcons: normalizeSectionIcons(raw.sectionIcons),
    sectionOverrides: normalizeSectionOverrides(raw.sectionOverrides)
  };
}

/**
 * Keeps one icon id per section.
 *
 * An empty string is kept as-is: that is how the picker stores "no icon", and
 * dropping it here would silently give the section its default back on the next
 * load, so the toggle would appear not to work. An id we do not ship is
 * replaced with the default, because it would otherwise reach the template and
 * render an empty square with no indication of which section it belonged to.
 */
function normalizeSectionIcons(value: unknown): Record<CvSectionKey, string> {
  const raw = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;

  return Object.fromEntries(CV_SECTION_KEYS.map((key) => {
    const stored = raw[key];

    if (typeof stored !== 'string') return [key, DEFAULT_SECTION_ICONS[key]];

    const id = stored.trim();
    return [key, id === '' || isSectionIconId(id) ? id : DEFAULT_SECTION_ICONS[key]];
  })) as Record<CvSectionKey, string>;
}

/**
 * Whether an icon id is one the builder can draw.
 *
 * Duplicated from the icon registry on purpose: the model cannot import it,
 * because the registry is built on top of the model. The ids are a one-line
 * list and the test suite asserts they match, so a drift is caught rather than
 * shipped.
 */
function isSectionIconId(id: string): boolean {
  return CV_SECTION_ICON_IDS.includes(id);
}

const CV_SECTION_ICON_IDS: readonly string[] = [
  'document', 'layers', 'briefcase', 'graduation', 'globe', 'badge', 'sparkles',
  'star', 'target', 'chart', 'heart', 'home', 'building', 'wrench', 'books',
  'newspaper', 'share', 'palette', 'puzzle', 'pencil', 'megaphone', 'code'
];

/**
 * Keeps only override values that are real choices.
 *
 * A CV stored before this feature has no `sectionOverrides` at all and comes
 * back as `{}`, so nothing on it changes. Anything that *is* present is checked
 * value by value: an unknown accent, a bad enum, or a non-string is dropped so
 * the page falls back to the default instead of rendering `undefined` into a
 * CSS custom property.
 */
function normalizeSectionOverrides(value: unknown): SectionOverrides {
  const raw = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const result: SectionOverrides = {};

  for (const key of CV_SECTION_KEYS) {
    const entry = raw[key];
    if (!entry || typeof entry !== 'object') continue;

    const source = entry as Partial<SectionOverride>;
    const override: SectionOverride = {};

    if (typeof source.accent === 'string' && /^#[0-9a-f]{3,8}$/i.test(source.accent)) {
      override.accent = source.accent;
    }
    if (CV_FONT_SIZE_OPTIONS.some((option) => option.id === source.fontSize)) {
      override.fontSize = source.fontSize;
    }
    if (CV_SPACING_OPTIONS.some((option) => option.id === source.spacing)) {
      override.spacing = source.spacing;
    }
    if (HEADING_STYLE_OPTIONS.some((option) => option.id === source.heading)) {
      override.heading = source.heading;
    }

    // An entry that ends up empty would only make "is this section customised?"
    // harder to answer, so it is dropped rather than stored as `{}`.
    if (Object.keys(override).length) result[key] = override;
  }

  return result;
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
