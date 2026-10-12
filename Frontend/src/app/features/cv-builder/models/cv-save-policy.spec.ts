import { describe, expect, it } from 'vitest';
import { emptyCvDocument } from './cv-document.model';
import { CvSavePolicy } from './cv-save-policy';

describe('new CV and demo save policy', () => {
  it('starts a new CV without any prefilled personal data', () => {
    const document = emptyCvDocument();

    expect(document.id).toBeNull();
    expect(document.data.fullName).toBe('');
    expect(document.data.title).toBe('');
    expect(document.data.email).toBe('');
    expect(document.data.experience).toEqual([]);
    expect(document.data.education).toEqual([]);
    expect(document.data.skills).toEqual([]);
  });

  it('holds demo content until the user explicitly saves', () => {
    const policy = new CvSavePolicy();

    expect(policy.canAutosave()).toBe(true);
    policy.requireExplicitSave();
    expect(policy.canAutosave()).toBe(false);

    policy.onManualSave();
    expect(policy.canAutosave()).toBe(true);
  });
});
