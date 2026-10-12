import { CvData } from './cv-data.model';

/**
 * Shapes used by the structured sections. They are derived from CvData so the
 * model stays the single source of truth and cannot drift from the editor.
 */
export type CvExperience = CvData['experience'][number];
export type CvProject = CvData['projects'][number];
export type CvEducation = CvData['education'][number];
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
  const lines = String(raw ?? '').split('\n');
  const segments = (lines[0] ?? '').split(UNIT_SEP);

  return {
    primary: clean(segments[0]),
    company: clean(segments[1]),
    period: clean(segments[2]),
    place: clean(segments[3]),
    bullets: lines
      .slice(1)
      .map((line) => clean(line.startsWith(RECORD_SEP) ? line.slice(RECORD_SEP.length) : line))
      .filter(Boolean)
  };
}

function encodeRecords(records: (string | null)[]): string[] {
  return records.filter((record): record is string => record !== null);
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
      encodeRecord(entry.role, entry.company, entry.period, entry.place, entry.bullets)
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
    (entries ?? []).map((entry) => encodeRecord(entry.degree, entry.school, entry.period, entry.place))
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

      const match = line.match(/^(.*?)\s*[:|]\s*([1-5])\s*$/);
      const name = clean(match ? match[1] : line);
      if (!name) continue;

      languages.push({ name, level: match ? clampLevel(match[2]) : DEFAULT_LANGUAGE_LEVEL });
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
}

/** Converts a stored CV into the structured object the template renders. */
export function decodeCv(stored: StoredCv): CvData {
  return {
    fullName: stored.fullName ?? '',
    title: stored.jobTitle ?? '',
    location: stored.location ?? '',
    phone: stored.phone ?? '',
    email: stored.email ?? '',
    linkedin: stored.linkedInUrl ?? '',
    summary: cleanCvText(stored.summary ?? ''),
    education: decodeEducations(stored.educations),
    languages: decodeLanguages(stored.languages),
    skills: decodeTextList(stored.skills),
    experience: decodeExperiences(stored.experiences),
    projects: decodeProjects(stored.projects),
    certificates: decodeTextList(stored.certificates)
  };
}

/** Converts the structured object back into the flat stored shape. */
export function encodeCv(data: CvData): StoredCv {
  return {
    fullName: data.fullName,
    jobTitle: data.title,
    location: data.location,
    phone: data.phone,
    email: data.email,
    linkedInUrl: data.linkedin,
    summary: cleanCvText(data.summary),
    skills: encodeTextList(data.skills.join('\n')),
    certificates: encodeTextList(data.certificates.join('\n')),
    experiences: encodeExperiences(data.experience),
    projects: encodeProjects(data.projects),
    educations: encodeEducations(data.education),
    languages: encodeLanguages(data.languages)
  };
}