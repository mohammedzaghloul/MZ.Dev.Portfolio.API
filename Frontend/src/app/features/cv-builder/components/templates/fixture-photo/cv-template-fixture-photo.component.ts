import { ChangeDetectionStrategy, Component } from '@angular/core';

import { CvTemplateBase } from '../cv-template-base';

/**
 * Test-only fixture: a layout with a photo slot, every personal detail and a
 * six-link limit.
 *
 * It exists so the editor's manifest-driven behaviour can be exercised against
 * something other than the production templates. It is registered only in unit
 * and e2e setups and never appears in the production gallery.
 */
@Component({
  selector: 'app-cv-template-fixture-photo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-template-fixture-photo.component.html',
  styleUrls: ['./cv-template-fixture-photo.component.scss']
})
export class CvTemplateFixturePhotoComponent extends CvTemplateBase {}
