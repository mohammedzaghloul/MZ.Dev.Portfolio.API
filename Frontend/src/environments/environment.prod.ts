export const environment = {
  production: true,
  // The fixture templates are test-only and never ship.
  fixtureTemplates: false,
  // The Angular build is served from the API's wwwroot, so the site shares the
  // API's origin. An empty value means "use the current origin at runtime",
  // which keeps share links and QR codes correct on any host.
  siteUrl: '',
  apiUrl: 'https://mohammedzaghloul.runasp.net/api',
  portfolioPath: '/portfolio',
  // Must match Google:ClientId in the API's appsettings.json and be issued for
  // this site's origin in Google Cloud Console.
  googleClientId: '128192142211-pk10785og4pcelgn0omf09lpus5vvlao.apps.googleusercontent.com',
  facebookAppId: '',
  contactEmail: 'mohammedzaghlouldev@gmail.com'
};
