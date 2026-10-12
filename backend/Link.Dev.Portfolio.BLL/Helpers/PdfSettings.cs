namespace Link.Dev.Profolie.BLL.Helpers
{
    /// <summary>
    /// Configuration for server-side PDF export.
    ///
    /// Nothing here is a secret and nothing here is a credential. The browser is
    /// expected to be the one PuppeteerSharp downloads, so <see cref="ExecutablePath"/>
    /// is only set when Chrome lives somewhere the library cannot find.
    /// </summary>
    public class PdfSettings
    {
        /// <summary>
        /// Absolute origin the exporter opens the internal print route on. It has
        /// to be reachable from this process, which is why it is configured
        /// rather than derived from the incoming request.
        /// </summary>
        public string AppBaseUrl { get; set; } = "http://localhost:4200";

        /// <summary>
        /// Optional explicit Chrome path. Leave empty to use the copy that
        /// PuppeteerSharp downloads on first run.
        /// </summary>
        public string ExecutablePath { get; set; } = string.Empty;

        /// <summary>
        /// JWT forwarded to the print route so the SPA renders the CV instead of
        /// redirecting to the login page. Supplied per-request by the caller;
        /// this value is only the fallback for background renders.
        /// </summary>
        public string AccessToken { get; set; } = string.Empty;

        /// <summary>How long to wait for the print route to settle.</summary>
        public int NavigationTimeoutMs { get; set; } = 30000;

        /// <summary>Quiet period before the page is considered settled, in ms.</summary>
        public int RenderDelayMs { get; set; } = 250;
    }
}