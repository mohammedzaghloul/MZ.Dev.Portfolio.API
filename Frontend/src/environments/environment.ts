export const environment = {
  production: false,
  // Absolute origin of the site itself, used for share links and QR codes.
  siteUrl: 'http://localhost:4200',
  // Registers the test-only fixture templates. On in the e2e build only, so
  // the fixtures can exercise the editor without ever shipping.
  fixtureTemplates: false,
  // Base URL of the ASP.NET Core API.
  apiUrl: 'http://localhost:5275/api',
  // Matches environment.prod.ts — the same user must get the same share link
  // and QR code in both environments. The Arabic variant stays reachable at
  // /portfolio, this path is just the canonical one used for sharing.
  portfolioPath: '/portfolio',
  // Keep this in sync with Google:ClientId in the local API settings. The OAuth
  // client must also allow the exact local frontend origin in Google Console.
  googleClientId: '979804670349-4ffivumhmbd56la07esa7vfgbqnlak0j.apps.googleusercontent.com',
  // Temporary: owner's real Meta App ID (public value, safe in frontend).
  // Owner replaces if needed. Full login activates once backend Facebook:AppSecret is set.
  facebookAppId: '2894615590894019',
  // Public contact address shown on the marketing pages. Kept here so the
  // server config (EmailSettings:From) and the site never drift apart again.
  contactEmail: 'mohammedzaghlouldev@gmail.com'
};
