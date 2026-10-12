import { Component, Input } from '@angular/core';
import { CvData, SAMPLE_CV } from '../../../models/cv-data.model';
import {
  CV_MAIN_SECTIONS,
  CV_SIDE_SECTIONS,
  CvSectionKey,
  DEFAULT_DESIGN,
  DesignSettings,
  fontSizePx,
  fontStack,
  identitySizePx,
  identityWeightValue,
  spacingScale
} from '../../../models/design-settings.model';

@Component({
  selector: 'app-cv-template-classic',
  standalone: true,
  templateUrl: './cv-template-classic.component.html',
  styleUrls: ['./cv-template-classic.component.scss'],
})
export class CvTemplateClassicComponent {
  @Input() data: CvData = SAMPLE_CV;
  /** 1 = a real A4 sheet (794x1123px). Only ever scale for a thumbnail or a preview. */
  @Input() scale = 1;
  /**
   * The handful of knobs a user may change. The defaults reproduce the
   * reference look exactly, so a CV that never touched them is unchanged.
   */
  @Input() design: DesignSettings = DEFAULT_DESIGN;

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

  /** Sidebar sections, in the user's order, minus the ones they hid. */
  get sideOrder(): CvSectionKey[] {
    return this.visibleOrder(CV_SIDE_SECTIONS);
  }

  /** Main-column sections, in the user's order, minus the ones they hid. */
  get mainOrder(): CvSectionKey[] {
    return this.visibleOrder(CV_MAIN_SECTIONS);
  }

  get hasSummary(): boolean {
    return this.has(this.data?.summary);
  }

  sectionLabel(key: CvSectionKey): string {
    return this.design?.sectionLabels?.[key] ?? key;
  }

  /**
   * Section order is stored as one list, but the reference layout is two
   * fixed columns. The user's order is applied inside whichever column a
   * section belongs to, so a section can never jump columns.
   */
  private visibleOrder(columns: readonly CvSectionKey[]): CvSectionKey[] {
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
