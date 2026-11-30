export const environment = {
  production: true,
  // The fixture templates are test-only and never ship.
  fixtureTemplates: false,
  // The Angular build is served from the API's wwwroot, so the site shares the
  // API's origin. An empty value means "use the current origin at runtime",
  // which keeps share links and QR codes correct on any host.
  siteUrl: '',
  apiUrl: '/api',
  portfolioPath: '/portfolio',
  // Must match Google:ClientId in the API's appsettings.json and be issued for
  // this site's origin in Google Cloud Console.
  googleClientId: '979804670349-4ffivumhmbd56la07esa7vfgbqnlak0j.apps.googleusercontent.com',
  // Temporary: owner's real Meta App ID (public value, safe in frontend).
  facebookAppId: '2894615590894019',
  // Public contact address shown on the marketing pages.
  contactEmail: 'mohammedzaghlouldev@gmail.com'
};
