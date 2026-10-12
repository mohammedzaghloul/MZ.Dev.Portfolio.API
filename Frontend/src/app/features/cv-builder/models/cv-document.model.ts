import { CvData } from './cv-data.model';
import { StoredCv, decodeCv } from './cv-data-codec';
import { DEFAULT_DESIGN, DesignSettings, normalizeDesign } from './design-settings.model';
import { TemplateId, parseTemplateId } from '../components/templates';

/**
 * Everything the editor holds while a CV is open.
 *
 * `data` is the structured document the template renders; `design` is the small
 * set of knobs the Style tab owns. Both are saved together, and neither is ever
 * flattened into a string on the way out — the codec does that at the storage
 * boundary and nothing else does.
 */
export interface CvDocument {
  id: string | null;
  title: string;
  slug: string;
  isPublic: boolean;
  template: TemplateId;
  data: CvData;
  design: DesignSettings;
}

/** A brand new CV starts completely blank — Demo Data is an explicit action. */
export function emptyCvData(): CvData {
  return {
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
    certificates: []
  };
}

export function emptyCvDocument(template: TemplateId = 'classic'): CvDocument {
  return {
    id: null,
    title: 'Untitled CV',
    slug: '',
    isPublic: false,
    template,
    data: emptyCvData(),
    design: { ...DEFAULT_DESIGN }
  };
}

/**
 * Rebuilds an editable document from what the API returned.
 *
 * The saved design blob is the same column the template id lives in, so it is
 * read defensively: an old draft, a partial draft or a hand-edited value all
 * fall back to the reference defaults instead of breaking the editor.
 */
export function documentFromStored(stored: StoredCv & {
  id?: string | number | null;
  title?: string | null;
  slug?: string | null;
  isPublic?: boolean;
  templateKey?: string | null;
}): CvDocument {
  return {
    id: stored.id != null ? String(stored.id) : null,
    title: stored.title || 'Untitled CV',
    slug: stored.slug ?? '',
    isPublic: !!stored.isPublic,
    template: parseTemplateId(stored.templateKey),
    data: decodeCv(stored),
    design: normalizeDesign(readDesignBlob(stored.templateKey))
  };
}

/**
 * Pulls the design payload out of the stored `TemplateKey`.
 *
 * The column holds either a bare id (`classic`) or a JSON object whose
 * `template` field is the id. Legacy drafts used an `enabledSections` array,
 * where an empty array meant "the user never chose" — `normalizeDesign`
 * handles that.
 */
function readDesignBlob(templateKey: string | null | undefined): unknown {
  if (!templateKey || !templateKey.trimStart().startsWith('{')) return undefined;

  try {
    return JSON.parse(templateKey);
  } catch {
    return undefined;
  }
}

/** The value stored in `TemplateKey`: the template id plus the design. */
export function serializeTemplateKey(document: CvDocument): string {
  return JSON.stringify({ template: document.template, ...document.design });
}

/** Demo content for the Demo Data button. Short, obviously fictional, no PII. */
export function demoCvData(): CvData {
  return {
    fullName: 'Alex Morgan',
    title: 'Full-Stack Developer',
    location: 'Lisbon, Portugal',
    phone: '+351 900 000 000',
    email: 'alex.morgan@example.com',
    linkedin: 'linkedin.com/in/example',
    summary:
      'Developer with experience building and shipping web products end to end, from database design through to the interface. Comfortable owning a feature from the first sketch to production and keeping it measured after launch.',
    education: [
      { degree: 'BSc Computer Science', school: 'Example University', period: '2016 – 2020', place: 'Porto, Portugal' }
    ],
    languages: [
      { name: 'English', level: 5 },
      { name: 'Portuguese', level: 4 },
      { name: 'Spanish', level: 3 }
    ],
    skills: ['TypeScript', 'Angular', 'ASP.NET Core', 'SQL Server', 'CI/CD'],
    experience: [
      {
        role: 'Full-Stack Developer',
        company: 'Example Systems',
        period: '2021 – Present',
        place: 'Remote',
        bullets: [
          'Built and maintained the customer-facing application used by daily operations.',
          'Introduced automated tests, which reduced regressions on release.'
        ]
      },
      {
        role: 'Junior Developer',
        company: 'Example Studio',
        period: '2019 – 2021',
        place: 'Porto, Portugal',
        bullets: ['Worked across the stack on client projects.']
      }
    ],
    projects: [
      {
        name: 'Open Source Dashboard Kit',
        company: '',
        period: '2023',
        place: '',
        bullets: ['A reusable component library published for other teams.']
      }
    ],
    certificates: ['Azure Fundamentals (AZ-900)']
  };
}