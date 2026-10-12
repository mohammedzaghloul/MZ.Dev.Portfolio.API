import { describe, expect, it } from 'vitest';
import {
  PAGE_HEIGHT,
  PAGE_WIDTH,
  fitScale,
  fitToSinglePage,
  isAtMinimum,
  remainingShrinkSteps,
  shrinkOnce
} from './cv-fit';
import { DEFAULT_DESIGN, DesignSettings } from './design-settings.model';

const design = (overrides: Partial<DesignSettings> = {}): DesignSettings => ({
  ...DEFAULT_DESIGN,
  ...overrides
});

describe('fitScale', () => {
  it('never magnifies past 1', () => {
    expect(fitScale(4000, 4000)).toBe(1);
  });

  it('uses the inset on both axes', () => {
    const scale = fitScale(1000, 900);

    expect(scale).toBeCloseTo(Math.min((1000 - 48) / PAGE_WIDTH, (900 - 48) / PAGE_HEIGHT));
  });

  it('is limited by whichever axis runs out first', () => {
    // Wide but short pane: height is the binding constraint.
    expect(fitScale(3000, 400)).toBeCloseTo((400 - 48) / PAGE_HEIGHT);
    // Narrow but tall pane: width is the binding constraint.
    expect(fitScale(600, 3000)).toBeCloseTo((600 - 48) / PAGE_WIDTH);
  });

  it('never returns zero or a negative scale for a tiny pane', () => {
    expect(fitScale(10, 10)).toBeGreaterThan(0);
  });

  it('falls back to 1 for nonsense input', () => {
    expect(fitScale(Number.NaN, 100)).toBe(1);
  });
});

describe('shrinkOnce', () => {
  it('reduces the text size first', () => {
    expect(shrinkOnce(design({ fontSize: 'lg', spacing: 'relaxed' })).fontSize).toBe('md');
  });

  it('then tightens the spacing once the size is at the floor', () => {
    expect(shrinkOnce(design({ fontSize: 'sm', spacing: 'relaxed' })).spacing).toBe('normal');
  });

  it('returns the same object once both are at the floor', () => {
    const smallest = design({ fontSize: 'sm', spacing: 'compact' });
    expect(shrinkOnce(smallest)).toBe(smallest);
  });
});

describe('remainingShrinkSteps', () => {
  it('counts the whole ladder', () => {
    expect(remainingShrinkSteps(design({ fontSize: 'lg', spacing: 'relaxed' }))).toBe(4);
    expect(remainingShrinkSteps(design({ fontSize: 'md', spacing: 'normal' }))).toBe(2);
    expect(remainingShrinkSteps(design({ fontSize: 'sm', spacing: 'compact' }))).toBe(0);
  });
});

describe('fitToSinglePage', () => {
  it('leaves content that already fits untouched', () => {
    const result = fitToSinglePage(design(), PAGE_HEIGHT - 40);

    expect(result.design).toEqual(DEFAULT_DESIGN);
    expect(result.overflows).toBe(false);
  });

  it('shrinks content that overflows', () => {
    // Slightly over one page: one or two steps of the ladder are enough.
    const result = fitToSinglePage(design(), PAGE_HEIGHT + 80);

    expect(result.overflows).toBe(false);
    expect(result.design.fontSize).not.toBe('md');
  });

  it('walks the ladder until the content fits', () => {
    const result = fitToSinglePage(design({ fontSize: 'lg', spacing: 'relaxed' }), PAGE_HEIGHT + 20);

    expect(result.overflows).toBe(false);
    expect(isAtMinimum(result.design)).toBe(false);
  });

  it('reports overflow when even the smallest step is too big', () => {
    const result = fitToSinglePage(design(), PAGE_HEIGHT * 3);

    expect(result.overflows).toBe(true);
    expect(isAtMinimum(result.design)).toBe(true);
  });

  it('reports overflow immediately when no steps remain', () => {
    const smallest = design({ fontSize: 'sm', spacing: 'compact' });
    const result = fitToSinglePage(smallest, PAGE_HEIGHT + 1, 0);

    expect(result.design).toEqual(smallest);
    expect(result.overflows).toBe(true);
  });
});