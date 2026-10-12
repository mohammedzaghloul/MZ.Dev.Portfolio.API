import { ChangeDetectionStrategy, Component } from '@angular/core';

import { CvTemplateBase } from '../cv-template-base';

/**
 * Test-only fixture: no photo slot, no personal details, a two-link limit.
 *
 * It exists so the editor's manifest-driven behaviour can be exercised against
 * something other than the production templates. It is registered only in unit
 * and e2e setups and never appears in the production gallery.
 */
@Component({
  selector: 'app-cv-template-fixture-plain',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cv-template-fixture-plain.component.html',
  styleUrls: ['./cv-template-fixture-plain.component.scss']
})
export class CvTemplateFixturePlainComponent extends CvTemplateBase {}
