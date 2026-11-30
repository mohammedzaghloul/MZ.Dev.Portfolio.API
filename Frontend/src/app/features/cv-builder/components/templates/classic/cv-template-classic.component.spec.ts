import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CvTemplateClassicComponent } from './cv-template-classic.component';
import { CvData, SAMPLE_CV } from '../../../models/cv-data.model';
import { DEFAULT_DESIGN, normalizeDesign } from '../../../models/design-settings.model';

function render(data: CvData, design = DEFAULT_DESIGN): HTMLElement {
  const fixture = TestBed.createComponent(CvTemplateClassicComponent);
  fixture.componentRef.setInput('data', data);
  fixture.componentRef.setInput('design', design);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const EMPTY_CV: CvData = {
  fullName: '',
  title: '',
  location: '',
  phone: '',
  email: '',
  linkedin: '',
  summary: '',
  education: [],
  languages: [],
  skills: [],
  experience: [],
  projects: [],
  certificates: [],
  courses: []
};

function text(el: HTMLElement): string {
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim();
}

describe('CvTemplateClassicComponent', () => {
  describe('SAMPLE_CV', () => {
    it('renders the reference layout', () => {
      const el = render(SAMPLE_CV);

      expect(el.querySelector('.name')?.textContent).toContain('Élodie Martin');
      expect(el.querySelectorAll('.sec').length).toBe(7);
      expect(el.querySelectorAll('.item').length).toBeGreaterThan(0);
      expect(el.querySelectorAll('.dots i').length).toBe(15); // 3 languages x 5 dots
    });

    

    it('keeps the reference typography by default', () => {
      const el = render(SAMPLE_CV);
      const page = el.querySelector('.page') as HTMLElement;

      // The fallback in the stylesheet is the reference value; the input only
      // overwrites it when the user actually picked something else.
      expect(page.style.getPropertyValue('--fs')).toBe('11.5px');
      expect(page.style.getPropertyValue('--gap')).toBe('1');
      expect(page.style.getPropertyValue('--accent')).toBe('#000000');
    });

    it('renders a bullet for every stored bullet', () => {
      const el = render(SAMPLE_CV);
      const firstEntry = el.querySelectorAll('.main .item')[0];

      expect(firstEntry.querySelectorAll('.bullets li').length).toBe(
        SAMPLE_CV.experience[0].bullets.length
      );
    });
  });

  describe('a minimal CV', () => {
    it('hides every section that has no content', () => {
      const el = render({ ...EMPTY_CV, fullName: 'Solo Dev' });

      expect(el.querySelectorAll('.sec').length).toBe(0);
      expect(el.querySelector('.name')?.textContent).toContain('Solo Dev');
    });

    it('renders no contact list when nothing was filled in', () => {
      const el = render({ ...EMPTY_CV, fullName: 'Solo Dev' });
      expect(el.querySelector('.contact')).toBeNull();
    });

    it('leaves no dangling separator when the place is empty', () => {
      const el = render({
        ...EMPTY_CV,
        fullName: 'Dev',
        experience: [{ role: 'Backend Dev', company: 'Acme', period: '2021 - 2023', place: '', bullets: [] }]
      });

      const rendered = text(el.querySelector('.main') as HTMLElement);
      expect(rendered).toContain('2021 - 2023');
      expect(rendered).not.toContain('|');
    });

    it('keeps the separator only when both parts exist', () => {
      const el = render({
        ...EMPTY_CV,
        fullName: 'Dev',
        experience: [{ role: 'Dev', company: 'Acme', period: '2021', place: 'Cairo', bullets: [] }]
      });

      expect(text(el.querySelector('.main') as HTMLElement)).toContain('2021 | Cairo');
    });

    it('skips an empty bullet list entirely', () => {
      const el = render({
        ...EMPTY_CV,
        fullName: 'Dev',
        experience: [{ role: 'Dev', company: 'Acme', period: '', place: '', bullets: [] }]
      });

      expect(el.querySelector('.main .bullets')).toBeNull();
    });
  });

  describe('section visibility', () => {
    it('hides a section the user switched off', () => {
      const design = normalizeDesign({ hiddenSections: ['certificates'] });
      const el = render(SAMPLE_CV, design);

      expect(el.querySelectorAll('.sec').length).toBe(6);
      expect(text(el)).not.toContain('Google Analytics Certification');
    });

    it('hides only the hidden section', () => {
      const design = normalizeDesign({ hiddenSections: ['skills'] });
      const el = render(SAMPLE_CV, design);

      expect(text(el)).not.toContain('Demand Generation');
      expect(text(el)).toContain('Executive MBA');
    });
  });

  describe('design settings', () => {
    it('writes the chosen accent, font, size and spacing onto the page', () => {
      const design = normalizeDesign({
        accent: '#145d75',
        font: 'inter',
        fontSize: 'lg',
        spacing: 'relaxed'
      });
      const page = render(SAMPLE_CV, design).querySelector('.page') as HTMLElement;

      expect(page.style.getPropertyValue('--accent')).toBe('#145d75');
      expect(page.style.getPropertyValue('--font')).toContain('Inter');
      expect(page.style.getPropertyValue('--fs')).toBe('12.5px');
      expect(page.style.getPropertyValue('--gap')).toBe('1.2');
    });

    it('applies separate name and title styles and renamed headings', () => {
      const design = normalizeDesign({
        nameSize: 'large',
        nameWeight: 'medium',
        titleSize: 'compact',
        titleWeight: 'bold',
        sectionLabels: { experience: 'Career history' }
      });
      const el = render(SAMPLE_CV, design);
      const page = el.querySelector('.page') as HTMLElement;

      expect(page.style.getPropertyValue('--name-size')).toBe('34px');
      expect(page.style.getPropertyValue('--name-weight')).toBe('600');
      expect(page.style.getPropertyValue('--title-size')).toBe('16px');
      expect(page.style.getPropertyValue('--title-weight')).toBe('700');
      expect(text(el)).toContain('Career history');
      expect(text(el)).not.toContain('Professional Experience');
    });

    it('scales the whole page with the scale input', () => {
      const fixture = TestBed.createComponent(CvTemplateClassicComponent);
      fixture.componentRef.setInput('data', SAMPLE_CV);
      fixture.componentRef.setInput('scale', 0.3);
      fixture.detectChanges();

      const wrap = (fixture.nativeElement as HTMLElement).querySelector('.page-wrap') as HTMLElement;
      expect(wrap.style.getPropertyValue('--s')).toBe('0.3');
    });
  });
});
