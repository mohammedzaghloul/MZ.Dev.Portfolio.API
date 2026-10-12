import { ChangeDetectionStrategy, Component } from '@angular/core';

import { CvTemplateBase } from '../cv-template-base';

/**
 * The reference layout: two plain columns on white, no fills, the accent
 * confined to the name, the headings and their rules.
 *
 * The shared inputs, design-knob projections and "is this filled in" helpers
 * live in `CvTemplateBase`; all that is left here is the layout itself.
 */
@Component({
  selector: 'app-cv-template-classic',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-template-classic.component.html',
  styleUrls: ['./cv-template-classic.component.scss']
})
export class CvTemplateClassicComponent extends CvTemplateBase {}