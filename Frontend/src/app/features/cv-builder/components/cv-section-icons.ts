/**
 * The icons a section heading can carry.
 *
 * These are the only icons the builder offers: a section heading is a single
 * glyph, not a picture, so the set stays small enough that scrolling the grid
 * is never necessary. Each is one 24x24 `d` string drawn with `stroke`, so a
 * multi-part icon is written as several sub-paths inside the one attribute
 * rather than as a list of elements the caller would have to render.
 *
 * The icon each section starts with lives in the design model, not here: the
 * model owns the defaults, and importing them back from this file would make
 * the model depend on the SVG data it is meant to describe.
 *
 * Keeping them in one registry — rather than inlining SVG in the workspace
 * template — is what lets the picker, the card and the tests all agree on the
 * same ids, and what makes adding an icon a one-line change.
 */
export interface SectionIcon {
  id: string;
  label: string;
  /** A `d` string for a 24x24 stroked path. */
  d: string;
}

export const CV_SECTION_ICONS: readonly SectionIcon[] = [
  { id: 'document', label: 'Document', d: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h4' },
  { id: 'layers', label: 'Layers', d: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5' },
  { id: 'briefcase', label: 'Work', d: 'M3 8h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18' },
  { id: 'graduation', label: 'Education', d: 'M2 9l10-5 10 5-10 5zM6 12v4c0 1.5 3 3 6 3s6-1.5 6-3v-4' },
  { id: 'globe', label: 'Languages', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18' },
  { id: 'badge', label: 'Certificate', d: 'M8 3h8v5a4 4 0 0 1-8 0zM12 12v3M9 21l3-6 3 6' },
  { id: 'sparkles', label: 'Skills', d: 'M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z' },
  { id: 'star', label: 'Star', d: 'M12 4l2.5 5.2 5.5.8-4 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4-3.9 5.5-.8z' },
  { id: 'target', label: 'Target', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11.5a.5.5 0 1 0 0 1 .5.5 0 0 0 0-1z' },
  { id: 'chart', label: 'Results', d: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { id: 'heart', label: 'Interests', d: 'M12 20s-7-4.5-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5c0 5-7 9.5-7 9.5z' },
  { id: 'home', label: 'Location', d: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6' },
  { id: 'building', label: 'Company', d: 'M4 21V6l7-3v18M11 21V9l8 3v9M2 21h20M7 9v.01M7 12v.01M7 15v.01M15 13v.01M15 16v.01' },
  { id: 'wrench', label: 'Tools', d: 'M20 5a5 5 0 0 1-7 7l-8 8-3-3 8-8a5 5 0 0 1 7-7l-3 3 2 2z' },
  { id: 'books', label: 'Library', d: 'M3 5h6v14H3zM10 5h5v14h-5zM17 6l4 13' },
  { id: 'newspaper', label: 'Press', d: 'M4 5h13v14H5a1 1 0 0 1-1-1zM4 9h13M17 9h3v9a1 1 0 0 1-1 1h-2M7 12h7M7 15h5' },
  { id: 'share', label: 'Network', d: 'M6 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2' },
  { id: 'palette', label: 'Creative', d: 'M12 3a9 9 0 0 0 0 18h1.5a2 2 0 0 0 0-4H12a2 2 0 0 1 0-4h4a5 5 0 0 0 0-10zM7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM10 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM14.5 8a1 1 0 1 0 0-2 1 1 0 0 0 0 2z' },
  { id: 'puzzle', label: 'Puzzle', d: 'M4 5h5a2 2 0 1 1 4 0h5v5a2 2 0 1 0 0 4v5h-5a2 2 0 1 0-4 0H4v-5a2 2 0 1 1 0-4z' },
  { id: 'pencil', label: 'Edit', d: 'M4 20h4L20 8l-4-4L4 16zM14 6l4 4' },
  { id: 'megaphone', label: 'Speaking', d: 'M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1zM14 8a4 4 0 0 1 0 8M17 5a8 8 0 0 1 0 14' },
  { id: 'code', label: 'Technical', d: 'M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14' }
];

/**
 * Looks an icon up by id, or returns null when there is no icon to show —
 * either because the user switched it off or because the id is not one we have.
 */
export function findSectionIcon(id: string | null | undefined): SectionIcon | null {
  if (!id) return null;
  return CV_SECTION_ICONS.find((icon) => icon.id === id) ?? null;
}

/** True when the id names an icon this build can actually draw. */
export function isSectionIconId(id: string): boolean {
  return CV_SECTION_ICONS.some((icon) => icon.id === id);
}