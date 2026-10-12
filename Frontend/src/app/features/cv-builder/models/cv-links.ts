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
  /** Brand glyph drawn next to the link in pickers and on the sheet. */
  icon: { d: string };
  /** Placeholder shown in the value input. */
  placeholder: string;
}

/**
 * The generic globe used for types with no brand glyph of their own and as
 * the fallback for a stored type this build no longer knows.
 */
const GLOBE_ICON = {
  d: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm7.9 9h-3.1a15.6 15.6 0 0 0-1.2-5.3A8 8 0 0 1 19.9 11zM12 4.1c.9 1.2 1.7 3.2 1.9 5.9h-3.8c.2-2.7 1-4.7 1.9-5.9zM8.3 5.7A15.6 15.6 0 0 0 7.1 11h-3.1a8 8 0 0 1 4.3-5.3zM4.1 13h3.1c.1 2.3.5 4 1.2 5.3A8 8 0 0 1 4.1 13zM12 19.9c-.9-1.2-1.7-3.2-1.9-5.9h3.8c-.2 2.7-1 4.7-1.9 5.9zm3.7-1.6c.7-1.3 1.1-3 1.2-5.3h3.1a8 8 0 0 1-4.3 5.3z'
};

function url(id: string, label: string, iconD: string, baseUrl: string): CvLinkType {
  return { id, label, kind: 'url', icon: { d: iconD }, baseUrl, placeholder: `${baseUrl.replace(/^https?:\/\//, '')}/…` };
}

function handle(id: string, label: string, iconD: string, placeholder: string): CvLinkType {
  return { id, label, kind: 'handle', icon: { d: iconD }, placeholder };
}

/**
 * Every supported link type, in the order the picker lists them.
 *
 * This is the single source of truth: adding a type here makes it appear in
 * the picker, the validator and the renderer with no other edit.
 */
