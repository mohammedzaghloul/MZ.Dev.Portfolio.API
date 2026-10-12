import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { CvPreviewComponent } from './cv-preview.component';
import { SAMPLE_CV } from '../../models/cv-data.model';
import { DEFAULT_DESIGN } from '../../models/design-settings.model';
import { TemplateId } from '../templates';

/**
 * These cover the reactivity of the inputs, not the look of any template.
 *
 * `renderer` and `scale` are `computed()`s. A computed only tracks the signals
 * read inside it, so when the values they used to read were plain `@Input()`
 * properties both silently cached their first result and stopped responding:
 * the editor's template switcher did nothing to the preview, and its zoom
 * buttons moved the percentage label without resizing the sheet. These tests
 * fail against that version.
 */

function render(templateId: TemplateId, scaleOverride: number | null = null) {
  const fixture = TestBed.createComponent(CvPreviewComponent);
  fixture.componentRef.setInput('data', SAMPLE_CV);
  fixture.componentRef.setInput('design', DEFAULT_DESIGN);
  fixture.componentRef.setInput('templateId', templateId);
  fixture.componentRef.setInput('scaleOverride', scaleOverride);
  fixture.detectChanges();
  return fixture;
}

/** The tag of the template component currently swapped into the outlet. */
function renderedTemplate(fixture: ReturnType<typeof render>): string {
  const sheet = (fixture.nativeElement as HTMLElement).querySelector('.cv-preview__sheet');
  return sheet?.firstElementChild?.tagName ?? '';
}

/** The scale the template was actually handed. */
function appliedScale(fixture: ReturnType<typeof render>): string {
  const wrap = (fixture.nativeElement as HTMLElement).querySelector('.page-wrap') as HTMLElement | null;
  return wrap ? getComputedStyle(wrap).getPropertyValue('--s').trim() : '';
}

describe('CvPreviewComponent', () => {
  it('renders the template it was given', () => {
    expect(renderedTemplate(render('template2'))).toBe('APP-CV-TEMPLATE-SIDE-PANEL');
  });

  describe('reactivity', () => {
    it('re-renders when the template changes', () => {
      const fixture = render('template2');
      expect(renderedTemplate(fixture)).toBe('APP-CV-TEMPLATE-SIDE-PANEL');

      fixture.componentRef.setInput('templateId', 'template3' as TemplateId);
      fixture.detectChanges();

      expect(renderedTemplate(fixture)).toBe('APP-CV-TEMPLATE-TIMELINE');
    });

    it('rescales when the forced scale changes', () => {
      const fixture = render('classic', 0.5);
      expect(appliedScale(fixture)).toBe('0.5');

      fixture.componentRef.setInput('scaleOverride', 0.25);
      fixture.detectChanges();

      expect(appliedScale(fixture)).toBe('0.25');
    });
  });

  it('falls back to classic for an unknown template id', () => {
    const fixture = render('classic');
    fixture.componentRef.setInput('templateId', 'does-not-exist' as TemplateId);
    fixture.detectChanges();

    expect(renderedTemplate(fixture)).toBe('APP-CV-TEMPLATE-CLASSIC');
  });
});