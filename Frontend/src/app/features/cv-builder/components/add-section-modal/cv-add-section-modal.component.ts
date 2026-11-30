import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CvSectionKey } from '../../models/design-settings.model';
import { CV_CONTROL_ICONS, findSectionIcon } from '../cv-section-icons';

export interface SectionOption {
  key: string;
  label: string;
  description: string;
  iconId: string;
}

export const AVAILABLE_SECTIONS: SectionOption[] = [
  {
    key: 'summary',
    label: 'Summary',
    description: 'Add a short summary of your key strengths, experience, and career goals.',
    iconId: 'document'
  },
  {
    key: 'education',
    label: 'Education',
    description: 'Add your degrees and schools. Include your focus, honors, or exchange terms.',
    iconId: 'graduation'
  },
  {
    key: 'experience',
    label: 'Professional Experience',
    description: 'Add your professional roles and employer history including internships.',
    iconId: 'briefcase'
  },
  {
    key: 'skills',
    label: 'Skills',
    description: 'Add your hard and soft skills that help you stand out from the crowd today.',
    iconId: 'sparkles'
  },
  {
    key: 'languages',
    label: 'Languages',
    description: 'Add your languages and proficiency level to show your communication range.',
    iconId: 'globe'
  },
  {
    key: 'certificates',
    label: 'Certificates',
    description: 'Add your industry certificates or licences. Include issuer and date earned.',
    iconId: 'badge'
  },
  {
    key: 'interests',
    label: 'Interests',
    description: 'Add relevant personal interests that support your career story and cultural fit.',
    iconId: 'heart'
  },
  {
    key: 'projects',
    label: 'Projects',
    description: 'Add key projects you participated in and highlight your challenges, role, and impact.',
    iconId: 'layers'
  },
  {
    key: 'courses',
    label: 'Courses',
    description: 'Add online or in-person courses and trainings you joined and completed.',
    iconId: 'books'
  },
  {
    key: 'awards',
    label: 'Awards',
    description: 'Add your awards and recognitions from industry, competitions, or academia.',
    iconId: 'star'
  },
  {
    key: 'organisations',
    label: 'Organisations',
    description: 'Add your memberships or volunteering with organisations including your role.',
    iconId: 'building'
  },
  {
    key: 'publications',
    label: 'Publications',
    description: 'Add publications, articles, or books you wrote or contributed to.',
    iconId: 'newspaper'
  },
  {
    key: 'references',
    label: 'References',
    description: 'Add your references from managers or coworkers, including their contact details.',
    iconId: 'puzzle'
  },
  {
    key: 'declaration',
    label: 'Declaration',
    description: 'Add your declaration by creating or uploading your personal signature.',
    iconId: 'pencil'
  },
  {
    key: 'custom',
    label: 'Custom',
    description: 'Add a custom section for anything else, or combine sections cleanly.',
    iconId: 'target'
  }
];

@Component({
  selector: 'app-cv-add-section-modal',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-add-section-modal.component.html',
  styleUrls: ['./cv-add-section-modal.component.css']
})
export class CvAddSectionModalComponent {
  @Input() visible = false;
  @Input() set isOpen(val: boolean) { this.visible = val; }
  get isOpen(): boolean { return this.visible; }

  @Input() hiddenSections: readonly CvSectionKey[] = [];
  @Input() existingSections: readonly CvSectionKey[] = [];
  @Input() set currentSections(val: readonly CvSectionKey[]) { this.existingSections = val ?? []; }

  @Output() close = new EventEmitter<void>();
  @Output() selectSection = new EventEmitter<CvSectionKey>();
  @Output() sectionSelected = this.selectSection;
  @Output() importResume = new EventEmitter<void>();

  readonly sections = AVAILABLE_SECTIONS;
  readonly ctl = CV_CONTROL_ICONS;

  iconFor(iconId: string) {
    return findSectionIcon(iconId);
  }

  isAdded(key: string): boolean {
    return (this.existingSections ?? []).includes(key as CvSectionKey) && !(this.hiddenSections ?? []).includes(key as CvSectionKey);
  }

  onSelect(key: string): void {
    this.selectSection.emit(key as CvSectionKey);
    this.close.emit();
  }

  onImportClick(): void {
    this.importResume.emit();
    this.close.emit();
  }
}