export const CV_LINK_TYPES: readonly CvLinkType[] = [
  url('website', 'Website', GLOBE_ICON.d, 'https://example.com'),
  url('portfolio', 'Portfolio',
    'M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2h4a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4zm2-2h2v2h-2V5z',
    'https://example.com'),
  url('linkedin', 'LinkedIn',
    'M4.98 3.5C4.98 4.88 3.87 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1s2.48 1.12 2.48 2.5zM.5 8h4V24h-4V8zm7.5 0h3.8v2.2h.05c.53-1 1.83-2.2 3.77-2.2 4.03 0 4.78 2.65 4.78 6.1V24h-4v-8.5c0-2-.04-4.6-2.8-4.6-2.8 0-3.2 2.2-3.2 4.5V24h-4V8z',
    'https://linkedin.com/in/username'),
  url('github', 'GitHub',
    'M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55v-2.15c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.75 2.69 1.25 3.34.95.1-.74.4-1.25.72-1.53-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.38-5.25 5.66.41.35.77 1.05.77 2.12v3.14c0 .3.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z',
    'https://github.com/username'),
  url('gitlab', 'GitLab',
    'M23.6 9.6 20.9 1.3a.6.6 0 0 0-1.1 0L17.2 9.6H6.8L4.2 1.3a.6.6 0 0 0-1.1 0L.4 9.6a1.2 1.2 0 0 0 .4 1.3l11.2 8.2 11.2-8.2a1.2 1.2 0 0 0 .4-1.3z',
    'https://gitlab.com/username'),
  url('gitbook', 'GitBook',
    'M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm0 4.8a7.2 7.2 0 0 1 6.2 3.5l-2.4 1.3a4.8 4.8 0 0 0-8.9-1.3L4.9 9.6A7.2 7.2 0 0 1 12 4.8z',
    'https://gitbook.com/@username'),
  url('medium', 'Medium',
    'M4 7.5v9a2.5 2.5 0 0 1-2.5 2.5H.5v-13h1A2.5 2.5 0 0 1 4 7.5zm6 0v9a2.5 2.5 0 0 1-2.5 2.5h-1v-13h1A2.5 2.5 0 0 1 10 7.5zm6.5 1.3c.3 0 .5.2.5.7v7c0 .5-.2.7-.5.7s-.5-.2-.5-.7v-7c0-.5.2-.7.5-.7zM24 7.5v9a2.5 2.5 0 0 1-2.5 2.5H20v-13h1a2.5 2.5 0 0 1 2.5 1.3z',
    'https://medium.com/@username'),
  url('orcid', 'ORCID',
    'M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zM7.7 5.2a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8zM6.7 10h2v9h-2v-9zm5.5 0h1.9v1.2h.03c.53-.9 1.8-1.5 3-1.5 2.3 0 3.6 1.4 3.6 4.3V18h-2v-3.7c0-1.3-.5-2.1-1.6-2.1-1.2 0-1.8.8-1.8 2.1V18h-2v-9z',
    'https://orcid.org/0000-0000-0000-0000'),
  url('stackoverflow', 'Stack Overflow',
    'M15 21H5v-2h10v2zm5-11.7L16.7 3.4l-1.4 1.4L18.6 10l-3.3 5.9 1.4 1.4L20 11.4zM3.4 9.3 0 10.7l.7 2 3.4-1.4zM5 13h10v2H5v-2zm2 4h8v2H7v-2z',
    'https://stackoverflow.com/users/0/username'),
  url('dribbble', 'Dribbble',
    'M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm7.9 5.5a10 10 0 0 1 2.3 6.2c-3.3-.7-6.3-.5-8.7.4a28 28 0 0 0-2-4.4 10 10 0 0 0 8.4-2.2zM12 2a10 10 0 0 1 7.5 3.4 26 26 0 0 1-7.6 2A33 33 0 0 0 9.4 3 10 10 0 0 1 12 2zM3.4 7.5a33 33 0 0 1 2.3 4 27 27 0 0 1-6.6 1A10 10 0 0 1 3.4 7.5zM2 12.9l.4-.1a29 29 0 0 0 7.5-1.2c.6 1.1 1.1 2.2 1.5 3.4a10 10 0 0 1-9.4 4.9 10 10 0 0 1 0-7zm10 8.9a8 8 0 0 1-1.3-.1 26 26 0 0 1-1.6-3.6 28 28 0 0 0 8.3-1.6 10 10 0 0 1-5.4 5.3zm6.7-2a10 10 0 0 1-4.4 1.6 30 30 0 0 1 1.7-3.7c2.5-.9 5.3-1 8.2-.3a10 10 0 0 1-5.5 2.4z',
    'https://dribbble.com/username'),
  url('behance', 'Behance',
    'M8.2 10.6c.8-.4 1.3-1.1 1.3-2.1 0-2-1.5-2.9-3.6-2.9H0v12.8h6c2.3 0 4.3-1.1 4.3-3.6 0-1.5-.7-2.4-2.1-2.8v-.4zM2.7 7.6h2.6c1 0 1.7.3 1.7 1.4S6.3 10.4 5.3 10.4H2.7V7.6zm2.9 8.4H2.7v-3.5h2.9c1.2 0 1.9.6 1.9 1.8s-.7 1.7-1.9 1.7zM21.7 8.1c0 3.4-2.4 5.9-5.7 5.9-3.2 0-5.5-2.3-5.5-5.6 0-3.4 2.4-5.6 5.7-5.6 2.7 0 4.8 1.5 5.3 4.1h-3c-.3-.9-1-1.5-2.2-1.5-1.7 0-2.7 1.1-2.8 2.9h8.2zm-8.1 1.6c.2-1.4 1-2.4 2.6-2.4s2.4 1 2.5 2.4h-5.1zM17.5 19h6v1.5h-7.5V5.5h1.5V19z',
    'https://behance.net/username'),
  url('quora', 'Quora',
    'M12 2a9 9 0 0 0-9 9 9 9 0 0 0 9 9 9 9 0 0 0 3.6-.7l.8 1.6A11 11 0 1 1 12 2zm3.5 8.5c0-2-1.4-3.2-3.2-3.2S9 8.5 9 10.4s1.4 3.3 3.2 3.3c.5 0 1-.1 1.4-.4-.3 1-.9 1.6-1.9 1.6v1.6c2 0 3.5-1.4 3.5-3.6 0-.3 0-.6-.1-.9l.4.4z',
    'https://quora.com/profile/username'),
  url('facebook', 'Facebook',
    'M24 12a12 12 0 1 0-13.9 11.9v-8.4h-3v-3.5h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.3l-.5 3.5h-2.8v8.4A12 12 0 0 0 24 12z',
    'https://facebook.com/username'),
  url('instagram', 'Instagram',
    'M12 2.2c3.2 0 3.6 0 4.9.1 3.3.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 3.2-1.7 4.8-4.9 4.9-1.3.1-1.6.1-4.9.1s-3.6 0-4.9-.1c-3.3-.1-4.8-1.7-4.9-4.9-.1-1.3-.1-1.6-.1-4.8s0-3.6.1-4.8C2.3 4 3.9 2.4 7.2 2.3 8.4 2.2 8.8 2.2 12 2.2zm0 3.6a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4zm0 10.2a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-10.5a1.4 1.4 0 1 0 0 2.9 1.4 1.4 0 0 0 0-2.9z',
    'https://instagram.com/username'),
  url('youtube', 'YouTube',
    'M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4L15.8 12l-6.2 3.6z',
    'https://youtube.com/@channel'),
  url('tiktok', 'TikTok',
    'M12.5.5c.4 2.7 2 4.6 4.8 4.9v3.3c-1.7 0-3.2-.5-4.8-1.4v6.2A5.9 5.9 0 1 1 6.6 7.6c.3 0 .7 0 1 .1v3.4a2.6 2.6 0 1 0 1.9 2.5V.5h3z',
    'https://tiktok.com/@username'),
  url('twitch', 'Twitch',
    'M4.3 1 1.5 5.7v15.8h5.6V24h3.2l2.4-2.5h3.7L22 16V1H4.3zm15.6 14-2.8 2.9h-4.5l-2.4 2.5v-2.5H6.4V3h13.5v12zM17 6.5v5.7h-2V6.5h2zm-5.4 0v5.7H9.5V6.5h2.1z',
    'https://twitch.tv/username'),
  url('huggingface', 'Hugging Face',
    'M12 2a2.5 2.5 0 0 1 2.5 2.5c0 .5-.1.9-.3 1.3 1.7.4 3 1.9 3 3.7 0 .5-.1 1-.3 1.4A3 3 0 0 1 20 13c0 1.4-1 2.6-2.4 2.9.1.3.1.7.1 1a3.5 3.5 0 0 1-7 0c0-.3 0-.7.1-1A3.5 3.5 0 0 1 4 13.5c0-1.4 1-2.6 2.4-2.9-.1-.3-.1-.7-.1-1A3.5 3.5 0 0 1 12 4.5c.3 0 .6 0 .9.1A2.5 2.5 0 0 1 12 2z',
    'https://huggingface.co/username'),
  url('kaggle', 'Kaggle',
    'M12 2 4 6v12l8 4 8-4V6l-8-4zm0 2.3L17.7 7 12 9.7 6.3 7 12 4.3zM6 8.6l5 2.5v6.6l-5-2.5V8.6zm12 0v6.6l-5 2.5v-6.6l5-2.5z',
    'https://kaggle.com/username'),
  // Services with no meaningful public page for an account name.
  handle('skype', 'Skype',
    'M12 2a10 10 0 0 0-8.6 4.9A10 10 0 0 0 12 22a10 10 0 0 0 8.6-4.9A10 10 0 0 0 12 2zm3.2 14.9c-.9.5-2.2.8-3.5.8-2.9 0-4.5-1.4-4.5-3.1 0-.7.5-1.2 1.2-1.2 1.5 0 1.3 2.2 3.3 2.2.9 0 1.4-.4 1.4-1 0-.5-.4-.8-1.5-1l-2.2-.5c-1.9-.4-2.7-1.3-2.7-2.9 0-2.5 2.4-3.2 4.3-3.2 1.1 0 2.3.3 3.1.7.6.3 1 .8 1 1.3 0 .7-.5 1.2-1.2 1.2-1.3 0-1.2-1.9-3-1.9-.8 0-1.3.4-1.3.9 0 .5.6.7 1.7.9l2.1.4c1.9.4 2.7 1.3 2.7 3 0 1.5-.8 2.6-1.9 3.2l-.6.1z',
    'Skype ID'),
  handle('x', 'X',
    'M18.9 1.2h3.7l-8.1 9.3L24 22.8h-7.5l-5.9-7.7-6.7 7.7H.2l8.7-9.9L0 1.2h7.7l5.3 7 6-7zm-1.3 19.4h2L6.6 3.3H4.4l13.2 17.3z',
    '@username'),
  handle('bluesky', 'Bluesky',
    'M12 10.8c-1-2.6-3.5-7.5-7.5-9.3C1.6.2.5 2 .5 3.6c0 1.1.6 9.3 1 10.7 1.3 4.4 5.8 5.4 9.6 4.6-2.5 1.6-4.6 3.4-2.7 5.6 3 2.9 6.3-.8 8.1-4.6 1.8 3.8 5.1 7.5 8.1 4.6 1.9-2.2-.2-4-2.7-5.6 3.8.8 8.3-.2 9.6-4.6.4-1.4 1-9.6 1-10.7 0-1.6-1.1-3.4-4-2.1-4 1.8-6.5 6.7-7.5 9.3z',
    '@username.bsky.social'),
  handle('threads', 'Threads',
    'M12 2a10 10 0 0 0-4.3 19.1l.7-1.8A8.2 8.2 0 1 1 12 20.2a8 8 0 0 1-6.5-3.2l-1.7.9A10 10 0 1 0 12 2zm4.9 7.9c-.2-1.6-1.3-2.7-3-3-1.2-.2-2.6.1-3.5.9l1.3 1.4c.5-.4 1.2-.6 1.9-.5 1 .1 1.6.7 1.7 1.6.1.8-.2 1.5-.9 1.9-.4.2-.9.3-1.4.3-.4 0-.8 0-1.2-.1l.3 1.7c.3 0 .6.1.9.1 1.9 0 3.3-1.2 3.5-3 .1-.5.1-1 .1-1.4l-.7.1z',
    '@username'),
  handle('discord', 'Discord',
    'M20.3 4.4A19.8 19.8 0 0 0 15.4 3c-.2.4-.5.9-.6 1.3a18.3 18.3 0 0 0-5.5 0C9.1 3.9 8.8 3.4 8.6 3a19.7 19.7 0 0 0-4.9 1.5A20.4 20.4 0 0 0 .2 18.1a19.9 19.9 0 0 0 6 3c.5-.7.9-1.4 1.3-2.1-.7-.3-1.4-.6-2-1l.5-.4a14.2 14.2 0 0 0 12.1 0l.5.4c-.7.4-1.4.7-2.1 1 .4.7.8 1.4 1.3 2.1a19.8 19.8 0 0 0 6-3A20.3 20.3 0 0 0 20.3 4.4zM8 15.3c-1.2 0-2.1-1-2.1-2.3S6.8 10.7 8 10.7s2.2 1 2.1 2.3c0 1.2-.9 2.3-2.1 2.3zm8 0c-1.2 0-2.1-1-2.1-2.3s.9-2.3 2.1-2.3 2.2 1 2.1 2.3c0 1.2-.9 2.3-2.1 2.3z',
    'username'),
  handle('wechat', 'WeChat',
    'M9.3 4C5.3 4 2 6.7 2 10c0 1.8 1 3.4 2.5 4.5l-.6 2 2.2-1.1c.5.1 1 .2 1.5.3-.1-.4-.1-.8-.1-1.2 0-3.1 3-5.6 6.7-5.6h.4C14 6 11.9 4 9.3 4zM7 7.2a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8zm4.7 0a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8zM22 14c0-2.8-2.7-5-6-5s-6 2.2-6 5 2.7 5 6 5c.6 0 1.1-.1 1.6-.2l1.9.9-.5-1.7A4.9 4.9 0 0 0 22 14zm-8-1.2a.8.8 0 1 1 0 1.5.8.8 0 0 1 0-1.5zm4 0a.8.8 0 1 1 0 1.5.8.8 0 0 1 0-1.5z',
    'WeChat ID'),
  handle('signal', 'Signal',
    'M12 2a10 10 0 0 0-9.6 7.2l1.8.7A8.2 8.2 0 1 1 12 20.2c1.6 0 3.1-.4 4.4-1.2l.6 1.7A10 10 0 1 0 12 2z',
    '+00 000 000 0000'),
  handle('telegram', 'Telegram',
    'M23.9 3.6 20.3 20.3c-.3 1.2-1 1.5-2 1L13 18.4l-2.6 2.5c-.3.3-.5.5-1.1.5l.4-5.5L19.6 6.9c.4-.4-.1-.6-.7-.2L7 13.4 1.7 11.7c-1.2-.4-1.2-1.2.2-1.7L22.3 2.4c1-.4 1.8.2 1.6 1.2z',
    '@username'),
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
  return BY_ID.get(id) ?? { id, label: id, kind: 'url', icon: { ...GLOBE_ICON }, placeholder: 'https://…' };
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
