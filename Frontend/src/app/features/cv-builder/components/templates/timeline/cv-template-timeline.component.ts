import { ChangeDetectionStrategy, Component } from '@angular/core';

import { CvTemplateBase } from '../cv-template-base';

/**
 * "Timeline" — a full-width accent header band carrying the name and contact,
 * a light tinted sidebar for the supporting sections, and an experience list
 * hung off a vertical rail with a marker per role.
 *
 * The rail is the point of the layout: it gives the page a vertical spine to
 * follow, which the plain two-column layouts never have.
 */
@Component({
  selector: 'app-cv-template-timeline',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-template-timeline.component.html',
  styleUrls: ['./cv-template-timeline.component.scss']
})
export class CvTemplateTimelineComponent extends CvTemplateBase {}