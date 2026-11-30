/**
 * Placeholder content for the preview while the document is still empty.
 *
 * A blank resume used to preview as a plain white sheet, which reads as a
 * broken preview rather than an empty document - there was no way to tell the
 * layout apart from a failure. This is drawn instead, so the page shows its
 * shape from the first second.
 *
 * It is only ever passed to the preview. The document, the cards and the save
 * path never see it, so nothing here can end up stored, and the first real
 * edit replaces it entirely.
 */
import { DEFAULT_EXECUTIVE_PHOTO } from './default-person-photo';

export const GHOST_CV = {
  fullName: 'Your Name',
  title: 'Professional Title',
  location: 'City, Country',
  phone: '+00 000 000 0000',
  email: 'you@example.com',
  linkedin: '',
  summary:
    'A short paragraph that introduces who you are and what you do. It is shown here so you can see how the layout reads before you write anything.',
  education: [
    { degree: 'Degree or qualification', school: 'School or university', period: '2018 – 2022', place: 'City' }
  ],
  languages: [
    { name: 'Language', level: 4 as const },
    { name: 'Language', level: 3 as const }
  ],
  skills: ['Skill one', 'Skill two', 'Skill three', 'Skill four'],
  experience: [
    {
      role: 'Job title',
      company: 'Company name',
      period: '2022 – Present',
      place: 'City',
      bullets: [
        'One achievement that shows the impact you made.',
        'Another line, written as a result rather than a duty.'
      ]
    },
    {
      role: 'Previous job title',
      company: 'Previous company',
      period: '2019 – 2022',
      place: 'City',
      bullets: ['What you did there, and what changed because of it.']
    }
  ],
  projects: [
    { name: 'Project or product name', company: '', period: '2023', place: '', bullets: ['What it was for and who used it.'] }
  ],
  certificates: ['Certificate or course name'],
  courses: [],
  photo: {
    url: DEFAULT_EXECUTIVE_PHOTO,
    shape: 'circle' as const
  }
};