import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CvTemplateBase } from '../cv-template-base';
import { CvSectionKey } from '../../../models/design-settings.model';
import { DEFAULT_EXECUTIVE_PHOTO } from '../../../models/default-person-photo';

/**
 * Executive Bar template:
 * - Photo avatar on the top-left with contact details & personal info on the right.
 * - Prominent full-width tinted section header bars with centered uppercase titles.
 * - Split two-column layout for entries (Date & Location on left, Title/Employer/Desc on right).
 * - Multi-column grid for Technical Skills.
 * - Two-column Language cards with level descriptors and dot proficiency ratings.
 */
@Component({
  selector: 'app-cv-template-executive',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-template-executive.component.html',
  styleUrls: ['./cv-template-executive.component.scss']
})
export class CvTemplateExecutiveComponent extends CvTemplateBase {
  readonly defaultPhoto = DEFAULT_EXECUTIVE_PHOTO;
  /** In Executive template, all sections are stacked full width in the user's order */
  get allSections(): CvSectionKey[] {
    const defaultOrder: CvSectionKey[] = [
      'summary',
      'experience',
      'education',
      'skills',
      'languages',
      'courses',
      'projects',
      'certificates'
    ];
    return this.visibleOrder(defaultOrder);
  }

  /** Formats proficiency level to human-readable label */
  languageLevelText(level: number): string {
    switch (level) {
      case 5: return 'Native language';
      case 4: return 'Full professional proficiency';
      case 3: return 'Professional working knowledge';
      case 2: return 'Limited working proficiency';
      case 1: return 'Elementary proficiency';
      default: return '';
    }
  }

  /** Skill name when colon-separated (e.g. "Computer Skills: Very good at MS Office") */
  skillName(skill: string): string {
    if (!skill) return '';
    return skill.includes(':') ? skill.split(':')[0].trim() : skill;
  }

  /** Subtitle note when colon-separated */
  skillSubtitle(skill: string): string | null {
    if (!skill || !skill.includes(':')) return null;
    return skill.split(':').slice(1).join(':').trim();
  }

  /** Fallback if the user's custom photo URL fails to load */
  onPhotoError(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (img && img.src !== this.defaultPhoto) {
      img.src = this.defaultPhoto;
    }
  }
}

