import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The site's own icon set: one 24px grid, 1.75 stroke, round caps, drawn here
 * instead of pulled from an icon font. Font Awesome gave every icon its own
 * weight and corner radius, and shipped 100 KB of font to draw eight glyphs.
 */
@Component({
  selector: 'site-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
         stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"
         [class.flip]="flip()">
      @switch (name()) {
        @case ('arrow') { <path d="M4 12h15" /><path d="M13 6l6 6-6 6" /> }
        @case ('external') { <path d="M9 5h10v10" /><path d="M19 5L5 19" /> }
        @case ('menu') { <path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /> }
        @case ('close') { <path d="M6 6l12 12" /><path d="M18 6L6 18" /> }
        @case ('mail') { <path d="M3 6.5h18v11H3z" /><path d="M3.5 7l8.5 6 8.5-6" /> }
        @case ('badge') { <path d="M4 5.5h16v13H4z" /><circle cx="9" cy="11" r="2.2" /><path d="M14 10h3.5" /><path d="M14 13h3.5" /><path d="M6.8 16c.6-1.4 3.8-1.4 4.4 0" /> }
        @case ('shield') { <path d="M12 3.5l7 2.8v5.2c0 4-3 7-7 8.5-4-1.5-7-4.5-7-8.5V6.3z" /> }
        @case ('code') { <path d="M9 8l-4 4 4 4" /><path d="M15 8l4 4-4 4" /> }
      }
    </svg>
  `,
  styles: [`
    :host { display: inline-flex; width: 1em; height: 1em; flex: none; }
    svg { width: 100%; height: 100%; display: block; }
    svg.flip { transform: scaleX(-1); }
  `]
})
export class SiteIconComponent {
  readonly name = input<'arrow' | 'external' | 'menu' | 'close' | 'mail' | 'badge' | 'shield' | 'code'>('arrow');
  /** Mirrors the arrow for right-to-left reading. */
  readonly flip = input(false);
}
