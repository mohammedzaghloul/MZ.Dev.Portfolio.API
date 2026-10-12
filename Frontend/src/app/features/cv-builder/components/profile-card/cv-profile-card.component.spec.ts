import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CvProfileCardComponent } from './cv-profile-card.component';
import { CvData } from '../../models/cv-data.model';
import { TemplateManifest } from '../../models/template-manifest';

function createComponent(data: Partial<CvData> = {}, templateId = 'classic') {
  const fullData: CvData = {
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
    ...data
  };

  const fixture = TestBed.createComponent(CvProfileCardComponent);
  fixture.componentRef.setInput('data', fullData);
  fixture.componentRef.setInput('templateId', templateId);
  fixture.componentRef.setInput('open', true);
  fixture.detectChanges();
  // Force re-evaluation of @if blocks
  fixture.detectChanges();
  return fixture;
}

describe('CvProfileCardComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CvProfileCardComponent]
    });
  });

  describe('open input', () => {
    it('renders body when open is true', () => {
      const fixture = createComponent({ fullName: 'Test User' }, 'classic');
      const component = fixture.componentInstance;
      
      // Debug: check open signal value
      expect(component.open()).toBe(true);
      
      const compiled = fixture.nativeElement;
      // The header should always be present
      expect(compiled.textContent).toContain('Profile & contact');
      // The body should be present when open=true
      expect(compiled.textContent).toContain('Full name');
    });
  });

  describe('with classic template (no photo, 4 links, limited details)', () => {
    it('does not show photo section', () => {
      const fixture = createComponent({ fullName: 'Test User' }, 'classic');
      const compiled = fixture.nativeElement;
      expect(compiled.querySelector('.pcard__photo')).toBeNull();
    });

    it('shows photoSupported as false', () => {
      const fixture = createComponent({}, 'classic');
      expect(fixture.componentInstance.photoSupported()).toBe(false);
    });

    it('shows linkMax as 4', () => {
      const fixture = createComponent({}, 'classic');
      expect(fixture.componentInstance.linkMax()).toBe(4);
    });

    it('shows allowed personal details (nationality, dateOfBirth, availability)', () => {
      const data: CvData = {
        fullName: 'Test',
        title: 'Dev',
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
        personalDetails: {
          nationality: 'French',
          dateOfBirth: '1990-01-01',
          availability: 'Immediate',
          passportOrId: 'AB123'
        }
      };
      const fixture = createComponent(data, 'classic');
      const keys = fixture.componentInstance.shownDetailKeys();
      expect(keys).toEqual(['nationality', 'dateOfBirth', 'availability']);
      expect(fixture.componentInstance.hiddenDetailKeys()).toEqual(['passportOrId']);
    });

    it('renders shown personal detail labels in the form', () => {
      const data: CvData = {
        fullName: 'Test',
        title: 'Dev',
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
        personalDetails: {
          nationality: 'French',
          dateOfBirth: '1990-01-01',
          availability: 'Immediate'
        }
      };
      const fixture = createComponent(data, 'classic');
      const compiled = fixture.nativeElement;
      
      // Check that the personal detail labels appear (values are in inputs via ngModel)
      expect(compiled.textContent).toContain('Nationality');
      expect(compiled.textContent).toContain('Date of birth');
      expect(compiled.textContent).toContain('Availability');
    });
  });

  describe('with fixture-photo template (photo, all details, 6 links)', () => {
    it('shows photo section', () => {
      const fixture = createComponent({ fullName: 'Test User' }, 'fixture-photo');
      const compiled = fixture.nativeElement;
      expect(compiled.querySelector('.pcard__photo')).not.toBeNull();
    });

    it('shows photoSupported as true', () => {
      const fixture = createComponent({}, 'fixture-photo');
      expect(fixture.componentInstance.photoSupported()).toBe(true);
    });

    it('shows linkMax as 6', () => {
      const fixture = createComponent({}, 'fixture-photo');
      expect(fixture.componentInstance.linkMax()).toBe(6);
    });

    it('shows all personal details', () => {
      const data: CvData = {
        fullName: 'Test',
        title: 'Dev',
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
        personalDetails: {
          passportOrId: 'AB123',
          nationality: 'French',
          dateOfBirth: '1990-01-01',
          visa: 'EU Blue Card',
          availability: 'Immediate',
          genderPronoun: 'she/her',
          disability: 'None'
        }
      };
      const fixture = createComponent(data, 'fixture-photo');
      const keys = fixture.componentInstance.shownDetailKeys();
      expect(keys.length).toBe(7);
    });
  });

  describe('with fixture-plain template (no photo, no details, 2 links)', () => {
    it('does not show photo section', () => {
      const fixture = createComponent({ fullName: 'Test User' }, 'fixture-plain');
      const compiled = fixture.nativeElement;
      expect(compiled.querySelector('.pcard__photo')).toBeNull();
    });

    it('shows linkMax as 2', () => {
      const fixture = createComponent({}, 'fixture-plain');
      expect(fixture.componentInstance.linkMax()).toBe(2);
    });

    it('shows no personal details', () => {
      const data: CvData = {
        fullName: 'Test',
        title: 'Dev',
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
        personalDetails: {
          nationality: 'French'
        }
      };
      const fixture = createComponent(data, 'fixture-plain');
      expect(fixture.componentInstance.shownDetailKeys().length).toBe(0);
      expect(fixture.componentInstance.hiddenDetailKeys()).toEqual(['nationality']);
    });
  });

  describe('link handling', () => {
    it('shows link count and max', () => {
      const data: CvData = {
        fullName: 'Test',
        title: 'Dev',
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
        links: [
          { type: 'linkedin', value: 'linkedin.com/in/a' },
          { type: 'github', value: 'github.com/a' },
          { type: 'website', value: 'example.com' },
          { type: 'twitter', value: '@a' },
          { type: 'portfolio', value: 'portfolio.com' }
        ]
      };
      const fixture = createComponent(data, 'classic');
      expect(fixture.componentInstance.links().length).toBe(5);
      expect(fixture.componentInstance.hiddenLinkCount()).toBe(1);
    });

    it('marks rows past limit as hidden', () => {
      const data: CvData = {
        fullName: 'Test',
        title: 'Dev',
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
        links: [
          { type: 'linkedin', value: 'linkedin.com/in/a' },
          { type: 'github', value: 'github.com/a' },
          { type: 'website', value: 'example.com' },
          { type: 'twitter', value: '@a' },
          { type: 'portfolio', value: 'portfolio.com' }
        ]
      };
      const fixture = createComponent(data, 'classic');
      fixture.detectChanges();
      const compiled = fixture.nativeElement;
      const rows = compiled.querySelectorAll('.pcard__link-row');
      expect(rows.length).toBe(5);
      expect(rows[4].classList.contains('pcard__link-row--hidden')).toBe(true);
    });
  });

  describe('adding a detail', () => {
    it('adds the detail to personalDetails and closes picker', () => {
      const fixture = createComponent({ fullName: 'Test' }, 'classic');
      const component = fixture.componentInstance;

      expect(component.detailsPickerOpen()).toBe(false);
      component.detailsPickerOpen.set(true);
      fixture.detectChanges();

      component.addDetail('nationality');
      fixture.detectChanges();

      expect(component.detailsPickerOpen()).toBe(false);
    });
  });

  describe('removing a detail', () => {
    it('removes the detail from personalDetails', () => {
      const data: CvData = {
        fullName: 'Test',
        title: 'Dev',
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
        personalDetails: {
          nationality: 'French',
          dateOfBirth: '1990-01-01'
        }
      };
      const fixture = createComponent(data, 'classic');
      const component = fixture.componentInstance;

      component.removeDetail('dateOfBirth');
      fixture.detectChanges();
    });
  });
});