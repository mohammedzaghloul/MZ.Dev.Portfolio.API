import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CvTemplateExecutiveComponent } from './cv-template-executive.component';
import { CvData, SAMPLE_CV } from '../../../models/cv-data.model';
import { DEFAULT_DESIGN } from '../../../models/design-settings.model';

function render(data: CvData, design = DEFAULT_DESIGN): HTMLElement {
  const fixture = TestBed.createComponent(CvTemplateExecutiveComponent);
  fixture.componentRef.setInput('data', data);
  fixture.componentRef.setInput('design', design);
  fixture.componentRef.setInput('templateId', 'template4');
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('CvTemplateExecutiveComponent', () => {
  it('renders executive layout with header bars and split entries', () => {
    const el = render(SAMPLE_CV);

    expect(el.querySelector('.hdr__name')?.textContent).toContain('Élodie Martin');
    expect(el.querySelectorAll('.sec-bar').length).toBeGreaterThan(0);
    expect(el.querySelectorAll('.entry-row').length).toBeGreaterThan(0);
    expect(el.querySelectorAll('.skills-grid .skill-item').length).toBeGreaterThan(0);
  });

  it('renders photo when photoUrl is present', () => {
    const dataWithPhoto: CvData = {
      ...SAMPLE_CV,
      photo: { url: 'https://example.com/avatar.jpg' }
    };
    const el = render(dataWithPhoto);
    const img = el.querySelector('.hdr__photo') as HTMLImageElement;
    expect(img).toBeTruthy();
    expect(img.src).toContain('avatar.jpg');
  });

  it('splits skills with subtitle correctly', () => {
    const fixture = TestBed.createComponent(CvTemplateExecutiveComponent);
    const comp = fixture.componentInstance;
    expect(comp.skillName('Computer Skills: Very good at MS Office')).toBe('Computer Skills');
    expect(comp.skillSubtitle('Computer Skills: Very good at MS Office')).toBe('Very good at MS Office');
    expect(comp.skillName('Clinical Pharmacy')).toBe('Clinical Pharmacy');
    expect(comp.skillSubtitle('Clinical Pharmacy')).toBeNull();
  });
});
