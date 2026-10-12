import { describe, it, expect } from 'vitest';

import {
  CV_LINK_TYPES,
  linkType,
  normalizeLinkValue,
  displayLinkValue,
  validateLinkValue,
  isKnownLinkType,
} from './cv-links';

import {
  decodeCv,
  encodeCv,
  decodeLinks,
  decodeProfileExtras,
  legacyLinkedInFrom,
  type StoredCv,
} from './cv-data-codec';

import {
  manifestFor,
  supportsPhoto,
  splitDetailsByManifest,
  linksForManifest,
  PERSONAL_DETAIL_KEYS,
} from './template-manifest';

import { emptyCvData } from './cv-document.model';

/* ------------------------------------------------------------------ */
/* Link registry                                                       */
/* ------------------------------------------------------------------ */

describe('link registry', () => {
  it('defines each type exactly once', () => {
    const ids = CV_LINK_TYPES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every type a label and a kind', () => {
    for (const t of CV_LINK_TYPES) {
      expect(t.label.length).toBeGreaterThan(0);
      expect(['url', 'handle']).toContain(t.kind);
    }
  });

  it('adds https:// to a bare host', () => {
    expect(normalizeLinkValue('linkedin', 'linkedin.com/in/alex')).toBe(
      'https://linkedin.com/in/alex',
    );
    expect(normalizeLinkValue('github', 'github.com/alex')).toBe('https://github.com/alex');
  });

  it('leaves a value that already has a scheme alone', () => {
    expect(normalizeLinkValue('website', 'https://example.com')).toBe('https://example.com');
    expect(normalizeLinkValue('website', 'http://example.com')).toBe('http://example.com');
  });

  it('leaves handles exactly as typed', () => {
    expect(normalizeLinkValue('skype', 'alex.live')).toBe('alex.live');
    expect(normalizeLinkValue('telegram', '@alex')).toBe('@alex');
    // A handle must never be given a scheme.
    expect(normalizeLinkValue('wechat', 'alex_wx')).toBe('alex_wx');
  });

  it('keeps tel: and mailto: out of URL normalisation', () => {
    expect(normalizeLinkValue('website', 'mailto:a@b.com')).toBe('mailto:a@b.com');
  });

  it('displays a URL without the protocol', () => {
    expect(displayLinkValue('https://linkedin.com/in/alex')).toBe('linkedin.com/in/alex');
    expect(displayLinkValue('https://example.com/')).toBe('example.com');
  });

  it('treats an empty value as acceptable everywhere', () => {
    for (const t of CV_LINK_TYPES) {
      expect(validateLinkValue(t.id, '')).toBeNull();
      expect(validateLinkValue(t.id, '   ')).toBeNull();
    }
  });

  it('rejects a pasted URL in a handle field', () => {
    expect(validateLinkValue('skype', 'https://skype.com/alex')).toMatch(/account name/i);
  });

  it('rejects spaces and things that are not addresses', () => {
    expect(validateLinkValue('website', 'my site')).toMatch(/spaces/i);
    expect(validateLinkValue('website', 'notaurl')).toMatch(/web address/i);
    expect(validateLinkValue('linkedin', 'linkedin.com/in/alex')).toBeNull();
  });

  it('keeps an unknown type usable rather than dropping it', () => {
    // A document can outlive the build that wrote it.
    expect(isKnownLinkType('somefuturesite')).toBe(false);
    expect(linkType('somefuturesite').label).toBe('somefuturesite');
  });
});

/* ------------------------------------------------------------------ */
/* Codec: backward compatibility                                        */
/* ------------------------------------------------------------------ */

describe('codec - legacy LinkedIn becomes a link', () => {
  it('lifts a legacy linkedInUrl into the link list', () => {
    const stored: StoredCv = { linkedInUrl: 'linkedin.com/in/alex' };
    const data = decodeCv(stored);
    expect(data.links).toEqual([{ type: 'linkedin', value: 'linkedin.com/in/alex' }]);
  });

  it('produces an empty list when there was never a LinkedIn URL', () => {
    expect(decodeCv({ fullName: 'Alex' }).links).toEqual([]);
  });

  it('lets an explicit link list win over the legacy field', () => {
    const stored: StoredCv = {
      linkedInUrl: 'legacy.example',
      profile: JSON.stringify({ links: [{ type: 'github', value: 'https://github.com/a' }] }),
    };
    expect(decodeLinks(stored)).toEqual([{ type: 'github', value: 'https://github.com/a' }]);
  });

  it('mirrors the LinkedIn link back so older readers still see it', () => {
    const encoded = encodeCv({
      ...emptyCvData(),
      links: [
        { type: 'github', value: 'https://github.com/a' },
        { type: 'linkedin', value: 'https://linkedin.com/in/a' },
      ],
    });
    expect(encoded.linkedInUrl).toBe('https://linkedin.com/in/a');
  });

  it('leaves the legacy field empty when there is no LinkedIn link', () => {
    expect(legacyLinkedInFrom([{ type: 'github', value: 'x' }])).toBe('');
  });
});

