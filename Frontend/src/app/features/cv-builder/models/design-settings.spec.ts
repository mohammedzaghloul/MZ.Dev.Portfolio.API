import { describe, expect, it } from 'vitest';
import {
  CV_SECTION_KEYS,
  DEFAULT_DESIGN,
  DEFAULT_SECTION_ICONS,
  DesignSettings,
  normalizeDesign
} from './design-settings.model';
import { CV_SECTION_ICONS } from '../components/cv-section-icons';
import { emptyCvDocument, serializeTemplateKey } from './cv-document.model';

/**
 * The per-section overrides are stored inside `templateKey` alongside the rest
 * of the design, so these cover both halves of the contract: an older CV must
 * come back untouched, and a hand-edited one must never leak a bad value into
 * a CSS custom property.
 */

describe('section icons', () => {
    it('gives every section a default icon', () => {
      const result = normalizeDesign({});
      expect(Object.keys(result.sectionIcons)).toEqual([...CV_SECTION_KEYS]);
      expect(result.sectionIcons.experience).toBe('briefcase');
    });

    it('keeps an icon the builder can draw', () => {
      const result = normalizeDesign({ sectionIcons: { experience: 'wrench' } });
      expect(result.sectionIcons.experience).toBe('wrench');
    });

    it('keeps an empty string, which is how "no icon" is stored', () => {
      const result = normalizeDesign({ sectionIcons: { skills: '' } });
      expect(result.sectionIcons.skills).toBe('');
    });

    it('falls back to the default for an id we cannot draw', () => {
      // Otherwise the stored id reaches the template and renders an empty box
      // with no indication of which section it belonged to.
      const result = normalizeDesign({ sectionIcons: { projects: 'nonexistent-icon' } });
      expect(result.sectionIcons.projects).toBe(DEFAULT_SECTION_ICONS.projects);
    });

    it('leaves an older CV on the defaults', () => {
      const result = normalizeDesign({ accent: '#000000', font: 'inter' });
      expect(result.sectionIcons).toEqual(DEFAULT_SECTION_ICONS);
    });

    it('ignores a non-string icon value', () => {
      const result = normalizeDesign({ sectionIcons: { education: 42 } });
      expect(result.sectionIcons.education).toBe(DEFAULT_SECTION_ICONS.education);
    });
  });

  describe('per-section style overrides', () => {
  describe('backwards compatibility', () => {
    it('defaults to no overrides', () => {
      expect(DEFAULT_DESIGN.sectionOverrides).toEqual({});
    });

    it('leaves a CV saved before per-section styling unchanged', () => {
      // Exactly what an older document carries: every field the feature needs
      // simply absent.
      const old = {
        accent: '#145d75',
        font: 'inter',
        fontSize: 'md',
        spacing: 'normal',
        nameSize: 'normal',
        nameWeight: 'bold',
        titleSize: 'normal',
        titleWeight: 'regular',
        sectionOrder: ['summary', 'experience'],
        hiddenSections: ['skills']
      };

      const result = normalizeDesign(old);

      expect(result.sectionOverrides).toEqual({});
      // Nothing else may drift either.
      expect(result.accent).toBe('#145d75');
      expect(result.font).toBe('inter');
      expect(result.hiddenSections).toEqual(['skills']);
    });

    it('survives a round trip with no overrides at all', () => {
      expect(normalizeDesign(undefined).sectionOverrides).toEqual({});
      expect(normalizeDesign({ sectionOverrides: undefined }).sectionOverrides).toEqual({});
      expect(normalizeDesign({ sectionOverrides: null }).sectionOverrides).toEqual({});
    });
  });

  describe('keeping real values', () => {
    it('keeps every supported value', () => {
      const result = normalizeDesign({
        sectionOverrides: {
          experience: { accent: '#7c2d12', fontSize: 'lg', spacing: 'relaxed', heading: 'bold' },
          skills: { heading: 'normal' }
        }
      });

      expect(result.sectionOverrides['experience']).toEqual({
        accent: '#7c2d12',
        fontSize: 'lg',
        spacing: 'relaxed',
        heading: 'bold'
      });
      expect(result.sectionOverrides['skills']).toEqual({ heading: 'normal' });
    });

    it('drops an entry that carries nothing usable', () => {
      const result = normalizeDesign({
        sectionOverrides: { summary: { accent: 'not-a-colour', fontSize: 'enormous' } }
      });

      // An empty object would only obscure "is this section customised?".
      expect(result.sectionOverrides['summary']).toBeUndefined();
    });

    it('drops bad values but keeps the good ones beside them', () => {
      const result = normalizeDesign({
        sectionOverrides: {
          projects: { accent: 'blue', fontSize: 'lg' }
        }
      });

      expect(result.sectionOverrides['projects']).toEqual({ fontSize: 'lg' });
    });

    it('ignores a section key it does not know', () => {
      const result = normalizeDesign({
        sectionOverrides: { hobbies: { accent: '#000000' } }
      });

      expect(result.sectionOverrides).toEqual({});
    });

    it('ignores a section entry that is not an object', () => {
      const result = normalizeDesign({
        sectionOverrides: { summary: 'uppercase', education: 7 }
      });

      expect(result.sectionOverrides).toEqual({});
    });

    it('never mutates the object it was handed', () => {
      const input = { sectionOverrides: { summary: { accent: '#145d75' } } };
      normalizeDesign(input as unknown as Partial<DesignSettings>);
      expect(input.sectionOverrides.summary).toEqual({ accent: '#145d75' });
    });
  });

  describe('the icon registry and the model', () => {
    /**
     * The model validates icon ids against its own copy of the list, because it
     * cannot import the registry that is built on top of it. These two lists
     * must therefore stay identical: a default the model accepts but the
     * picker cannot draw would render an empty square on the card.
     */
    it('only defaults to icons the registry can actually draw', () => {
      for (const [key, id] of Object.entries(DEFAULT_SECTION_ICONS)) {
        expect(
          CV_SECTION_ICONS.some((icon) => icon.id === id),
          `default icon for "${key}" is "${id}", which is not in the registry`
        ).toBe(true);
      }
    });

    it('has no duplicate icon ids', () => {
      const ids = CV_SECTION_ICONS.map((icon) => icon.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  /**
   * The whole design is stored as one JSON blob in `templateKey`, so these are
   * the tests that actually describe persistence: build a document, serialise it
   * the way the editor does, then read it back the way the loader does.
   */
  describe('the storage round trip', () => {
    it('keeps a chosen icon', () => {
      const stored = serializeTemplateKey({
        ...emptyCvDocument(),
        design: { ...DEFAULT_DESIGN, sectionIcons: { ...DEFAULT_DESIGN.sectionIcons, skills: 'palette' } }
      });

      expect(normalizeDesign(JSON.parse(stored)).sectionIcons.skills).toBe('palette');
    });

    it('keeps a hidden icon', () => {
      const stored = serializeTemplateKey({
        ...emptyCvDocument(),
        design: { ...DEFAULT_DESIGN, sectionIcons: { ...DEFAULT_DESIGN.sectionIcons, skills: '' } }
      });

      expect(normalizeDesign(JSON.parse(stored)).sectionIcons.skills).toBe('');
    });

    it('keeps a renamed heading', () => {
      const stored = serializeTemplateKey({
        ...emptyCvDocument(),
        design: { ...DEFAULT_DESIGN, sectionLabels: { ...DEFAULT_DESIGN.sectionLabels, education: 'Studies' } }
      });

      expect(normalizeDesign(JSON.parse(stored)).sectionLabels.education).toBe('Studies');
    });

    it('keeps per-section overrides', () => {
      const stored = serializeTemplateKey({
        ...emptyCvDocument(),
        design: { ...DEFAULT_DESIGN, sectionOverrides: { experience: { accent: '#145d75', fontSize: 'lg' } } }
      });

      expect(normalizeDesign(JSON.parse(stored)).sectionOverrides.experience).toEqual({
        accent: '#145d75',
        fontSize: 'lg'
      });
    });
  });
});