import { CvCertificate, CvData, CvLink, CvPhoto } from './cv-data.model';
import type { PersonalDetails } from './template-manifest';

/**
 * Shapes used by the structured sections. They are derived from CvData so the
 * model stays the single source of truth and cannot drift from the editor.
 */
export type CvExperience = CvData['experience'][number];
export type CvProject = CvData['projects'][number];
export type CvEducation = CvData['education'][number];
export type CvCourse = CvData['courses'][number];
export type CvLanguage = CvData['languages'][number];
export type CvLanguageLevel = CvLanguage['level'];

export const DEFAULT_LANGUAGE_LEVEL: CvLanguageLevel = 3;

/**
 * Wire format
 * -----------
 * The backend stores every section as `List<string>`, one string per record.
 * A record is encoded as a positional header line followed by one bullet per
 * line:
 *
 *     <primary><company><period><place>
 *     <bullet 1>
 *     <bullet 2>
 *
 * The header always has exactly four segments and **empty segments are kept**.
 * That is the whole point of this codec: if `place` is empty it is encoded as
 * two consecutive separators, so reading it back cannot slide the period into
 * the place column. The previous implementation joined with
 * `filter(Boolean)`, which silently shifted every field after the first gap.
 *
 * Unit separator () and record separator () are ASCII control characters,
 * so they cannot appear in user-entered resume text.
 */
const UNIT_SEP = '';
const RECORD_SEP = '';
const BULLET_PREFIX = '• ';

export function stripBulletPrefix(text: string): string {
  return String(text ?? '')
    .replace(/^\s*[-•*‣▪·]\s+/, '')
    .trim();
}

/** Markdown links are stored as text only: "[label](url)" becomes "label". */
export function stripMarkdownLinks(text: string): string {
  return String(text ?? '').replace(/\[([^\][]*)\]\([^()]*\)/g, '$1').trim();
}

/** What every CV string goes through before it is stored. */
export function cleanCvText(text: string): string {
  return stripBulletPrefix(stripMarkdownLinks(text));
}

function clean(value: string | null | undefined): string {
  return cleanCvText(value ?? '');
}

/**
 * Encodes one record. The four header segments are joined positionally and
 * never filtered, so an empty field survives the round trip as an empty field.
 * Returns null when the record carries no information at all.
 */
function encodeRecord(
  primary: string,
  company: string,
  period: string,
  place: string,
  bullets: string[] = []
): string | null {
  const header = [primary, company, period, place].map(clean);
  const cleanBullets = (bullets ?? []).map(clean).filter(Boolean);

  const isBlank = header.every((part) => !part) && cleanBullets.length === 0;
  if (isBlank) return null;

  return [header.join(UNIT_SEP), ...cleanBullets.map((bullet) => RECORD_SEP + bullet)].join('\n');
}

function decodeRecord(raw: string): {
  primary: string;
  company: string;
  period: string;
  place: string;
  bullets: string[];
} {
  const text = String(raw ?? '').trim();
  if (!text) {
    return { primary: '', company: '', period: '', place: '', bullets: [] };
  }

  // 1. Support JSON representation if supplied by AI or external client
  if ((text.startsWith('{') && text.endsWith('}')) || (text.startsWith('{\n') && text.endsWith('}'))) {
    try {
      const obj = JSON.parse(text);
      if (obj && typeof obj === 'object') {
        const primary = clean(
          obj.primary ?? obj.role ?? obj.title ?? obj.degree ?? obj.name ?? obj.position ?? ''
        );
        const company = clean(
          obj.company ?? obj.school ?? obj.organization ?? obj.org ?? obj.institution ?? obj.employer ?? ''
        );
        const period = clean(
          obj.period ?? obj.dates ?? obj.date ?? periodFor(obj) ?? ''
        );
        const place = clean(
          obj.place ?? obj.location ?? obj.city ?? obj.address ?? ''
        );

        let bullets: string[] = [];
        if (Array.isArray(obj.bullets)) {
          bullets = obj.bullets.map((b: unknown) => clean(String(b))).filter(Boolean);
        } else if (Array.isArray(obj.highlights)) {
          bullets = obj.highlights.map((b: unknown) => clean(String(b))).filter(Boolean);
        } else if (typeof obj.description === 'string' && obj.description.trim()) {
          bullets = obj.description.split('\n').map(clean).filter(Boolean);
        } else if (typeof obj.tasks === 'string' && obj.tasks.trim()) {
          bullets = obj.tasks.split('\n').map(clean).filter(Boolean);
        }

        return { primary, company, period, place, bullets };
      }
    } catch {
      // Fall through to plain text parsing
    }
  }

  const lines = text.split('\n');
  const firstLine = lines[0] ?? '';

  let primary = '';
  let company = '';
  let period = '';
  let place = '';

  if (firstLine.includes(UNIT_SEP)) {
    const segments = firstLine.split(UNIT_SEP);
    primary = clean(segments[0]);
    company = clean(segments[1]);
    period = clean(segments[2]);
    place = clean(segments[3]);
  } else if (firstLine.includes(' | ')) {
    const segments = firstLine.split(' | ');
    primary = clean(segments[0]);
    company = clean(segments[1]);
    period = clean(segments[2]);
    place = clean(segments[3]);
  } else {
    primary = clean(firstLine);
  }

  const bullets = lines
    .slice(1)
    .map((line) => {
      let l = line.trim();
      if (l.startsWith(RECORD_SEP)) {
        l = l.slice(RECORD_SEP.length);
      }
      return clean(l);
    })
    .filter(Boolean);

  return { primary, company, period, place, bullets };
}

