/**
 * The Profile & contact card's UI strings.
 *
 * The builder has no i18n layer, so the card's copy lives in one file next to
 * the model that owns the data. English only, per the builder's convention.
 */
export const PROFILE_STRINGS = {
  cardTitle: 'Profile & contact',

  tips: 'Tips',
  tipsBody:
    'Your name and professional title are the first things a recruiter reads. ' +
    'Write the role you are aiming for, keep the contact details current, and ' +
    'only add personal details your target country or employer requires.',

  fullName: 'Full name',
  fullNameHelper: 'Enter your title, first and last name',
  fullNamePlaceholder: 'Full name',

  title: 'Professional title',
  titleHelper: 'Target position or current role',
  titlePlaceholder: 'e.g. Frontend Developer',

  email: 'Email',
  emailPlaceholder: 'name@email.com',
  phone: 'Phone',
  phonePlaceholder: '+00 000 000 0000',
  location: 'Location',
  locationPlaceholder: 'City, Country',

  photo: 'Photo',
  photoHelper: 'JPEG, PNG or WebP, up to 5 MB. It is resized in the browser and uploaded as a reference - the image itself is never stored inside the CV.',
  photoPrivacy:
    'The photo appears on the PDF and on the public link only when the selected template renders it.',
  photoUpload: 'Upload photo',
  photoReplace: 'Replace',
  photoRemove: 'Remove photo',
  photoCropTitle: 'Crop to a square',
  photoCropZoom: 'Zoom',
  photoCropSave: 'Save photo',
  photoCropCancel: 'Cancel',
  photoBusy: 'Processing…',
  photoErrorGeneric: 'That photo could not be processed. Try another image.',

  detailsTitle: 'Personal details',
  detailsAdd: 'Add details',
  detailsHide: 'Done',
  detailsNote: 'Only add details your target country or employer requires.',
  detailsShowMore: 'Show more',
  detailsShowLess: 'Show less',
  detailsNotShown: 'Not shown in this template',
  detailsNotShownBody:
    'Kept on your CV and still editable. They appear as soon as you switch to a template that shows them.',
  detailsRemove: 'Remove detail',

  linksTitle: 'Links / social profiles',
  linksAdd: 'Add a link',
  linksHide: 'Done',
  linksSearchPlaceholder: 'Search link types',
  linksSearchEmpty: 'No matching link type.',
  linksLabel: 'Label (optional)',
  linksLabelPlaceholder: 'e.g. My blog',
  linksUsing: (shown: number, max: number) => `Using ${shown} of ${max} links in this template`,
  linksOverflow: (max: number) =>
    `This template shows the first ${max} links. The rest are kept and appear on a template with more room.`,
  linksRemove: 'Remove link',
  linksMoveUp: 'Move link up',
  linksMoveDown: 'Move link down',
  linksDrag: 'Drag to reorder'
} as const;

export type ProfileStrings = typeof PROFILE_STRINGS;
