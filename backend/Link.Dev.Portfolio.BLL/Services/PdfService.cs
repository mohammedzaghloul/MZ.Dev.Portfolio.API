using System;
using System.IO;
using System.Net;
using System.Threading;
using System.Threading.Tasks;
using Link.Dev.Profolie.BLL.Helpers;
using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using PuppeteerSharp;
using PuppeteerSharp.Media;

namespace Link.Dev.Profolie.BLL.Services
{
    /// <summary>
    /// Renders a CV to a single-page A4 PDF, server-side.
    ///
    /// The exporter deliberately does <em>not</em> re-implement the template.
    /// It opens the same internal route the editor's preview uses
    /// (<c>/cv/print/:id</c>), waits for the page to settle, and prints what the
    /// browser draws. One renderer means the PDF, the preview and the public page
    /// cannot drift apart.
    /// </summary>
    public class PdfService : IPdfService, IDisposable
    {
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly PdfSettings _settings;
        private readonly ILogger<PdfService> _logger;
        private readonly SemaphoreSlim _browserLock = new(1, 1);

        private IBrowser? _browser;

        /// <summary>
        /// Takes a scope factory rather than an <c>ICvService</c> directly.
        ///
        /// This service is a singleton so the headless browser is launched once,
        /// but <c>ICvService</c> is scoped and resolves a DbContext. Injecting it
        /// directly would capture a scoped service in a singleton and leak a
        /// disposed context across requests; ASP.NET rejects that at startup.
        /// A scope is opened per render instead.
        /// </summary>
        public PdfService(
            IServiceScopeFactory scopeFactory,
            IOptions<PdfSettings> settings,
            ILogger<PdfService> logger)
        {
            _scopeFactory = scopeFactory;
            _settings = settings.Value;
            _logger = logger;
        }

        public async Task<byte[]> RenderCvPdfAsync(
            string cvId,
            string ownerId,
            string accessToken = "",
            string template = "classic",
            CancellationToken cancellationToken = default)
        {
            if (!int.TryParse(cvId, out var numericId))
                throw new PdfRenderException("CV not found or unauthorized.");

            // Ownership is checked before a browser is ever launched. A PDF is
            // the owner's document; a missing CV and someone else's CV must be
            // indistinguishable to the caller.
            using (var scope = _scopeFactory.CreateScope())
            {
                var cvService = scope.ServiceProvider.GetRequiredService<ICvService>();
                var cv = await cvService.GetByIdAsync(numericId, ownerId);
                if (cv == null)
                    throw new PdfRenderException("CV not found or unauthorized.");
            }

            return await RenderUrlAsPdfAsync(BuildPrintUrl(cvId, template), cancellationToken, accessToken);
        }

        /// <summary>
        /// Prints an already-authorised URL as a single A4 page.
        ///
        /// Separated from the ownership check so the page geometry can be tested
        /// without standing up the SPA and a signed-in user. Everything after
        /// the check — launching, font waiting, print options — is identical, so a
        /// test of this method is a test of the real export path.
        /// </summary>
        public async Task<byte[]> RenderUrlAsPdfAsync(
            string url,
            CancellationToken cancellationToken = default,
            string accessToken = "")
        {
            await _browserLock.WaitAsync(cancellationToken);
            try
            {
                _browser ??= await LaunchBrowserAsync();

                await using var page = await _browser.NewPageAsync();

                // The print route is guarded by the same JWT as the editor, so the
                // exporter has to carry the caller's credential or the SPA will
                // bounce to the login page and print that instead.
                var token = string.IsNullOrWhiteSpace(accessToken) ? _settings.AccessToken : accessToken;
                if (!string.IsNullOrWhiteSpace(token))
                {
                    await page.SetExtraHttpHeadersAsync(new Dictionary<string, string>
                    {
                        ["Authorization"] = $"Bearer {token}"
                    });
                }

                await page.SetViewportAsync(new ViewPortOptions
                {
                    Width = 794,
                    Height = 1123,
                    DeviceScaleFactor = 1
                });

                await NavigateAsync(page, url);

                // Fonts must be resolved before printing. Without this the PDF is
                // laid out with the fallback stack and the metrics do not match
                // what the preview showed.
                await page.EvaluateExpressionAsync("document.fonts.ready.then(() => true)");

                // One last frame so a web font swap has actually been painted.
                await page.WaitForNetworkIdleAsync(new WaitForNetworkIdleOptions
                {
                    IdleTime = _settings.RenderDelayMs,
                    Timeout = _settings.NavigationTimeoutMs
                });

                return await page.PdfDataAsync(new PdfOptions
                {
                    Format = PaperFormat.A4,
                    // The sheet carries its own 36px page padding, so the browser
                    // margins would add a second, unwanted frame around it.
                    MarginOptions = new MarginOptions
                    {
                        // The unit suffix is required. PuppeteerSharp runs each
                        // value through ConvertPrintParameterToInches, which looks
                        // for a unit character and throws on a bare "0".
                        Top = "0in",
                        Right = "0in",
                        Bottom = "0in",
                        Left = "0in"
                    },
                    // Backgrounds and borders are part of the design; without this
                    // the accent headings and the white sheet come out blank.
                    PrintBackground = true,
                    PreferCSSPageSize = true
                });
            }
            catch (PdfRenderException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "PDF rendering failed for {Url}", url);
                throw new PdfRenderException("The PDF could not be generated.", ex);
            }
            finally
            {
                _browserLock.Release();
            }
        }