describe('codec - new fields round-trip', () => {
  it('round-trips photo, details and links', () => {
    const original = {
      ...emptyCvData(),
      photo: { url: 'https://cdn.example/p.webp' },
      personalDetails: { nationality: 'Egyptian', availability: 'Open to work' },
      links: [
        { type: 'linkedin', value: 'https://linkedin.com/in/alex' },
        { type: 'skype', value: 'alex.live' },
      ],
    };
    const back = decodeCv(encodeCv(original));
    expect(back.photo).toEqual({ url: 'https://cdn.example/p.webp' });
    expect(back.personalDetails).toEqual({ nationality: 'Egyptian', availability: 'Open to work' });
    expect(back.links).toHaveLength(2);
    expect(back.links?.[1]).toEqual({ type: 'skype', value: 'alex.live' });
  });

  it('writes no blob at all when the new fields are empty', () => {
    // Keeps every existing document byte-identical.
    const encoded = encodeCv(emptyCvData());
    expect(encoded.profile).toBeUndefined();
  });

  it('survives a malformed blob instead of throwing', () => {
    expect(decodeProfileExtras('{not json')).toEqual({});
    expect(decodeProfileExtras(null)).toEqual({});
    expect(decodeProfileExtras('')).toEqual({});
    expect(decodeCv({ profile: '<<<broken>>>' }).fullName).toBe('');
  });

  it('drops a photo entry with no url', () => {
    expect(decodeProfileExtras(JSON.stringify({ photo: {} }))).toEqual({});
  });

  it('ignores a non-array links field', () => {
    const decoded = decodeProfileExtras(JSON.stringify({ links: 'nope' }));
    expect(decoded.links).toBeUndefined();
  });
});

describe('codec - empty values and slots', () => {
  it('keeps an empty positional slot as a link row', () => {
    const data = decodeCv(encodeCv({
      ...emptyCvData(),
      links: [{ type: 'skype', value: '' }],
    }));
    expect(data.links).toHaveLength(1);
    expect(data.links?.[0].value).toBe('');
  });

  it('treats an empty details object as absent', () => {
    const encoded = encodeCv({ ...emptyCvData(), personalDetails: {} });
    expect(encoded.profile).toBeUndefined();
  });
});

/* ------------------------------------------------------------------ */
/* Manifest                                                            */
/* ------------------------------------------------------------------ */

describe('template manifest', () => {
  it('hides the photo for classic', () => {
    expect(supportsPhoto('classic')).toBe(false);
  });

  it('treats an unknown template as the most restrictive one', () => {
    // We know nothing about it, so it must not be assumed to have room for a
    // passport number or a photo.
    const m = manifestFor('something-new');
    expect(m.capabilities.photo).toBe('none');
    expect(m.capabilities.links.max).toBe(0);
    expect(m.capabilities.personalDetails).toEqual([]);
  });

  it('splits details into shown and hidden without losing either', () => {
    const details = { nationality: 'Egyptian', passportOrId: 'A123', availability: 'Now' };
    const { shown, hidden } = splitDetailsByManifest(details, 'classic');
    expect(shown).toEqual({ nationality: 'Egyptian', availability: 'Now' });
    expect(hidden).toEqual({ passportOrId: 'A123' });
    // Nothing was dropped.
    expect({ ...shown, ...hidden }).toEqual(details);
  });

  it('truncates links at the manifest maximum and reports the rest', () => {
    const links = [1, 2, 3, 4, 5, 6];
    const { shown, hiddenCount } = linksForManifest(links, 'classic');
    expect(shown).toEqual([1, 2, 3, 4]);
    expect(hiddenCount).toBe(2);
  });

  it('keeps every link when the template allows more than exist', () => {
    const { shown, hiddenCount } = linksForManifest([1], 'classic');
    expect(shown).toEqual([1]);
    expect(hiddenCount).toBe(0);
  });

  it('keeps link order so switching templates does not reshuffle', () => {
    const links = ['a', 'b', 'c', 'd', 'e'];
    expect(linksForManifest(links, 'classic').shown).toEqual(['a', 'b', 'c', 'd']);
  });
});

/* ------------------------------------------------------------------ */
/* Switching templates must not lose data                              */
/* ------------------------------------------------------------------ */

describe('switching templates keeps data', () => {
  it('returns every field after switching away and back', () => {
    const filled = {
      ...emptyCvData(),
      fullName: 'Alex Morgan',
      photo: { url: 'https://cdn.example/p.webp' },
      personalDetails: { nationality: 'Egyptian', passportOrId: 'A123' },
      links: [{ type: 'linkedin', value: 'https://linkedin.com/in/alex' }],
    };

    // Save through a template that shows nothing, read through one that shows
    // everything: the document must be identical either way. The manifest only
    // affects what is drawn, never what is stored.
    const stored = encodeCv(filled);
    const reloaded = decodeCv(stored);

    expect(reloaded.photo).toEqual(filled.photo);
    expect(reloaded.personalDetails).toEqual(filled.personalDetails);
    expect(reloaded.links).toEqual(filled.links);

    // And the hidden half is still reachable.
    expect(splitDetailsByManifest(reloaded.personalDetails!, 'classic').hidden)
      .toEqual({ passportOrId: 'A123' });
  });

  it('lists every personal detail key the document can hold', () => {
    expect(PERSONAL_DETAIL_KEYS).toContain('passportOrId');
    expect(PERSONAL_DETAIL_KEYS).toContain('disability');
    expect(PERSONAL_DETAIL_KEYS.length).toBe(7);
  });
});