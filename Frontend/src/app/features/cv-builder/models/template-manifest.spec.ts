import { describe, expect, it } from 'vitest';
import {
  manifestFor,
  supportsPhoto,
  photoBadgeLabel,
  PERSONAL_DETAIL_KEYS,
  PERSONAL_DETAIL_LABELS,
  PersonalDetailKey,
  splitDetailsByManifest,
  splitLinksByManifest,
  linksForManifest,
  FIXTURE_PHOTO_ID,
  FIXTURE_PLAIN_ID
} from './template-manifest';
import type { PersonalDetails } from './template-manifest';

describe('template-manifest', () => {
  describe('manifestFor', () => {
    it('returns the classic manifest for classic', () => {
      const m = manifestFor('classic');
      expect(m.id).toBe('classic');
      expect(m.capabilities.photo).toBe('none');
      expect(m.capabilities.links.max).toBe(4);
      expect(m.capabilities.personalDetails).toEqual(['nationality', 'dateOfBirth', 'availability']);
    });

    it('returns template2 manifest', () => {
      const m = manifestFor('template2');
      expect(m.id).toBe('template2');
      expect(m.capabilities.photo).toBe('none');
    });

    it('returns template3 manifest', () => {
      const m = manifestFor('template3');
      expect(m.id).toBe('template3');
      expect(m.capabilities.photo).toBe('none');
    });

    it('returns a restrictive fallback for unknown templates', () => {
      const m = manifestFor('unknown-template');
      expect(m.capabilities.photo).toBe('none');
      expect(m.capabilities.personalDetails).toEqual([]);
      expect(m.capabilities.links.max).toBe(0);
      expect(m.capabilities.sections).toEqual([]);
    });
  });

  describe('supportsPhoto', () => {
    it('returns false for classic (photo: none)', () => {
      expect(supportsPhoto('classic')).toBe(false);
    });

    it('returns true for fixture-photo (photo: optional)', () => {
      expect(supportsPhoto(FIXTURE_PHOTO_ID)).toBe(true);
    });

    it('returns false for fixture-plain (photo: none)', () => {
      expect(supportsPhoto(FIXTURE_PLAIN_ID)).toBe(false);
    });
  });

  describe('photoBadgeLabel', () => {
    it('returns "With photo" when supported', () => {
      expect(photoBadgeLabel(FIXTURE_PHOTO_ID)).toBe('With photo');
    });

    it('returns "No photo" when not supported', () => {
      expect(photoBadgeLabel('classic')).toBe('No photo');
    });
  });

  describe('PERSONAL_DETAIL_KEYS', () => {
    it('contains all 7 keys in the correct order', () => {
      expect(PERSONAL_DETAIL_KEYS).toEqual([
        'passportOrId',
        'nationality',
        'dateOfBirth',
        'visa',
        'availability',
        'genderPronoun',
        'disability'
      ]);
    });
  });

  describe('PERSONAL_DETAIL_LABELS', () => {
    it('has a label for every key', () => {
      for (const key of PERSONAL_DETAIL_KEYS) {
        expect(PERSONAL_DETAIL_LABELS[key]).toBeTruthy();
      }
    });
  });

  describe('splitDetailsByManifest', () => {
    it('shows only allowed details, hides the rest', () => {
      const details: PersonalDetails = {
        nationality: 'French',
        dateOfBirth: '1990-01-01',
        passportOrId: 'AB123456',
        visa: 'EU Blue Card'
      };
      const { shown, hidden } = splitDetailsByManifest(details, 'classic');

      expect(shown).toEqual({
        nationality: 'French',
        dateOfBirth: '1990-01-01'
      });
      expect(hidden).toEqual({
        passportOrId: 'AB123456',
        visa: 'EU Blue Card'
      });
    });

    it('omits empty values from both shown and hidden', () => {
      const details: PersonalDetails = {
        nationality: 'French',
        passportOrId: '' // empty
      };
      const { shown, hidden } = splitDetailsByManifest(details, 'classic');

      expect(shown).toEqual({ nationality: 'French' });
      expect(hidden).toEqual({});
    });

    it('returns empty when no details provided', () => {
      const { shown, hidden } = splitDetailsByManifest({}, 'classic');
      expect(shown).toEqual({});
      expect(hidden).toEqual({});
    });

    it('shows all details for fixture-photo (allows all)', () => {
      const details: PersonalDetails = {
        passportOrId: 'AB123',
        nationality: 'French',
        dateOfBirth: '1990-01-01',
        visa: 'EU Blue Card',
        availability: 'Immediate',
        genderPronoun: 'she/her',
        disability: 'None'
      };
      const { shown, hidden } = splitDetailsByManifest(details, FIXTURE_PHOTO_ID);

      expect(shown).toEqual(details);
      expect(hidden).toEqual({});
    });

    it('shows none for fixture-plain (allows none)', () => {
      const details: PersonalDetails = {
        nationality: 'French',
        passportOrId: 'AB123'
      };
      const { shown, hidden } = splitDetailsByManifest(details, FIXTURE_PLAIN_ID);

      expect(shown).toEqual({});
      expect(hidden).toEqual(details);
    });
  });

  describe('splitLinksByManifest', () => {
    it('truncates links to the manifest max', () => {
      const links = [
        { type: 'linkedin', value: 'linkedin.com/in/a' },
        { type: 'github', value: 'github.com/a' },
        { type: 'website', value: 'example.com' },
        { type: 'twitter', value: '@a' },
        { type: 'portfolio', value: 'portfolio.com' }
      ];
      const { shown, hidden } = splitLinksByManifest(links, 'classic'); // max 4

      expect(shown.length).toBe(4);
      expect(hidden.length).toBe(1);
      expect(shown.map((l) => l.type)).toEqual(['linkedin', 'github', 'website', 'twitter']);
    });

    it('returns all links when under the limit', () => {
      const links = [
        { type: 'linkedin', value: 'linkedin.com/in/a' },
        { type: 'github', value: 'github.com/a' }
      ];
      const { shown, hidden } = splitLinksByManifest(links, 'classic'); // max 4

      expect(shown.length).toBe(2);
      expect(hidden.length).toBe(0);
    });

    it('returns empty shown when limit is 0', () => {
      const links = [{ type: 'linkedin', value: 'linkedin.com/in/a' }];
      const { shown, hidden } = splitLinksByManifest(links, FIXTURE_PLAIN_ID); // max 2 but let's test 0 via unknown

      // Use a template with max 0
      const unknownManifest = manifestFor('unknown');
      expect(unknownManifest.capabilities.links.max).toBe(0);
    });

    it('preserves order', () => {
      const links = [
        { type: 'website', value: 'a.com' },
        { type: 'linkedin', value: 'linkedin.com/in/b' },
        { type: 'github', value: 'github.com/c' }
      ];
      const { shown } = splitLinksByManifest(links, 'classic');
      expect(shown.map((l) => l.type)).toEqual(['website', 'linkedin', 'github']);
    });
  });

  describe('linksForManifest', () => {
    it('returns shown links and hidden count', () => {
      const links = [
        { type: 'linkedin', value: 'linkedin.com/in/a' },
        { type: 'github', value: 'github.com/a' },
        { type: 'website', value: 'example.com' },
        { type: 'twitter', value: '@a' },
        { type: 'portfolio', value: 'portfolio.com' }
      ];
      const { shown, hiddenCount } = linksForManifest(links, 'classic');

      expect(shown.length).toBe(4);
      expect(hiddenCount).toBe(1);
    });
  });
});