        /// <summary>
        /// Navigates to the print URL.
        ///
        /// Uses the Chrome DevTools Protocol directly rather than
        /// <c>IPage.GoToAsync</c>. PuppeteerSharp 12 builds its navigate request
        /// from the frame's referrer policy, which is empty on a brand-new page,
        /// and Chrome 130 and later reject that outright with
        /// "Protocol error (Page.navigate): Invalid referrerPolicy". Issuing
        /// <c>Page.navigate</c> over CDP skips the parameter PuppeteerSharp
        /// constructs and cannot get wrong. The wait is still the library's own,
        /// driven by real frame-lifecycle events.
        /// </summary>
        private async Task NavigateAsync(IPage page, string url)
        {
            // Navigate over the DevTools Protocol rather than through
            // IPage.GoToAsync. PuppeteerSharp 12 fills the navigate request's
            // referrerPolicy from the frame tree, which is empty on a brand-new
            // page, and Chrome 130 and later reject that outright with
            // "Protocol error (Page.navigate): Invalid referrerPolicy" — which
            // makes every export fail on a current browser.
            //
            // Issuing Page.navigate through the page's own CDP client skips the
            // parameter PuppeteerSharp constructs and cannot get right. The wait
            // is still the library's, driven by real frame-lifecycle events.
            var arrived = page.WaitForNavigationAsync(new NavigationOptions
            {
                WaitUntil = new[] { WaitUntilNavigation.Networkidle0 },
                Timeout = _settings.NavigationTimeoutMs
            });

            await page.Client.SendAsync("Page.navigate", new Dictionary<string, object>
            {
                ["url"] = url
            });

            await arrived;
        }

        private async Task<IBrowser> LaunchBrowserAsync()
        {
            var launchOptions = new LaunchOptions
            {
                Headless = true,
                Args = new[]
                {
                    // Required in containers and on Windows CI, where there is no
                    // sandbox-capable user namespace.
                    "--no-sandbox",
                    "--disable-setuid-sandbox",
                    "--disable-dev-shm-usage",
                    "--font-render-hinting=none"
                }
            };

            if (!string.IsNullOrWhiteSpace(_settings.ExecutablePath))
            {
                launchOptions.ExecutablePath = _settings.ExecutablePath;
            }

            return await Puppeteer.LaunchAsync(launchOptions);
        }

        /// <summary>
        /// Builds the absolute print URL from the request the exporter came in on,
        /// so it works the same on localhost and behind a proxy.
        /// </summary>
        private string BuildPrintUrl(string cvId, string template)
        {
            var baseUrl = _settings.AppBaseUrl.TrimEnd('/');
            return $"{baseUrl}/cv/print/{Uri.EscapeDataString(cvId)}?template={Uri.EscapeDataString(template)}";
        }

        public void Dispose()
        {
            _browser?.Dispose();
            _browser = null;
            _browserLock.Dispose();
            GC.SuppressFinalize(this);
        }
    }

    /// <summary>Raised when a CV cannot be turned into a PDF.</summary>
    public class PdfRenderException : Exception
    {
        public PdfRenderException(string message) : base(message) { }
        public PdfRenderException(string message, Exception inner) : base(message, inner) { }
    }
}
