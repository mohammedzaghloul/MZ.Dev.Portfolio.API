import { describe, expect, it } from 'vitest';
import {
  decodeCv,
  decodeEducations,
  decodeExperiences,
  decodeLanguages,
  decodeProjects,
  encodeCv,
  encodeEducations,
  encodeExperiences,
  encodeLanguages,
  encodeProjects,
  emptyExperience,
  stripMarkdownLinks
} from './cv-data-codec';
import { SAMPLE_CV } from './cv-data.model';
import { DEFAULT_DESIGN, normalizeDesign } from './design-settings.model';

describe('cv-data-codec', () => {
  describe('empty positional slots', () => {
    it('keeps an empty place from shifting the period', () => {
      const encoded = encodeExperiences([
        { role: 'Backend Dev', company: 'Acme', period: '2021 - 2023', place: '', bullets: [] }
      ]);

      const [decoded] = decodeExperiences(encoded);

      expect(decoded.period).toBe('2021 - 2023');
      expect(decoded.place).toBe('');
    });

    it('keeps a run of empty middle fields aligned', () => {
      const encoded = encodeExperiences([
        { role: 'Solo project', company: '', period: '', place: 'Remote', bullets: ['Built it'] }
      ]);

      const [decoded] = decodeExperiences(encoded);

      expect(decoded.role).toBe('Solo project');
      expect(decoded.company).toBe('');
      expect(decoded.period).toBe('');
      expect(decoded.place).toBe('Remote');
      expect(decoded.bullets).toEqual(['Built it']);
    });

    it('preserves empty slots for education and projects too', () => {
      const education = decodeEducations(
        encodeEducations([{ degree: 'BSc', school: '', period: '2018 - 2022', place: '' }])
      );
      expect(education[0]).toEqual({ degree: 'BSc', school: '', period: '2018 - 2022', place: '' });

      const projects = decodeProjects(
        encodeProjects([{ name: 'Tool', company: '', period: '2023', place: '', bullets: [] }])
      );
      expect(projects[0]).toEqual({ name: 'Tool', company: '', period: '2023', place: '', bullets: [] });
    });
  });

  describe('blank records', () => {
    it('skips a record whose every field is empty', () => {
      const encoded = encodeExperiences([
        emptyExperience(),
        { role: 'Real role', company: 'Co', period: '2020', place: 'P', bullets: [] }
      ]);

      expect(encoded).toHaveLength(1);
      expect(decodeExperiences(encoded)[0].role).toBe('Real role');
    });

    it('skips whitespace-only records', () => {
      const encoded = encodeProjects([
        { name: '   ', company: '  ', period: '', place: '', bullets: ['   '] }
      ]);
      expect(encoded).toEqual([]);
    });

    it('keeps a record that only has bullets', () => {
      const encoded = encodeExperiences([
        { role: '', company: '', period: '', place: '', bullets: ['Only a bullet'] }
      ]);
      expect(encoded).toHaveLength(1);
      expect(decodeExperiences(encoded)[0].bullets).toEqual(['Only a bullet']);
    });
  });

  describe('text hygiene', () => {
    it('strips bullet markers from stored text', () => {
      const encoded = encodeExperiences([
        { role: 'Dev', company: 'C', period: '2020', place: '', bullets: ['- did a thing'] }
      ]);
      expect(decodeExperiences(encoded)[0].bullets).toEqual(['did a thing']);
    });

    it('renders markdown links as their label only', () => {
      expect(stripMarkdownLinks('see [DEPI](https://depi.example)')).toBe('see DEPI');
    });

    it('does not leak raw markdown into the page', () => {
      const encoded = encodeExperiences([
        { role: 'Dev', company: '[DEPI](https://depi.example)', period: '', place: '', bullets: [] }
      ]);
      expect(decodeExperiences(encoded)[0].company).toBe('DEPI');
    });
  });

  describe('languages', () => {
    it('round-trips the 1-5 level', () => {
      const encoded = encodeLanguages([{ name: 'Arabic', level: 5 }]);
      expect(decodeLanguages(encoded)).toEqual([{ name: 'Arabic', level: 5 }]);
    });

    it('falls back to the default level when none was stored', () => {
      expect(decodeLanguages(['English'])).toEqual([{ name: 'English', level: 3 }]);
    });

    it('decodes textual proficiency levels like Native or Fluent', () => {
      expect(decodeLanguages(['Arabic: Native', 'English: Fluent', 'German: Intermediate'])).toEqual([
        { name: 'Arabic', level: 5 },
        { name: 'English', level: 5 },
        { name: 'German', level: 3 }
      ]);
    });

    it('decodes JSON formatted languages', () => {
      expect(decodeLanguages(['{"name":"French","level":4}'])).toEqual([
        { name: 'French', level: 4 }
      ]);
    });
  });

  describe('AI and alternate formatting decoding', () => {
    it('decodes pipe-separated experience lines with bullets', () => {
      const raw = 'Senior Software Engineer | Tech Corp | 2021 - Present | Cairo, Egypt\n• Built microservices\n• Led tech team';
      const [decoded] = decodeExperiences([raw]);
      expect(decoded.role).toBe('Senior Software Engineer');
      expect(decoded.company).toBe('Tech Corp');
      expect(decoded.period).toBe('2021 - Present');
      expect(decoded.place).toBe('Cairo, Egypt');
      expect(decoded.bullets).toEqual(['Built microservices', 'Led tech team']);
    });

    it('decodes JSON-string records seamlessly', () => {
      const raw = JSON.stringify({
        role: 'Tech Lead',
        company: 'Global Systems',
        period: '2020 - 2024',
        place: 'Remote',
        bullets: ['Architected cloud backend', 'Managed 8 engineers']
      });
      const [decoded] = decodeExperiences([raw]);
      expect(decoded.role).toBe('Tech Lead');
      expect(decoded.company).toBe('Global Systems');
      expect(decoded.period).toBe('2020 - 2024');
      expect(decoded.place).toBe('Remote');
      expect(decoded.bullets).toEqual(['Architected cloud backend', 'Managed 8 engineers']);
    });
  });

  describe('whole document', () => {
    it('round-trips rich text, split dates, and courses through profile extras', () => {
      const rich = {
        ...SAMPLE_CV,
        summary: '<strong>Senior developer</strong> with <a href="https://example.com">selected work</a>.',
        education: [{
          degree: 'BSc Computer Science', school: 'Cairo University', period: '',
          startDate: '09/2018', endDate: '06/2022', place: 'Cairo', description: '<u>Honours</u>'
        }],
        experience: [{
          ...SAMPLE_CV.experience[0], startDate: '01/2021', endDate: 'Present',
          description: '<em>Led platform delivery.</em>'
        }],
        courses: [{
          title: 'Angular Signals', institution: 'Frontend Academy', period: '',
          startDate: '03/2024', endDate: '04/2024', place: 'Online', description: '<strong>Advanced track</strong>'
        }]
      };

      const roundTripped = decodeCv(encodeCv(rich) as never);

      expect(roundTripped.summary).toContain('<strong>Senior developer</strong>');
      expect(roundTripped.education[0]).toMatchObject({ startDate: '09/2018', endDate: '06/2022', description: '<u>Honours</u>' });
      expect(roundTripped.experience[0]).toMatchObject({ startDate: '01/2021', endDate: 'Present', description: '<em>Led platform delivery.</em>' });
      expect(roundTripped.courses[0]).toMatchObject({ title: 'Angular Signals', startDate: '03/2024', endDate: '04/2024' });
    });

    it('round-trips SAMPLE_CV without losing structure', () => {
      const roundTripped = decodeCv(encodeCv(SAMPLE_CV) as never);

      expect(roundTripped.fullName).toBe(SAMPLE_CV.fullName);
      expect(roundTripped.experience).toHaveLength(SAMPLE_CV.experience.length);
      expect(roundTripped.experience[0]).toEqual(SAMPLE_CV.experience[0]);
      expect(roundTripped.education).toEqual(SAMPLE_CV.education);
      expect(roundTripped.languages).toEqual(SAMPLE_CV.languages);
      expect(roundTripped.projects[0]).toEqual(SAMPLE_CV.projects[0]);
      expect(roundTripped.certificates).toEqual(SAMPLE_CV.certificates);
    });
  });
});

