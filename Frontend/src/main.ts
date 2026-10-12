import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { environment } from './environments/environment';
import { registerFixtureTemplates } from './app/features/cv-builder/components/templates';

// The e2e build registers the test-only fixture templates. Production and the
// local dev server never call this, so the fixtures cannot leak into the
// real gallery.
if (environment.fixtureTemplates) {
  registerFixtureTemplates();
}

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
