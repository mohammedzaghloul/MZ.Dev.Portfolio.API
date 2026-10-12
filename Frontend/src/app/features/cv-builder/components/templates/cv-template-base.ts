import { Directive, Input } from '@angular/core';
import { CvData, SAMPLE_CV } from '../../models/cv-data.model';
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

/**
 * Everything the templates share: the three inputs, the projections from the
 * design knobs onto CSS custom properties, the heading text, and the
 * "is this field actually filled in" helpers.
 *
 * It is a `@Directive()` with no selector purely so Angular's compiler knows
 * about the `@Input()`s — input inheritance only works through a decorated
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

  /** One dot per language level, filled up to `l.level`. */
  readonly dots = [1, 2, 3, 4, 5];

  readonly fontStack = fontStack;
  readonly fontSizePx = fontSizePx;
  readonly spacingScale = spacingScale;
  readonly identitySizePx = identitySizePx;
  readonly identityWeightValue = identityWeightValue;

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
   * `var(--sec-own-accent, #fff)` fall back to white — whereas `--sec-accent`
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