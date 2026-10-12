/**
 * The link types a CV can carry, defined once.
 *
 * Every consumer - the editor's picker, the validator, the template renderers
 * and the gallery badges - reads this registry rather than repeating the list.
 *
 * Two kinds, because they are entered and displayed differently:
 *
 * - `url`    A web address. Normalised on the way in (https:// added when the
 *            user types a bare host) and shortened on the way out, so the
 *            resume shows "linkedin.com/in/x" and not "https://linkedin.com/in/x".
 * - `handle` An account name on a service with no public web address for it:
 *            Skype, Discord, WeChat, Signal. Stored and shown exactly as typed.
 */
export type CvLinkKind = 'url' | 'handle';

export interface CvLinkType {
  id: string;
  label: string;
  kind: CvLinkKind;
  /** Prefix used when normalising a bare host into a full URL. */
  baseUrl?: string;
  /** Placeholder shown in the value input. */
  placeholder: string;
}

function url(id: string, label: string, baseUrl: string): CvLinkType {
  return { id, label, kind: 'url', baseUrl, placeholder: `${baseUrl.replace(/^https?:\/\//, '')}/…` };
}

function handle(id: string, label: string, placeholder: string): CvLinkType {
  return { id, label, kind: 'handle', placeholder };
}

/**
 * Every supported link type, in the order the picker lists them.
 *
 * This is the single source of truth: adding a type here makes it appear in the
 * picker, the validator and the renderer with no other edit.
 */
export const CV_LINK_TYPES: readonly CvLinkType[] = [
  url('website', 'Website', 'https://example.com'),
  url('portfolio', 'Portfolio', 'https://example.com'),
  url('linkedin', 'LinkedIn', 'https://linkedin.com/in/username'),
  url('github', 'GitHub', 'https://github.com/username'),
  url('gitlab', 'GitLab', 'https://gitlab.com/username'),
  url('gitbook', 'GitBook', 'https://gitbook.com/@username'),
  url('medium', 'Medium', 'https://medium.com/@username'),
  url('orcid', 'ORCID', 'https://orcid.org/0000-0000-0000-0000'),
  url('stackoverflow', 'Stack Overflow', 'https://stackoverflow.com/users/0/username'),
  url('dribbble', 'Dribbble', 'https://dribbble.com/username'),
  url('behance', 'Behance', 'https://behance.net/username'),
  url('quora', 'Quora', 'https://quora.com/profile/username'),
  url('facebook', 'Facebook', 'https://facebook.com/username'),
  url('instagram', 'Instagram', 'https://instagram.com/username'),
  url('youtube', 'YouTube', 'https://youtube.com/@channel'),
  url('tiktok', 'TikTok', 'https://tiktok.com/@username'),
  url('huggingface', 'Hugging Face', 'https://huggingface.co/username'),
  url('kaggle', 'Kaggle', 'https://kaggle.com/username'),
  url('twitch', 'Twitch', 'https://twitch.tv/username'),
  // Services with no meaningful public page for an account name.
  handle('skype', 'Skype', 'Skype ID'),
  handle('x', 'X', '@username'),
  handle('bluesky', 'Bluesky', '@username.bsky.social'),
  handle('threads', 'Threads', '@username'),
  handle('discord', 'Discord', 'username'),
  handle('wechat', 'WeChat', 'WeChat ID'),
  handle('signal', 'Signal', '+00 000 000 0000'),
  handle('telegram', 'Telegram', '@username'),
];

const BY_ID = new Map(CV_LINK_TYPES.map((t) => [t.id, t]));

/**
 * Looks a type up, falling back to a URL-shaped default.
 *
 * A stored CV can name a type this build no longer knows about - the document
 * outlives the code. Falling back keeps such a link visible and editable rather
 * than dropping it, which is the whole "never lose data" rule.
 */
export function linkType(id: string): CvLinkType {
  return BY_ID.get(id) ?? { id, label: id, kind: 'url', placeholder: 'https://…' };
}

export function isKnownLinkType(id: string): boolean {
  return BY_ID.has(id);
}

/**
 * Normalises a typed value for storage.
 *
 * URL types get a scheme when one is missing, because "linkedin.com/in/x" is
 * what people type and it has to become a working link. Handle types are left
 * exactly as typed: adding a scheme to a Skype ID would break it.
 */
export function normalizeLinkValue(typeId: string, raw: string): string {
  const value = raw.trim();
  if (!value) return '';
  const type = linkType(typeId);
  if (type.kind === 'handle') return value;

  // Already a URL with a scheme: leave it alone.
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return value;
  // A mailto/tel style value is a handle, not a site.
  if (/^(mailto|tel):/i.test(value)) return value;

  const host = type.baseUrl?.replace(/^https?:\/\//, '').split('/')[0];
  // Bare host that already belongs to this service - do not prefix it.
  if (host && value.toLowerCase().startsWith(host.toLowerCase())) {
    return `https://${value}`;
  }
  return `https://${value}`;
}

/**
 * Shortens a stored value for display: drops the scheme and a trailing slash.
 *
 * The link still points at the full URL; only what the resume prints is
 * shortened.
 */
export function displayLinkValue(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/$/, '');
}

/**
 * Validates a value for one link type.
 *
 * Returns null when it is acceptable, otherwise a short message. An empty value
 * is acceptable everywhere: an unfilled row is a draft, not an error, and the
 * document must be allowed to hold it.
 */
export function validateLinkValue(typeId: string, raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;

  const type = linkType(typeId);
  if (type.kind === 'handle') {
    // A handle must not contain a scheme; that is the usual sign the user pasted
    // a profile URL into a field that wants an account name.
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
      return 'Enter an account name, not a link.';
    }
    if (/\s/.test(value)) return 'Account names cannot contain spaces.';
    return null;
  }

  if (/^(mailto|tel):/i.test(value)) return 'This field takes a web address.';
  const withoutScheme = value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  // Require at least one dot and no spaces - enough to catch "not a link"
  // without pretending to validate every TLD.
  if (/\s/.test(withoutScheme)) return 'A web address cannot contain spaces.';
  if (!/^[^./]+\.[^./]+/.test(withoutScheme)) return 'That does not look like a web address.';
  return null;
}