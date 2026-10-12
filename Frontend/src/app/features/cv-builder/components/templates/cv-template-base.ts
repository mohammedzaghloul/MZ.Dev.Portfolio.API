import { Directive, Input } from '@angular/core';
import { CvData, CvLink, SAMPLE_CV } from '../../models/cv-data.model';
import {
  CV_MAIN_SECTIONS,
  CV_SIDE_SECTIONS,
  CvHeadingStyle,
  CvSectionKey,
  DEFAULT_DESIGN,
  DesignSettings,
  fontSizePx,
  fontStack,
  identitySizePx,
  identityWeightValue,
  spacingScale
} from '../../models/design-settings.model';
import { displayLinkValue, linkType } from '../../models/cv-links';
import {
  PERSONAL_DETAIL_ICONS,
  PERSONAL_DETAIL_KEYS,
  PersonalDetailKey,
  PersonalDetails,
  manifestFor,
  splitDetailsByManifest,
  splitLinksByManifest,
  TemplateCapabilities,
  TemplateManifest
} from '../../models/template-manifest';

/**
 * Everything the templates share: the inputs, the projections from the
 * design knobs onto CSS custom properties, the heading text, the
 * "is this field actually filled in" helpers - and the manifest-driven view
 * of the document.
 *
 * It is a `@Directive()` with no selector purely so Angular's compiler knows
 * about the `@Input()`s - input inheritance only works through a decorated
 * base. A template then declares `@Component` and keeps only what is specific
 * to its layout.
 *
 * Each template decides which column a section belongs in. The user's stored
 * order is applied *within* whichever column that is, so a section can never
 * jump columns and reorder stays layout-independent.
 */
@Directive()
export abstract class CvTemplateBase {
  @Input() data: CvData = SAMPLE_CV;
  /** 1 = a real A4 sheet (794x1123px). Only ever scale for a thumbnail or a preview. */
  @Input() scale = 1;
  /** The handful of knobs a user may change. */
  @Input() design: DesignSettings = DEFAULT_DESIGN;
  /**
   * Which layout is rendering. Drives every capability check below: a template
   * only ever renders what its own manifest allows.
   */
  @Input() templateId = 'classic';

  /** One dot per language level, filled up to `l.level`. */
  readonly dots = [1, 2, 3, 4, 5];

  readonly fontStack = fontStack;
  readonly fontSizePx = fontSizePx;
  readonly spacingScale = spacingScale;
  readonly identitySizePx = identitySizePx;
  readonly identityWeightValue = identityWeightValue;

  /** The manifest of the template being rendered. */
  get manifest(): TemplateManifest {
    return manifestFor(this.templateId);
  }

  get capabilities(): TemplateCapabilities {
    return this.manifest.capabilities;
  }

  /** True when this template has somewhere to put a photo. */
  get photoSupported(): boolean {
    return this.capabilities.photo !== 'none';
  }

  /**
   * The photo to draw, or null.
   *
   * Null whenever the template has no photo slot - the manifest wins over the
   * document, so a photo can never appear somewhere the layout has no room
   * for it. The shape (circle or square) is the template's own CSS decision.
   */
  get photoUrl(): string | null {
    if (!this.photoSupported) return null;
    return this.data?.photo?.url?.trim() || null;
  }

  /**
   * The links this template renders, in the user's order, truncated to the
   * manifest's limit.
   *
   * A document written before links existed carries a single `linkedin`
   * string; that value is lifted into the list here so it is never invisible.
   * The list always wins once it exists, so a document that genuinely had
   * LinkedIn twice keeps both entries.
   */
  get shownLinks(): CvLink[] {
    const links = this.data?.links?.length
      ? this.data.links
      : this.has(this.data?.linkedin)
        ? [{ type: 'linkedin', value: this.data!.linkedin }]
        : [];
    return splitLinksByManifest(links, this.templateId).shown;
  }

  /** How many links this template leaves out. */
  get hiddenLinkCount(): number {
    return splitLinksByManifest(this.data?.links ?? [], this.templateId).hidden.length;
  }

  /** The personal details this template renders. */
  get shownDetails(): PersonalDetails {
    return splitDetailsByManifest(this.data?.personalDetails ?? {}, this.templateId).shown;
  }

  /** The personal details this template leaves out. Kept, not deleted. */
  get hiddenDetails(): PersonalDetails {
    return splitDetailsByManifest(this.data?.personalDetails ?? {}, this.templateId).hidden;
  }