function encodeRecords(records: (string | null)[]): string[] {
  return records.filter((record): record is string => record !== null);
}

function periodFor(entry: { period?: string; startDate?: string; endDate?: string }): string {
  const range = [entry.startDate, entry.endDate].map((value) => clean(value)).filter(Boolean).join(' – ');
  return range || clean(entry.period);
}

function decodeRecords(lines: string[] | null | undefined) {
  return (lines ?? [])
    .map(decodeRecord)
    .filter((record) => record.primary || record.company || record.period || record.place || record.bullets.length);
}

/* ------------------------------------------------------------------ */
/* Experience                                                          */
/* ------------------------------------------------------------------ */

export function emptyExperience(): CvExperience {
  return { role: '', company: '', period: '', place: '', bullets: [] };
}

export function decodeExperiences(lines: string[] | null | undefined): CvExperience[] {
  return decodeRecords(lines).map(({ primary, company, period, place, bullets }) => ({
    role: primary,
    company,
    period,
    place,
    bullets
  }));
}

export function encodeExperiences(entries: CvExperience[]): string[] {
  return encodeRecords(
    (entries ?? []).map((entry) =>
      encodeRecord(entry.role, entry.company, periodFor(entry), entry.place, entry.bullets)
    )
  );
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export function emptyProject(): CvProject {
  return { name: '', company: '', period: '', place: '', bullets: [] };
}

export function decodeProjects(lines: string[] | null | undefined): CvProject[] {
  return decodeRecords(lines).map(({ primary, company, period, place, bullets }) => ({
    name: primary,
    company,
    period,
    place,
    bullets
  }));
}

export function encodeProjects(entries: CvProject[]): string[] {
  return encodeRecords(
    (entries ?? []).map((entry) =>
      encodeRecord(entry.name, entry.company, entry.period, entry.place, entry.bullets)
    )
  );
}

/* ------------------------------------------------------------------ */
/* Education                                                           */
/* ------------------------------------------------------------------ */

export function emptyEducation(): CvEducation {
  return { degree: '', school: '', period: '', place: '' };
}

export function decodeEducations(lines: string[] | null | undefined): CvEducation[] {
  return decodeRecords(lines).map(({ primary, company, period, place }) => ({
    degree: primary,
    school: company,
    period,
    place
  }));
}

export function encodeEducations(entries: CvEducation[]): string[] {
  return encodeRecords(
    (entries ?? []).map((entry) => encodeRecord(entry.degree, entry.school, periodFor(entry), entry.place))
  );
}

/* ------------------------------------------------------------------ */
/* Languages                                                           */
/* ------------------------------------------------------------------ */

function clampLevel(value: unknown): CvLanguageLevel {
  const level = Number(value);
  if (!Number.isFinite(level)) return DEFAULT_LANGUAGE_LEVEL;
  return Math.min(5, Math.max(1, Math.round(level))) as CvLanguageLevel;
}

export function emptyLanguage(): CvLanguage {
  return { name: '', level: DEFAULT_LANGUAGE_LEVEL };
}

/**
 * Languages are stored as "<name>:<level>". Records that predate the level
 * still load and fall back to the default rather than being dropped.
 */
export function decodeLanguages(lines: string[] | null | undefined): CvLanguage[] {
  const languages: CvLanguage[] = [];

  for (const raw of lines ?? []) {
    for (const rawLine of String(raw ?? '').split('\n')) {
      const line = rawLine.trim();
      if (!line) continue;

      if (line.startsWith('{') && line.endsWith('}')) {
        try {
          const obj = JSON.parse(line);
          const name = obj.name || obj.language;
          if (name) {
            let lvl: number = DEFAULT_LANGUAGE_LEVEL;
            if (typeof obj.level === 'number') lvl = obj.level;
            else if (typeof obj.level === 'string') {
              const lower = obj.level.toLowerCase();
              if (lower.includes('native') || lower.includes('fluent') || lower.includes('expert')) lvl = 5;
              else if (lower.includes('advanced') || lower.includes('proficient')) lvl = 4;
              else if (lower.includes('intermediate')) lvl = 3;
              else if (lower.includes('basic') || lower.includes('beginner')) lvl = 2;
              else if (!isNaN(Number(obj.level))) lvl = Number(obj.level);
            }
            languages.push({ name: clean(name), level: clampLevel(lvl) });
            continue;
          }
        } catch { }
      }

      const match = line.match(/^(.*?)\s*[:|-]\s*([1-5])\s*$/);
      if (match) {
        const name = clean(match[1]);
        if (name) {
          languages.push({ name, level: clampLevel(match[2]) });
          continue;
        }
      }

      const textMatch = line.match(/^(.*?)\s*[:|-]\s*(native|fluent|expert|advanced|proficient|intermediate|conversational|basic|beginner)\s*$/i);
      if (textMatch) {
        const name = clean(textMatch[1]);
        const lower = textMatch[2].toLowerCase();
        let lvl = DEFAULT_LANGUAGE_LEVEL;
        if (lower.includes('native') || lower.includes('fluent') || lower.includes('expert')) lvl = 5;
        else if (lower.includes('advanced') || lower.includes('proficient')) lvl = 4;
        else if (lower.includes('intermediate') || lower.includes('conversational')) lvl = 3;
        else if (lower.includes('basic') || lower.includes('beginner')) lvl = 2;
        if (name) {
          languages.push({ name, level: clampLevel(lvl) });
          continue;
        }
      }

      const name = clean(line);
      if (name) {
        languages.push({ name, level: DEFAULT_LANGUAGE_LEVEL });
      }
    }
  }

  return languages;
}

export function encodeLanguages(languages: CvLanguage[]): string[] {
  return (languages ?? [])
    .map((language) => {
      const name = clean(language?.name);
      return name ? `${name}: ${clampLevel(language?.level)}` : '';
    })
    .filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* Plain string lists                                                  */
/* ------------------------------------------------------------------ */

/** One item per line, cleaned. Bullet markers and markdown links are removed. */
export function encodeTextList(text: string | null | undefined): string[] {
  return String(text ?? '')
    .split('\n')
    .map(clean)
    .filter(Boolean);
}

export function decodeTextList(items: string[] | null | undefined): string[] {
  return (items ?? []).map(clean).filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* Whole document                                                      */
/* ------------------------------------------------------------------ */

/** The stored (flat) shape of a CV, as the API returns it. */
export interface StoredCv {
  fullName?: string;
  jobTitle?: string;
  location?: string;
  phone?: string;
  email?: string;
  linkedInUrl?: string;
  summary?: string;
  skills?: string[];
  certificates?: string[];
  experiences?: string[];
  projects?: string[];
  educations?: string[];
  languages?: string[];

  /**
   * JSON blob holding the fields that have no column of their own: the photo,
   * the personal details and the link list.
   *
   * The backend already carries an unused `Profile` column for exactly this
   * shape, so storing them here avoids a migration and an entity change. It is
   * a plain string on the way in and out, and a malformed value decodes to
   * empty rather than throwing - a CV must always open.
   */
  profile?: string;
}

/** The part of the document that lives inside the JSON blob. */
export interface CvProfileExtras {
  photo?: CvPhoto;
  personalDetails?: PersonalDetails;
  links?: CvLink[];
  /** Additive structured data for fields not represented by legacy API columns. */
  structured?: {
    education?: CvEducation[];
    experience?: CvExperience[];
    courses?: CvCourse[];
    certificates?: CvCertificate[];
  };
}

/**
 * Reads the JSON blob.
 *
 * Defensive on purpose: this string came from a database and may be null, empty,
 * or written by an older build. A CV must always open, so anything unparseable
 * becomes empty extras rather than an exception.
 */
export function decodeProfileExtras(raw: string | null | undefined): CvProfileExtras {
  if (!raw || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as CvProfileExtras;
    if (!parsed || typeof parsed !== 'object') return {};
    return {
      ...(parsed.photo && parsed.photo.url ? { photo: { url: String(parsed.photo.url) } } : {}),
      ...(parsed.personalDetails && typeof parsed.personalDetails === 'object'
        ? { personalDetails: parsed.personalDetails }
        : {}),
      ...(Array.isArray(parsed.links) ? { links: parsed.links } : {}),
      ...(parsed.structured && typeof parsed.structured === 'object'
        ? { structured: parsed.structured as CvProfileExtras['structured'] }
        : {}),
    };
  } catch {
    return {};
  }
}

/**
 * Reads the link list, folding the legacy single LinkedIn field into it.
 *
 * A CV saved before links existed has one `linkedInUrl` string and nothing
 * else. Rather than showing it twice - once as the legacy field, once in the
 * list - the legacy value is lifted into the list here. Once a document has its
 * own `links`, that wins and the legacy field is left alone, so a document that
 * genuinely had LinkedIn twice keeps both.
 */
export function decodeLinks(stored: StoredCv): CvLink[] {
  const extras = decodeProfileExtras(stored.profile);
  if (Array.isArray(extras.links)) return extras.links.filter((l) => !!l?.type);
  const legacy = (stored.linkedInUrl ?? '').trim();
  return legacy ? [{ type: 'linkedin', value: legacy }] : [];
}

/**
 * Writes the link list back to the legacy field.
 *
 * An older reader of this data knows only `linkedInUrl`. Keeping the first
 * LinkedIn link mirrored there means saving with a new build does not silently
 * drop the field for anything still reading the old shape.
 */
export function legacyLinkedInFrom(links: readonly CvLink[] | undefined): string {
  const linkedin = links?.find((l) => l?.type === 'linkedin');
  return linkedin?.value ?? '';
}

/** Converts a stored CV into the structured object the template renders. */
export function decodeCv(stored: StoredCv): CvData {
  const extras = decodeProfileExtras(stored.profile);
  const structured = extras.structured;
  return {
    fullName: stored.fullName ?? '',
    title: stored.jobTitle ?? '',
    location: stored.location ?? '',
    phone: stored.phone ?? '',
    email: stored.email ?? '',
    linkedin: stored.linkedInUrl ?? '',
    summary: cleanCvText(stored.summary ?? ''),
    education: structured?.education ?? decodeEducations(stored.educations),
    languages: decodeLanguages(stored.languages),
    skills: decodeTextList(stored.skills),
    experience: structured?.experience ?? decodeExperiences(stored.experiences),
    projects: decodeProjects(stored.projects),
    certificates: structured?.certificates ?? decodeTextList(stored.certificates),
    courses: structured?.courses ?? [],
    ...(extras.photo ? { photo: extras.photo } : {}),
    ...(extras.personalDetails ? { personalDetails: extras.personalDetails } : {}),
    links: decodeLinks(stored),
  };
}

/**
 * Converts the structured object back into the flat stored shape.
 *
 * The blob is only written when it has something in it, so a CV that uses none
 * of the new fields stores exactly the bytes it always did - which is what
 * keeps every existing document byte-identical after a round trip.
 */
export function encodeCv(data: CvData): StoredCv {
  const extras: CvProfileExtras = {};
  if (data.photo?.url) extras.photo = { url: data.photo.url };
  if (data.personalDetails && Object.keys(data.personalDetails).length) {
    extras.personalDetails = data.personalDetails;
  }
  if (data.links?.length) extras.links = data.links;

  const structuredCertificates: CvCertificate[] = (data.certificates ?? []).map((c) =>
    typeof c === 'string' ? { name: c } : c
  );
  const structured = {
    education: data.education ?? [],
    experience: data.experience ?? [],
    courses: data.courses ?? [],
    certificates: structuredCertificates
  };
  const hasStructured = structured.courses.length > 0 ||
    structured.certificates.some((c) => !!c.issuer || !!c.issueDate || !!c.url || !!c.description) ||
    [...structured.education, ...structured.experience].some(
      (entry) => !!entry.description || !!entry.startDate || !!entry.endDate
    );
  if (hasStructured) extras.structured = structured;

  const hasExtras = Object.keys(extras).length > 0;

  return {
    fullName: data.fullName,
    jobTitle: data.title,
    location: data.location,
    phone: data.phone,
    email: data.email,
    linkedInUrl: legacyLinkedInFrom(data.links) || data.linkedin,
    summary: cleanCvText(data.summary),
    skills: encodeTextList(data.skills.join('\n')),
    certificates: (data.certificates ?? []).map((c) => {
      if (typeof c === 'string') return clean(c);
      const parts = [c.name, c.issuer, c.issueDate].map(clean).filter(Boolean);
      return parts.join(' – ');
    }).filter(Boolean),
    experiences: encodeExperiences(data.experience),
    projects: encodeProjects(data.projects),
    educations: encodeEducations(data.education),
    languages: encodeLanguages(data.languages),
    ...(hasExtras ? { profile: JSON.stringify(extras) } : {}),
  };
}
