import {
  faAlignLeft,
  faArrowDown,
  faArrowUp,
  faBookOpen,
  faBriefcase,
  faBullhorn,
  faBullseye,
  faBuilding,
  faCertificate,
  faChevronDown,
  faChevronRight,
  faCheck,
  faClone,
  faChartColumn,
  faCode,
  faEnvelope,
  faExpand,
  faEye,
  faFlag,
  faArrowsUpDown,
  faEyeSlash,
  faFileLines,
  faGlobe,
  faFont,
  faGraduationCap,
  faGripLines,
  faIdCard,
  faHeart,
  faHouse,
  faLightbulb,
  faLayerGroup,
  faLocationDot,
  faNewspaper,
  faPalette,
  faPhone,
  faTextHeight,
  faTrash,
  faPencil,
  faPuzzlePiece,
  faShareNodes,
  faScrewdriverWrench,
  faStar,
  faWandMagicSparkles,
  faXmark
} from '@fortawesome/free-solid-svg-icons';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';

/**
 * The icons a section heading can carry.
 *
 * Font Awesome's solid set, inlined as path data rather than loaded as a
 * webfont: a font download for six glyphs costs a round trip and a flash of
 * fallback, and an inline path is crisp at any size and inherits the colour it
 * is painted with. The ids are the ones the design model already stores, so a
 * CV saved with the old line-art glyphs keeps its choice.
 *
 * Solid glyphs are `fill`, not `stroke`, and come on a 512x512 grid - hence
 * `viewBox` on every entry rather than a hard-coded one in the template.
 */
export interface SectionIcon {
  id: string;
  label: string;
  /** A `d` string on a 512x512 grid, painted with `fill`. */
  d: string;
  viewBox: string;
}

const FA_VIEWBOX = '0 0 512 512';

function fa(id: string, label: string, glyph: IconDefinition): SectionIcon {
  // icon[4] is the primary path. These solid glyphs are a single path each.
  return { id, label, d: glyph.icon[4] as string, viewBox: FA_VIEWBOX };
}

export const CV_SECTION_ICONS: readonly SectionIcon[] = [
  fa('document', 'Document', faFileLines),
  fa('layers', 'Layers', faLayerGroup),
  fa('briefcase', 'Work', faBriefcase),
  fa('graduation', 'Education', faGraduationCap),
  fa('globe', 'Languages', faGlobe),
  fa('badge', 'Certificate', faCertificate),
  fa('sparkles', 'Skills', faWandMagicSparkles),
  fa('star', 'Star', faStar),
  fa('target', 'Target', faBullseye),
  fa('chart', 'Results', faChartColumn),
  fa('heart', 'Interests', faHeart),
  fa('home', 'Location', faHouse),
  fa('building', 'Company', faBuilding),
  fa('wrench', 'Tools', faScrewdriverWrench),
  fa('books', 'Library', faBookOpen),
  fa('newspaper', 'Press', faNewspaper),
  fa('share', 'Sharing', faShareNodes),
  fa('palette', 'Style', faPalette),
  fa('puzzle', 'Problem solving', faPuzzlePiece),
  fa('pencil', 'Writing', faPencil),
  fa('megaphone', 'Speaking', faBullhorn),
  fa('code', 'Technical', faCode)
];

/**
 * The controls that sit around a section row.
 *
 * They live here rather than inline in the template for one reason: a row whose
 * icon is a solid glyph but whose eye, arrows and chevron are hairline strokes
 * reads as two different sets of buttons sitting next to each other. Same set,
 * same paint, same grid.
 */
export const CV_CONTROL_ICONS = {
  eye: faEye.icon[4] as string,
  eyeSlash: faEyeSlash.icon[4] as string,
  arrowUp: faArrowUp.icon[4] as string,
  arrowDown: faArrowDown.icon[4] as string,
  chevronRight: faChevronRight.icon[4] as string,
  chevronDown: faChevronDown.icon[4] as string,
  pen: faPencil.icon[4] as string,
  trash: faTrash.icon[4] as string,
  close: faXmark.icon[4] as string,
  check: faCheck.icon[4] as string,
  tip: faLightbulb.icon[4] as string
} as const;

/** The glyph for an id, or null when the section is switched off. */
export function findSectionIcon(id: string): SectionIcon | null {
  if (!id) return null;
  return CV_SECTION_ICONS.find((icon) => icon.id === id) ?? null;
}
/**
 * The cards in the design pane.
 *
 * Same reason as CV_CONTROL_ICONS: the section rows moved to solid glyphs, and
 * a pane whose cards are still hairline squares and circles reads as two eras
 * of the same screen.
 */
export const CV_DESIGN_ICONS = {
  template: faClone.icon[4] as string,
  accent: faPalette.icon[4] as string,
  font: faFont.icon[4] as string,
  textSize: faTextHeight.icon[4] as string,
  spacing: faGripLines.icon[4] as string,
  identity: faIdCard.icon[4] as string,
  align: faAlignLeft.icon[4] as string,
  margin: faExpand.icon[4] as string,
  scale: faArrowsUpDown.icon[4] as string
} as const;

/** Contact icons for the CV preview */
export const CV_CONTACT_ICONS = {
  location: faLocationDot.icon[4] as string,
  phone: faPhone.icon[4] as string,
  email: faEnvelope.icon[4] as string,
  flag: faFlag.icon[4] as string
} as const;
