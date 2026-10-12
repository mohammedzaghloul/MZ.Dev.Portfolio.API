import { CvFontSizeLevel, CvSpacingLevel, DesignSettings } from './design-settings.model';

/** The A4 sheet in CSS pixels. Every scale in the app is derived from these. */
export const PAGE_WIDTH = 794;
export const PAGE_HEIGHT = 1123;

/** Breathing room reserved around the page inside the preview pane. */
export const PREVIEW_INSET = 48;

/**
 * Fits the whole sheet inside the available box.
 *
 * Deliberately never magnifies past 1: a large monitor should show a true-size
 * A4 page with room to spare, not a blown-up poster.
 */
export function fitScale(
  panelWidth: number,
  panelHeight: number,
  inset = PREVIEW_INSET
): number {
  if (!Number.isFinite(panelWidth) || !Number.isFinite(panelHeight)) return 1;

  const byWidth = (panelWidth - inset) / PAGE_WIDTH;
  const byHeight = (panelHeight - inset) / PAGE_HEIGHT;

  // A pane smaller than the inset still has to show something rather than
  // collapse to a zero-sized page, so the floor keeps it legible.
  const scale = Math.min(byWidth, byHeight, 1);
  return Number.isFinite(scale) && scale > 0 ? scale : 0.05;
}

/**
 * One step down the single-page ladder: smaller text, then tighter spacing.
 *
 * Returns the same settings when both are already at the floor, which is how
 * the caller knows it has to give up and show the overflow warning instead.
 */
export function shrinkOnce(design: DesignSettings): DesignSettings {
  // Both ladders run from the most generous setting to the smallest, so a step
  // down is the next index, not the previous one.
  const sizeOrder: CvFontSizeLevel[] = ['lg', 'md', 'sm'];
  const spacingOrder: CvSpacingLevel[] = ['relaxed', 'normal', 'compact'];

  const sizeIndex = sizeOrder.indexOf(design.fontSize);
  if (sizeIndex >= 0 && sizeIndex < sizeOrder.length - 1) {
    return { ...design, fontSize: sizeOrder[sizeIndex + 1] };
  }

  const spacingIndex = spacingOrder.indexOf(design.spacing);
  if (spacingIndex >= 0 && spacingIndex < spacingOrder.length - 1) {
    return { ...design, spacing: spacingOrder[spacingIndex + 1] };
  }

  return design;
}

/** True when text size and spacing are both as small as they are allowed to go. */
export function isAtMinimum(design: DesignSettings): boolean {
  return design.fontSize === 'sm' && design.spacing === 'compact';
}

/** How many shrink steps a given settings record can still take. */
export function remainingShrinkSteps(design: DesignSettings): number {
  const sizeOrder: CvFontSizeLevel[] = ['lg', 'md', 'sm'];
  const spacingOrder: CvSpacingLevel[] = ['relaxed', 'normal', 'compact'];

  // The arrays run from the most generous setting to the smallest, so the steps
  // still available are the tail of each ladder.
  return (
    (sizeOrder.length - 1 - Math.max(0, sizeOrder.indexOf(design.fontSize))) +
    (spacingOrder.length - 1 - Math.max(0, spacingOrder.indexOf(design.spacing)))
  );
}

/**
 * The settings that fit a page of the given height.
 *
 * `contentHeight` is measured from the rendered page at the starting settings;
 * the ladder is walked until the result fits, the floor is reached, or the steps
 * run out. Returns the chosen settings plus whether the content still overflows
 * at the smallest allowed step.
 */
export function fitToSinglePage(
  design: DesignSettings,
  contentHeightAtStart: number,
  steps: number = remainingShrinkSteps(design)
): { design: DesignSettings; overflows: boolean } {
  if (!Number.isFinite(contentHeightAtStart) || contentHeightAtStart <= PAGE_HEIGHT) {
    return { design, overflows: false };
  }

  let current = design;
  // Each step buys a proportional slice of vertical space. The running estimate
  // is carried forward so the savings compound instead of being recomputed from
  // the original height, which would make the second step a no-op.
  let remaining = steps;
  let estimated = contentHeightAtStart;

  while (remaining > 0 && !isAtMinimum(current)) {
    const before = current;
    current = shrinkOnce(current);

    if (current === before) break;
    remaining--;

    estimated *= shrinkRatio(before, current);
    if (estimated <= PAGE_HEIGHT) {
      return { design: current, overflows: false };
    }
  }

  return { design: current, overflows: true };
}

/** Approximate height multiplier for one shrink step (always below 1). */
function shrinkRatio(before: DesignSettings, after: DesignSettings): number {
  const sizeScale = { lg: 12.5, md: 11.5, sm: 10.5 } as const;
  const gapScale = { relaxed: 1.2, normal: 1, compact: 0.85 } as const;

  const from =
    (sizeScale[after.fontSize] / sizeScale[before.fontSize]) *
    (gapScale[after.spacing] / gapScale[before.spacing]);

  // One step is worth at most a 4% reduction; anything more and the estimate
  // would promise a fit that the next measurement contradicts.
  return Math.max(0.96, from);
}