  /** The detail keys this template renders, in the editor's canonical order. */
  get shownDetailKeys(): PersonalDetailKey[] {
    const shown = this.shownDetails;
    return PERSONAL_DETAIL_KEYS.filter((key) => !!shown[key]?.trim());
  }

  /** The brand glyph for a link type, as a single SVG path. */
  linkIcon(typeId: string): { d: string } {
    return linkType(typeId).icon;
  }

  /** What a link prints: the optional label, else the shortened URL. */
  linkText(link: CvLink): string {
    return link.label?.trim() || displayLinkValue(link.value);
  }

  /** The stroke icon for a personal detail, as a single SVG path. */
  detailIcon(key: PersonalDetailKey): string {
    return PERSONAL_DETAIL_ICONS[key];
  }

  /** True when the user actually typed something into the field. */
  has(value: string | null | undefined): boolean {
    return !!value?.trim();
  }

  /**
   * Joins the parts a meta line is made of, dropping each separator along with
   * its empty neighbour, so a missing field never leaves a dangling " | "
   * behind. Returns '' when everything is empty, which hides the whole line.
   */
  meta(parts: (string | null | undefined)[], separator = ' | '): string {
    return (parts ?? [])
      .map((part) => (part ?? '').trim())
      .filter(Boolean)
      .join(separator);
  }

  /** User-facing heading text, falling back to the built-in name. */
  sectionLabel(key: CvSectionKey): string {
    return this.design?.sectionLabels?.[key] ?? key;
  }

  /**
   * The effective value for one section: its own override if the user set one,
   * otherwise the page-wide default.
   *
   * The templates write these onto a wrapper around each section and let CSS
   * cascade from there, so a section can differ from the page without the
   * template needing to know anything about the override shape.
   */
  sectionAccent(key: CvSectionKey): string {
    return this.design?.sectionOverrides?.[key]?.accent ?? this.design?.accent ?? '#000000';
  }

  /**
   * Only the section's *own* accent, with no fallback.
   *
   * Sidebar sections sit on the accent fill, so their headings have to stay
   * white unless the user deliberately picked a colour for that one section.
   * Binding this as a custom property means it is absent when unset, letting
   * `var(--sec-own-accent, #fff)` fall back to white - whereas `--sec-accent`
   * would carry the page accent (black by default) and paint a heading black on
   * a black panel.
   */
  sectionOwnAccent(key: CvSectionKey): string | null {
    return this.design?.sectionOverrides?.[key]?.accent ?? null;
  }

  sectionFontSize(key: CvSectionKey): string {
    return fontSizePx(this.design?.sectionOverrides?.[key]?.fontSize ?? this.design?.fontSize ?? 'md');
  }

  sectionSpacing(key: CvSectionKey): string {
    return spacingScale(this.design?.sectionOverrides?.[key]?.spacing ?? this.design?.spacing ?? 'normal');
  }

  sectionHeading(key: CvSectionKey): CvHeadingStyle {
    return this.design?.sectionOverrides?.[key]?.heading ?? 'uppercase';
  }

  /** True when this section departs from the page defaults in any way. */
  hasSectionOverride(key: CvSectionKey): boolean {
    return Object.keys(this.design?.sectionOverrides?.[key] ?? {}).length > 0;
  }

  get hasSummary(): boolean {
    return this.has(this.data?.summary);
  }

  /** Which sections this template lays out in its sidebar. */
  protected sideColumns: readonly CvSectionKey[] = CV_SIDE_SECTIONS;
  /** Which sections this template lays out in its main area. */
  protected mainColumns: readonly CvSectionKey[] = CV_MAIN_SECTIONS;

  /** Sidebar sections, in the user's order, minus the ones they hid. */
  get sideOrder(): CvSectionKey[] {
    return this.visibleOrder(this.sideColumns);
  }

  /** Main-column sections, in the user's order, minus the ones they hid. */
  get mainOrder(): CvSectionKey[] {
    return this.visibleOrder(this.mainColumns);
  }

  protected visibleOrder(columns: readonly CvSectionKey[]): CvSectionKey[] {
    const hidden = this.design?.hiddenSections ?? [];
    const order = this.design?.sectionOrder ?? [];

    return columns
      .filter((key) => !hidden.includes(key))
      .sort((a, b) => {
        const ai = order.indexOf(a);
        const bi = order.indexOf(b);
        return (ai === -1 ? columns.indexOf(a) : ai) - (bi === -1 ? columns.indexOf(b) : bi);
      });
  }
}