describe('normalizeDesign', () => {
  it('treats an empty enabledSections array as "all sections"', () => {
    const result = normalizeDesign({ enabledSections: [] });

    expect(result.hiddenSections).toEqual([]);
    expect(result.sectionOrder).toEqual(DEFAULT_DESIGN.sectionOrder);
  });

  it('fills in every missing field from the defaults', () => {
    const result = normalizeDesign({});

    expect(result.accent).toBe(DEFAULT_DESIGN.accent);
    expect(result.font).toBe(DEFAULT_DESIGN.font);
    expect(result.fontSize).toBe(DEFAULT_DESIGN.fontSize);
    expect(result.spacing).toBe(DEFAULT_DESIGN.spacing);
    expect(result.nameSize).toBe(DEFAULT_DESIGN.nameSize);
    expect(result.titleWeight).toBe(DEFAULT_DESIGN.titleWeight);
    expect(result.sectionLabels).toEqual(DEFAULT_DESIGN.sectionLabels);
  });

  it('normalizes renamed section labels and falls back for blank labels', () => {
    const result = normalizeDesign({
      sectionLabels: { experience: 'Career history', summary: '   ', unsupported: 'Ignored' }
    });

    expect(result.sectionLabels.experience).toBe('Career history');
    expect(result.sectionLabels.summary).toBe(DEFAULT_DESIGN.sectionLabels.summary);
    expect(Object.keys(result.sectionLabels)).toHaveLength(DEFAULT_DESIGN.sectionOrder.length);
  });

  it('keeps valid values and drops unknown ones', () => {
    const result = normalizeDesign({
      accent: '#145d75',
      font: 'inter',
      spacing: 'nonsense',
      sectionOrder: ['skills', 'not-a-section'],
      hiddenSections: ['skills', 'not-a-section']
    });

    expect(result.accent).toBe('#145d75');
    expect(result.font).toBe('inter');
    expect(result.spacing).toBe(DEFAULT_DESIGN.spacing);
    expect(result.hiddenSections).toEqual(['skills']);
    expect(result.sectionOrder[0]).toBe('skills');
    // Every section is still present in the order list.
    expect(result.sectionOrder).toHaveLength(DEFAULT_DESIGN.sectionOrder.length);
  });

  it('survives null and non-object input', () => {
    expect(normalizeDesign(null)).toEqual(DEFAULT_DESIGN);
    expect(normalizeDesign('nope')).toEqual(DEFAULT_DESIGN);
  });
});
