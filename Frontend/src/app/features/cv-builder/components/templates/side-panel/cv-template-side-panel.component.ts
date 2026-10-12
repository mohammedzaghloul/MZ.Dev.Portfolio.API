import { ChangeDetectionStrategy, Component } from '@angular/core';

import { CvTemplateBase } from '../cv-template-base';

/**
 * "Side Panel" — a full-height accent sidebar carrying the name, contact,
 * summary, education, languages and skills, with the main column holding
 * experience, projects and certificates.
 *
 * Every entry puts its date in a right-aligned column of its own so a reader
 * can scan the timeline down one edge instead of parsing it out of body copy,
 * and skills/certificates render as chips rather than a vertical bullet list.
 */
@Component({
  selector: 'app-cv-template-side-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-template-side-panel.component.html',
  styleUrls: ['./cv-template-side-panel.component.scss']
})
export class CvTemplateSidePanelComponent extends CvTemplateBase {}